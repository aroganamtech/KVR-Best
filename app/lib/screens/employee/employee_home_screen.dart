import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../constants/theme.dart';
import '../../services/api_service.dart';
import '../../services/location_service.dart';
import '../../services/notification_service.dart';
import '../../widgets/elevated_bottom_nav_bar.dart';
import '../../widgets/geofence_radar_card.dart';
import '../../widgets/kvr_loading_animation.dart';
import '../../widgets/late_log_requests_tab.dart';
import '../../widgets/live_pause_timer.dart';
import '../../widgets/notification_bell.dart';
import '../../widgets/password_reminder_dialog.dart';
import '../../widgets/result_badge.dart';
import '../../widgets/shop_time_card.dart';
import 'leave_screen.dart';
import '../profile_screen.dart';

class EmployeeHomeScreen extends StatefulWidget {
  const EmployeeHomeScreen({super.key});

  @override
  State<EmployeeHomeScreen> createState() => _EmployeeHomeScreenState();
}

class _EmployeeHomeScreenState extends State<EmployeeHomeScreen> {
  int _currentIndex = 0;
  bool _isLoading = true;
  bool _isPunching = false;
  Map<String, dynamic>? _employee;
  Map<String, dynamic>? _assignedShop;
  Map<String, dynamic>? _assignedShift;
  Map<String, dynamic>? _todayAttendance;
  List<dynamic> _history = [];
  double? _currentLat;
  double? _currentLng;
  double? _currentDistance;
  double? _gpsAccuracy;
  bool? _isLocating;
  Timer? _gpsTimer;
  String? _activePauseType; // 'BREAK' | 'LUNCH' | null
  DateTime? _activePauseStart;
  int? _totalBreakMinutes;
  int? _totalLunchMinutes;
  List<Map<String, dynamic>>? _todayPauseLogs;
  int? _historySubTab; // 0 = Attendance, 1 = Break & Lunch, 2 = Late & Requests
  bool? _isDutyMenuOpen;

  static const List<String> _weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  String _greeting() {
    final hour = DateTime.now().hour;
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }

  /// Formats an ISO timestamp in device local time as "h:mm a" (e.g. "7:08 PM").
  String _formatIsoTime(dynamic iso) {
    if (iso == null) return '-';
    try {
      final dt = DateTime.parse(iso.toString()).toLocal();
      return DateFormat('h:mm a').format(dt);
    } catch (_) {
      return '-';
    }
  }

  String _localDateKey(DateTime dt) => DateFormat('yyyy-MM-dd').format(dt);

  int? _parseTimeToMinutes(dynamic raw) {
    final s = (raw ?? '').toString().trim();
    if (s.isEmpty) return null;
    final parts = s.split(':');
    if (parts.length < 2) return null;
    final h = int.tryParse(parts[0]);
    final m = int.tryParse(parts[1].replaceAll(RegExp(r'[^0-9]'), ''));
    if (h == null || m == null) return null;
    return h * 60 + m;
  }

  String _formatMinutes12h(int totalMinutes) {
    final norm = ((totalMinutes % 1440) + 1440) % 1440;
    final h = norm ~/ 60;
    final m = norm % 60;
    final period = h >= 12 ? 'PM' : 'AM';
    final hour12 = h % 12 == 0 ? 12 : h % 12;
    return '$hour12:${m.toString().padLeft(2, '0')} $period';
  }

  /// Resolves today's proper Shop Time and live check-in/out window:
  /// - Check-in opens 30 minutes BEFORE shop opening time and closes at shop closing time.
  /// - Checking in AFTER shop regular opening time is flagged as LATE ARRIVAL.
  /// - Check-out is only allowed during shop hours.
  Map<String, dynamic> _resolveShopTime() {
    final now = DateTime.now();
    final todayKey = _weekDays[now.weekday - 1];
    final nowMin = now.hour * 60 + now.minute;
    final shop = _assignedShop;

    if (shop == null) {
      return {
        'label': 'Shop Time Not Assigned',
        'day': todayKey,
        'status': 'UNASSIGNED',
        'canCheckIn': true,
        'canCheckOut': true,
        'isLate': false,
        'lateByMinutes': 0,
        'statusNote': 'No shop hours configured',
      };
    }

    final workingDaysRaw = shop['workingDays'];
    if (workingDaysRaw is List && workingDaysRaw.isNotEmpty) {
      final workingDays = workingDaysRaw.map((d) => d.toString()).toList();
      if (!workingDays.contains(todayKey)) {
        return {
          'label': 'Shop Closed Today ($todayKey)',
          'day': todayKey,
          'status': 'CLOSED',
          'canCheckIn': false,
          'canCheckOut': false,
          'isLate': false,
          'lateByMinutes': 0,
          'statusNote': 'Shop is closed today ($todayKey). Check-in & check-out unavailable.',
        };
      }
    }

    String? openRaw;
    String? closeRaw;
    final dayTimings = shop['dayTimings'];
    if (dayTimings is Map && dayTimings[todayKey] is Map) {
      final todayTiming = dayTimings[todayKey] as Map;
      openRaw = todayTiming['openingTime']?.toString();
      closeRaw = todayTiming['closingTime']?.toString();
    }
    openRaw = (openRaw != null && openRaw.trim().isNotEmpty)
        ? openRaw
        : shop['openingTime']?.toString();
    closeRaw = (closeRaw != null && closeRaw.trim().isNotEmpty)
        ? closeRaw
        : shop['closingTime']?.toString();

    final openMin = _parseTimeToMinutes(openRaw ?? '09:00') ?? 540;
    final closeMin = _parseTimeToMinutes(closeRaw ?? '18:00') ?? 1080;
    final checkInOpenMin = (openMin - 30).clamp(0, 1439);

    final openLabel = _formatMinutes12h(openMin);
    final closeLabel = _formatMinutes12h(closeMin);
    final checkInOpenLabel = _formatMinutes12h(checkInOpenMin);
    final rangeLabel = '$openLabel – $closeLabel';

    if (nowMin < checkInOpenMin) {
      return {
        'label': rangeLabel,
        'openLabel': openLabel,
        'closeLabel': closeLabel,
        'checkInOpenLabel': checkInOpenLabel,
        'day': todayKey,
        'status': 'TOO_EARLY',
        'canCheckIn': false,
        'canCheckOut': false,
        'isLate': false,
        'lateByMinutes': 0,
        'statusNote': 'Check-in opens at $checkInOpenLabel (30 mins before shop opening)',
      };
    }

    if (nowMin > closeMin) {
      return {
        'label': rangeLabel,
        'openLabel': openLabel,
        'closeLabel': closeLabel,
        'checkInOpenLabel': checkInOpenLabel,
        'day': todayKey,
        'status': 'ENDED',
        'canCheckIn': false,
        'canCheckOut': false,
        'isLate': false,
        'lateByMinutes': 0,
        'statusNote': 'Shop hours ($rangeLabel) have ended for today',
      };
    }

    if (nowMin > openMin) {
      final lateBy = nowMin - openMin;
      return {
        'label': rangeLabel,
        'openLabel': openLabel,
        'closeLabel': closeLabel,
        'checkInOpenLabel': checkInOpenLabel,
        'day': todayKey,
        'status': 'LATE',
        'canCheckIn': true,
        'canCheckOut': true,
        'isLate': true,
        'lateByMinutes': lateBy,
        'statusNote': 'After $openLabel · Check-in will be marked Late Arrival (${lateBy}m late)',
      };
    }

    return {
      'label': rangeLabel,
      'openLabel': openLabel,
      'closeLabel': closeLabel,
      'checkInOpenLabel': checkInOpenLabel,
      'day': todayKey,
      'status': 'ON_TIME',
      'canCheckIn': true,
      'canCheckOut': true,
      'isLate': false,
      'lateByMinutes': 0,
      'statusNote': 'On-Time Check-In Window ($checkInOpenLabel – $openLabel)',
    };
  }

  @override
  void initState() {
    super.initState();
    // Seed immediately from cached login user so the geofence card renders without waiting
    final cachedEmp = ApiService().currentUser?['employee'];
    if (cachedEmp is Map) {
      _employee = Map<String, dynamic>.from(cachedEmp);
      _assignedShop = _employee!['assignedShop'];
      _assignedShift = _employee!['assignedShift'];
    }
    _loadDashboard();
    _gpsTimer = Timer.periodic(const Duration(seconds: 15), (_) {
      if (mounted && _currentIndex == 0 && !(_isLocating ?? false)) {
        _refreshLiveLocation(silent: true);
      }
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) PasswordReminderHelper.checkAndShowDailyReminder(context);
    });
  }

  @override
  void dispose() {
    _gpsTimer?.cancel();
    super.dispose();
  }

  Future<void> _loadDashboard() async {
    setState(() => _isLoading = true);

    final meRes = await ApiService().getMe();
    if (meRes['success'] == true) {
      final user = meRes['user'];
      _employee = user['employee'];
      if (_employee != null) {
        _assignedShop = _employee!['assignedShop'];
        _assignedShift = _employee!['assignedShift'];

        // Load attendance history
        final hist = await ApiService().getAttendanceHistory(_employee!['id']);
        _history = hist;

        // Check if checked in today (compare against local date and checkInTime local date)
        _todayAttendance = null;
        final todayStr = _localDateKey(DateTime.now());
        for (var att in hist) {
          final rawDate = att['date']?.toString() ?? '';
          final checkInLocal = att['checkInTime'] != null
              ? _localDateKey(DateTime.parse(att['checkInTime'].toString()).toLocal())
              : '';
          if (checkInLocal == todayStr || rawDate.startsWith(todayStr)) {
            _todayAttendance = att;
            break;
          }
        }
      }
    }

    if (mounted) {
      setState(() => _isLoading = false);
    }
    _loadTodayBreaks();
    _refreshLiveLocation();
  }

  String _breakPrefKey() {
    final empId = _employee?['id']?.toString() ?? 'emp';
    return 'emp_breaks_${empId}_${_localDateKey(DateTime.now())}';
  }

  Future<void> _loadTodayBreaks() async {
    try {
      final att = _todayAttendance;
      if (att != null) {
        final dbActiveType = att['activePauseType']?.toString();
        final dbActiveStart = att['activePauseStart'] != null
            ? DateTime.tryParse(att['activePauseStart'].toString())?.toLocal()
            : null;
        final dbBreakMins = (att['breakMinutes'] as num?)?.toInt() ?? 0;
        final dbLunchMins = (att['lunchMinutes'] as num?)?.toInt() ?? 0;
        final dbLogs = (att['pauseLogs'] as List? ?? [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();

        if (dbActiveType != null || dbBreakMins > 0 || dbLunchMins > 0 || dbLogs.isNotEmpty) {
          if (mounted) {
            setState(() {
              _activePauseType = dbActiveType;
              _activePauseStart = dbActiveStart;
              _totalBreakMinutes = dbBreakMins;
              _totalLunchMinutes = dbLunchMins;
              _todayPauseLogs = dbLogs;
            });
          }
          await _saveTodayBreaks();
          return;
        }
      }

      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_breakPrefKey());
      if (raw == null || raw.isEmpty) {
        if (mounted) {
          setState(() {
            _activePauseType = null;
            _activePauseStart = null;
            _totalBreakMinutes = 0;
            _totalLunchMinutes = 0;
            _todayPauseLogs = [];
          });
        }
        return;
      }
      final map = jsonDecode(raw) as Map<String, dynamic>;
      final localLogs = (map['logs'] as List? ?? [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
      if (mounted) {
        setState(() {
          _activePauseType = map['activeType']?.toString();
          _activePauseStart = map['activeStart'] != null ? DateTime.tryParse(map['activeStart'].toString()) : null;
          _totalBreakMinutes = (map['breakMins'] as num?)?.toInt() ?? 0;
          _totalLunchMinutes = (map['lunchMins'] as num?)?.toInt() ?? 0;
          _todayPauseLogs = localLogs;
        });
      }
    } catch (_) {}
  }

  Future<void> _saveTodayBreaks() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(
        _breakPrefKey(),
        jsonEncode({
          'activeType': _activePauseType,
          'activeStart': _activePauseStart?.toIso8601String(),
          'breakMins': _totalBreakMinutes ?? 0,
          'lunchMins': _totalLunchMinutes ?? 0,
          'logs': _todayPauseLogs ?? [],
        }),
      );
    } catch (_) {}
  }

  Future<void> _togglePause(String type) async {
    final now = DateTime.now();
    int breakMins = _totalBreakMinutes ?? 0;
    int lunchMins = _totalLunchMinutes ?? 0;
    final logs = List<Map<String, dynamic>>.from(_todayPauseLogs ?? const []);
    String msg;

    void closeLocalOpen(String endedType, DateTime start) {
      final secs = now.difference(start).inSeconds.clamp(1, 28800);
      final mins = (secs / 60).round().clamp(1, 480);
      if (endedType == 'BREAK') {
        breakMins += mins;
      } else {
        lunchMins += mins;
      }
      final openIdx = logs.lastIndexWhere((p) => p['endTime'] == null);
      if (openIdx >= 0) {
        logs[openIdx] = {
          ...logs[openIdx],
          'endTime': now.toIso8601String(),
          'durationMinutes': mins,
          'durationSeconds': secs,
        };
      } else {
        logs.add({
          'type': endedType,
          'startTime': start.toIso8601String(),
          'endTime': now.toIso8601String(),
          'durationMinutes': mins,
          'durationSeconds': secs,
        });
      }
    }

    if (_activePauseType == type) {
      // Resume from current Break / Lunch
      final start = _activePauseStart ?? now;
      final secs = now.difference(start).inSeconds.clamp(1, 28800);
      final elapsed = (secs / 60).round().clamp(1, 480);
      closeLocalOpen(type, start);
      final durText = secs < 60 ? '${secs}s' : '${elapsed}m';
      if (type == 'BREAK') {
        msg = 'Break ended ($durText) · Back on duty!';
      } else {
        msg = 'Lunch ended ($durText) · Back on duty!';
      }
      setState(() {
        _activePauseType = null;
        _activePauseStart = null;
        _totalBreakMinutes = breakMins;
        _totalLunchMinutes = lunchMins;
        _todayPauseLogs = logs;
        if (_todayAttendance != null) {
          _todayAttendance = {
            ..._todayAttendance!,
            'activePauseType': null,
            'activePauseStart': null,
            'breakMinutes': breakMins,
            'lunchMinutes': lunchMins,
            'pauseLogs': logs,
          };
          final idx = _history.indexWhere((h) => h['id'] == _todayAttendance!['id']);
          if (idx >= 0) {
            _history[idx] = {...?_history[idx] as Map?, ..._todayAttendance!};
          }
        }
      });
    } else {
      // Close any other active pause first
      if (_activePauseType != null && _activePauseStart != null) {
        closeLocalOpen(_activePauseType!, _activePauseStart!);
      }
      logs.add({
        'type': type,
        'startTime': now.toIso8601String(),
        'endTime': null,
        'durationMinutes': 0,
        'durationSeconds': 0,
      });
      setState(() {
        _activePauseType = type;
        _activePauseStart = now;
        _totalBreakMinutes = breakMins;
        _totalLunchMinutes = lunchMins;
        _todayPauseLogs = logs;
        if (_todayAttendance != null) {
          _todayAttendance = {
            ..._todayAttendance!,
            'activePauseType': type,
            'activePauseStart': now.toIso8601String(),
            'breakMinutes': breakMins,
            'lunchMinutes': lunchMins,
            'pauseLogs': logs,
          };
          final idx = _history.indexWhere((h) => h['id'] == _todayAttendance!['id']);
          if (idx >= 0) {
            _history[idx] = {...?_history[idx] as Map?, ..._todayAttendance!};
          }
        }
      });
      final label = type == 'BREAK' ? 'Break' : 'Lunch';
      msg = '$label started at ${DateFormat('h:mm a').format(now)}';
    }

    await _saveTodayBreaks();
    // Persist Break/Lunch log to Attendance database
    ApiService()
        .toggleAttendancePause(
          type: type,
          employeeId: _employee?['id']?.toString(),
        )
        .then((res) {
      if (res['success'] == true && res['attendance'] is Map && mounted) {
        final updatedAtt = Map<String, dynamic>.from(res['attendance'] as Map);
        final dbLogs = (updatedAtt['pauseLogs'] as List? ?? [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
        setState(() {
          _todayAttendance = updatedAtt;
          _totalBreakMinutes = (updatedAtt['breakMinutes'] as num?)?.toInt() ?? _totalBreakMinutes;
          _totalLunchMinutes = (updatedAtt['lunchMinutes'] as num?)?.toInt() ?? _totalLunchMinutes;
          if (dbLogs.isNotEmpty) {
            _todayPauseLogs = dbLogs;
          }
          final idx = _history.indexWhere((h) => h['id'] == updatedAtt['id']);
          if (idx >= 0) {
            _history[idx] = {...?_history[idx] as Map?, ...updatedAtt};
          }
        });
        _saveTodayBreaks();
      }
    });

    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        backgroundColor: type == 'BREAK' ? const Color(0xFFD97706) : const Color(0xFF0284C7),
      ),
    );
  }

  void _toggleDutyMenu() {
    setState(() {
      _isDutyMenuOpen = !(_isDutyMenuOpen ?? false);
    });
  }

  void _closeDutyMenu() {
    if (_isDutyMenuOpen == true) {
      setState(() => _isDutyMenuOpen = false);
    }
  }

  Widget _buildFloatingDutyIconsFan() {
    final isOnBreak = _activePauseType == 'BREAK';
    final isOnLunch = _activePauseType == 'LUNCH';

    return Positioned(
      left: 0,
      right: 0,
      bottom: 32,
      child: Center(
        child: TweenAnimationBuilder<double>(
          tween: Tween<double>(begin: 0.0, end: 1.0),
          duration: const Duration(milliseconds: 240),
          curve: Curves.easeOutBack,
          builder: (context, t, _) {
            final opacity = t.clamp(0.0, 1.0);
            return Opacity(
              opacity: opacity,
              child: Transform.translate(
                offset: Offset(0, (1 - t) * 26),
                child: Transform.scale(
                  scale: 0.72 + (0.28 * t),
                  alignment: Alignment.bottomCenter,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      // Left: Break
                      Padding(
                        padding: const EdgeInsets.only(bottom: 0),
                        child: _floatingDutyIconBtn(
                          icon: Icons.coffee_rounded,
                          label: isOnBreak ? 'End Break' : 'Break',
                          liveStartTime: isOnBreak ? _activePauseStart : null,
                          color: const Color(0xFFD97706),
                          isActive: isOnBreak,
                          onTap: () {
                            _closeDutyMenu();
                            _togglePause('BREAK');
                          },
                        ),
                      ),
                      const SizedBox(width: 22),
                      // Center-top: Lunch (slightly higher to form a sleek arc above the center button)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 18),
                        child: _floatingDutyIconBtn(
                          icon: Icons.restaurant_rounded,
                          label: isOnLunch ? 'End Lunch' : 'Lunch',
                          liveStartTime: isOnLunch ? _activePauseStart : null,
                          color: const Color(0xFF0284C7),
                          isActive: isOnLunch,
                          onTap: () {
                            _closeDutyMenu();
                            _togglePause('LUNCH');
                          },
                        ),
                      ),
                      const SizedBox(width: 22),
                      // Right: Check Out
                      Padding(
                        padding: const EdgeInsets.only(bottom: 0),
                        child: _floatingDutyIconBtn(
                          icon: Icons.logout_rounded,
                          label: 'Check Out',
                          color: AppTheme.error,
                          isActive: false,
                          onTap: () async {
                            _closeDutyMenu();
                            if (_activePauseType != null) {
                              await _togglePause(_activePauseType!);
                            }
                            await _handleCheckOut();
                          },
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }

  Widget _floatingDutyIconBtn({
    required IconData icon,
    required String label,
    DateTime? liveStartTime,
    required Color color,
    required bool isActive,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 52,
            height: 52,
            decoration: BoxDecoration(
              color: color,
              shape: BoxShape.circle,
              border: Border.all(
                color: isActive ? const Color(0xFF0F172A) : Colors.white,
                width: isActive ? 2.8 : 2.5,
              ),
              boxShadow: [
                BoxShadow(
                  color: color.withOpacity(0.40),
                  blurRadius: 12,
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: Icon(icon, color: Colors.white, size: 24),
          ),
          const SizedBox(height: 5),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: color.withOpacity(0.35)),
              boxShadow: [
                BoxShadow(
                  color: const Color(0xFF0F172A).withOpacity(0.10),
                  blurRadius: 6,
                  offset: const Offset(0, 2),
                ),
              ],
            ),
            child: liveStartTime != null
                ? Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        '$label · ',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w800,
                          color: color,
                        ),
                      ),
                      LivePauseTimerText(
                        startTime: liveStartTime,
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w900,
                          color: color,
                        ),
                      ),
                    ],
                  )
                : Text(
                    label,
                    style: TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                      color: color,
                    ),
                  ),
          ),
        ],
      ),
    );
  }

  Future<void> _refreshLiveLocation({bool silent = false}) async {
    if (_assignedShop == null) return;
    if (!silent && mounted) setState(() => _isLocating = true);
    final pos = await LocationService().getCurrentPosition();
    if (!mounted) return;
    if (pos != null) {
      final shopLat = (_assignedShop!['latitude'] as num?)?.toDouble();
      final shopLng = (_assignedShop!['longitude'] as num?)?.toDouble();
      final dist = (shopLat != null && shopLng != null)
          ? LocationService().calculateDistance(pos.latitude, pos.longitude, shopLat, shopLng)
          : null;
      setState(() {
        _currentLat = pos.latitude;
        _currentLng = pos.longitude;
        _currentDistance = dist;
        _gpsAccuracy = pos.accuracy;
        _isLocating = false;
      });
    } else if (!silent) {
      setState(() {
        _isLocating = false;
      });
    }
  }

  /// GPS CHECK-IN WORKFLOW:
  /// 1. Get current GPS coordinates & accuracy
  /// 2. If physical GPS disabled/denied or testing on emulator, use shop coordinates with small offset
  /// 3. Call backend API with coordinates
  /// 4. If inside geofence: Display "CHECK-IN ACCEPTED"
  /// 5. If outside geofence: Display "INVALID LOCATION"
  Future<void> _handleCheckIn() async {
    if (_assignedShop == null || _employee == null) return;

    // Enforce shop fixed check-in window (30 mins before opening up to closing time)
    final shopWindow = _resolveShopTime();
    if (shopWindow['canCheckIn'] != true) {
      _showErrorDialog(
        shopWindow['statusNote']?.toString() ?? 'Check-in is only allowed during shop hours.',
        title: 'OUTSIDE SHOP HOURS',
      );
      return;
    }

    setState(() => _isPunching = true);

    // Strictly read live device GPS (never spoof shop coordinates when GPS is off)
    final position = await LocationService().getCurrentPosition();
    if (!mounted) return;

    if (position == null) {
      setState(() => _isPunching = false);
      _showErrorDialog(
        'Unable to read your GPS location. Please enable Location Services and grant permission to verify you are inside the shop geofence.',
        title: 'LOCATION REQUIRED',
      );
      return;
    }

    final shopLat = (_assignedShop!['latitude'] as num).toDouble();
    final shopLng = (_assignedShop!['longitude'] as num).toDouble();
    final fenceRadius = (_assignedShop!['geofenceRadius'] as num?)?.toDouble() ?? 100.0;
    final liveDistance = LocationService().calculateDistance(
      position.latitude,
      position.longitude,
      shopLat,
      shopLng,
    );

    setState(() {
      _currentLat = position.latitude;
      _currentLng = position.longitude;
      _currentDistance = liveDistance;
      _gpsAccuracy = position.accuracy;
    });

    if (liveDistance > fenceRadius) {
      setState(() => _isPunching = false);
      _showErrorDialog(
        'You are ${liveDistance.round()}m away from ${_assignedShop!['name']} (allowed geofence radius: ${fenceRadius.round()}m). Please move inside the shop geofence to check in.',
        title: 'OUTSIDE GEOFENCE',
      );
      return;
    }

    final double lat = position.latitude;
    final double lng = position.longitude;
    final double accuracy = position.accuracy;

    final res = await ApiService().checkInGPS(
      employeeId: _employee!['id'],
      shopId: _assignedShop!['id'],
      shiftId: _assignedShift?['id'],
      latitude: lat,
      longitude: lng,
      accuracy: accuracy,
    );

    setState(() => _isPunching = false);

    if (!mounted) return;

    if (res['success'] == true) {
      final name = _employee?['fullName']?.toString() ?? 'Employee';
      final shop = _assignedShop?['name']?.toString() ?? 'Assigned Shop';
      NotificationService().showCheckInNotification(name: name, shopName: shop);

      final isLateArrival = res['isLateArrival'] == true ||
          res['attendance']?['isLateArrival'] == true ||
          res['attendance']?['status'] == 'LATE' ||
          shopWindow['isLate'] == true;
      final lateBy = (res['lateByMinutes'] as num?)?.toInt() ??
          (shopWindow['lateByMinutes'] as int? ?? 0);

      _showSuccessDialog(
        title: isLateArrival ? 'CHECK-IN ACCEPTED · LATE ARRIVAL' : 'CHECK-IN ACCEPTED',
        shopName: _assignedShop!['name'],
        accuracy: '${accuracy.round()} m',
        distance: '${liveDistance.round()} m',
        time: DateFormat('h:mm a').format(DateTime.now()),
        isLateArrival: isLateArrival,
        lateByMinutes: lateBy,
        shopOpenLabel: shopWindow['openLabel']?.toString(),
      );
      _loadDashboard();
    } else {
      final code = res['code']?.toString() ?? '';
      final isTimeError = code == 'TOO_EARLY' || code == 'SHOP_HOURS_ENDED' || code == 'SHOP_CLOSED';
      _showErrorDialog(
        res['message'] ?? 'Check-in failed',
        title: isTimeError ? 'OUTSIDE SHOP HOURS' : 'OUTSIDE GEOFENCE',
      );
    }
  }

  /// GPS CHECK-OUT WORKFLOW
  Future<void> _handleCheckOut() async {
    if (_employee == null) return;

    // Enforce shop fixed time window for check-out
    final shopWindow = _resolveShopTime();
    if (shopWindow['canCheckOut'] != true) {
      _showErrorDialog(
        'Check-out is only allowed during shop hours (${shopWindow['label'] ?? 'Assigned Shop Hours'}).',
        title: 'OUTSIDE SHOP HOURS',
      );
      return;
    }

    setState(() => _isPunching = true);

    final position = await LocationService().getCurrentPosition();
    double lat = position?.latitude ?? (_assignedShop?['latitude'] as num?)?.toDouble() ?? 12.9716;
    double lng = position?.longitude ?? (_assignedShop?['longitude'] as num?)?.toDouble() ?? 80.2435;

    final res = await ApiService().checkOutGPS(
      employeeId: _employee!['id'],
      latitude: lat,
      longitude: lng,
      accuracy: position?.accuracy ?? 8.0,
    );

    setState(() => _isPunching = false);

    if (!mounted) return;

    if (res['success'] == true) {
      final hours = res['details']?['workingHours'] ?? '8h 5m';
      final name = _employee?['fullName']?.toString() ?? 'Employee';
      final shop = _assignedShop?['name']?.toString() ?? 'Assigned Shop';
      NotificationService().showCheckOutNotification(name: name, shopName: shop, duration: hours.toString());

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('CHECK-OUT RECORDED · Working Hours: $hours'),
          backgroundColor: AppTheme.primary,
        ),
      );
      _loadDashboard();
    } else {
      final code = res['code']?.toString() ?? '';
      final isTimeError = code == 'OUTSIDE_SHOP_HOURS' || code == 'SHOP_CLOSED';
      _showErrorDialog(
        res['message'] ?? 'Check-out failed',
        title: isTimeError ? 'OUTSIDE SHOP HOURS' : 'CHECK-OUT FAILED',
      );
    }
  }

  void _showSuccessDialog({
    required String title,
    required String shopName,
    required String accuracy,
    required String distance,
    required String time,
    bool isLateArrival = false,
    int lateByMinutes = 0,
    String? shopOpenLabel,
  }) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        contentPadding: const EdgeInsets.all(24),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const ResultBadge(isSuccess: true),
            const SizedBox(height: 16),
            Text(
              title,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.w900,
                color: isLateArrival ? const Color(0xFFB45309) : AppTheme.primaryDark,
                letterSpacing: 0.4,
              ),
            ),
            if (isLateArrival) ...[
              const SizedBox(height: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: const Color(0xFFFEF3C7),
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: const Color(0xFFFCD34D)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.access_time_filled_rounded, size: 14, color: Color(0xFFB45309)),
                    const SizedBox(width: 6),
                    Text(
                      lateByMinutes > 0
                          ? 'LATE ARRIVAL · ${lateByMinutes}m after ${shopOpenLabel ?? "shop opening"}'
                          : 'LATE ARRIVAL',
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF92400E),
                      ),
                    ),
                  ],
                ),
              ),
            ],
            const SizedBox(height: 8),
            Text(
              'Verified inside assigned workplace geofence',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 12, color: Colors.grey.shade600),
            ),
            const SizedBox(height: 20),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: Column(
                children: [
                  _dialogRow('Time', time),
                  const Divider(height: 12),
                  _dialogRow('Status', isLateArrival ? 'Late Arrival' : 'On Time'),
                  const Divider(height: 12),
                  _dialogRow('Shop', shopName),
                  const Divider(height: 12),
                  _dialogRow('GPS Accuracy', accuracy),
                  const Divider(height: 12),
                  _dialogRow('Distance to Shop', distance),
                ],
              ),
            ),
            const SizedBox(height: 20),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: () => Navigator.pop(ctx),
                child: const Text('Continue'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _showErrorDialog(String message, {String title = 'INVALID LOCATION'}) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        contentPadding: const EdgeInsets.all(24),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const ResultBadge(isSuccess: false),
            const SizedBox(height: 16),
            Text(
              title,
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontSize: 18,
                fontWeight: FontWeight.w900,
                color: AppTheme.error,
              ),
            ),
            const SizedBox(height: 10),
            Text(
              message,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 13, color: AppTheme.textPrimary, height: 1.4),
            ),
            const SizedBox(height: 20),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(backgroundColor: AppTheme.error),
                onPressed: () => Navigator.pop(ctx),
                child: const Text('Understood'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _dialogRow(String label, String value) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: const TextStyle(fontSize: 11, color: Colors.grey)),
        Text(value, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Scaffold(
        body: Center(
          child: KvrLoadingAnimation(message: 'Loading Employee Workspace...'),
        ),
      );
    }

    final isCheckedIn = _todayAttendance != null && _todayAttendance!['checkInTime'] != null;
    final isCheckedOut = _todayAttendance != null && _todayAttendance!['checkOutTime'] != null;
    final fullName = _employee?['fullName'] ?? 'Employee';
    final firstName = fullName.split(' ')[0];

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      drawer: const ProfileDrawer(),
      appBar: AppBar(
        title: Image.asset('assets/logo.png', height: 34, fit: BoxFit.contain),
        actions: [
          Center(
            child: StreamBuilder<DateTime>(
              stream: Stream<DateTime>.periodic(
                const Duration(seconds: 15),
                (_) => DateTime.now(),
              ),
              initialData: DateTime.now(),
              builder: (context, snapshot) {
                final now = snapshot.data ?? DateTime.now();
                return Container(
                  padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF1F5F9),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Text(
                        DateFormat('h:mm a').format(now),
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w900,
                          color: AppTheme.primaryDark,
                          height: 1.1,
                        ),
                      ),
                      Text(
                        DateFormat('dd MMM yyyy').format(now),
                        style: const TextStyle(
                          fontSize: 9.5,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF64748B),
                          height: 1.15,
                        ),
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
          const SizedBox(width: 2),
          const NotificationBell(),
        ],
      ),
      body: Stack(
        fit: StackFit.expand,
        children: [
          AnimatedSwitcher(
            duration: const Duration(milliseconds: 220),
            switchInCurve: Curves.easeOutCubic,
            switchOutCurve: Curves.easeInCubic,
            child: KeyedSubtree(
              key: ValueKey<int>(_currentIndex),
              child: _currentIndex == 1
                  ? const LeaveScreen(showAppBar: false)
                  : _currentIndex == 2
                      ? const ProfileScreen(showAppBar: false)
                      : _currentIndex == 3
                          ? _buildAttendanceHistoryTab()
                          : RefreshIndicator(
        onRefresh: _loadDashboard,
        color: AppTheme.primary,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Greeting Header (dynamic based on local time of day)
              Text(
                '${_greeting()}, $firstName',
                style: const TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w900,
                  color: AppTheme.textPrimary,
                  letterSpacing: -0.5,
                ),
              ),
              const SizedBox(height: 6),

              // LEFT: Shop Hours (Check-In / Check-Out)  |  RIGHT: Today's Check-In / Late Arrival Status
              Builder(
                builder: (_) {
                  final shopWindow = ShopTimeHelper.resolve(_assignedShop);
                  final isClosed = shopWindow.status == 'CLOSED';
                  final todayLate = _todayAttendance != null &&
                      (_todayAttendance!['isLateArrival'] == true || _todayAttendance!['status'] == 'LATE');

                  final Color rightBg = isCheckedIn && !isCheckedOut
                      ? (todayLate ? const Color(0xFFFFFBEB) : const Color(0xFFF0F9FF))
                      : isCheckedOut
                          ? const Color(0xFFECFDF5)
                          : const Color(0xFFF8FAFC);
                  final Color rightBorder = isCheckedIn && !isCheckedOut
                      ? (todayLate ? const Color(0xFFFCD34D) : const Color(0xFFBAE6FD))
                      : isCheckedOut
                          ? const Color(0xFFA7F3D0)
                          : const Color(0xFFE2E8F0);
                  final Color rightAccent = isCheckedIn && !isCheckedOut
                      ? (todayLate ? const Color(0xFFB45309) : AppTheme.primary)
                      : isCheckedOut
                          ? const Color(0xFF047857)
                          : const Color(0xFF64748B);

                  return IntrinsicHeight(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        // LEFT CARD: Shop Hours (Image 1 data)
                        Expanded(
                          child: Container(
                            padding: const EdgeInsets.all(11),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(color: const Color(0xFFE2E8F0)),
                              boxShadow: [
                                BoxShadow(
                                  color: const Color(0xFF0F172A).withOpacity(0.04),
                                  blurRadius: 8,
                                  offset: const Offset(0, 2),
                                ),
                              ],
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Row(
                                  children: [
                                    const Icon(Icons.schedule_rounded, size: 14, color: AppTheme.primary),
                                    const SizedBox(width: 5),
                                    Expanded(
                                      child: Text(
                                        'Shop Hours · ${shopWindow.day}',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w800,
                                          color: Color(0xFF334155),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 8),
                                if (isClosed)
                                  const Text(
                                    'Shop Closed Today',
                                    style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: AppTheme.error),
                                  )
                                else ...[
                                  Row(
                                    children: [
                                      const Icon(Icons.login_rounded, size: 13, color: AppTheme.primary),
                                      const SizedBox(width: 5),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            const Text(
                                              'CHECK-IN',
                                              style: TextStyle(
                                                fontSize: 8.5,
                                                fontWeight: FontWeight.w800,
                                                color: Color(0xFF64748B),
                                              ),
                                            ),
                                            Text(
                                              '${shopWindow.checkInOpenLabel} – ${shopWindow.openLabel}',
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.w900,
                                                color: Color(0xFF0F172A),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 6),
                                  Row(
                                    children: [
                                      const Icon(Icons.logout_rounded, size: 13, color: Color(0xFF334155)),
                                      const SizedBox(width: 5),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            const Text(
                                              'CHECK-OUT',
                                              style: TextStyle(
                                                fontSize: 8.5,
                                                fontWeight: FontWeight.w800,
                                                color: Color(0xFF64748B),
                                              ),
                                            ),
                                            Text(
                                              'Up to ${shopWindow.closeLabel}',
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.w900,
                                                color: Color(0xFF0F172A),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),

                        // RIGHT CARD: Today's Status (Image 2 data)
                        Expanded(
                          child: Container(
                            padding: const EdgeInsets.all(11),
                            decoration: BoxDecoration(
                              color: rightBg,
                              borderRadius: BorderRadius.circular(14),
                              border: Border.all(color: rightBorder),
                              boxShadow: [
                                BoxShadow(
                                  color: const Color(0xFF0F172A).withOpacity(0.04),
                                  blurRadius: 8,
                                  offset: const Offset(0, 2),
                                ),
                              ],
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Row(
                                  children: [
                                    Icon(
                                      isCheckedIn && !isCheckedOut
                                          ? (todayLate ? Icons.access_time_filled_rounded : Icons.verified_rounded)
                                          : isCheckedOut
                                              ? Icons.check_circle_rounded
                                              : Icons.pending_actions_rounded,
                                      size: 14,
                                      color: rightAccent,
                                    ),
                                    const SizedBox(width: 5),
                                    Expanded(
                                      child: Text(
                                        isCheckedIn && !isCheckedOut
                                            ? (todayLate ? 'LATE ARRIVAL' : 'CHECKED IN')
                                            : isCheckedOut
                                                ? 'SHIFT DONE'
                                                : 'TODAY STATUS',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: TextStyle(
                                          fontSize: 10.5,
                                          fontWeight: FontWeight.w900,
                                          color: rightAccent,
                                        ),
                                      ),
                                    ),
                                    if (isCheckedIn && !isCheckedOut && todayLate)
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                                        decoration: BoxDecoration(
                                          color: const Color(0xFFFEF3C7),
                                          borderRadius: BorderRadius.circular(5),
                                          border: Border.all(color: const Color(0xFFF59E0B)),
                                        ),
                                        child: const Text(
                                          'LATE',
                                          style: TextStyle(
                                            fontSize: 8.5,
                                            fontWeight: FontWeight.w900,
                                            color: Color(0xFF92400E),
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  isCheckedIn
                                      ? _formatIsoTime(_todayAttendance!['checkInTime'])
                                      : (shopWindow.status == 'LATE'
                                          ? 'Late Window'
                                          : shopWindow.status == 'ON_TIME'
                                              ? 'Ready'
                                              : 'Not Punched'),
                                  style: TextStyle(
                                    fontSize: 17,
                                    fontWeight: FontWeight.w900,
                                    color: rightAccent,
                                    height: 1.1,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                if (isCheckedIn && !isCheckedOut && _activePauseType != null && _activePauseStart != null)
                                  Row(
                                    children: [
                                      Text(
                                        _activePauseType == 'BREAK' ? 'On Break · ' : 'On Lunch · ',
                                        style: TextStyle(
                                          fontSize: 10.5,
                                          fontWeight: FontWeight.w800,
                                          color: _activePauseType == 'BREAK'
                                              ? const Color(0xFFD97706)
                                              : const Color(0xFF0284C7),
                                        ),
                                      ),
                                      LivePauseTimerText(
                                        startTime: _activePauseStart!,
                                        style: TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w900,
                                          color: _activePauseType == 'BREAK'
                                              ? const Color(0xFFD97706)
                                              : const Color(0xFF0284C7),
                                        ),
                                      ),
                                    ],
                                  )
                                else
                                  Text(
                                    isCheckedIn && !isCheckedOut
                                        ? 'Within ${(_todayAttendance!['checkInDistance'] as num?)?.round() ?? 0}m · Tap center btn'
                                        : isCheckedOut
                                            ? 'Out: ${_formatIsoTime(_todayAttendance!['checkOutTime'])}'
                                            : 'Tap Check In below',
                                    maxLines: 2,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      fontSize: 10,
                                      fontWeight: FontWeight.w600,
                                      color: Color(0xFF475569),
                                      height: 1.25,
                                    ),
                                  ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
              const SizedBox(height: 12),

              // LIVE SHOP LOCATION, GEOFENCE RADIUS & EMPLOYEE LOCATION CARD
              if (_assignedShop != null)
                GeofenceRadarCard(
                  shopName: (_assignedShop!['name'] ?? 'Assigned Shop').toString(),
                  shopAddress: _assignedShop!['address']?.toString(),
                  shopLat: (_assignedShop!['latitude'] as num?)?.toDouble() ?? 0.0,
                  shopLng: (_assignedShop!['longitude'] as num?)?.toDouble() ?? 0.0,
                  geofenceRadiusMeters: (_assignedShop!['geofenceRadius'] as num?)?.toDouble() ?? 100.0,
                  userLat: _currentLat,
                  userLng: _currentLng,
                  distanceMeters: _currentDistance,
                  gpsAccuracyMeters: _gpsAccuracy,
                  isLocating: _isLocating ?? false,
                  onRefreshLocation: _refreshLiveLocation,
                ),
              const SizedBox(height: 18),

              // Recent Attendance Activity
              const Text(
                'Recent Attendance Activity',
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.bold,
                  color: AppTheme.textPrimary,
                ),
              ),
              const SizedBox(height: 10),

              if (_history.isEmpty)
                Container(
                  padding: const EdgeInsets.all(20),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: const Center(
                    child: Text('No past records found', style: TextStyle(color: Colors.grey, fontSize: 12)),
                  ),
                )
              else
                ListView.separated(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  itemCount: _history.take(4).length,
                  separatorBuilder: (_, __) => const SizedBox(height: 8),
                  itemBuilder: (context, idx) {
                    final item = _history[idx];
                    final dateStr = item['date'] != null ? item['date'].toString().split('T')[0] : 'Today';
                    final inTime = _formatIsoTime(item['checkInTime']);
                    final outTime = item['checkOutTime'] != null ? _formatIsoTime(item['checkOutTime']) : 'On Duty';
                    final duration = item['workDurationMinutes'] != null
                        ? '${item['workDurationMinutes'] ~/ 60}h ${item['workDurationMinutes'] % 60}m'
                        : (item['checkOutTime'] == null ? 'Active' : '-');
                    final itemLate = item['isLateArrival'] == true || item['status'] == 'LATE';

                    return Container(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: const Color(0xFFE2E8F0)),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Row(
                            children: [
                              Container(
                                width: 34,
                                height: 34,
                                decoration: BoxDecoration(
                                  color: itemLate ? const Color(0xFFFEF3C7) : const Color(0xFFECFDF5),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Icon(
                                  itemLate ? Icons.access_time_filled_rounded : Icons.check_circle_rounded,
                                  color: itemLate ? const Color(0xFFB45309) : AppTheme.primary,
                                  size: 18,
                                ),
                              ),
                              const SizedBox(width: 10),
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Text(
                                        dateStr,
                                        style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12),
                                      ),
                                      if (itemLate) ...[
                                        const SizedBox(width: 6),
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                                          decoration: BoxDecoration(
                                            color: const Color(0xFFFEF3C7),
                                            borderRadius: BorderRadius.circular(4),
                                            border: Border.all(color: const Color(0xFFFCD34D)),
                                          ),
                                          child: const Text(
                                            'LATE ARRIVAL',
                                            style: TextStyle(
                                              fontSize: 8.5,
                                              fontWeight: FontWeight.w800,
                                              color: Color(0xFF92400E),
                                            ),
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                  Text(
                                    '$inTime – $outTime',
                                    style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
                                  ),
                                ],
                              ),
                            ],
                          ),
                          Text(
                            duration,
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.bold,
                              color: AppTheme.primaryDark,
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                ),
              const SizedBox(height: 80),
            ],
          ),
        ),
      ),
            ),
          ),
          if (!(_isDutyMenuOpen ?? false) &&
              isCheckedIn &&
              !isCheckedOut &&
              _activePauseType != null &&
              _activePauseStart != null)
            Positioned(
              left: 0,
              right: 0,
              bottom: 36,
              child: Center(
                child: LivePauseFloatingPill(
                  pauseType: _activePauseType!,
                  startTime: _activePauseStart!,
                  onEndTap: () => _togglePause(_activePauseType!),
                ),
              ),
            ),
          if ((_isDutyMenuOpen ?? false) && isCheckedIn && !isCheckedOut) ...[
            Positioned.fill(
              child: GestureDetector(
                behavior: HitTestBehavior.translucent,
                onTap: _closeDutyMenu,
                child: const SizedBox.expand(),
              ),
            ),
            _buildFloatingDutyIconsFan(),
          ],
        ],
      ),
      floatingActionButton: _currentIndex == 0 && !(_isDutyMenuOpen ?? false)
          ? FloatingActionButton(
              onPressed: () => LeaveScreen.showApplyLeaveModal(
                context,
                onSubmitted: _loadDashboard,
              ),
              tooltip: 'Apply Leave',
              backgroundColor: AppTheme.primary,
              foregroundColor: Colors.white,
              shape: const CircleBorder(),
              child: const Icon(Icons.event_note_rounded, size: 24),
            )
          : null,
      bottomNavigationBar: ElevatedBottomNavBar(
        currentIndex: _currentIndex,
        onTap: (idx) {
          _closeDutyMenu();
          setState(() => _currentIndex = idx);
        },
        items: const [
          NavBarItemData(
            index: 0,
            icon: Icons.home_outlined,
            activeIcon: Icons.home_rounded,
            label: 'Home',
          ),
          NavBarItemData(
            index: 3,
            icon: Icons.history_outlined,
            activeIcon: Icons.history_rounded,
            label: 'History',
          ),
          NavBarItemData(
            index: 1,
            icon: Icons.calendar_month_outlined,
            activeIcon: Icons.calendar_month_rounded,
            label: 'Leave',
          ),
          NavBarItemData(
            index: 2,
            icon: Icons.analytics_outlined,
            activeIcon: Icons.analytics_rounded,
            label: 'Dashboard',
          ),
        ],
        centerAction: !isCheckedIn
            ? CenterActionData(
                color: AppTheme.success,
                icon: Icons.login_rounded,
                label: 'Check In',
                isLoading: _isPunching,
                onTap: _isPunching ? null : _handleCheckIn,
              )
            : !isCheckedOut
                ? CenterActionData(
                    color: _activePauseType == 'BREAK'
                        ? const Color(0xFFD97706)
                        : _activePauseType == 'LUNCH'
                            ? const Color(0xFF0284C7)
                            : AppTheme.error,
                    icon: (_isDutyMenuOpen ?? false)
                        ? Icons.close_rounded
                        : _activePauseType == 'BREAK'
                            ? Icons.coffee_rounded
                            : _activePauseType == 'LUNCH'
                                ? Icons.restaurant_rounded
                                : Icons.logout_rounded,
                    label: (_isDutyMenuOpen ?? false)
                        ? 'Close'
                        : _activePauseType == 'BREAK'
                            ? 'On Break'
                            : _activePauseType == 'LUNCH'
                                ? 'On Lunch'
                                : 'Check Out',
                    isLoading: _isPunching,
                    onTap: _isPunching ? null : _toggleDutyMenu,
                  )
                : const CenterActionData(
                    color: AppTheme.primary,
                    icon: Icons.verified_rounded,
                    label: 'Done',
                  ),
      ),
    );
  }

  Widget _buildAttendanceHistoryTab() {
    final subTab = _historySubTab ?? 0;
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
          child: Container(
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: const Color(0xFFE2E8F0),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                _historyTabBtn(0, Icons.history_rounded, 'Attendance', subTab),
                _historyTabBtn(1, Icons.coffee_rounded, 'Break & Lunch', subTab),
                _historyTabBtn(2, Icons.schedule_rounded, 'Late & Requests', subTab),
              ],
            ),
          ),
        ),
        Expanded(
          child: subTab == 2
              ? const LateLogAndRequestsTab(roleLabel: 'Employee')
              : subTab == 1
                  ? _buildBreakLunchHistoryTab()
                  : RefreshIndicator(
                  onRefresh: _loadDashboard,
                  color: AppTheme.primary,
                  child: _history.isEmpty
                      ? ListView(
                          physics: const AlwaysScrollableScrollPhysics(),
                          padding: const EdgeInsets.all(24),
                          children: const [
                            SizedBox(height: 80),
                            Icon(Icons.history_rounded, size: 48, color: Color(0xFF94A3B8)),
                            SizedBox(height: 12),
                            Text(
                              'No attendance history yet',
                              textAlign: TextAlign.center,
                              style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: Color(0xFF64748B)),
                            ),
                          ],
                        )
                      : ListView.separated(
                          physics: const AlwaysScrollableScrollPhysics(),
                          padding: const EdgeInsets.fromLTRB(16, 12, 16, 90),
                          itemCount: _history.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 10),
                          itemBuilder: (context, idx) {
                            final item = _history[idx];
                            final dateStr = item['date'] != null ? item['date'].toString().split('T')[0] : 'Today';
                            final inTime = _formatIsoTime(item['checkInTime']);
                            final outTime = item['checkOutTime'] != null ? _formatIsoTime(item['checkOutTime']) : 'On Duty';
                            final duration = item['workDurationMinutes'] != null
                                ? '${item['workDurationMinutes'] ~/ 60}h ${item['workDurationMinutes'] % 60}m'
                                : (item['checkOutTime'] == null ? 'Active' : '-');
                            final itemLate = item['isLateArrival'] == true || item['status'] == 'LATE';
                            final isTodayItem = _todayAttendance != null && item['id'] == _todayAttendance!['id'];
                            final dbBreakMins = (item['breakMinutes'] as num?)?.toInt() ?? 0;
                            final dbLunchMins = (item['lunchMinutes'] as num?)?.toInt() ?? 0;
                            final breakMins = isTodayItem && (_totalBreakMinutes ?? 0) > dbBreakMins
                                ? (_totalBreakMinutes ?? 0)
                                : dbBreakMins;
                            final lunchMins = isTodayItem && (_totalLunchMinutes ?? 0) > dbLunchMins
                                ? (_totalLunchMinutes ?? 0)
                                : dbLunchMins;
                            final dbLogs = (item['pauseLogs'] as List? ?? [])
                                .whereType<Map>()
                                .map((e) => Map<String, dynamic>.from(e))
                                .toList();
                            final rawPauseLogs = dbLogs.isNotEmpty
                                ? dbLogs
                                : (isTodayItem ? (_todayPauseLogs ?? []) : <Map<String, dynamic>>[]);

                            return Container(
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: const Color(0xFFE2E8F0)),
                              ),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Row(
                                        children: [
                                          Container(
                                            width: 36,
                                            height: 36,
                                            decoration: BoxDecoration(
                                              color: itemLate ? const Color(0xFFFEF3C7) : const Color(0xFFECFDF5),
                                              borderRadius: BorderRadius.circular(8),
                                            ),
                                            child: Icon(
                                              itemLate ? Icons.access_time_filled_rounded : Icons.check_circle_rounded,
                                              color: itemLate ? const Color(0xFFB45309) : AppTheme.primary,
                                              size: 18,
                                            ),
                                          ),
                                          const SizedBox(width: 10),
                                          Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Row(
                                                children: [
                                                  Text(
                                                    dateStr,
                                                    style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12.5),
                                                  ),
                                                  if (itemLate) ...[
                                                    const SizedBox(width: 6),
                                                    Container(
                                                      padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                                                      decoration: BoxDecoration(
                                                        color: const Color(0xFFFEF3C7),
                                                        borderRadius: BorderRadius.circular(4),
                                                        border: Border.all(color: const Color(0xFFFCD34D)),
                                                      ),
                                                      child: const Text(
                                                        'LATE ARRIVAL',
                                                        style: TextStyle(
                                                          fontSize: 8.5,
                                                          fontWeight: FontWeight.w800,
                                                          color: Color(0xFF92400E),
                                                        ),
                                                      ),
                                                    ),
                                                  ],
                                                ],
                                              ),
                                              Text(
                                                '$inTime – $outTime',
                                                style: TextStyle(fontSize: 11.5, color: Colors.grey.shade600),
                                              ),
                                            ],
                                          ),
                                        ],
                                      ),
                                      Text(
                                        duration,
                                        style: const TextStyle(
                                          fontSize: 12.5,
                                          fontWeight: FontWeight.bold,
                                          color: AppTheme.primaryDark,
                                        ),
                                      ),
                                    ],
                                  ),
                                  if (breakMins > 0 || lunchMins > 0 || rawPauseLogs.isNotEmpty) ...[
                                    const SizedBox(height: 10),
                                    const Divider(height: 1, color: Color(0xFFF1F5F9)),
                                    const SizedBox(height: 8),
                                    Wrap(
                                      spacing: 8,
                                      runSpacing: 6,
                                      children: [
                                        if (breakMins > 0 || rawPauseLogs.any((p) => p['type'] == 'BREAK'))
                                          Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                            decoration: BoxDecoration(
                                              color: const Color(0xFFFFFBEB),
                                              borderRadius: BorderRadius.circular(8),
                                              border: Border.all(color: const Color(0xFFFDE68A)),
                                            ),
                                            child: Row(
                                              mainAxisSize: MainAxisSize.min,
                                              children: [
                                                const Icon(Icons.coffee_rounded, size: 13, color: Color(0xFFD97706)),
                                                const SizedBox(width: 4),
                                                Text(
                                                  'Break: ${breakMins}m',
                                                  style: const TextStyle(
                                                    fontSize: 11,
                                                    fontWeight: FontWeight.w700,
                                                    color: Color(0xFFB45309),
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                        if (lunchMins > 0 || rawPauseLogs.any((p) => p['type'] == 'LUNCH'))
                                          Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                            decoration: BoxDecoration(
                                              color: const Color(0xFFF0F9FF),
                                              borderRadius: BorderRadius.circular(8),
                                              border: Border.all(color: const Color(0xFFBAE6FD)),
                                            ),
                                            child: Row(
                                              mainAxisSize: MainAxisSize.min,
                                              children: [
                                                const Icon(Icons.restaurant_rounded, size: 13, color: Color(0xFF0284C7)),
                                                const SizedBox(width: 4),
                                                Text(
                                                  'Lunch: ${lunchMins}m',
                                                  style: const TextStyle(
                                                    fontSize: 11,
                                                    fontWeight: FontWeight.w700,
                                                    color: Color(0xFF0369A1),
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                      ],
                                    ),
                                    if (rawPauseLogs.isNotEmpty) ...[
                                      const SizedBox(height: 6),
                                      ...rawPauseLogs.map((log) {
                                        final isBreak = log['type'] == 'BREAK';
                                        final startStr = _formatIsoTime(log['startTime']);
                                        final endStr = log['endTime'] != null ? _formatIsoTime(log['endTime']) : 'Running';
                                        final durSecs = (log['durationSeconds'] as num?)?.toInt();
                                        final durMins = (log['durationMinutes'] as num?)?.toInt() ?? 0;
                                        final durLabel = log['endTime'] == null
                                            ? 'Active'
                                            : (durSecs != null && durSecs < 60)
                                                ? '${durSecs}s'
                                                : '${durMins}m';
                                        return Padding(
                                          padding: const EdgeInsets.only(top: 3),
                                          child: Row(
                                            children: [
                                              Icon(
                                                isBreak ? Icons.coffee_outlined : Icons.restaurant_outlined,
                                                size: 12,
                                                color: isBreak ? const Color(0xFFD97706) : const Color(0xFF0284C7),
                                              ),
                                              const SizedBox(width: 5),
                                              Text(
                                                '${isBreak ? 'Break' : 'Lunch'}: $startStr – $endStr',
                                                style: TextStyle(fontSize: 11, color: Colors.grey.shade700),
                                              ),
                                              const Spacer(),
                                              Text(
                                                durLabel,
                                                style: TextStyle(
                                                  fontSize: 11,
                                                  fontWeight: FontWeight.w700,
                                                  color: isBreak ? const Color(0xFFB45309) : const Color(0xFF0369A1),
                                                ),
                                              ),
                                            ],
                                          ),
                                        );
                                      }),
                                    ],
                                  ],
                                ],
                              ),
                            );
              },
            ),
          ),
        ),
      ],
    );
  }

  Widget _historyTabBtn(int tabIndex, IconData icon, String label, int activeTab) {
    final selected = activeTab == tabIndex;
    return Expanded(
      child: GestureDetector(
        onTap: () => setState(() => _historySubTab = tabIndex),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 4),
          decoration: BoxDecoration(
            color: selected ? Colors.white : Colors.transparent,
            borderRadius: BorderRadius.circular(9),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                icon,
                size: 14,
                color: selected ? AppTheme.primaryDark : Colors.grey.shade600,
              ),
              const SizedBox(width: 4),
              Flexible(
                child: Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: selected ? AppTheme.primaryDark : Colors.grey.shade600,
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildBreakLunchHistoryTab() {
    final entries = <Map<String, dynamic>>[];
    int totalBreakMins = 0;
    int totalLunchMins = 0;
    bool todayIncluded = false;

    for (final raw in _history) {
      if (raw is! Map) continue;
      final item = Map<String, dynamic>.from(raw);
      final isToday = _todayAttendance != null && item['id'] == _todayAttendance!['id'];
      if (isToday) todayIncluded = true;

      final dateStr = item['date'] != null ? item['date'].toString().split('T')[0] : 'Today';
      final dbBreak = (item['breakMinutes'] as num?)?.toInt() ?? 0;
      final dbLunch = (item['lunchMinutes'] as num?)?.toInt() ?? 0;
      totalBreakMins += isToday && (_totalBreakMinutes ?? 0) > dbBreak ? (_totalBreakMinutes ?? 0) : dbBreak;
      totalLunchMins += isToday && (_totalLunchMinutes ?? 0) > dbLunch ? (_totalLunchMinutes ?? 0) : dbLunch;

      final dbLogs = (item['pauseLogs'] as List? ?? [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
      final logs = dbLogs.isNotEmpty
          ? dbLogs
          : (isToday ? (_todayPauseLogs ?? []) : <Map<String, dynamic>>[]);

      for (final log in logs.reversed) {
        entries.add({...log, 'dateLabel': dateStr});
      }
    }

    if (!todayIncluded && (_todayPauseLogs?.isNotEmpty ?? false)) {
      totalBreakMins += _totalBreakMinutes ?? 0;
      totalLunchMins += _totalLunchMinutes ?? 0;
      final todayLabel = _localDateKey(DateTime.now());
      for (final log in _todayPauseLogs!.reversed) {
        entries.add({...log, 'dateLabel': todayLabel});
      }
    }

    return RefreshIndicator(
      onRefresh: _loadDashboard,
      color: AppTheme.primary,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 90),
        children: [
          Row(
            children: [
              Expanded(
                child: Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFFBEB),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: const Color(0xFFFDE68A)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Row(
                        children: [
                          Icon(Icons.coffee_rounded, size: 16, color: Color(0xFFD97706)),
                          SizedBox(width: 6),
                          Text(
                            'Total Break Time',
                            style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF92400E)),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        '${totalBreakMins ~/ 60}h ${totalBreakMins % 60}m',
                        style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: Color(0xFFB45309)),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF0F9FF),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: const Color(0xFFBAE6FD)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Row(
                        children: [
                          Icon(Icons.restaurant_rounded, size: 16, color: Color(0xFF0284C7)),
                          SizedBox(width: 6),
                          Text(
                            'Total Lunch Time',
                            style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF075985)),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        '${totalLunchMins ~/ 60}h ${totalLunchMins % 60}m',
                        style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: Color(0xFF0369A1)),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          if (entries.isEmpty)
            Container(
              padding: const EdgeInsets.symmetric(vertical: 48, horizontal: 20),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: const Column(
                children: [
                  Icon(Icons.coffee_outlined, size: 42, color: Color(0xFF94A3B8)),
                  SizedBox(height: 10),
                  Text(
                    'No Break or Lunch history yet',
                    style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: Color(0xFF475569)),
                  ),
                  SizedBox(height: 4),
                  Text(
                    'Tap Break or Lunch from the center button while on duty to record your break & lunch times.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 11.5, color: Color(0xFF94A3B8)),
                  ),
                ],
              ),
            )
          else
            ...entries.map((log) {
              final isBreak = log['type'] == 'BREAK';
              final color = isBreak ? const Color(0xFFD97706) : const Color(0xFF0284C7);
              final bg = isBreak ? const Color(0xFFFFFBEB) : const Color(0xFFF0F9FF);
              final startDt = log['startTime'] != null ? DateTime.tryParse(log['startTime'].toString())?.toLocal() : null;
              final startStr = _formatIsoTime(log['startTime']);
              final endStr = log['endTime'] != null ? _formatIsoTime(log['endTime']) : 'Running';
              final durSecs = (log['durationSeconds'] as num?)?.toInt();
              final durMins = (log['durationMinutes'] as num?)?.toInt() ?? 0;
              final durLabel = (durSecs != null && durSecs < 60) ? '${durSecs}s' : '${durMins}m';

              return Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                ),
                child: Row(
                  children: [
                    Container(
                      width: 38,
                      height: 38,
                      decoration: BoxDecoration(
                        color: bg,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Icon(
                        isBreak ? Icons.coffee_rounded : Icons.restaurant_rounded,
                        color: color,
                        size: 20,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(
                                isBreak ? 'Break Time' : 'Lunch Time',
                                style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800, color: AppTheme.textPrimary),
                              ),
                              const SizedBox(width: 8),
                              Text(
                                log['dateLabel']?.toString() ?? '',
                                style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Colors.grey.shade500),
                              ),
                            ],
                          ),
                          const SizedBox(height: 2),
                          Text(
                            '$startStr – $endStr',
                            style: TextStyle(fontSize: 12, color: Colors.grey.shade700),
                          ),
                        ],
                      ),
                    ),
                    if (log['endTime'] == null && startDt != null)
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                        decoration: BoxDecoration(
                          color: color,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: LivePauseTimerText(
                          startTime: startDt,
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w900, color: Colors.white),
                        ),
                      )
                    else
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                        decoration: BoxDecoration(
                          color: bg,
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          durLabel,
                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w800, color: color),
                        ),
                      ),
                  ],
                ),
              );
            }),
        ],
      ),
    );
  }
}
