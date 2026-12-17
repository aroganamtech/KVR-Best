import 'dart:async';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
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
import '../../widgets/user_avatar.dart';
import '../profile_screen.dart';

class SupervisorHomeScreen extends StatefulWidget {
  const SupervisorHomeScreen({super.key});

  @override
  State<SupervisorHomeScreen> createState() => _SupervisorHomeScreenState();
}

class _SupervisorHomeScreenState extends State<SupervisorHomeScreen> with SingleTickerProviderStateMixin {
  int _currentIndex = 0;
  int? _manageSubTab; // 0 = Team, 1 = Shops
  bool _isLoading = true;
  bool _isPunching = false;

  Map<String, dynamic>? _user;
  Map<String, dynamic>? _employee;
  Map<String, dynamic>? _assignedShop;
  Map<String, dynamic>? _selectedShop;
  Map<String, dynamic>? _assignedShift;
  Map<String, dynamic>? _todayAttendance;
  List<Map<String, dynamic>> _todayAttendances = [];

  Map<String, dynamic>? _supervisor;
  List<dynamic> _leaveRequests = [];
  List<dynamic> _teamEmployees = [];
  List<dynamic> _assignedShops = [];
  bool _showWelcomeHeader = false;
  bool _isAddMenuOpen = false;
  bool? _isDutyMenuOpen;
  double? _currentLat;
  double? _currentLng;
  double? _currentDistance;
  double? _gpsAccuracy;
  bool? _isLocating;
  Timer? _gpsTimer;
  int? _forgotPauseSecondsLeft;
  Timer? _forgotPauseTimer;
  bool? _sent30sAlert;
  bool? _sentFinalForgotAlert;
  String? _leftShopNameAlert;
  final GlobalKey<NotificationBellState> _bellKey = GlobalKey<NotificationBellState>();

  late AnimationController _addMenuAnimationController;
  late Animation<double> _rotateAnimation;

  @override
  void initState() {
    super.initState();
    _addMenuAnimationController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 260),
      reverseDuration: const Duration(milliseconds: 180),
    );
    _rotateAnimation = Tween<double>(begin: 0.0, end: 0.125).animate(
      CurvedAnimation(
        parent: _addMenuAnimationController,
        curve: Curves.easeInOut,
      ),
    );
    _checkFirstTimeWelcome();
    _loadData();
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
    _forgotPauseTimer?.cancel();
    _addMenuAnimationController.dispose();
    super.dispose();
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

  Widget _buildFloatingDutyIconsFan(Map<String, dynamic> activeAtt) {
    final activePauseType = activeAtt['activePauseType']?.toString().toUpperCase();
    final activePauseStart = activeAtt['activePauseStart'] != null
        ? DateTime.tryParse(activeAtt['activePauseStart'].toString())?.toLocal()
        : null;
    final isOnBreak = activePauseType == 'BREAK';
    final isOnLunch = activePauseType == 'LUNCH';
    final isOnPause = activePauseType == 'PAUSE' || activePauseType == 'PASS';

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
                      // 1. Break
                      _floatingDutyIconBtn(
                        icon: Icons.coffee_rounded,
                        label: isOnBreak ? 'End Break' : 'Break',
                        liveStartTime: isOnBreak ? activePauseStart : null,
                        color: const Color(0xFFD97706),
                        isActive: isOnBreak,
                        onTap: () {
                          _closeDutyMenu();
                          _handleTogglePause('BREAK');
                        },
                      ),
                      const SizedBox(width: 14),
                      // 2. Lunch
                      Padding(
                        padding: const EdgeInsets.only(bottom: 16),
                        child: _floatingDutyIconBtn(
                          icon: Icons.restaurant_rounded,
                          label: isOnLunch ? 'End Lunch' : 'Lunch',
                          liveStartTime: isOnLunch ? activePauseStart : null,
                          color: const Color(0xFF0284C7),
                          isActive: isOnLunch,
                          onTap: () {
                            _closeDutyMenu();
                            _handleTogglePause('LUNCH');
                          },
                        ),
                      ),
                      const SizedBox(width: 14),
                      // 3. Pause / Start
                      Padding(
                        padding: const EdgeInsets.only(bottom: 16),
                        child: _floatingDutyIconBtn(
                          icon: isOnPause ? Icons.play_arrow_rounded : Icons.pause_rounded,
                          label: isOnPause ? 'Start' : 'Pause',
                          liveStartTime: isOnPause ? activePauseStart : null,
                          color: isOnPause ? const Color(0xFF059669) : const Color(0xFF7C3AED),
                          isActive: isOnPause,
                          onTap: () {
                            _closeDutyMenu();
                            if (isOnPause) {
                              _openUnpauseShopDialog();
                            } else {
                              _openPauseReportDialog();
                            }
                          },
                        ),
                      ),
                      const SizedBox(width: 14),
                      // 4. Check Out (enabled only after all assigned shops are completed)
                      Builder(
                        builder: (_) {
                          final allDone = _allAssignedShopsCompleted(activeAtt);
                          return _floatingDutyIconBtn(
                            icon: allDone ? Icons.logout_rounded : Icons.lock_clock_rounded,
                            label: allDone ? 'Check Out' : 'Finish Shops',
                            color: allDone ? const Color(0xFFDC2626) : const Color(0xFF64748B),
                            isActive: false,
                            onTap: () async {
                              _closeDutyMenu();
                              if (!allDone) {
                                final remaining = _remainingShopNames(activeAtt);
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(
                                    content: Text(
                                      'Complete all assigned shops before checking out. Remaining: ${remaining.join(', ')}',
                                    ),
                                    backgroundColor: const Color(0xFFD97706),
                                    behavior: SnackBarBehavior.floating,
                                  ),
                                );
                                return;
                              }
                              if (activePauseType != null) {
                                await _handleTogglePause(activePauseType);
                              }
                              await _handleCheckOut(moveToNextShop: false);
                            },
                          );
                        },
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
                        style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: color),
                      ),
                      LivePauseTimerText(
                        startTime: liveStartTime,
                        style: TextStyle(fontSize: 10, fontWeight: FontWeight.w900, color: color),
                      ),
                    ],
                  )
                : Text(
                    label,
                    style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: color),
                  ),
          ),
        ],
      ),
    );
  }

  void _toggleAddMenu() {
    if (_isAddMenuOpen) {
      _closeAddMenu();
    } else {
      setState(() => _isAddMenuOpen = true);
      _addMenuAnimationController.forward(from: 0.0);
    }
  }

  void _closeAddMenu() {
    if (_isAddMenuOpen) {
      _addMenuAnimationController.reverse().then((_) {
        if (mounted) {
          setState(() => _isAddMenuOpen = false);
        }
      });
    }
  }

  Future<void> _checkFirstTimeWelcome() async {
    final show = await ApiService().consumeFirstTimeWelcome();
    if (mounted && show) {
      setState(() => _showWelcomeHeader = true);
      Future.delayed(const Duration(seconds: 4), () {
        if (mounted && _showWelcomeHeader) {
          setState(() => _showWelcomeHeader = false);
        }
      });
    }
  }

  Future<void> _loadData() async {
    setState(() => _isLoading = true);

    // Profile, leave requests and team load in parallel
    final results = await Future.wait<dynamic>([
      _loadPersonal(),
      ApiService().getLeaveRequests(status: 'PENDING'),
      ApiService().getEmployees(),
    ]);
    _leaveRequests = results[1];
    _teamEmployees = results[2];

    if (!mounted) return;
    setState(() => _isLoading = false);
    _refreshLiveLocation();
  }

  Future<void> _refreshLiveLocation({bool silent = false}) async {
    final targetShop = _currentShop;
    if (targetShop == null) return;
    if (!silent && mounted) setState(() => _isLocating = true);
    final pos = await LocationService().getCurrentPosition();
    if (!mounted) return;
    if (pos != null) {
      final shopLat = (targetShop['latitude'] as num?)?.toDouble();
      final shopLng = (targetShop['longitude'] as num?)?.toDouble();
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
      _checkGeofenceLeaveWithoutPause(pos.latitude, pos.longitude);
    } else if (!silent) {
      setState(() {
        _isLocating = false;
      });
    }
  }

  void _cancelForgotPauseCountdown() {
    _forgotPauseTimer?.cancel();
    _forgotPauseTimer = null;
    if (mounted && _forgotPauseSecondsLeft != null) {
      setState(() {
        _forgotPauseSecondsLeft = null;
        _sent30sAlert = false;
        _sentFinalForgotAlert = false;
        _leftShopNameAlert = null;
      });
    } else {
      _forgotPauseSecondsLeft = null;
      _sent30sAlert = false;
      _sentFinalForgotAlert = false;
      _leftShopNameAlert = null;
    }
  }

  void _startForgotPauseCountdown(String shopName) {
    if (_forgotPauseTimer != null) return;
    _sent30sAlert = false;
    _sentFinalForgotAlert = false;
    _leftShopNameAlert = shopName;
    if (mounted) {
      setState(() {
        _forgotPauseSecondsLeft = 100;
      });
    } else {
      _forgotPauseSecondsLeft = 100;
    }

    NotificationService().showAdminMessageNotification(
      notificationId: 'leave_pause_start_${DateTime.now().millisecondsSinceEpoch}',
      title: 'Pause Required · Left $shopName',
      message: 'You moved outside $shopName without pausing. Tap Pause & submit your report within 100 seconds.',
      type: 'ALERT',
    );

    _forgotPauseTimer = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      final activeAtt = _activeAttendance;
      if (activeAtt == null || activeAtt['activePauseType'] != null) {
        _cancelForgotPauseCountdown();
        return;
      }

      final next = (_forgotPauseSecondsLeft ?? 1) - 1;
      if (next <= 30 && next > 0 && !(_sent30sAlert ?? false)) {
        _sent30sAlert = true;
        NotificationService().showAdminMessageNotification(
          notificationId: 'leave_pause_30s_${DateTime.now().millisecondsSinceEpoch}',
          title: '30s Left! Forgot to Pause',
          message: 'Only 30 seconds remaining to pause & submit report for $shopName before checkout alert.',
          type: 'URGENT',
        );
      }

      if (next <= 0) {
        timer.cancel();
        _forgotPauseTimer = null;
        if (!(_sentFinalForgotAlert ?? false)) {
          _sentFinalForgotAlert = true;
          NotificationService().showAdminMessageNotification(
            notificationId: 'leave_pause_forgot_${DateTime.now().millisecondsSinceEpoch}',
            title: 'Forgot to Pause / Check Out!',
            message: 'You left $shopName and did not pause within 100 seconds. Please pause and submit your shop report.',
            type: 'URGENT',
          );
        }
        setState(() {
          _forgotPauseSecondsLeft = 0;
        });
      } else {
        setState(() {
          _forgotPauseSecondsLeft = next;
        });
      }
    });
  }

  void _checkGeofenceLeaveWithoutPause(double lat, double lng) {
    final activeAtt = _activeAttendance;
    if (activeAtt == null || activeAtt['activePauseType'] != null) {
      _cancelForgotPauseCountdown();
      return;
    }

    final activeShopId = activeAtt['shopId']?.toString() ?? activeAtt['shop']?['id']?.toString();
    Map<String, dynamic>? activeShop = activeAtt['shop'] is Map
        ? Map<String, dynamic>.from(activeAtt['shop'] as Map)
        : null;
    if (activeShop == null && activeShopId != null) {
      for (final s in _assignedShops) {
        if (s['id']?.toString() == activeShopId) {
          activeShop = Map<String, dynamic>.from(s as Map);
          break;
        }
      }
    }
    if (activeShop == null) return;

    final sLat = (activeShop['latitude'] as num?)?.toDouble();
    final sLng = (activeShop['longitude'] as num?)?.toDouble();
    final radius = (activeShop['geofenceRadius'] as num?)?.toDouble() ?? 100.0;
    if (sLat == null || sLng == null) return;

    final dist = LocationService().calculateDistance(lat, lng, sLat, sLng);
    if (dist > radius) {
      _startForgotPauseCountdown(activeShop['name']?.toString() ?? 'Assigned Shop');
    } else {
      _cancelForgotPauseCountdown();
    }
  }

  bool _allAssignedShopsCompleted(Map<String, dynamic>? activeAtt) {
    if (_assignedShops.length <= 1) return true;
    if (activeAtt == null) return false;
    final visited = <String>{
      ...(activeAtt['visitedShopIds'] as List? ?? []).map((e) => e.toString()),
    };
    final curId = activeAtt['shopId']?.toString() ?? activeAtt['shop']?['id']?.toString();
    if (curId != null && curId.isNotEmpty) visited.add(curId);
    for (final s in _assignedShops) {
      final sid = s['id']?.toString();
      if (sid != null && !visited.contains(sid)) return false;
    }
    return true;
  }

  List<String> _remainingShopNames(Map<String, dynamic>? activeAtt) {
    if (activeAtt == null) return [];
    final visited = <String>{
      ...(activeAtt['visitedShopIds'] as List? ?? []).map((e) => e.toString()),
    };
    final curId = activeAtt['shopId']?.toString() ?? activeAtt['shop']?['id']?.toString();
    if (curId != null && curId.isNotEmpty) visited.add(curId);
    final names = <String>[];
    for (final s in _assignedShops) {
      final sid = s['id']?.toString();
      if (sid != null && !visited.contains(sid)) {
        names.add(s['name']?.toString() ?? 'Shop');
      }
    }
    return names;
  }

  Map<String, dynamic>? get _currentShop => _selectedShop ?? _assignedShop;

  Map<String, dynamic>? _attendanceForShop(String? shopId) {
    if (shopId == null) return null;
    for (final att in _todayAttendances) {
      final attShopId = att['shopId']?.toString() ?? att['shop']?['id']?.toString();
      if (attShopId == shopId) return att;
    }
    return null;
  }

  Map<String, dynamic>? get _activeAttendance {
    for (final att in _todayAttendances) {
      if (att['checkInTime'] != null && att['checkOutTime'] == null) {
        return att;
      }
    }
    return null;
  }

  Map<String, dynamic>? _nextUnvisitedShop({String? excludeShopId}) {
    for (final s in _assignedShops) {
      final id = s['id']?.toString();
      if (id == null || id == excludeShopId) continue;
      final att = _attendanceForShop(id);
      if (att == null || att['checkInTime'] == null) {
        return Map<String, dynamic>.from(s as Map);
      }
    }
    return null;
  }

  Future<void> _loadPersonal() async {
    final meRes = await ApiService().getMe();
    if (meRes['success'] == true) {
      _user = meRes['user'];
      _supervisor = _user?['supervisor'];
      _employee = _user?['employee'];

      if (_supervisor != null) {
        _assignedShops = _supervisor?['assignedShops'] as List<dynamic>? ?? [];
      }
      if (_assignedShops.isEmpty && _employee != null && _employee!['assignedShops'] is List) {
        _assignedShops = _employee!['assignedShops'] as List<dynamic>;
      }

      if (_employee != null) {
        _assignedShop = _employee!['assignedShop'];
        _assignedShift = _employee!['assignedShift'];

        final hist = await ApiService().getAttendanceHistory(_employee!['id']);
        final nowLocal = DateTime.now();
        final todayStr =
            '${nowLocal.year.toString().padLeft(4, '0')}-${nowLocal.month.toString().padLeft(2, '0')}-${nowLocal.day.toString().padLeft(2, '0')}';
        _todayAttendances = [];
        for (var att in hist) {
          if (att['date'] != null && att['date'].toString().startsWith(todayStr)) {
            _todayAttendances.add(Map<String, dynamic>.from(att as Map));
          }
        }
      }

      if (_assignedShop == null && _assignedShops.isNotEmpty) {
        _assignedShop = Map<String, dynamic>.from(_assignedShops.first as Map);
      }

      // Select active checked-in shop if any, otherwise keep valid selection or pick next unvisited shop
      final activeAtt = _activeAttendance;
      if (activeAtt != null) {
        final activeShopId = activeAtt['shopId']?.toString() ?? activeAtt['shop']?['id']?.toString();
        final match = _assignedShops.where((s) => s['id']?.toString() == activeShopId).toList();
        if (match.isNotEmpty) {
          _selectedShop = Map<String, dynamic>.from(match.first as Map);
        } else if (activeAtt['shop'] is Map) {
          _selectedShop = Map<String, dynamic>.from(activeAtt['shop'] as Map);
        }
      } else {
        final currentId = _selectedShop?['id']?.toString();
        final stillAssigned = currentId != null && _assignedShops.any((s) => s['id']?.toString() == currentId);
        if (!stillAssigned) {
          _selectedShop = _nextUnvisitedShop() ??
              (_assignedShops.isNotEmpty ? Map<String, dynamic>.from(_assignedShops.first as Map) : _assignedShop);
        }
      }

      _todayAttendance = _attendanceForShop(_currentShop?['id']?.toString()) ?? _activeAttendance;
    }
  }

  // --- SUPERVISOR PERSONAL GPS CHECK-IN ---
  Future<void> _handleCheckIn() async {
    final targetShop = _currentShop;
    if (targetShop == null || _employee == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No workplace assigned for supervisor attendance'), backgroundColor: AppTheme.warning),
      );
      return;
    }

    // Enforce shop fixed check-in window (30 mins before opening up to closing time)
    final shopWindow = ShopTimeHelper.resolve(targetShop);
    if (!shopWindow.canCheckIn) {
      _showResultDialog(
        title: 'OUTSIDE SHOP HOURS',
        isSuccess: false,
        message: shopWindow.statusNote,
        shopName: targetShop['name']?.toString() ?? 'Assigned Shop',
        distance: 'Shop Time: ${shopWindow.label}',
        accuracy: 'Check-In: ${shopWindow.checkInOpenLabel} – ${shopWindow.openLabel}',
      );
      return;
    }

    setState(() => _isPunching = true);
    final pos = await LocationService().getCurrentPosition();
    double lat = pos?.latitude ?? ((targetShop['latitude'] as num?)?.toDouble() ?? 0.0);
    double lng = pos?.longitude ?? ((targetShop['longitude'] as num?)?.toDouble() ?? 0.0);
    double accuracy = pos?.accuracy ?? 5.5;

    final res = await ApiService().checkInGPS(
      employeeId: _employee!['id'],
      shopId: targetShop['id'],
      shiftId: _assignedShift?['id'],
      latitude: lat,
      longitude: lng,
      accuracy: accuracy,
    );

    setState(() => _isPunching = false);

    if (!mounted) return;
    if (res['success'] == true) {
      final name = _user?['name']?.toString() ?? 'Supervisor';
      final shop = targetShop['name']?.toString() ?? 'Assigned Shop';
      NotificationService().showCheckInNotification(name: name, shopName: shop);

      final isLateArrival = res['isLateArrival'] == true ||
          res['attendance']?['isLateArrival'] == true ||
          res['attendance']?['status'] == 'LATE' ||
          shopWindow.isLate;
      final lateBy = (res['lateByMinutes'] as num?)?.toInt() ?? shopWindow.lateByMinutes;

      _showResultDialog(
        title: isLateArrival ? 'CHECK-IN VERIFIED · LATE ARRIVAL' : 'SUPERVISOR CHECK-IN VERIFIED',
        isSuccess: true,
        message: isLateArrival
            ? 'Logged as LATE ARRIVAL (${lateBy}m after ${shopWindow.openLabel}) at ${targetShop['name']}.'
            : 'Your duty attendance has been logged at ${targetShop['name']}.',
        shopName: targetShop['name']?.toString() ?? 'Shop',
        distance: '${mathRound(res['attendance']?['checkInDistance'] ?? res['data']?['distance'] ?? 10)}m from shop (Radius: ${targetShop['geofenceRadius'] ?? 100}m)',
        accuracy: '${accuracy.toStringAsFixed(1)}m',
      );
      _loadData();
    } else {
      final code = res['code']?.toString() ?? '';
      final isTimeError = code == 'TOO_EARLY' || code == 'SHOP_HOURS_ENDED' || code == 'SHOP_CLOSED';
      _showResultDialog(
        title: isTimeError ? 'OUTSIDE SHOP HOURS' : 'CHECK-IN REJECTED',
        isSuccess: false,
        message: res['message'] ?? 'Device coordinates outside shop geofence radius.',
        shopName: targetShop['name']?.toString() ?? 'Shop',
        distance: isTimeError ? 'Shop Time: ${shopWindow.label}' : 'Outside Geofence',
        accuracy: '${accuracy.toStringAsFixed(1)}m',
      );
    }
  }

  // --- SUPERVISOR PERSONAL CHECK-OUT / PASS TO NEXT SHOP ---
  Future<void> _handleCheckOut({bool moveToNextShop = false}) async {
    final activeAtt = _activeAttendance ?? _todayAttendance;
    final targetShop = (activeAtt?['shop'] is Map ? Map<String, dynamic>.from(activeAtt!['shop'] as Map) : null) ?? _currentShop;
    if (activeAtt == null || targetShop == null || _employee == null) return;

    final shopWindow = ShopTimeHelper.resolve(targetShop);
    if (!shopWindow.canCheckOut) {
      _showResultDialog(
        title: 'OUTSIDE SHOP HOURS',
        isSuccess: false,
        message: 'Check-out is only allowed during shop hours (${shopWindow.label}).',
        shopName: targetShop['name']?.toString() ?? 'Assigned Shop',
        distance: 'Shop Time: ${shopWindow.label}',
        accuracy: 'Check-Out: Up to ${shopWindow.closeLabel}',
      );
      return;
    }

    setState(() => _isPunching = true);
    final pos = await LocationService().getCurrentPosition();
    double lat = pos?.latitude ?? ((targetShop['latitude'] as num?)?.toDouble() ?? 0.0);
    double lng = pos?.longitude ?? ((targetShop['longitude'] as num?)?.toDouble() ?? 0.0);

    final res = await ApiService().checkOutGPS(
      employeeId: _employee!['id'],
      shopId: targetShop['id']?.toString(),
      latitude: lat,
      longitude: lng,
      accuracy: pos?.accuracy ?? 7.0,
    );

    setState(() => _isPunching = false);

    if (!mounted) return;
    if (res['success'] == true) {
      final name = _user?['name']?.toString() ?? 'Supervisor';
      final shopName = targetShop['name']?.toString() ?? 'Assigned Shop';
      NotificationService().showCheckOutNotification(name: name, shopName: shopName);

      final nextShop = _nextUnvisitedShop(excludeShopId: targetShop['id']?.toString());
      if (nextShop != null) {
        _selectedShop = nextShop;
      }

      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            nextShop != null
                ? 'Completed $shopName. Continue to ${nextShop['name']}!'
                : 'Supervisor Check-Out completed at $shopName',
          ),
          backgroundColor: AppTheme.success,
        ),
      );
      _loadData();
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res['message'] ?? 'Check-out failed'), backgroundColor: AppTheme.error),
      );
    }
  }

  Future<void> _handleTogglePause(String type) async {
    final activeAtt = _activeAttendance ?? _todayAttendance;
    if (activeAtt == null || _employee == null) return;
    final shopId = activeAtt['shopId']?.toString() ?? activeAtt['shop']?['id']?.toString() ?? _currentShop?['id']?.toString();

    setState(() => _isPunching = true);
    final res = await ApiService().toggleAttendancePause(
      type: type,
      employeeId: _employee!['id']?.toString(),
      shopId: shopId,
    );
    setState(() => _isPunching = false);

    if (!mounted) return;
    if (res['success'] == true) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res['message']?.toString() ?? 'Pause status updated'),
          backgroundColor: AppTheme.primary,
          duration: const Duration(seconds: 2),
        ),
      );
      await _loadPersonal();
      if (mounted) setState(() {});
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res['message']?.toString() ?? 'Failed to update pause'), backgroundColor: AppTheme.error),
      );
    }
  }

  /// Opens location-sorted shop selector + work report dialog before pausing duty.
  Future<void> _openPauseReportDialog() async {
    final activeAtt = _activeAttendance ?? _todayAttendance;
    if (activeAtt == null || _employee == null) return;

    final pos = await LocationService().getCurrentPosition();
    if (!mounted) return;
    final lat = pos?.latitude ?? _currentLat;
    final lng = pos?.longitude ?? _currentLng;

    final shopsWithDist = _assignedShops.map<Map<String, dynamic>>((raw) {
      final s = Map<String, dynamic>.from(raw as Map);
      final sLat = (s['latitude'] as num?)?.toDouble();
      final sLng = (s['longitude'] as num?)?.toDouble();
      final dist = (lat != null && lng != null && sLat != null && sLng != null)
          ? LocationService().calculateDistance(lat, lng, sLat, sLng)
          : null;
      return {...s, '_dist': dist};
    }).toList();

    shopsWithDist.sort((a, b) {
      final da = a['_dist'] as double?;
      final db = b['_dist'] as double?;
      if (da == null && db == null) return 0;
      if (da == null) return 1;
      if (db == null) return -1;
      return da.compareTo(db);
    });

    String? selectedShopId =
        activeAtt['shopId']?.toString() ?? _currentShop?['id']?.toString() ?? (shopsWithDist.isNotEmpty ? shopsWithDist.first['id']?.toString() : null);
    final reportCtrl = TextEditingController();
    bool submitting = false;
    String? errText;

    await showDialog(
      context: context,
      barrierDismissible: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          title: const Row(
            children: [
              Icon(Icons.assignment_turned_in_rounded, color: Color(0xFF7C3AED), size: 22),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Complete Shop & Pause',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900),
                ),
              ),
            ],
          ),
          content: SizedBox(
            width: 380,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Select the assigned shop you completed (sorted by your GPS location) and submit your work report to your Manager before pausing.',
                    style: TextStyle(fontSize: 11.5, color: Color(0xFF475569), height: 1.35),
                  ),
                  const SizedBox(height: 12),
                  const Text(
                    'ASSIGNED SHOPS (BY LOCATION)',
                    style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.w800, color: Color(0xFF64748B)),
                  ),
                  const SizedBox(height: 6),
                  ...shopsWithDist.map((s) {
                    final sid = s['id']?.toString() ?? '';
                    final dist = s['_dist'] as double?;
                    final radius = (s['geofenceRadius'] as num?)?.toDouble() ?? 100.0;
                    final inside = dist != null && dist <= radius;
                    final selected = sid == selectedShopId;

                    return GestureDetector(
                      onTap: () => setD(() => selectedShopId = sid),
                      child: Container(
                        margin: const EdgeInsets.only(bottom: 6),
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                        decoration: BoxDecoration(
                          color: selected ? const Color(0xFFF5F3FF) : const Color(0xFFF8FAFC),
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(
                            color: selected ? const Color(0xFF7C3AED) : const Color(0xFFE2E8F0),
                            width: selected ? 1.5 : 1,
                          ),
                        ),
                        child: Row(
                          children: [
                            Icon(
                              selected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                              size: 18,
                              color: selected ? const Color(0xFF7C3AED) : Colors.grey.shade400,
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                s['name']?.toString() ?? 'Shop',
                                style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                            if (dist != null)
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                                decoration: BoxDecoration(
                                  color: inside ? const Color(0xFFECFDF5) : const Color(0xFFFEF3C7),
                                  borderRadius: BorderRadius.circular(6),
                                ),
                                child: Text(
                                  inside ? 'Here · ${dist.round()}m' : '${dist.round()}m away',
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                    color: inside ? const Color(0xFF047857) : const Color(0xFFB45309),
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ),
                    );
                  }),
                  const SizedBox(height: 10),
                  TextField(
                    controller: reportCtrl,
                    maxLines: 3,
                    decoration: InputDecoration(
                      labelText: 'Work Done Report *',
                      hintText: 'What work was completed at this shop?',
                      errorText: errText,
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                    ),
                  ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: submitting ? null : () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF7C3AED),
                foregroundColor: Colors.white,
              ),
              onPressed: submitting
                  ? null
                  : () async {
                      final txt = reportCtrl.text.trim();
                      if (selectedShopId == null || txt.length < 3) {
                        setD(() => errText = 'Please enter at least 3 characters about the work done.');
                        return;
                      }
                      setD(() {
                        errText = null;
                        submitting = true;
                      });
                      final res = await ApiService().supervisorPauseWithReport(
                        shopId: selectedShopId!,
                        report: txt,
                        employeeId: _employee!['id']?.toString(),
                      );
                      if (!ctx.mounted) return;
                      setD(() => submitting = false);
                      if (res['success'] == true) {
                        _cancelForgotPauseCountdown();
                        Navigator.pop(ctx);
                        if (mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text(res['message']?.toString() ?? 'Report sent to Manager & duty paused!'),
                              backgroundColor: const Color(0xFF7C3AED),
                              behavior: SnackBarBehavior.floating,
                            ),
                          );
                          await _loadPersonal();
                          if (mounted) setState(() {});
                        }
                      } else {
                        setD(() => errText = res['message']?.toString() ?? 'Failed to pause');
                      }
                    },
              icon: submitting
                  ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                  : const Icon(Icons.send_rounded, size: 16),
              label: Text(submitting ? 'Submitting...' : 'Submit & Pause'),
            ),
          ],
        ),
      ),
    );
  }

  /// Opens location-verified shop picker when unpausing ("Start") at the next assigned shop.
  Future<void> _openUnpauseShopDialog() async {
    final activeAtt = _activeAttendance ?? _todayAttendance;
    if (activeAtt == null || _employee == null) return;

    final pos = await LocationService().getCurrentPosition();
    if (!mounted) return;
    final lat = pos?.latitude ?? _currentLat;
    final lng = pos?.longitude ?? _currentLng;

    final visitedIds = <String>{
      ...(activeAtt['visitedShopIds'] as List? ?? []).map((e) => e.toString()),
    };

    final shopsWithDist = _assignedShops.map<Map<String, dynamic>>((raw) {
      final s = Map<String, dynamic>.from(raw as Map);
      final sLat = (s['latitude'] as num?)?.toDouble();
      final sLng = (s['longitude'] as num?)?.toDouble();
      final dist = (lat != null && lng != null && sLat != null && sLng != null)
          ? LocationService().calculateDistance(lat, lng, sLat, sLng)
          : null;
      return {...s, '_dist': dist};
    }).toList();

    shopsWithDist.sort((a, b) {
      final da = a['_dist'] as double?;
      final db = b['_dist'] as double?;
      if (da == null && db == null) return 0;
      if (da == null) return 1;
      if (db == null) return -1;
      return da.compareTo(db);
    });

    String? selectedShopId = shopsWithDist.isNotEmpty ? shopsWithDist.first['id']?.toString() : null;
    bool submitting = false;
    String? errMsg;

    await showDialog(
      context: context,
      barrierDismissible: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          title: const Row(
            children: [
              Icon(Icons.play_circle_filled_rounded, color: Color(0xFF059669), size: 22),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Select Shop to Resume',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900),
                ),
              ),
            ],
          ),
          content: SizedBox(
            width: 380,
            child: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Select the assigned shop at your current location. GPS will verify you are inside the shop geofence before resuming check-in.',
                    style: TextStyle(fontSize: 11.5, color: Color(0xFF475569), height: 1.35),
                  ),
                  const SizedBox(height: 12),
                  ...shopsWithDist.map((s) {
                    final sid = s['id']?.toString() ?? '';
                    final dist = s['_dist'] as double?;
                    final radius = (s['geofenceRadius'] as num?)?.toDouble() ?? 100.0;
                    final inside = dist != null && dist <= radius;
                    final isDone = visitedIds.contains(sid);
                    final selected = sid == selectedShopId;

                    return GestureDetector(
                      onTap: () => setD(() {
                        selectedShopId = sid;
                        errMsg = null;
                      }),
                      child: Container(
                        margin: const EdgeInsets.only(bottom: 7),
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
                        decoration: BoxDecoration(
                          color: selected ? const Color(0xFFECFDF5) : const Color(0xFFF8FAFC),
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(
                            color: selected ? const Color(0xFF059669) : const Color(0xFFE2E8F0),
                            width: selected ? 1.5 : 1,
                          ),
                        ),
                        child: Row(
                          children: [
                            Icon(
                              selected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
                              size: 18,
                              color: selected ? const Color(0xFF059669) : Colors.grey.shade400,
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    s['name']?.toString() ?? 'Shop',
                                    style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                  if (isDone)
                                    const Text(
                                      'Report submitted',
                                      style: TextStyle(fontSize: 10, color: Color(0xFF059669), fontWeight: FontWeight.w600),
                                    ),
                                ],
                              ),
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                              decoration: BoxDecoration(
                                color: inside ? const Color(0xFFD1FAE5) : const Color(0xFFFEE2E2),
                                borderRadius: BorderRadius.circular(6),
                              ),
                              child: Text(
                                dist == null
                                    ? 'No GPS'
                                    : inside
                                        ? 'Inside · ${dist.round()}m'
                                        : '${dist.round()}m away',
                                style: TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w800,
                                  color: inside ? const Color(0xFF047857) : const Color(0xFFB91C1C),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  }),
                  if (errMsg != null) ...[
                    const SizedBox(height: 6),
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: const Color(0xFFFEF2F2),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: const Color(0xFFFECACA)),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.location_off_rounded, color: Color(0xFFDC2626), size: 18),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              errMsg!,
                              style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w700, color: Color(0xFF991B1B)),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: submitting ? null : () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            ElevatedButton.icon(
              style: ElevatedButton.styleFrom(
                backgroundColor: const Color(0xFF059669),
                foregroundColor: Colors.white,
              ),
              onPressed: submitting
                  ? null
                  : () async {
                      if (selectedShopId == null) return;
                      if (lat == null || lng == null) {
                        setD(() => errMsg = 'GPS location unavailable. Enable GPS and try again.');
                        return;
                      }
                      setD(() {
                        submitting = true;
                        errMsg = null;
                      });
                      final res = await ApiService().supervisorUnpauseAtShop(
                        shopId: selectedShopId!,
                        latitude: lat,
                        longitude: lng,
                        employeeId: _employee!['id']?.toString(),
                      );
                      if (!ctx.mounted) return;
                      setD(() => submitting = false);
                      if (res['success'] == true) {
                        final matchedShop = _assignedShops.cast<Map?>().firstWhere(
                              (s) => s?['id']?.toString() == selectedShopId,
                              orElse: () => null,
                            );
                        Navigator.pop(ctx);
                        if (mounted) {
                          if (matchedShop != null) {
                            _selectedShop = Map<String, dynamic>.from(matchedShop);
                          }
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text(res['message']?.toString() ?? 'Duty resumed at selected shop!'),
                              backgroundColor: AppTheme.success,
                              behavior: SnackBarBehavior.floating,
                            ),
                          );
                          await _loadPersonal();
                          if (mounted) setState(() {});
                          _refreshLiveLocation();
                        }
                      } else {
                        setD(() => errMsg = res['message']?.toString() ?? 'Wrong shop location! Select the proper shop.');
                      }
                    },
              icon: submitting
                  ? const SizedBox(width: 14, height: 14, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                  : const Icon(Icons.play_arrow_rounded, size: 18),
              label: Text(submitting ? 'Verifying...' : 'Verify & Start'),
            ),
          ],
        ),
      ),
    );
  }

  // --- LEAVE APPROVALS ---
  Future<void> _handleApproveLeave(String reqId) async {
    final res = await ApiService().approveLeave(reqId, remarks: 'Approved by Field Supervisor on KVR BEST App');
    if (!mounted) return;
    if (res['success'] == true) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Leave Approved! Temp replacement updated.'), backgroundColor: AppTheme.success),
      );
      _loadData();
    }
  }

  Future<void> _handleRejectLeave(String reqId) async {
    final res = await ApiService().rejectLeave(reqId, remarks: 'Staff shortage on requested dates');
    if (!mounted) return;
    if (res['success'] == true) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Leave Rejected'), backgroundColor: AppTheme.error),
      );
      _loadData();
    }
  }

  String mathRound(dynamic val) {
    if (val is num) return val.round().toString();
    return '10';
  }

  void _showResultDialog({
    required String title,
    required bool isSuccess,
    required String message,
    required String shopName,
    required String distance,
    required String accuracy,
  }) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        contentPadding: const EdgeInsets.all(22),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ResultBadge(isSuccess: isSuccess),
            const SizedBox(height: 14),
            Text(
              title,
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w900,
                color: isSuccess ? AppTheme.primary : AppTheme.error,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              message,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary, height: 1.4),
            ),
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: Column(
                children: [
                  _dialogRow('Assigned Workplace', shopName),
                  const Divider(height: 10),
                  _dialogRow('GPS Accuracy', accuracy),
                  const Divider(height: 10),
                  _dialogRow('Distance to Shop', distance),
                ],
              ),
            ),
            const SizedBox(height: 18),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(backgroundColor: isSuccess ? AppTheme.primary : AppTheme.error),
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
    final supName = _supervisor?['fullName'] ?? _user?['name'] ?? 'Supervisor';
    final isCheckedIn = _todayAttendance != null && _todayAttendance!['checkInTime'] != null;
    final isCheckedOut = _todayAttendance != null && _todayAttendance!['checkOutTime'] != null;

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      drawer: const ProfileDrawer(),
      appBar: AppBar(
        title: Image.asset('assets/logo.png', height: 38, fit: BoxFit.contain),
        actions: [
          NotificationBell(key: _bellKey),
        ],
      ),
      body: Stack(
        fit: StackFit.expand,
        children: [
          _isLoading
              ? const Center(
                  child: KvrLoadingAnimation(message: 'Loading Supervisor Console...'),
                )
              : RefreshIndicator(
                  onRefresh: _loadData,
                  color: AppTheme.primary,
                  child: AnimatedSwitcher(
                    duration: const Duration(milliseconds: 220),
                    switchInCurve: Curves.easeOutCubic,
                    switchOutCurve: Curves.easeInCubic,
                    transitionBuilder: (child, animation) => FadeTransition(
                      opacity: animation,
                      child: SlideTransition(
                        position: Tween<Offset>(
                          begin: const Offset(0, 0.025),
                          end: Offset.zero,
                        ).animate(animation),
                        child: child,
                      ),
                    ),
                    child: KeyedSubtree(
                      key: ValueKey<int>(_currentIndex),
                      child: _buildCurrentTab(isCheckedIn, isCheckedOut, supName),
                    ),
                  ),
                ),
          if (_isAddMenuOpen)
            Positioned.fill(
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: _closeAddMenu,
                // Invisible tap-catcher: tapping outside the menu closes it, no dim / split background
                child: const SizedBox.expand(),
              ),
            ),
          if (!(_isDutyMenuOpen ?? false) &&
              _activeAttendance != null &&
              _activeAttendance!['activePauseType'] != null &&
              _activeAttendance!['activePauseStart'] != null)
            Positioned(
              left: 0,
              right: 0,
              bottom: 36,
              child: Center(
                child: LivePauseFloatingPill(
                  pauseType: _activeAttendance!['activePauseType'].toString(),
                  startTime: DateTime.tryParse(_activeAttendance!['activePauseStart'].toString())?.toLocal() ??
                      DateTime.now(),
                  onEndTap: () {
                    final pType = _activeAttendance!['activePauseType'].toString().toUpperCase();
                    if (pType == 'PAUSE' || pType == 'PASS') {
                      _openUnpauseShopDialog();
                    } else {
                      _handleTogglePause(pType);
                    }
                  },
                ),
              ),
            ),
          if ((_isDutyMenuOpen ?? false) && _activeAttendance != null) ...[
            Positioned.fill(
              child: GestureDetector(
                behavior: HitTestBehavior.translucent,
                onTap: _closeDutyMenu,
                child: const SizedBox.expand(),
              ),
            ),
            _buildFloatingDutyIconsFan(_activeAttendance!),
          ],
        ],
      ),
      floatingActionButton: _currentIndex != 3 ? _buildFloatingAddButton() : null,
      floatingActionButtonLocation: FloatingActionButtonLocation.endFloat,
      bottomNavigationBar: ElevatedBottomNavBar(
        currentIndex: _currentIndex,
        onTap: (index) {
          _closeAddMenu();
          _closeDutyMenu();
          setState(() => _currentIndex = index);
        },
        items: const [
          NavBarItemData(
            index: 0,
            icon: Icons.dashboard_outlined,
            activeIcon: Icons.dashboard_rounded,
            label: 'Operations',
          ),
          NavBarItemData(
            index: 1,
            icon: Icons.storefront_outlined,
            activeIcon: Icons.storefront_rounded,
            label: 'Manage',
          ),
          NavBarItemData(
            index: 2,
            icon: Icons.access_time_outlined,
            activeIcon: Icons.access_time_filled_rounded,
            label: 'Late Log',
          ),
          NavBarItemData(
            index: 3,
            icon: Icons.analytics_outlined,
            activeIcon: Icons.analytics_rounded,
            label: 'Dashboard',
          ),
        ],
        centerAction: _buildCenterActionData(isCheckedIn, isCheckedOut),
      ),
    );
  }

  CenterActionData _buildCenterActionData(bool isCheckedIn, bool isCheckedOut) {
    final activeAtt = _activeAttendance;
    final selectedAtt = _attendanceForShop(_currentShop?['id']?.toString());
    final selectedCheckedIn = selectedAtt != null && selectedAtt['checkInTime'] != null;
    final selectedCheckedOut = selectedAtt != null && selectedAtt['checkOutTime'] != null;
    final nextShop = _nextUnvisitedShop();

    if (_isPunching) {
      return const CenterActionData(
        color: AppTheme.primary,
        icon: Icons.hourglass_top_rounded,
        label: 'Syncing',
        isLoading: true,
      );
    } else if (activeAtt != null) {
      final pauseType = activeAtt['activePauseType']?.toString().toUpperCase();
      final isPause = pauseType == 'PAUSE' || pauseType == 'PASS';
      final menuOpen = _isDutyMenuOpen ?? false;
      return CenterActionData(
        color: menuOpen
            ? const Color(0xFF475569)
            : pauseType == 'BREAK'
                ? const Color(0xFFD97706)
                : pauseType == 'LUNCH'
                    ? const Color(0xFF0284C7)
                    : isPause
                        ? const Color(0xFF7C3AED)
                        : const Color(0xFFDC2626),
        icon: menuOpen
            ? Icons.close_rounded
            : pauseType == 'BREAK'
                ? Icons.coffee_rounded
                : pauseType == 'LUNCH'
                    ? Icons.restaurant_rounded
                    : isPause
                        ? Icons.pause_circle_filled_rounded
                        : Icons.logout_rounded,
        label: menuOpen
            ? 'Close'
            : pauseType == 'BREAK'
                ? 'On Break'
                : pauseType == 'LUNCH'
                    ? 'On Lunch'
                    : isPause
                        ? 'Paused'
                        : 'Check Out',
        onTap: _toggleDutyMenu,
      );
    } else if (!selectedCheckedIn) {
      return CenterActionData(
        color: AppTheme.primary,
        icon: Icons.fingerprint_rounded,
        label: 'Check In',
        onTap: _handleCheckIn,
      );
    } else if (selectedCheckedOut && nextShop != null) {
      return CenterActionData(
        color: AppTheme.primary,
        icon: Icons.arrow_forward_rounded,
        label: 'Next Shop',
        onTap: () {
          setState(() {
            _selectedShop = nextShop;
            _todayAttendance = _attendanceForShop(nextShop['id']?.toString());
          });
        },
      );
    } else {
      return CenterActionData(
        color: const Color(0xFF059669),
        icon: Icons.check_circle_rounded,
        label: 'Done',
        onTap: () {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Today\'s duty attendance for all assigned shops is completed.'),
              backgroundColor: AppTheme.success,
              duration: Duration(seconds: 2),
            ),
          );
        },
      );
    }
  }

  Widget _buildFloatingAddButton() {
    final shopAnimation = CurvedAnimation(
      parent: _addMenuAnimationController,
      curve: const Interval(0.0, 0.7, curve: Curves.easeOutBack),
      reverseCurve: const Interval(0.3, 1.0, curve: Curves.easeInCubic),
    );
    final employeeAnimation = CurvedAnimation(
      parent: _addMenuAnimationController,
      curve: const Interval(0.25, 1.0, curve: Curves.easeOutBack),
      reverseCurve: const Interval(0.0, 0.7, curve: Curves.easeInCubic),
    );

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        if (_isAddMenuOpen) ...[
          _buildAnimatedSpeedDialItem(
            animation: employeeAnimation,
            icon: Icons.badge_rounded,
            label: 'Employee',
            color: const Color(0xFF059669),
            bgColor: const Color(0xFFD1FAE5),
            onTap: _showAddEmployeeDialog,
          ),
          _buildAnimatedSpeedDialItem(
            animation: shopAnimation,
            icon: Icons.storefront_rounded,
            label: 'Shop',
            color: const Color(0xFFEA580C),
            bgColor: const Color(0xFFFFEDD5),
            onTap: _showAddShopDialog,
          ),
        ],
        Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(28),
            onTap: _toggleAddMenu,
            child: AnimatedBuilder(
              animation: _addMenuAnimationController,
              builder: (context, child) {
                final color = Color.lerp(
                      AppTheme.primary,
                      const Color(0xFF475569),
                      _addMenuAnimationController.value,
                    ) ??
                    AppTheme.primary;
                return Container(
                  width: 52,
                  height: 52,
                  decoration: BoxDecoration(
                    color: color,
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: color.withOpacity(0.35),
                        blurRadius: 10,
                        offset: const Offset(0, 4),
                      ),
                    ],
                  ),
                  child: RotationTransition(
                    turns: _rotateAnimation,
                    child: const Icon(
                      Icons.add_rounded,
                      color: Colors.white,
                      size: 30,
                    ),
                  ),
                );
              },
            ),
          ),
        ),
        const SizedBox(height: 12),
        Material(
          color: Colors.transparent,
          child: InkWell(
            borderRadius: BorderRadius.circular(28),
            onTap: () {
              _closeAddMenu();
              _bellKey.currentState?.openSendMessage();
            },
            child: Container(
              width: 52,
              height: 52,
              decoration: BoxDecoration(
                color: AppTheme.primary,
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(
                    color: AppTheme.primary.withOpacity(0.35),
                    blurRadius: 10,
                    offset: const Offset(0, 4),
                  ),
                ],
              ),
              child: const Padding(
                padding: EdgeInsets.only(left: 3),
                child: Icon(
                  Icons.send_rounded,
                  color: Colors.white,
                  size: 24,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildAnimatedSpeedDialItem({
    required Animation<double> animation,
    required IconData icon,
    required String label,
    required Color color,
    required Color bgColor,
    required VoidCallback onTap,
  }) {
    return ScaleTransition(
      scale: animation,
      alignment: Alignment.bottomRight,
      child: FadeTransition(
        opacity: animation,
        child: SlideTransition(
          position: Tween<Offset>(
            begin: const Offset(0.0, 0.45),
            end: Offset.zero,
          ).animate(animation),
          child: Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Material(
                  elevation: 3,
                  borderRadius: BorderRadius.circular(8),
                  color: Colors.white,
                  child: InkWell(
                    borderRadius: BorderRadius.circular(8),
                    onTap: () {
                      _closeAddMenu();
                      Future.delayed(const Duration(milliseconds: 140), () {
                        if (mounted) onTap();
                      });
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                      child: Text(
                        label,
                        style: const TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                          color: AppTheme.textPrimary,
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Material(
                  elevation: 4,
                  shape: const CircleBorder(),
                  color: bgColor,
                  child: InkWell(
                    customBorder: const CircleBorder(),
                    onTap: () {
                      _closeAddMenu();
                      Future.delayed(const Duration(milliseconds: 140), () {
                        if (mounted) onTap();
                      });
                    },
                    child: Container(
                      width: 48,
                      height: 48,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(color: color.withOpacity(0.4), width: 1.5),
                      ),
                      child: Icon(icon, color: color, size: 24),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _showAddShopDialog() {
    final formKey = GlobalKey<FormState>();
    final nameCtrl = TextEditingController();
    final addressCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final latCtrl = TextEditingController();
    final lngCtrl = TextEditingController();
    final radiusCtrl = TextEditingController(text: '100');
    bool isSubmitting = false;
    bool gettingLocation = false;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setModalState) {
          return Container(
            constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * 0.88),
            padding: EdgeInsets.only(
              left: 20,
              right: 20,
              top: 16,
              bottom: MediaQuery.of(context).viewInsets.bottom + 24,
            ),
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
            ),
            child: Form(
              key: formKey,
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Center(
                      child: Container(
                        width: 40,
                        height: 4,
                        decoration: BoxDecoration(color: Colors.grey.shade300, borderRadius: BorderRadius.circular(2)),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text('Add New Shop', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppTheme.primary)),
                        IconButton(icon: const Icon(Icons.close, color: Colors.grey), onPressed: () => Navigator.pop(ctx)),
                      ],
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: nameCtrl,
                      decoration: InputDecoration(
                        labelText: 'Shop Name *',
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      validator: (v) => (v == null || v.trim().isEmpty) ? 'Required' : null,
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: addressCtrl,
                      decoration: InputDecoration(
                        labelText: 'Address',
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: phoneCtrl,
                      keyboardType: TextInputType.phone,
                      decoration: InputDecoration(
                        labelText: 'Contact Phone',
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: TextFormField(
                            controller: latCtrl,
                            keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true),
                            decoration: InputDecoration(
                              labelText: 'Latitude *',
                              border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                            ),
                            validator: (v) => double.tryParse(v ?? '') == null ? 'Invalid' : null,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: TextFormField(
                            controller: lngCtrl,
                            keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true),
                            decoration: InputDecoration(
                              labelText: 'Longitude *',
                              border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                            ),
                            validator: (v) => double.tryParse(v ?? '') == null ? 'Invalid' : null,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    SizedBox(
                      width: double.infinity,
                      child: OutlinedButton.icon(
                        icon: gettingLocation
                            ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                            : const Icon(Icons.my_location_rounded, size: 18),
                        label: Text(gettingLocation ? 'Fetching GPS...' : 'Use Current GPS Location'),
                        onPressed: gettingLocation
                            ? null
                            : () async {
                                setModalState(() => gettingLocation = true);
                                final pos = await LocationService().getCurrentPosition();
                                setModalState(() {
                                  gettingLocation = false;
                                  if (pos != null) {
                                    latCtrl.text = pos.latitude.toStringAsFixed(6);
                                    lngCtrl.text = pos.longitude.toStringAsFixed(6);
                                  }
                                });
                              },
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: radiusCtrl,
                      keyboardType: TextInputType.number,
                      decoration: InputDecoration(
                        labelText: 'Geofence Radius (meters)',
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                    ),
                    const SizedBox(height: 20),
                    SizedBox(
                      width: double.infinity,
                      height: 48,
                      child: ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppTheme.primary,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                        onPressed: isSubmitting
                            ? null
                            : () async {
                                if (!formKey.currentState!.validate()) return;
                                setModalState(() => isSubmitting = true);
                                final res = await ApiService().createShop(
                                  name: nameCtrl.text.trim(),
                                  address: addressCtrl.text.trim(),
                                  phone: phoneCtrl.text.trim(),
                                  latitude: double.parse(latCtrl.text.trim()),
                                  longitude: double.parse(lngCtrl.text.trim()),
                                  geofenceRadius: double.tryParse(radiusCtrl.text.trim()) ?? 100,
                                  supervisorId: _supervisor?['id']?.toString(),
                                );
                                setModalState(() => isSubmitting = false);
                                if (!mounted || !ctx.mounted) return;
                                if (res['success'] == true) {
                                  Navigator.pop(ctx);
                                  _loadData();
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text('Shop "${nameCtrl.text.trim()}" created!'),
                                      backgroundColor: AppTheme.success,
                                    ),
                                  );
                                } else {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(res['message'] ?? 'Failed to create shop'),
                                      backgroundColor: Colors.red,
                                    ),
                                  );
                                }
                              },
                        child: Text(
                          isSubmitting ? 'Creating Shop...' : 'Create Shop',
                          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: Colors.white),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  void _showAddEmployeeDialog() {
    final formKey = GlobalKey<FormState>();
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final desigCtrl = TextEditingController(text: 'Store Staff');
    final deptCtrl = TextEditingController(text: 'Retail Operations');
    final addrCtrl = TextEditingController();
    String employeeType = 'PERMANENT';
    String? selectedShopId = _assignedShops.isNotEmpty ? _assignedShops.first['id']?.toString() : _assignedShop?['id']?.toString();
    bool isSubmitting = false;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setModalState) {
          return Container(
            constraints: BoxConstraints(maxHeight: MediaQuery.of(context).size.height * 0.90),
            padding: EdgeInsets.only(
              left: 20,
              right: 20,
              top: 16,
              bottom: MediaQuery.of(context).viewInsets.bottom + 24,
            ),
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
            ),
            child: Form(
              key: formKey,
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Center(
                      child: Container(
                        width: 40,
                        height: 4,
                        decoration: BoxDecoration(color: Colors.grey.shade300, borderRadius: BorderRadius.circular(2)),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text('Add New Employee', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppTheme.primary)),
                        IconButton(icon: const Icon(Icons.close, color: Colors.grey), onPressed: () => Navigator.pop(ctx)),
                      ],
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: nameCtrl,
                      decoration: InputDecoration(
                        labelText: 'Full Name *',
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      validator: (v) => (v == null || v.trim().isEmpty) ? 'Required' : null,
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: phoneCtrl,
                      keyboardType: TextInputType.phone,
                      decoration: InputDecoration(
                        labelText: 'Phone (10 digits) *',
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      validator: (v) => (v == null || v.replaceAll(RegExp(r'\D'), '').length < 10) ? 'Enter 10-digit phone' : null,
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: emailCtrl,
                      keyboardType: TextInputType.emailAddress,
                      decoration: InputDecoration(
                        labelText: 'Email Address *',
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      validator: (v) => (v == null || !v.contains('@')) ? 'Enter valid email' : null,
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      value: employeeType,
                      decoration: InputDecoration(
                        labelText: 'Employee Type *',
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      items: const [
                        DropdownMenuItem(value: 'PERMANENT', child: Text('Permanent Staff')),
                        DropdownMenuItem(value: 'TEMPORARY', child: Text('Temporary Staff')),
                        DropdownMenuItem(value: 'MARKETING_EXECUTIVE', child: Text('Marketing Executive')),
                      ],
                      onChanged: (v) => setModalState(() => employeeType = v ?? 'PERMANENT'),
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: desigCtrl,
                      decoration: InputDecoration(
                        labelText: 'Designation',
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: deptCtrl,
                      decoration: InputDecoration(
                        labelText: 'Department',
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                    ),
                    if (_assignedShops.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      DropdownButtonFormField<String?>(
                        value: _assignedShops.any((s) => s['id']?.toString() == selectedShopId) ? selectedShopId : null,
                        decoration: InputDecoration(
                          labelText: 'Assigned Shop',
                          border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                        items: [
                          const DropdownMenuItem<String?>(value: null, child: Text('None')),
                          ..._assignedShops.map(
                            (s) => DropdownMenuItem<String?>(
                              value: s['id']?.toString(),
                              child: Text(s['name']?.toString() ?? 'Shop', overflow: TextOverflow.ellipsis),
                            ),
                          ),
                        ],
                        onChanged: (v) => setModalState(() => selectedShopId = v),
                      ),
                    ],
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: addrCtrl,
                      decoration: InputDecoration(
                        labelText: 'Address',
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                    ),
                    const SizedBox(height: 20),
                    SizedBox(
                      width: double.infinity,
                      height: 48,
                      child: ElevatedButton(
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppTheme.primary,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                        onPressed: isSubmitting
                            ? null
                            : () async {
                                if (!formKey.currentState!.validate()) return;
                                setModalState(() => isSubmitting = true);
                                final cleanPh = phoneCtrl.text.replaceAll(RegExp(r'\D'), '');
                                final res = await ApiService().createEmployee(
                                  fullName: nameCtrl.text.trim(),
                                  phone: cleanPh.startsWith('91') && cleanPh.length > 10
                                      ? cleanPh.substring(cleanPh.length - 10)
                                      : cleanPh,
                                  email: emailCtrl.text.trim().toLowerCase(),
                                  employeeType: employeeType,
                                  designation: desigCtrl.text.trim().isEmpty ? null : desigCtrl.text.trim(),
                                  department: deptCtrl.text.trim().isEmpty ? null : deptCtrl.text.trim(),
                                  currentShopId: selectedShopId,
                                  supervisorId: _supervisor?['id']?.toString(),
                                  address: addrCtrl.text.trim().isEmpty ? null : addrCtrl.text.trim(),
                                );
                                setModalState(() => isSubmitting = false);
                                if (!mounted || !ctx.mounted) return;
                                if (res['success'] == true) {
                                  Navigator.pop(ctx);
                                  _loadData();
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text('Employee "${nameCtrl.text.trim()}" created!'),
                                      backgroundColor: AppTheme.success,
                                    ),
                                  );
                                } else {
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(res['message'] ?? 'Failed to create employee'),
                                      backgroundColor: Colors.red,
                                    ),
                                  );
                                }
                              },
                        child: Text(
                          isSubmitting ? 'Creating Employee...' : 'Create Employee',
                          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: Colors.white),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _buildTeamAndShopsTab() {
    final activeSub = _manageSubTab ?? 0;
    return Column(
      children: [
        Container(
          color: Colors.white,
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
          child: Container(
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: const Color(0xFFF1F5F9),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                Expanded(
                  child: GestureDetector(
                    onTap: () => setState(() => _manageSubTab = 0),
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      padding: const EdgeInsets.symmetric(vertical: 9),
                      decoration: BoxDecoration(
                        color: activeSub == 0 ? Colors.white : Colors.transparent,
                        borderRadius: BorderRadius.circular(9),
                        boxShadow: activeSub == 0
                            ? [BoxShadow(color: const Color(0xFF0F172A).withOpacity(0.06), blurRadius: 6, offset: const Offset(0, 2))]
                            : null,
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.group_rounded, size: 15, color: activeSub == 0 ? AppTheme.primary : const Color(0xFF64748B)),
                          const SizedBox(width: 6),
                          Text(
                            'Team (${_teamEmployees.length})',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                              color: activeSub == 0 ? AppTheme.primary : const Color(0xFF64748B),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 4),
                Expanded(
                  child: GestureDetector(
                    onTap: () => setState(() => _manageSubTab = 1),
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      padding: const EdgeInsets.symmetric(vertical: 9),
                      decoration: BoxDecoration(
                        color: activeSub == 1 ? Colors.white : Colors.transparent,
                        borderRadius: BorderRadius.circular(9),
                        boxShadow: activeSub == 1
                            ? [BoxShadow(color: const Color(0xFF0F172A).withOpacity(0.06), blurRadius: 6, offset: const Offset(0, 2))]
                            : null,
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Icon(Icons.store_rounded, size: 15, color: activeSub == 1 ? AppTheme.primary : const Color(0xFF64748B)),
                          const SizedBox(width: 6),
                          Text(
                            'Shops (${_assignedShops.length})',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                              color: activeSub == 1 ? AppTheme.primary : const Color(0xFF64748B),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
        const Divider(height: 1, color: Color(0xFFE2E8F0)),
        Expanded(
          child: activeSub == 0 ? _buildTeamManagementTab() : _buildShopsTab(),
        ),
      ],
    );
  }

  Widget _buildCurrentTab(bool isCheckedIn, bool isCheckedOut, String supName) {
    if (_currentIndex == 1) {
      return _buildTeamAndShopsTab();
    } else if (_currentIndex == 2) {
      return const LateLogAndRequestsTab(roleLabel: 'Field Supervisor');
    } else if (_currentIndex == 3) {
      return const ProfileScreen(showAppBar: false);
    }
    return _buildOperationsTab(isCheckedIn, isCheckedOut, supName);
  }

  // --- TAB 0: OPERATIONS & PERSONAL ATTENDANCE ---
  Widget _buildOperationsTab(bool isCheckedIn, bool isCheckedOut, String supName) {
    return SingleChildScrollView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Greeting Header (First-time login only)
          if (_showWelcomeHeader) ...[
            Text(
              'Welcome, $supName',
              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: AppTheme.textPrimary),
            ),
            const SizedBox(height: 2),
            const Text(
              'Field Supervisor · Operations & Approvals',
              style: TextStyle(fontSize: 12, color: AppTheme.textSecondary, fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 16),
          ],

          // --- SUPERVISOR PERSONAL GPS ATTENDANCE CARD ---
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFBAE6FD)),
              boxShadow: [
                BoxShadow(color: AppTheme.primary.withOpacity(0.06), blurRadius: 10, offset: const Offset(0, 4)),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Builder(
                  builder: (_) {
                    final currentShop = _currentShop;
                    final shopWindow = ShopTimeHelper.resolve(currentShop);
                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Row(
                              children: [
                                Icon(Icons.fingerprint_rounded, color: AppTheme.primary, size: 20),
                                SizedBox(width: 8),
                                Text(
                                  'My Duty Attendance',
                                  style: TextStyle(fontWeight: FontWeight.w900, fontSize: 13, color: AppTheme.primaryDark),
                                ),
                              ],
                            ),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                              decoration: BoxDecoration(
                                color: const Color(0xFFE8EEF9),
                                borderRadius: BorderRadius.circular(6),
                              ),
                              child: Text(
                                shopWindow.status == 'UNASSIGNED'
                                    ? (_assignedShift?['name'] ?? 'Shop Duty')
                                    : shopWindow.label,
                                style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: AppTheme.primary),
                              ),
                            ),
                          ],
                        ),
                        if (_assignedShops.isNotEmpty) ...[
                          const SizedBox(height: 10),
                          SizedBox(
                            height: 36,
                            child: ListView.separated(
                              scrollDirection: Axis.horizontal,
                              itemCount: _assignedShops.length,
                              separatorBuilder: (_, __) => const SizedBox(width: 8),
                              itemBuilder: (_, idx) {
                                final s = Map<String, dynamic>.from(_assignedShops[idx] as Map);
                                final sId = s['id']?.toString();
                                final isSelected = sId == currentShop?['id']?.toString();
                                final att = _attendanceForShop(sId);
                                final sCheckedIn = att != null && att['checkInTime'] != null;
                                final sCheckedOut = att != null && att['checkOutTime'] != null;
                                final sPaused = sCheckedIn && !sCheckedOut && att['activePauseType'] != null;

                                Color chipBg = isSelected ? AppTheme.primary : const Color(0xFFF1F5F9);
                                Color chipText = isSelected ? Colors.white : const Color(0xFF334155);
                                IconData? statusIcon;
                                if (sCheckedOut) {
                                  statusIcon = Icons.check_circle_rounded;
                                  if (!isSelected) chipBg = const Color(0xFFECFDF5);
                                  if (!isSelected) chipText = const Color(0xFF047857);
                                } else if (sPaused) {
                                  statusIcon = Icons.pause_circle_filled_rounded;
                                  if (!isSelected) chipBg = const Color(0xFFFFFBEB);
                                  if (!isSelected) chipText = const Color(0xFFB45309);
                                } else if (sCheckedIn) {
                                  statusIcon = Icons.radio_button_checked_rounded;
                                  if (!isSelected) chipBg = const Color(0xFFEFF6FF);
                                  if (!isSelected) chipText = AppTheme.primary;
                                }

                                return InkWell(
                                  borderRadius: BorderRadius.circular(18),
                                  onTap: () {
                                    setState(() {
                                      _selectedShop = s;
                                      _todayAttendance = _attendanceForShop(sId);
                                    });
                                  },
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                    decoration: BoxDecoration(
                                      color: chipBg,
                                      borderRadius: BorderRadius.circular(18),
                                      border: Border.all(
                                        color: isSelected ? AppTheme.primary : const Color(0xFFCBD5E1),
                                      ),
                                    ),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        if (statusIcon != null) ...[
                                          Icon(statusIcon, size: 14, color: chipText),
                                          const SizedBox(width: 5),
                                        ],
                                        Text(
                                          s['name']?.toString() ?? 'Shop ${idx + 1}',
                                          style: TextStyle(
                                            fontSize: 11,
                                            fontWeight: FontWeight.w700,
                                            color: chipText,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                );
                              },
                            ),
                          ),
                        ],
                        const SizedBox(height: 8),
                        if (_forgotPauseSecondsLeft != null) ...[
                          Container(
                            margin: const EdgeInsets.only(bottom: 10),
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                            decoration: BoxDecoration(
                              color: (_forgotPauseSecondsLeft ?? 0) <= 30
                                  ? const Color(0xFFFEF2F2)
                                  : const Color(0xFFFFFBEB),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(
                                color: (_forgotPauseSecondsLeft ?? 0) <= 30
                                    ? const Color(0xFFFCA5A5)
                                    : const Color(0xFFFCD34D),
                              ),
                            ),
                            child: Row(
                              children: [
                                Icon(
                                  Icons.warning_amber_rounded,
                                  color: (_forgotPauseSecondsLeft ?? 0) <= 30
                                      ? const Color(0xFFDC2626)
                                      : const Color(0xFFD97706),
                                  size: 20,
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    (_forgotPauseSecondsLeft ?? 0) > 0
                                        ? 'Left ${_leftShopNameAlert ?? 'shop'} without pausing · ${_forgotPauseSecondsLeft}s left'
                                        : 'You forgot to pause/checkout from ${_leftShopNameAlert ?? 'shop'}!',
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w800,
                                      color: (_forgotPauseSecondsLeft ?? 0) <= 30
                                          ? const Color(0xFF991B1B)
                                          : const Color(0xFF92400E),
                                    ),
                                  ),
                                ),
                                TextButton(
                                  onPressed: _openPauseReportDialog,
                                  style: TextButton.styleFrom(
                                    backgroundColor: const Color(0xFF7C3AED),
                                    foregroundColor: Colors.white,
                                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                    minimumSize: Size.zero,
                                  ),
                                  child: const Text('Pause Now', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800)),
                                ),
                              ],
                            ),
                          ),
                        ],
                        Row(
                          children: [
                            const Icon(Icons.location_on_rounded, size: 14, color: AppTheme.accent),
                            const SizedBox(width: 4),
                            Expanded(
                              child: Text(
                                currentShop?['name'] ?? 'No Shop Assigned',
                                style: const TextStyle(fontSize: 11, color: AppTheme.textSecondary, fontWeight: FontWeight.w600),
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        Builder(
                          builder: (_) {
                            final selAtt = _attendanceForShop(currentShop?['id']?.toString());
                            final selCheckedIn = selAtt != null && selAtt['checkInTime'] != null;
                            final selCheckedOut = selAtt != null && selAtt['checkOutTime'] != null;
                            final isClosed = shopWindow.status == 'CLOSED';
                            final todayLate = selAtt != null &&
                                (selAtt['isLateArrival'] == true || selAtt['status'] == 'LATE');
                            final activePauseType = selAtt?['activePauseType']?.toString();
                            final activePauseStart = selAtt?['activePauseStart'] != null
                                ? DateTime.tryParse(selAtt!['activePauseStart'].toString())?.toLocal()
                                : null;

                            String formatIsoTime(dynamic iso) {
                              if (iso == null) return '-';
                              final dt = DateTime.tryParse(iso.toString())?.toLocal();
                              return dt != null ? DateFormat('h:mm a').format(dt) : '-';
                            }

                            final Color rightBg = selCheckedIn && !selCheckedOut
                                ? (todayLate ? const Color(0xFFFFFBEB) : const Color(0xFFF0F9FF))
                                : selCheckedOut
                                    ? const Color(0xFFECFDF5)
                                    : const Color(0xFFF8FAFC);
                            final Color rightBorder = selCheckedIn && !selCheckedOut
                                ? (todayLate ? const Color(0xFFFCD34D) : const Color(0xFFBAE6FD))
                                : selCheckedOut
                                    ? const Color(0xFFA7F3D0)
                                    : const Color(0xFFE2E8F0);
                            final Color rightAccent = selCheckedIn && !selCheckedOut
                                ? (todayLate ? const Color(0xFFB45309) : AppTheme.primary)
                                : selCheckedOut
                                    ? const Color(0xFF047857)
                                    : const Color(0xFF64748B);

                            return IntrinsicHeight(
                              child: Row(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  // LEFT CARD: Shop Hours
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
                                              style: TextStyle(
                                                fontSize: 11.5,
                                                fontWeight: FontWeight.w800,
                                                color: AppTheme.error,
                                              ),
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

                                  // RIGHT CARD: Today's Status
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
                                                selCheckedIn && !selCheckedOut
                                                    ? (todayLate ? Icons.access_time_filled_rounded : Icons.verified_rounded)
                                                    : selCheckedOut
                                                        ? Icons.check_circle_rounded
                                                        : Icons.pending_actions_rounded,
                                                size: 14,
                                                color: rightAccent,
                                              ),
                                              const SizedBox(width: 5),
                                              Expanded(
                                                child: Text(
                                                  selCheckedIn && !selCheckedOut
                                                      ? (todayLate ? 'LATE ARRIVAL' : 'CHECKED IN')
                                                      : selCheckedOut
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
                                              if (selCheckedIn && !selCheckedOut && todayLate)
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
                                            selCheckedIn
                                                ? formatIsoTime(selAtt['checkInTime'])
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
                                          if (selCheckedIn &&
                                              !selCheckedOut &&
                                              activePauseType != null &&
                                              activePauseStart != null)
                                            Row(
                                              children: [
                                                Text(
                                                  activePauseType == 'BREAK' ? 'On Break · ' : 'On Lunch · ',
                                                  style: TextStyle(
                                                    fontSize: 10.5,
                                                    fontWeight: FontWeight.w800,
                                                    color: activePauseType == 'BREAK'
                                                        ? const Color(0xFFD97706)
                                                        : const Color(0xFF0284C7),
                                                  ),
                                                ),
                                                LivePauseTimerText(
                                                  startTime: activePauseStart,
                                                  style: TextStyle(
                                                    fontSize: 11,
                                                    fontWeight: FontWeight.w900,
                                                    color: activePauseType == 'BREAK'
                                                        ? const Color(0xFFD97706)
                                                        : const Color(0xFF0284C7),
                                                  ),
                                                ),
                                              ],
                                            )
                                          else
                                            Text(
                                              selCheckedIn && !selCheckedOut
                                                  ? 'Within ${(selAtt['checkInDistance'] as num?)?.round() ?? 0}m · Tap center btn'
                                                  : selCheckedOut
                                                      ? 'Out: ${formatIsoTime(selAtt['checkOutTime'])}'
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
                      ],
                    );
                  },
                ),
                const SizedBox(height: 14),

                if (_currentShop != null) ...[
                  GeofenceRadarCard(
                    shopName: (_currentShop!['name'] ?? 'Assigned Shop').toString(),
                    shopAddress: _currentShop!['address']?.toString(),
                    shopLat: (_currentShop!['latitude'] as num?)?.toDouble() ?? 0.0,
                    shopLng: (_currentShop!['longitude'] as num?)?.toDouble() ?? 0.0,
                    geofenceRadiusMeters: (_currentShop!['geofenceRadius'] as num?)?.toDouble() ?? 100.0,
                    userLat: _currentLat,
                    userLng: _currentLng,
                    distanceMeters: (_currentLat != null && _currentLng != null)
                        ? LocationService().calculateDistance(
                            _currentLat!,
                            _currentLng!,
                            (_currentShop!['latitude'] as num?)?.toDouble() ?? 0.0,
                            (_currentShop!['longitude'] as num?)?.toDouble() ?? 0.0,
                          )
                        : _currentDistance,
                    gpsAccuracyMeters: _gpsAccuracy,
                    isLocating: _isLocating ?? false,
                    onRefreshLocation: _refreshLiveLocation,
                  ),
                  const SizedBox(height: 14),
                ],

                Builder(
                  builder: (_) {
                    final selAtt = _attendanceForShop(_currentShop?['id']?.toString());
                    final selCheckedOut = selAtt != null && selAtt['checkOutTime'] != null;
                    final nextShop = _nextUnvisitedShop(excludeShopId: _currentShop?['id']?.toString());

                    if (!selCheckedOut) {
                      return const SizedBox.shrink();
                    }

                    return Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: const Color(0xFFECFDF5),
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: const Color(0xFFA7F3D0)),
                          ),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              const Row(
                                children: [
                                  Icon(Icons.verified_rounded, color: Color(0xFF059669), size: 18),
                                  SizedBox(width: 6),
                                  Text(
                                    'SHOP VISIT COMPLETED',
                                    style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: Color(0xFF065F46)),
                                  ),
                                ],
                              ),
                              Text(
                                '${ShopTimeHelper.formatIsoTime(selAtt['checkInTime'])} – ${ShopTimeHelper.formatIsoTime(selAtt['checkOutTime'])}',
                                style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Color(0xFF065F46)),
                              ),
                            ],
                          ),
                        ),
                        if (nextShop != null) ...[
                          const SizedBox(height: 10),
                          SizedBox(
                            width: double.infinity,
                            height: 44,
                            child: ElevatedButton.icon(
                              onPressed: () {
                                setState(() {
                                  _selectedShop = nextShop;
                                  _todayAttendance = _attendanceForShop(nextShop['id']?.toString());
                                });
                              },
                              style: ElevatedButton.styleFrom(
                                backgroundColor: AppTheme.primary,
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                              ),
                              icon: const Icon(Icons.storefront_rounded, size: 18),
                              label: Text(
                                'Continue to ${nextShop['name']}',
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 12),
                              ),
                            ),
                          ),
                        ],
                      ],
                    );
                  },
                ),
              ],
            ),
          ),
          const SizedBox(height: 20),

          // Overview KPI Summary
          Row(
            children: [
              Expanded(child: _summaryCard('${_teamEmployees.length}', 'Team Members', Icons.badge_rounded)),
              const SizedBox(width: 10),
              Expanded(child: _summaryCard('${_assignedShops.length}', 'Assigned Shops', Icons.store_rounded)),
              const SizedBox(width: 10),
              Expanded(child: _summaryCard('${_leaveRequests.length}', 'Pending Leaves', Icons.pending_actions_rounded)),
            ],
          ),
          const SizedBox(height: 24),

          // Leave Approval Queue
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text('Leave Approval Queue', style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
              Text('${_leaveRequests.length} pending', style: const TextStyle(fontSize: 12, color: Colors.orange, fontWeight: FontWeight.bold)),
            ],
          ),
          const SizedBox(height: 10),

          if (_leaveRequests.isEmpty)
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: const Center(
                child: Text('All team leave requests reviewed!', style: TextStyle(color: Colors.grey, fontSize: 12)),
              ),
            )
          else
            ListView.separated(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: _leaveRequests.length,
              separatorBuilder: (_, __) => const SizedBox(height: 10),
              itemBuilder: (context, idx) {
                final req = _leaveRequests[idx];
                final empName = req['employee']?['fullName'] ?? 'Employee';
                final days = req['totalDays'] ?? 1;
                final reason = req['reason'] ?? '';

                return Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(empName, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                          Text('$days Day(s) Leave', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.orange)),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text('"$reason"', style: const TextStyle(fontSize: 11, color: Colors.grey, fontStyle: FontStyle.italic)),
                      const SizedBox(height: 12),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.end,
                        children: [
                          OutlinedButton(
                            style: OutlinedButton.styleFrom(
                              foregroundColor: AppTheme.error,
                              side: const BorderSide(color: AppTheme.error),
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                            ),
                            onPressed: () => _handleRejectLeave(req['id']),
                            child: const Text('Reject', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                          ),
                          const SizedBox(width: 8),
                          ElevatedButton(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: AppTheme.primary,
                              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                            ),
                            onPressed: () => _handleApproveLeave(req['id']),
                            child: const Text('Approve & Replace', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
                          ),
                        ],
                      ),
                    ],
                  ),
                );
              },
            ),
        ],
      ),
    );
  }

  // --- TAB 1: TEAM MANAGEMENT & SHIFTS ---
  Widget _buildTeamManagementTab() {
    return ListView.separated(
      padding: const EdgeInsets.all(14),
      itemCount: _teamEmployees.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (context, idx) {
        final emp = _teamEmployees[idx];
        String shop = 'Madithope Shop';
        if (emp['shopAssignments'] is List && (emp['shopAssignments'] as List).isNotEmpty) {
          final firstAssign = (emp['shopAssignments'] as List)[0];
          shop = firstAssign['shop']?['name']?.toString() ?? 'Madithope Shop';
        }

        return Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: const Color(0xFFE2E8F0)),
          ),
          child: Row(
            children: [
              UserAvatar(
                name: (emp['fullName'] ?? 'E').toString(),
                photoUrl: UserAvatar.extractPhoto(emp),
                size: 40,
                backgroundColor: const Color(0xFFE8EEF9),
                textColor: AppTheme.primary,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(emp['fullName'] ?? 'Team Member', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                    Text('${emp['employeeCode']} · ${emp['designation']}', style: const TextStyle(fontSize: 11, color: Colors.grey)),
                    const SizedBox(height: 4),
                    Row(
                      children: [
                        const Icon(Icons.location_on, size: 12, color: AppTheme.accent),
                        const SizedBox(width: 4),
                        Expanded(
                          child: Text(
                            shop,
                            style: const TextStyle(fontSize: 10, color: AppTheme.textSecondary),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: emp['employmentStatus'] == 'ACTIVE' ? const Color(0xFFECFDF5) : const Color(0xFFFEE2E2),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  emp['employmentStatus'] ?? 'ACTIVE',
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.bold,
                    color: emp['employmentStatus'] == 'ACTIVE' ? AppTheme.success : AppTheme.error,
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  // --- TAB 2: ASSIGNED SHOPS ---
  Widget _buildShopsTab() {
    final shops = _assignedShops.isEmpty ? [
      {'name': 'Madithope Shop · Grocery Section', 'geofenceRadius': 100, 'address': 'No. 14, Madithope Main Road, Chennai'},
      {'name': 'New Bus Stand Shop · Electronics Hub', 'geofenceRadius': 120, 'address': 'Shop 5-8, Central Complex, Chennai'},
      {'name': 'Puduppettai Shop · Department Store', 'geofenceRadius': 100, 'address': '42, Bazaar Street, Puduppettai, Chennai'},
    ] : _assignedShops;

    return ListView.separated(
      padding: const EdgeInsets.all(14),
      itemCount: shops.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (context, idx) {
        final s = Map<String, dynamic>.from(shops[idx] as Map);
        final sId = s['id']?.toString();
        final att = _attendanceForShop(sId);
        final sCheckedIn = att != null && att['checkInTime'] != null;
        final sCheckedOut = att != null && att['checkOutTime'] != null;
        final sPaused = sCheckedIn && !sCheckedOut && att['activePauseType'] != null;
        final isSelected = sId != null && sId == _currentShop?['id']?.toString();

        String visitLabel = 'Not Visited';
        Color visitColor = const Color(0xFF64748B);
        Color visitBg = const Color(0xFFF1F5F9);
        if (sCheckedOut) {
          visitLabel = 'Completed';
          visitColor = const Color(0xFF047857);
          visitBg = const Color(0xFFECFDF5);
        } else if (sPaused) {
          visitLabel = 'Paused';
          visitColor = const Color(0xFFB45309);
          visitBg = const Color(0xFFFFFBEB);
        } else if (sCheckedIn) {
          visitLabel = 'Active';
          visitColor = AppTheme.primary;
          visitBg = const Color(0xFFEFF6FF);
        }

        return InkWell(
          borderRadius: BorderRadius.circular(12),
          onTap: sId == null
              ? null
              : () {
                  setState(() {
                    _selectedShop = s;
                    _todayAttendance = att;
                    _currentIndex = 0;
                  });
                },
          child: Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: isSelected ? AppTheme.primary : const Color(0xFFE2E8F0),
                width: isSelected ? 1.5 : 1,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(s['name'] ?? 'Shop Location', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: visitBg,
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text(visitLabel, style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: visitColor)),
                    ),
                    const SizedBox(width: 6),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF0FDF4),
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(color: const Color(0xFFBBF7D0)),
                      ),
                      child: Text('${s['geofenceRadius'] ?? 100}m Radius', style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: AppTheme.success)),
                    ),
                  ],
                ),
                const SizedBox(height: 4),
                Text(s['address'] ?? 'Tamil Nadu, India', style: const TextStyle(fontSize: 11, color: Colors.grey)),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _summaryCard(String val, String label, IconData icon) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: AppTheme.primary, size: 20),
          const SizedBox(height: 6),
          Text(val, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppTheme.textPrimary)),
          Text(label, style: const TextStyle(fontSize: 10, color: Colors.grey)),
        ],
      ),
    );
  }
}
