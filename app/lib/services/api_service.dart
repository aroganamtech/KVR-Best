import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:http/http.dart' as raw;
import 'package:shared_preferences/shared_preferences.dart';
import 'connection_manager.dart';

class _CachedGet {
  final raw.Response response;
  final DateTime cachedAt;
  const _CachedGet(this.response, this.cachedAt);
}

/// Stand-in for the `http` package calls used in this file.
/// Uses a persistent keep-alive [raw.Client], deduplicates concurrent GETs, caches GET responses
/// briefly (auto-invalidated on any write), and fails over to the next working host on network errors.
class _FailoverHttp {
  static const Duration _timeout = Duration(seconds: 20);
  static const Duration _getCacheTtl = Duration(seconds: 10);

  final raw.Client _client = raw.Client();
  final Map<String, _CachedGet> _getCache = {};
  final Map<String, Future<raw.Response>> _inflightGets = {};

  void clearCache() {
    _getCache.clear();
  }

  String _cacheKey(Uri url, Map<String, String>? headers) {
    final auth = headers?['Authorization'] ?? '';
    return '${url.toString()}|${auth.hashCode}';
  }

  Future<raw.Response> get(Uri url, {Map<String, String>? headers}) {
    final key = _cacheKey(url, headers);
    final cached = _getCache[key];
    if (cached != null && DateTime.now().difference(cached.cachedAt) < _getCacheTtl) {
      return Future<raw.Response>.value(cached.response);
    }
    final inflight = _inflightGets[key];
    if (inflight != null) return inflight;

    final future = _run(url, true, (u) => _client.get(u, headers: headers)).then((res) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        if (_getCache.length > 100) _getCache.clear();
        _getCache[key] = _CachedGet(res, DateTime.now());
      }
      return res;
    }).whenComplete(() {
      _inflightGets.remove(key);
    });

    _inflightGets[key] = future;
    return future;
  }

  Future<raw.Response> post(Uri url, {Map<String, String>? headers, Object? body, Encoding? encoding}) {
    _getCache.clear();
    return _run(url, false, (u) => _client.post(u, headers: headers, body: body, encoding: encoding));
  }

  Future<raw.Response> put(Uri url, {Map<String, String>? headers, Object? body, Encoding? encoding}) {
    _getCache.clear();
    return _run(url, false, (u) => _client.put(u, headers: headers, body: body, encoding: encoding));
  }

  Future<raw.Response> delete(Uri url, {Map<String, String>? headers, Object? body, Encoding? encoding}) {
    _getCache.clear();
    return _run(url, false, (u) => _client.delete(u, headers: headers, body: body, encoding: encoding));
  }

  Future<raw.Response> _run(Uri url, bool idempotent, Future<raw.Response> Function(Uri) send) async {
    try {
      return await send(url).timeout(_timeout);
    } catch (e) {
      // A timeout on a write may mean the server already processed it, so writes are not repeated after one.
      if (e is TimeoutException && !idempotent) rethrow;
      final conn = ConnectionManager();
      final next = await conn.select(force: true);
      if (!next.connected || next.baseUrl == null) rethrow;

      var target = url;
      final s = url.toString();
      final i = s.indexOf('/api');
      if (i > 0 && s.substring(0, i + 4) != next.baseUrl) {
        target = Uri.parse(next.baseUrl! + s.substring(i + 4)); // same request, new connection
      } else {
        await Future<void>.delayed(const Duration(milliseconds: 400)); // same host is back (backend restarted)
      }
      return await send(target).timeout(_timeout);
    }
  }
}

final _FailoverHttp _http = _FailoverHttp();

class ApiService {
  static final ApiService _instance = ApiService._internal();
  factory ApiService() => _instance;
  ApiService._internal();

  final ConnectionManager _conn = ConnectionManager();

  /// Backend address currently in use (chosen automatically by the connection manager).
  String get baseUrl => _conn.baseUrl;

  List<String> get candidateUrls => <String>[
        ConnectionManager.usbUrl, // USB cable via adb reverse
        ..._conn.lanUrls, // Wi-Fi addresses learned from the backend
        ConnectionManager.emulatorUrl, // Android emulator / localhost
      ];

  /// Manual host from the "Change" dialog. The connection manager still verifies it before use.
  Future<void> setBaseUrl(String url) async {
    await _conn.setMode('custom', url: url);
  }

  static final GlobalKey<NavigatorState> navigatorKey = GlobalKey<NavigatorState>();

  String? _token;
  Map<String, dynamic>? _currentUser;

  String? get token => _token;
  Map<String, dynamic>? get currentUser => _currentUser;

  bool get isLoggedIn => _token != null && _currentUser != null;
  bool get isSessionValid => isLoggedIn;

  Future<void> init() async {
    await _conn.load();
    _conn.startMonitoring();
    unawaited(_conn.select(force: true));

    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString('auth_token');
    final userJson = prefs.getString('auth_user');
    if (userJson != null) {
      try {
        _currentUser = jsonDecode(userJson);
      } catch (_) {}
    }
  }

  Map<String, String> get _headers {
    return {
      'Content-Type': 'application/json',
      if (!kIsWeb) 'Accept-Encoding': 'gzip',
      if (_token != null) 'Authorization': 'Bearer $_token',
    };
  }

  Future<Map<String, dynamic>> login(String email, String password) async {
    // Use the active/default baseUrl directly so tapping Sign In sends /auth/login immediately
    // without blocking on a full multi-host health probe. _FailoverHttp automatically fails over
    // and retries once if the host is unreachable.
    final activeBaseUrl = _conn.baseUrl;
    if (_conn.info.value.connected && _conn.info.value.db == 'unreachable') {
      return {
        'success': false,
        'message': 'Backend is reachable via ${_conn.info.value.label} ($activeBaseUrl) but its database is not connected.\n'
            'On the PC run npm run db:check in web/backend and fix DATABASE_URL (user/password, Atlas Network Access).',
      };
    }

    try {
      final response = await _http.post(
        Uri.parse('$activeBaseUrl/auth/login'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'username': email, 'password': password}),
      );

      dynamic data;
      try {
        data = jsonDecode(response.body);
      } catch (_) {
        return {'success': false, 'message': 'Backend returned an unexpected response (HTTP ${response.statusCode}).'};
      }
      if (response.statusCode == 200 && data['success'] == true) {
        _token = data['token'];
        _currentUser = data['user'];
        final prefs = await SharedPreferences.getInstance();
        await Future.wait([
          prefs.setString('auth_token', _token!),
          prefs.setString('auth_user', jsonEncode(_currentUser)),
          prefs.setString('active_base_url', _conn.baseUrl),
        ]);
        return {'success': true, 'user': _currentUser};
      }
      return {'success': false, 'message': data['message'] ?? 'Login failed (HTTP ${response.statusCode})'};
    } catch (e) {
      return {
        'success': false,
        'message': e.toString().contains('TimeoutException')
            ? 'Backend did not answer the login in time (database may be slow). Try again.'
            : 'Login request failed: $e',
      };
    }
  }

  /// Replaces a temporary/default password. Required on first login for accounts
  /// created by the Super Admin (the API blocks everything else until this succeeds).
  Future<Map<String, dynamic>> changePassword(String currentPassword, String newPassword) async {
    try {
      final response = await _http.post(
        Uri.parse('$baseUrl/auth/change-password'),
        headers: _headers,
        body: jsonEncode({'currentPassword': currentPassword, 'newPassword': newPassword}),
      );
      final data = jsonDecode(response.body);
      if (response.statusCode == 200 && data['success'] == true) {
        _currentUser = {...?_currentUser, 'mustChangePassword': false};
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('auth_user', jsonEncode(_currentUser));
        return {'success': true};
      }
      return {'success': false, 'message': data['message'] ?? 'Could not change password'};
    } catch (e) {
      return {'success': false, 'message': e.toString()};
    }
  }

  /// Uploads or removes the logged-in user's profile photo (base64 data URI or null).
  Future<Map<String, dynamic>> updateProfilePhoto(String? avatarUrl) async {
    try {
      final response = await _http.put(
        Uri.parse('$baseUrl/auth/profile-photo'),
        headers: _headers,
        body: jsonEncode({'avatarUrl': avatarUrl}),
      );
      final data = jsonDecode(response.body);
      if (response.statusCode == 200 && data['success'] == true) {
        _currentUser = {...?_currentUser, 'avatarUrl': data['avatarUrl']};
        final prefs = await SharedPreferences.getInstance();
        await prefs.setString('auth_user', jsonEncode(_currentUser));
        return {'success': true, 'avatarUrl': data['avatarUrl'], 'message': data['message']};
      }
      return {'success': false, 'message': data['message'] ?? 'Failed to update profile photo'};
    } catch (e) {
      return {'success': false, 'message': e.toString()};
    }
  }

  /// Returns true only on the user's very first login on this device, then marks it as seen.
  Future<bool> consumeFirstTimeWelcome() async {
    final userId = _currentUser?['id']?.toString();
    if (userId == null || userId.isEmpty) return false;
    final prefs = await SharedPreferences.getInstance();
    final key = 'welcome_seen_$userId';
    final alreadySeen = prefs.getBool(key) ?? false;
    if (!alreadySeen) {
      await prefs.setBool(key, true);
      return true;
    }
    return false;
  }

  Future<void> logout() async {
    _token = null;
    _currentUser = null;
    _cachedRecipients = null;
    _cachedRecipientsAt = null;
    _http.clearCache();
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('auth_token');
    await prefs.remove('auth_user');
    await prefs.remove('login_timestamp');
  }

  Future<Map<String, dynamic>> getMe() async {
    try {
      final response = await _http.get(Uri.parse('$baseUrl/auth/me'), headers: _headers);
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': e.toString()};
    }
  }

  // --- Attendance ---
  Future<Map<String, dynamic>> checkInGPS({
    required String employeeId,
    required String shopId,
    String? shiftId,
    required double latitude,
    required double longitude,
    double? accuracy,
  }) async {
    try {
      final response = await _http.post(
        Uri.parse('$baseUrl/attendance/check-in'),
        headers: _headers,
        body: jsonEncode({
          'employeeId': employeeId,
          'shopId': shopId,
          if (shiftId != null) 'shiftId': shiftId,
          'latitude': latitude,
          'longitude': longitude,
          'accuracy': accuracy ?? 5.0,
        }),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Network error during GPS check-in: $e'};
    }
  }

  Future<Map<String, dynamic>> checkOutGPS({
    required String employeeId,
    String? shopId,
    required double latitude,
    required double longitude,
    double? accuracy,
  }) async {
    try {
      final response = await _http.post(
        Uri.parse('$baseUrl/attendance/check-out'),
        headers: _headers,
        body: jsonEncode({
          'employeeId': employeeId,
          if (shopId != null) 'shopId': shopId,
          'latitude': latitude,
          'longitude': longitude,
          'accuracy': accuracy ?? 5.0,
        }),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Network error during GPS check-out: $e'};
    }
  }

  Future<Map<String, dynamic>> toggleAttendancePause({
    required String type,
    String? employeeId,
    String? shopId,
  }) async {
    try {
      final response = await _http.post(
        Uri.parse('$baseUrl/attendance/pause/toggle'),
        headers: _headers,
        body: jsonEncode({
          'type': type,
          if (employeeId != null) 'employeeId': employeeId,
          if (shopId != null) 'shopId': shopId,
        }),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Network error toggling pause: $e'};
    }
  }

  /// Supervisor: Submit shop completion work report to Manager and pause duty to move to next shop.
  Future<Map<String, dynamic>> supervisorPauseWithReport({
    required String shopId,
    required String report,
    String? employeeId,
  }) async {
    try {
      final response = await _http.post(
        Uri.parse('$baseUrl/attendance/pause/report'),
        headers: _headers,
        body: jsonEncode({
          'shopId': shopId,
          'report': report,
          if (employeeId != null) 'employeeId': employeeId,
        }),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Network error submitting report: $e'};
    }
  }

  /// Supervisor: Unpause / Start duty at the selected assigned shop after GPS geofence verification.
  Future<Map<String, dynamic>> supervisorUnpauseAtShop({
    required String shopId,
    required double latitude,
    required double longitude,
    String? employeeId,
  }) async {
    try {
      final response = await _http.post(
        Uri.parse('$baseUrl/attendance/pause/unpause-shop'),
        headers: _headers,
        body: jsonEncode({
          'shopId': shopId,
          'latitude': latitude,
          'longitude': longitude,
          if (employeeId != null) 'employeeId': employeeId,
        }),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Network error resuming at shop: $e'};
    }
  }

  Future<List<dynamic>> getAttendanceHistory(String employeeId) async {
    try {
      final response = await _http.get(
        Uri.parse('$baseUrl/attendance?employeeId=$employeeId'),
        headers: _headers,
      );
      final data = jsonDecode(response.body);
      if (data['success'] == true) {
        return data['attendances'] ?? [];
      }
    } catch (_) {}
    return [];
  }

  /// Request Admin approval to Re-Check-In after accidental Check-Out during duty hours
  Future<Map<String, dynamic>> requestCheckInApproval({
    String? attendanceId,
    String? employeeId,
    required String reason,
    String requestType = 'LATE_CHECKIN',
  }) async {
    try {
      final response = await _http.post(
        Uri.parse('$baseUrl/attendance/checkin-approval/request'),
        headers: _headers,
        body: jsonEncode({
          if (attendanceId != null) 'attendanceId': attendanceId,
          if (employeeId != null) 'employeeId': employeeId,
          'reason': reason,
          'requestType': requestType,
        }),
      );
      try {
        return jsonDecode(response.body);
      } catch (_) {
        if (response.statusCode == 404) {
          return {
            'success': false,
            'message': 'Check-In approval endpoint is not deployed on the server yet (HTTP 404). Please push/deploy the latest backend.',
          };
        }
        return {
          'success': false,
          'message': 'Unexpected server response (HTTP ${response.statusCode}). Please try again.',
        };
      }
    } catch (e) {
      return {'success': false, 'message': 'Failed to submit Check-In approval request: $e'};
    }
  }

  /// Fetch current user's Check-In Approval requests
  Future<List<dynamic>> getMyCheckInApprovalRequests() async {
    try {
      final response = await _http.get(
        Uri.parse('$baseUrl/attendance/checkin-approval?mine=true'),
        headers: _headers,
      );
      final data = jsonDecode(response.body);
      if (data['success'] == true) {
        return data['requests'] ?? [];
      }
    } catch (_) {}
    return [];
  }

  /// Lists all Check-In / Late Check-In approval requests for HR, Manager, and Supervisor review.
  Future<List<dynamic>> getCheckInApprovalRequests({String? status}) async {
    try {
      String url = '$baseUrl/attendance/checkin-approval';
      if (status != null && status.isNotEmpty) url += '?status=$status';
      final response = await _http.get(Uri.parse(url), headers: _headers);
      final data = jsonDecode(response.body);
      if (data['success'] == true) {
        return data['requests'] ?? [];
      }
    } catch (_) {}
    return [];
  }

  Future<Map<String, dynamic>> approveCheckInApproval(String requestId, {String? remarks}) async {
    try {
      final response = await _http.put(
        Uri.parse('$baseUrl/attendance/checkin-approval/$requestId/approve'),
        headers: _headers,
        body: jsonEncode({if (remarks != null && remarks.isNotEmpty) 'remarks': remarks}),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Failed to approve request: $e'};
    }
  }

  Future<Map<String, dynamic>> rejectCheckInApproval(String requestId, {String? remarks}) async {
    try {
      final response = await _http.put(
        Uri.parse('$baseUrl/attendance/checkin-approval/$requestId/reject'),
        headers: _headers,
        body: jsonEncode({if (remarks != null && remarks.isNotEmpty) 'remarks': remarks}),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Failed to reject request: $e'};
    }
  }

  /// Fetches role-scoped Late Arrival attendance logs from `/api/attendance/late-logs`.
  Future<List<dynamic>> getLateAttendanceLogs({String? date}) async {
    try {
      String url = '$baseUrl/attendance/late-logs';
      if (date != null && date.isNotEmpty) url += '?date=$date';
      final response = await _http.get(Uri.parse(url), headers: _headers);
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        if (data['success'] == true) {
          return data['attendances'] ?? [];
        }
      }
    } catch (_) {}
    return [];
  }

  /// Fetches role-scoped Break & Lunch attendance logs from `/api/attendance/pause-logs`.
  Future<List<dynamic>> getPauseAttendanceLogs({String? date}) async {
    try {
      String url = '$baseUrl/attendance/pause-logs';
      if (date != null && date.isNotEmpty) url += '?date=$date';
      final response = await _http.get(Uri.parse(url), headers: _headers);
      if (response.statusCode == 200) {
        final data = jsonDecode(response.body);
        if (data['success'] == true) {
          return data['attendances'] ?? [];
        }
      }
    } catch (_) {}
    return [];
  }

  // --- Leaves ---
  Future<Map<String, dynamic>> applyLeave({
    required String employeeId,
    required String leaveTypeId,
    required String startDate,
    required String endDate,
    required String reason,
  }) async {
    try {
      final response = await _http.post(
        Uri.parse('$baseUrl/leaves/apply'),
        headers: _headers,
        body: jsonEncode({
          'employeeId': employeeId,
          'leaveTypeId': leaveTypeId,
          'startDate': startDate,
          'endDate': endDate,
          'reason': reason,
        }),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': e.toString()};
    }
  }

  Future<List<dynamic>> getLeaveTypes() async {
    try {
      final response = await _http.get(
        Uri.parse('$baseUrl/leaves/types'),
        headers: _headers,
      );
      final data = jsonDecode(response.body);
      if (data['success'] == true) {
        return data['leaveTypes'] ?? [];
      }
    } catch (_) {}
    return [];
  }

  Future<List<dynamic>> getLeaveBalances(String employeeId) async {
    try {
      final response = await _http.get(
        Uri.parse('$baseUrl/leaves/balances?employeeId=$employeeId'),
        headers: _headers,
      );
      final data = jsonDecode(response.body);
      if (data['success'] == true) {
        return data['balances'] ?? [];
      }
    } catch (_) {}
    return [];
  }

  Future<List<dynamic>> getLeaveRequests({String? employeeId, String? status}) async {
    try {
      String url = '$baseUrl/leaves/requests';
      final params = <String>[];
      if (employeeId != null) params.add('employeeId=$employeeId');
      if (status != null) params.add('status=$status');
      if (params.isNotEmpty) url += '?${params.join('&')}';

      final response = await _http.get(Uri.parse(url), headers: _headers);
      final data = jsonDecode(response.body);
      if (data['success'] == true) {
        return data['leaveRequests'] ?? [];
      }
    } catch (_) {}
    return [];
  }

  Future<Map<String, dynamic>> approveLeave(String requestId, {String? tempEmployeeId, String? remarks}) async {
    try {
      final response = await _http.post(
        Uri.parse('$baseUrl/leaves/requests/$requestId/approve'),
        headers: _headers,
        body: jsonEncode({
          if (tempEmployeeId != null) 'tempEmployeeId': tempEmployeeId,
          'remarks': remarks ?? 'Approved by supervisor via mobile app',
        }),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': e.toString()};
    }
  }

  Future<Map<String, dynamic>> rejectLeave(String requestId, {String? remarks}) async {
    try {
      final response = await _http.post(
        Uri.parse('$baseUrl/leaves/requests/$requestId/reject'),
        headers: _headers,
        body: jsonEncode({
          'remarks': remarks ?? 'Rejected by supervisor via mobile app',
        }),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': e.toString()};
    }
  }

  // --- Marketing Field Visits ---
  Future<List<dynamic>> getMarketingVisits() async {
    try {
      final response = await _http.get(Uri.parse('$baseUrl/marketing/visits'), headers: _headers);
      final data = jsonDecode(response.body);
      if (data['success'] == true) {
        return data['visits'] ?? [];
      }
    } catch (_) {}
    return [];
  }

  Future<Map<String, dynamic>> checkInMarketingVisit(String visitId, double lat, double lng) async {
    try {
      final response = await _http.post(
        Uri.parse('$baseUrl/marketing/visits/$visitId/check-in'),
        headers: _headers,
        body: jsonEncode({'latitude': lat, 'longitude': lng}),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': e.toString()};
    }
  }

  Future<Map<String, dynamic>> checkOutMarketingVisit(
    String visitId, {
    required double lat,
    required double lng,
    required String remarks,
    String? stockIssues,
    String? competitorNotes,
  }) async {
    try {
      final response = await _http.post(
        Uri.parse('$baseUrl/marketing/visits/$visitId/check-out'),
        headers: _headers,
        body: jsonEncode({
          'latitude': lat,
          'longitude': lng,
          'remarks': remarks,
          'stockIssues': stockIssues,
          'competitorNotes': competitorNotes,
        }),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': e.toString()};
    }
  }

  // --- Notifications ---
  Future<List<dynamic>> getNotifications() async {
    try {
      final response = await _http.get(Uri.parse('$baseUrl/notifications'), headers: _headers);
      final data = jsonDecode(response.body);
      if (data['success'] == true) {
        return data['notifications'] ?? [];
      }
    } catch (_) {}
    return [];
  }

  Future<Map<String, dynamic>> getNotificationData() async {
    try {
      final response = await _http.get(Uri.parse('$baseUrl/notifications'), headers: _headers);
      final data = jsonDecode(response.body);
      if (data['success'] == true) {
        return {
          'unreadCount': data['unreadCount'] ?? 0,
          'notifications': data['notifications'] ?? [],
        };
      }
    } catch (_) {}
    return {'unreadCount': 0, 'notifications': []};
  }

  Future<void> markNotificationAsRead(String id) async {
    try {
      await _http.put(Uri.parse('$baseUrl/notifications/$id/read'), headers: _headers);
    } catch (_) {}
  }

  Future<void> markAllNotificationsAsRead() async {
    try {
      await _http.put(Uri.parse('$baseUrl/notifications/read-all'), headers: _headers);
    } catch (_) {}
  }

  Map<String, dynamic>? _cachedRecipients;
  DateTime? _cachedRecipientsAt;

  /// Clears the short-lived in-memory GET cache (e.g. on manual pull-to-refresh).
  void clearCache() {
    _http.clearCache();
    _cachedRecipients = null;
    _cachedRecipientsAt = null;
  }

  /// Synchronous getter so the Send Message sheet can render instantly with zero lag.
  Map<String, dynamic>? get cachedMessageRecipients => _cachedRecipients;

  /// Lightweight role-scoped messaging directory (with 2-minute in-memory cache).
  Future<Map<String, dynamic>> getMessageRecipients({bool forceRefresh = false}) async {
    final now = DateTime.now();
    if (!forceRefresh &&
        _cachedRecipients != null &&
        _cachedRecipientsAt != null &&
        now.difference(_cachedRecipientsAt!).inSeconds < 120) {
      return _cachedRecipients!;
    }
    if (forceRefresh) {
      _http.clearCache();
    }
    try {
      final response = await _http
          .get(Uri.parse('$baseUrl/notifications/recipients'), headers: _headers)
          .timeout(const Duration(seconds: 10));
      final data = jsonDecode(response.body);
      if (data is Map<String, dynamic> && data['success'] == true) {
        _cachedRecipients = data;
        _cachedRecipientsAt = DateTime.now();
        return data;
      }
    } catch (_) {}
    return _cachedRecipients ?? {'success': false, 'recipients': [], 'shops': [], 'groups': []};
  }

  Future<Map<String, dynamic>> sendNotification({
    required String title,
    required String message,
    required String target,
    String? groupType,
    String? shopId,
    List<String>? userIds,
    String? type,
  }) async {
    try {
      final body = <String, dynamic>{
        'title': title,
        'message': message,
        'target': target,
        if (groupType != null) 'groupType': groupType,
        if (shopId != null) 'shopId': shopId,
        if (userIds != null) 'userIds': userIds,
        if (type != null) 'type': type,
      };
      final response = await _http.post(
        Uri.parse('$baseUrl/notifications/send'),
        headers: _headers,
        body: jsonEncode(body),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Network error: $e'};
    }
  }

  // --- HR & Supervisor Management Controls ---
  Future<List<dynamic>> getEmployees({String? employeeType, String? search}) async {
    try {
      final params = <String>[];
      if (employeeType != null) params.add('employeeType=$employeeType');
      if (search != null) params.add('search=$search');
      String url = '$baseUrl/employees';
      if (params.isNotEmpty) url += '?${params.join('&')}';

      final response = await _http.get(Uri.parse(url), headers: _headers);
      final data = jsonDecode(response.body);
      if (data['success'] == true) {
        return data['employees'] ?? [];
      }
    } catch (_) {}
    return [];
  }

  Future<Map<String, dynamic>?> getEmployeeById(String employeeId) async {
    try {
      final response = await _http.get(
        Uri.parse('$baseUrl/employees/$employeeId'),
        headers: _headers,
      );
      final data = jsonDecode(response.body);
      if (data['success'] == true && data['employee'] is Map) {
        return Map<String, dynamic>.from(data['employee'] as Map);
      }
    } catch (_) {}
    return null;
  }

  Future<List<dynamic>> getShops() async {
    try {
      final response = await _http.get(Uri.parse('$baseUrl/shops'), headers: _headers);
      final data = jsonDecode(response.body);
      if (data['success'] == true) {
        return data['shops'] ?? [];
      }
    } catch (_) {}
    return [];
  }

  Future<Map<String, dynamic>?> getDashboardStats() async {
    try {
      final response = await _http.get(Uri.parse('$baseUrl/dashboard/stats'), headers: _headers);
      final data = jsonDecode(response.body);
      if (data['success'] == true) {
        return data['data'];
      }
    } catch (_) {}
    return null;
  }

  Future<List<dynamic>> getAttendanceLive({String? date}) async {
    try {
      String url = '$baseUrl/attendance';
      if (date != null) url += '?date=$date';
      final response = await _http.get(Uri.parse(url), headers: _headers);
      final data = jsonDecode(response.body);
      if (data['success'] == true) {
        return data['attendances'] ?? [];
      }
    } catch (_) {}
    return [];
  }

  // --- Supervisor Management ---
  Future<List<dynamic>> getSupervisors() async {
    try {
      final response = await _http.get(Uri.parse('$baseUrl/supervisors'), headers: _headers);
      final data = jsonDecode(response.body);
      if (data['success'] == true) {
        return data['supervisors'] ?? [];
      }
    } catch (_) {}
    return [];
  }

  Future<Map<String, dynamic>> createSupervisor({
    required String fullName,
    required String phone,
    String? email,
    String? department,
    String? shopId,
    List<String>? shopIds,
    String? password,
  }) async {
    try {
      final body = <String, dynamic>{
        'fullName': fullName,
        'phone': phone,
        if (email != null && email.isNotEmpty) 'email': email,
        if (department != null) 'department': department,
        if (shopId != null) 'shopId': shopId,
        if (shopIds != null) 'shopIds': shopIds,
        if (password != null && password.isNotEmpty) 'password': password,
      };
      final response = await _http.post(
        Uri.parse('$baseUrl/supervisors'),
        headers: _headers,
        body: jsonEncode(body),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Network error: $e'};
    }
  }

  Future<Map<String, dynamic>> deleteSupervisor(String id) async {
    try {
      final response = await _http.delete(
        Uri.parse('$baseUrl/supervisors/$id'),
        headers: _headers,
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Network error: $e'};
    }
  }

  Future<Map<String, dynamic>> updateSupervisorShops(String supervisorId, List<String> shopIds) async {
    try {
      final response = await _http.put(
        Uri.parse('$baseUrl/supervisors/$supervisorId/shops'),
        headers: _headers,
        body: jsonEncode({'shopIds': shopIds}),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Network error: $e'};
    }
  }

  // --- Manager Management (HR -> Manager) ---
  Future<List<dynamic>> getManagers() async {
    try {
      final response = await _http.get(Uri.parse('$baseUrl/supervisors/managers'), headers: _headers);
      final data = jsonDecode(response.body);
      if (data['success'] == true) {
        return data['managers'] ?? [];
      }
    } catch (_) {}
    return [];
  }

  Future<Map<String, dynamic>> createManager({
    required String fullName,
    required String phone,
    String? email,
    List<String>? shopIds,
    String? password,
  }) async {
    try {
      final body = <String, dynamic>{
        'fullName': fullName,
        'phone': phone,
        if (email != null && email.isNotEmpty) 'email': email,
        if (shopIds != null) 'shopIds': shopIds,
        if (password != null && password.isNotEmpty) 'password': password,
      };
      final response = await _http.post(
        Uri.parse('$baseUrl/supervisors/managers'),
        headers: _headers,
        body: jsonEncode(body),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Network error: $e'};
    }
  }

  Future<Map<String, dynamic>> createEmployee({
    required String fullName,
    required String phone,
    required String email,
    String? employeeType,
    String? designation,
    String? department,
    String? currentShopId,
    String? supervisorId,
    String? address,
    String? password,
  }) async {
    try {
      final body = <String, dynamic>{
        'fullName': fullName,
        'phone': phone,
        'email': email,
        if (employeeType != null) 'employeeType': employeeType,
        if (designation != null) 'designation': designation,
        if (department != null) 'department': department,
        if (currentShopId != null) 'currentShopId': currentShopId,
        if (supervisorId != null) 'supervisorId': supervisorId,
        if (address != null) 'address': address,
        if (password != null && password.isNotEmpty) 'password': password,
      };
      final response = await _http.post(
        Uri.parse('$baseUrl/employees'),
        headers: _headers,
        body: jsonEncode(body),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Network error: $e'};
    }
  }

  Future<Map<String, dynamic>> createShop({
    required String name,
    required double latitude,
    required double longitude,
    String? address,
    String? phone,
    double? geofenceRadius,
    String? supervisorId,
  }) async {
    try {
      final body = <String, dynamic>{
        'name': name,
        'latitude': latitude,
        'longitude': longitude,
        if (address != null) 'address': address,
        if (phone != null) 'phone': phone,
        if (geofenceRadius != null) 'geofenceRadius': geofenceRadius,
        if (supervisorId != null) 'supervisorIds': [supervisorId],
      };
      final response = await _http.post(
        Uri.parse('$baseUrl/shops'),
        headers: _headers,
        body: jsonEncode(body),
      );
      return jsonDecode(response.body);
    } catch (e) {
      return {'success': false, 'message': 'Network error: $e'};
    }
  }
}
