import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../constants/theme.dart';
import '../../services/api_service.dart';
import '../../services/location_service.dart';
import '../../services/notification_service.dart';
import '../../widgets/elevated_bottom_nav_bar.dart';
import '../../widgets/kvr_loading_animation.dart';
import '../../widgets/late_log_requests_tab.dart';
import '../../widgets/live_pause_timer.dart';
import '../../widgets/notification_bell.dart';
import '../../widgets/password_reminder_dialog.dart';
import '../../widgets/result_badge.dart';
import '../../widgets/user_avatar.dart';
import '../profile_screen.dart';

class ManagerHomeScreen extends StatefulWidget {
  const ManagerHomeScreen({super.key});

  @override
  State<ManagerHomeScreen> createState() => _ManagerHomeScreenState();
}

class _ManagerHomeScreenState extends State<ManagerHomeScreen>
    with SingleTickerProviderStateMixin {
  int _currentIndex = 0;
  int? _manageSubTab; // 0 = Shops, 1 = Supervisors
  bool _isLoading = true;
  bool _isPunching = false;
  bool _isAddMenuOpen = false;
  bool? _isDutyMenuOpen;
  String? _activePauseType; // 'BREAK' | 'LUNCH' | null
  DateTime? _activePauseStart;
  int? _totalBreakMinutes;
  int? _totalLunchMinutes;

  Map<String, dynamic>? _user;
  Map<String, dynamic>? _employee;
  Map<String, dynamic>? _todayAttendance;
  List<dynamic> _shops = [];
  List<dynamic> _supervisors = [];
  List<dynamic> _employees = [];
  List<dynamic> _leaveRequests = [];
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
    _loadAllData();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) PasswordReminderHelper.checkAndShowDailyReminder(context);
    });
  }

  @override
  void dispose() {
    _addMenuAnimationController.dispose();
    super.dispose();
  }

  void _toggleAddMenu() {
    _closeDutyMenu();
    setState(() {
      _isAddMenuOpen = !_isAddMenuOpen;
      if (_isAddMenuOpen) {
        _addMenuAnimationController.forward();
      } else {
        _addMenuAnimationController.reverse();
      }
    });
  }

  void _closeAddMenu() {
    if (_isAddMenuOpen) {
      setState(() {
        _isAddMenuOpen = false;
        _addMenuAnimationController.reverse();
      });
    }
  }

  void _toggleDutyMenu() {
    _closeAddMenu();
    setState(() {
      _isDutyMenuOpen = !(_isDutyMenuOpen ?? false);
    });
  }

  void _closeDutyMenu() {
    if (_isDutyMenuOpen == true) {
      setState(() => _isDutyMenuOpen = false);
    }
  }

  Future<void> _loadAllData() async {
    setState(() => _isLoading = true);
    try {
      final results = await Future.wait<dynamic>([
        _loadPersonal(),
        ApiService().getShops(),
        ApiService().getSupervisors(),
        ApiService().getEmployees(),
        ApiService().getLeaveRequests(status: 'PENDING'),
      ]);
      _shops = (results[1] as List<dynamic>?) ?? [];
      _supervisors = (results[2] as List<dynamic>?) ?? [];
      _employees = (results[3] as List<dynamic>?) ?? [];
      _leaveRequests = (results[4] as List<dynamic>?) ?? [];
    } catch (_) {}
    if (!mounted) return;
    setState(() => _isLoading = false);
  }

  Future<void> _loadPersonal() async {
    final meRes = await ApiService().getMe();
    if (meRes['success'] == true && meRes['user'] != null) {
      _user = meRes['user'];
      _employee = _user?['employee'];
      _todayAttendance = null;
      if (_employee != null) {
        final history = await ApiService().getAttendanceHistory(_employee!['id'].toString());
        final todayStr = DateFormat('yyyy-MM-dd').format(DateTime.now());
        for (final rec in history) {
          final rawDate = rec['date']?.toString() ?? '';
          final checkInLocal = rec['checkInTime'] != null
              ? DateFormat('yyyy-MM-dd').format(DateTime.parse(rec['checkInTime'].toString()).toLocal())
              : '';
          if (checkInLocal == todayStr || rawDate.startsWith(todayStr)) {
            _todayAttendance = rec;
            break;
          }
        }
        await _loadTodayBreaks();
      }
    } else {
      _user = ApiService().currentUser;
    }
  }

  String _breakPrefKey() {
    final empId = _employee?['id']?.toString() ?? 'mgr';
    return 'mgr_breaks_${empId}_${DateFormat('yyyy-MM-dd').format(DateTime.now())}';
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
        final dbLogs = att['pauseLogs'] as List?;

        if (dbActiveType != null || dbBreakMins > 0 || dbLunchMins > 0 || (dbLogs != null && dbLogs.isNotEmpty)) {
          if (mounted) {
            setState(() {
              _activePauseType = dbActiveType;
              _activePauseStart = dbActiveStart;
              _totalBreakMinutes = dbBreakMins;
              _totalLunchMinutes = dbLunchMins;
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
          });
        }
        return;
      }
      final map = jsonDecode(raw) as Map<String, dynamic>;
      if (mounted) {
        setState(() {
          _activePauseType = map['activeType']?.toString();
          _activePauseStart = map['activeStart'] != null ? DateTime.tryParse(map['activeStart'].toString()) : null;
          _totalBreakMinutes = (map['breakMins'] as num?)?.toInt() ?? 0;
          _totalLunchMinutes = (map['lunchMins'] as num?)?.toInt() ?? 0;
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
        }),
      );
    } catch (_) {}
  }

  Future<void> _togglePause(String type) async {
    final now = DateTime.now();
    int breakMins = _totalBreakMinutes ?? 0;
    int lunchMins = _totalLunchMinutes ?? 0;
    String msg;

    if (_activePauseType == type) {
      final elapsed = _activePauseStart != null
          ? now.difference(_activePauseStart!).inMinutes.clamp(1, 480)
          : 1;
      if (type == 'BREAK') {
        breakMins += elapsed;
        msg = 'Break ended (${elapsed}m) · Back on duty!';
      } else {
        lunchMins += elapsed;
        msg = 'Lunch ended (${elapsed}m) · Back on duty!';
      }
      setState(() {
        _activePauseType = null;
        _activePauseStart = null;
        _totalBreakMinutes = breakMins;
        _totalLunchMinutes = lunchMins;
      });
    } else {
      if (_activePauseType != null && _activePauseStart != null) {
        final prevElapsed = now.difference(_activePauseStart!).inMinutes.clamp(1, 480);
        if (_activePauseType == 'BREAK') {
          breakMins += prevElapsed;
        } else {
          lunchMins += prevElapsed;
        }
      }
      setState(() {
        _activePauseType = type;
        _activePauseStart = now;
        _totalBreakMinutes = breakMins;
        _totalLunchMinutes = lunchMins;
      });
      final label = type == 'BREAK' ? 'Break' : 'Lunch';
      msg = '$label started at ${DateFormat('h:mm a').format(now)}';
    }

    await _saveTodayBreaks();
    ApiService()
        .toggleAttendancePause(
          type: type,
          employeeId: _employee?['id']?.toString(),
        )
        .then((res) {
      if (res['success'] == true && res['attendance'] is Map && mounted) {
        final updatedAtt = Map<String, dynamic>.from(res['attendance'] as Map);
        setState(() {
          _todayAttendance = updatedAtt;
          _totalBreakMinutes = (updatedAtt['breakMinutes'] as num?)?.toInt() ?? _totalBreakMinutes;
          _totalLunchMinutes = (updatedAtt['lunchMinutes'] as num?)?.toInt() ?? _totalLunchMinutes;
        });
      }
    });

    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        backgroundColor: type == 'BREAK' ? const Color(0xFFD97706) : const Color(0xFF0284C7),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  Future<void> _handleCheckInOut() async {
    if (_employee == null) {
      _snack('No employee profile linked for attendance.', isError: true);
      return;
    }
    setState(() => _isPunching = true);
    try {
      double lat = 0;
      double lng = 0;
      try {
        final pos = await LocationService().getCurrentPosition();
        if (pos != null) {
          lat = pos.latitude;
          lng = pos.longitude;
        }
      } catch (_) {}

      final isCheckedIn = _todayAttendance != null &&
          _todayAttendance!['checkInTime'] != null &&
          _todayAttendance!['checkOutTime'] == null;

      final mgrName = _user?['name']?.toString() ?? 'Operations Manager';
      final shopName = _employee!['assignedShop']?['name']?.toString() ??
          (_shops.isNotEmpty ? _shops.first['name']?.toString() ?? 'HQ / Field Operations' : 'HQ / Field Operations');

      Map<String, dynamic> res;
      if (isCheckedIn) {
        res = await ApiService().checkOutGPS(
          employeeId: _employee!['id'].toString(),
          latitude: lat,
          longitude: lng,
        );
      } else {
        final shopId = _employee!['assignedShop']?['id']?.toString() ??
            (_shops.isNotEmpty ? _shops.first['id']?.toString() ?? '' : '');
        res = await ApiService().checkInGPS(
          employeeId: _employee!['id'].toString(),
          shopId: shopId,
          latitude: lat,
          longitude: lng,
        );
      }

      if (res['success'] == true) {
        final nowStr = DateFormat('h:mm a').format(DateTime.now());
        if (isCheckedIn) {
          final hours = res['details']?['workingHours']?.toString() ?? '';
          NotificationService().showCheckOutNotification(
            name: mgrName,
            shopName: shopName,
            duration: hours,
          );
          _showAttendanceResultDialog(
            isSuccess: true,
            title: 'MANAGER CHECK-OUT RECORDED',
            subtitle: hours.isNotEmpty ? 'Working Hours: $hours' : 'Duty shift completed for today',
            shopName: shopName,
            time: nowStr,
          );
        } else {
          NotificationService().showCheckInNotification(name: mgrName, shopName: shopName);
          _showAttendanceResultDialog(
            isSuccess: true,
            title: 'MANAGER CHECK-IN VERIFIED',
            subtitle: 'Your duty attendance is now active',
            shopName: shopName,
            time: nowStr,
          );
        }
        await _loadPersonal();
      } else {
        _showAttendanceResultDialog(
          isSuccess: false,
          title: isCheckedIn ? 'CHECK-OUT FAILED' : 'CHECK-IN FAILED',
          subtitle: res['message']?.toString() ?? 'Attendance action failed',
          shopName: shopName,
          time: DateFormat('h:mm a').format(DateTime.now()),
        );
      }
    } catch (e) {
      _snack('Error: $e', isError: true);
    } finally {
      if (mounted) setState(() => _isPunching = false);
    }
  }

  void _showAttendanceResultDialog({
    required bool isSuccess,
    required String title,
    required String subtitle,
    required String shopName,
    required String time,
  }) {
    if (!mounted) return;
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        contentPadding: const EdgeInsets.all(24),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ResultBadge(isSuccess: isSuccess),
            const SizedBox(height: 16),
            Text(
              title,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 16.5,
                fontWeight: FontWeight.w900,
                color: isSuccess ? AppTheme.primaryDark : AppTheme.error,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              subtitle,
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 12.5, color: Colors.grey.shade600, height: 1.35),
            ),
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: Column(
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Time', style: TextStyle(fontSize: 11, color: Colors.grey)),
                      Text(time, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold)),
                    ],
                  ),
                  const Divider(height: 12),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Location', style: TextStyle(fontSize: 11, color: Colors.grey)),
                      Flexible(
                        child: Text(
                          shopName,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.bold),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 18),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: isSuccess ? AppTheme.primary : AppTheme.error,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                onPressed: () => Navigator.pop(ctx),
                child: const Text('Continue', style: TextStyle(fontWeight: FontWeight.bold)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _snack(String msg, {bool isError = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        backgroundColor: isError ? const Color(0xFFEF4444) : const Color(0xFF10B981),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  Future<void> _openCreateShopSheet() async {
    final nameCtrl = TextEditingController();
    final addressCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final latCtrl = TextEditingController();
    final lngCtrl = TextEditingController();
    final radiusCtrl = TextEditingController(text: '100');
    bool capturingGps = false;
    bool saving = false;

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setM) => Padding(
          padding: EdgeInsets.fromLTRB(20, 16, 20, MediaQuery.of(ctx).viewInsets.bottom + 24),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Add New Shop',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: AppTheme.primary),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: nameCtrl,
                  decoration: const InputDecoration(labelText: 'Shop Name *', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: addressCtrl,
                  decoration: const InputDecoration(labelText: 'Address / Location', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Shop Phone', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: latCtrl,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true),
                        decoration: const InputDecoration(labelText: 'Latitude *', border: OutlineInputBorder()),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        controller: lngCtrl,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true),
                        decoration: const InputDecoration(labelText: 'Longitude *', border: OutlineInputBorder()),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: capturingGps
                      ? null
                      : () async {
                          setM(() => capturingGps = true);
                          try {
                            final pos = await LocationService().getCurrentPosition();
                            if (pos != null) {
                              latCtrl.text = pos.latitude.toStringAsFixed(6);
                              lngCtrl.text = pos.longitude.toStringAsFixed(6);
                            } else {
                              _snack('Could not get GPS coordinates', isError: true);
                            }
                          } finally {
                            setM(() => capturingGps = false);
                          }
                        },
                  icon: capturingGps
                      ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                      : const Icon(Icons.my_location_rounded, size: 18),
                  label: Text(capturingGps ? 'Capturing GPS...' : 'Use Current GPS Coordinates'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: radiusCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Geofence Radius (meters)', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 16),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.primary,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: saving
                      ? null
                      : () async {
                          final name = nameCtrl.text.trim();
                          final lat = double.tryParse(latCtrl.text.trim());
                          final lng = double.tryParse(lngCtrl.text.trim());
                          if (name.isEmpty || lat == null || lng == null) {
                            _snack('Enter shop name and valid latitude/longitude', isError: true);
                            return;
                          }
                          setM(() => saving = true);
                          final res = await ApiService().createShop(
                            name: name,
                            latitude: lat,
                            longitude: lng,
                            address: addressCtrl.text.trim(),
                            phone: phoneCtrl.text.trim(),
                            geofenceRadius: double.tryParse(radiusCtrl.text.trim()) ?? 100.0,
                          );
                          setM(() => saving = false);
                          if (res['success'] == true) {
                            if (ctx.mounted) Navigator.pop(ctx);
                            _snack('Shop "$name" created successfully!');
                            _loadAllData();
                          } else {
                            _snack(res['message']?.toString() ?? 'Failed to create shop', isError: true);
                          }
                        },
                  child: saving
                      ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                      : const Text('Create Shop', style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _openCreateSupervisorSheet() async {
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final selectedShopIds = <String>{};
    bool saving = false;

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setM) => Padding(
          padding: EdgeInsets.fromLTRB(20, 16, 20, MediaQuery.of(ctx).viewInsets.bottom + 24),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Create & Assign Supervisor',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: AppTheme.primary),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Select one or multiple shops for this supervisor to handle.',
                  style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: nameCtrl,
                  decoration: const InputDecoration(labelText: 'Full Name *', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Phone Number *', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(labelText: 'Email (Optional)', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 12),
                Text(
                  'Assign Shops (${selectedShopIds.length} selected)',
                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: Color(0xFF1E293B)),
                ),
                const SizedBox(height: 6),
                if (_shops.isEmpty)
                  const Padding(
                    padding: EdgeInsets.symmetric(vertical: 8),
                    child: Text('No shops available yet. Add a shop first.', style: TextStyle(fontSize: 12, color: Colors.grey)),
                  )
                else
                  Container(
                    constraints: const BoxConstraints(maxHeight: 200),
                    decoration: BoxDecoration(
                      border: Border.all(color: const Color(0xFFCBD5E1)),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: ListView.builder(
                      shrinkWrap: true,
                      itemCount: _shops.length,
                      itemBuilder: (_, i) {
                        final s = _shops[i];
                        final id = s['id'].toString();
                        final checked = selectedShopIds.contains(id);
                        return CheckboxListTile(
                          dense: true,
                          value: checked,
                          activeColor: AppTheme.primary,
                          title: Text('${s['shopCode'] ?? ''} · ${s['name'] ?? ''}', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                          subtitle: s['district'] != null ? Text(s['district'].toString(), style: const TextStyle(fontSize: 11)) : null,
                          onChanged: (v) {
                            setM(() {
                              if (v == true) {
                                selectedShopIds.add(id);
                              } else {
                                selectedShopIds.remove(id);
                              }
                            });
                          },
                        );
                      },
                    ),
                  ),
                const SizedBox(height: 16),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.primary,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: saving
                      ? null
                      : () async {
                          final name = nameCtrl.text.trim();
                          final phone = phoneCtrl.text.trim();
                          if (name.isEmpty || phone.isEmpty) {
                            _snack('Enter supervisor name and phone number', isError: true);
                            return;
                          }
                          setM(() => saving = true);
                          final res = await ApiService().createSupervisor(
                            fullName: name,
                            phone: phone,
                            email: emailCtrl.text.trim(),
                            shopIds: selectedShopIds.toList(),
                          );
                          setM(() => saving = false);
                          if (res['success'] == true) {
                            if (ctx.mounted) Navigator.pop(ctx);
                            final d = res['data'] as Map<String, dynamic>?;
                            _showCredentialsDialog(
                              title: 'Supervisor Created',
                              name: name,
                              username: d?['username']?.toString() ?? '',
                              password: d?['tempPassword']?.toString() ?? '',
                            );
                            _loadAllData();
                          } else {
                            _snack(res['message']?.toString() ?? 'Failed to create supervisor', isError: true);
                          }
                        },
                  child: saving
                      ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                      : const Text('Create Supervisor', style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Future<void> _openAssignShopsSheet(Map<String, dynamic> supervisor) async {
    final currentShops = (supervisor['assignedShops'] as List<dynamic>? ?? []);
    final selectedShopIds = currentShops.map((s) => s['id'].toString()).toSet();
    bool saving = false;

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setM) => Padding(
          padding: EdgeInsets.fromLTRB(20, 16, 20, MediaQuery.of(ctx).viewInsets.bottom + 24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Assign Shops — ${supervisor['fullName'] ?? 'Supervisor'}',
                style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800, color: AppTheme.primary),
              ),
              const SizedBox(height: 4),
              Text(
                '${selectedShopIds.length} shop(s) selected · Supervisors can handle multiple shops.',
                style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
              ),
              const SizedBox(height: 12),
              ConstrainedBox(
                constraints: const BoxConstraints(maxHeight: 300),
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: _shops.length,
                  itemBuilder: (_, i) {
                    final s = _shops[i];
                    final id = s['id'].toString();
                    final checked = selectedShopIds.contains(id);
                    return CheckboxListTile(
                      dense: true,
                      value: checked,
                      activeColor: AppTheme.primary,
                      title: Text('${s['shopCode'] ?? ''} · ${s['name'] ?? ''}', style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                      subtitle: s['address'] != null ? Text(s['address'].toString(), maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 11)) : null,
                      onChanged: (v) {
                        setM(() {
                          if (v == true) {
                            selectedShopIds.add(id);
                          } else {
                            selectedShopIds.remove(id);
                          }
                        });
                      },
                    );
                  },
                ),
              ),
              const SizedBox(height: 14),
              ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppTheme.primary,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                ),
                onPressed: saving
                    ? null
                    : () async {
                        setM(() => saving = true);
                        final res = await ApiService().updateSupervisorShops(
                          supervisor['id'].toString(),
                          selectedShopIds.toList(),
                        );
                        setM(() => saving = false);
                        if (res['success'] == true) {
                          if (ctx.mounted) Navigator.pop(ctx);
                          _snack('Assigned ${selectedShopIds.length} shop(s) to ${supervisor['fullName']}');
                          _loadAllData();
                        } else {
                          _snack(res['message']?.toString() ?? 'Failed to update shops', isError: true);
                        }
                      },
                child: saving
                    ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                    : const Text('Save Shop Assignments', style: TextStyle(fontWeight: FontWeight.w700)),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _openCreateEmployeeSheet() async {
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final designationCtrl = TextEditingController(text: 'Retail Associate');
    String? selectedShopId = _shops.isNotEmpty ? _shops.first['id']?.toString() : null;
    String? selectedSupervisorId = _supervisors.isNotEmpty ? _supervisors.first['id']?.toString() : null;
    bool saving = false;

    await showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setM) => Padding(
          padding: EdgeInsets.fromLTRB(20, 16, 20, MediaQuery.of(ctx).viewInsets.bottom + 24),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Add New Employee',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: AppTheme.primary),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Create an employee account and assign their shop & supervisor.',
                  style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: nameCtrl,
                  decoration: const InputDecoration(labelText: 'Full Name *', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Phone Number *', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(labelText: 'Email Address *', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: designationCtrl,
                  decoration: const InputDecoration(labelText: 'Designation', border: OutlineInputBorder()),
                ),
                const SizedBox(height: 10),
                if (_shops.isNotEmpty)
                  DropdownButtonFormField<String>(
                    value: selectedShopId,
                    isExpanded: true,
                    decoration: const InputDecoration(labelText: 'Assign Shop', border: OutlineInputBorder()),
                    items: _shops
                        .map((s) => DropdownMenuItem<String>(
                              value: s['id']?.toString(),
                              child: Text(
                                '${s['shopCode'] ?? ''} · ${s['name'] ?? ''}',
                                overflow: TextOverflow.ellipsis,
                              ),
                            ))
                        .toList(),
                    onChanged: (val) => setM(() => selectedShopId = val),
                  ),
                const SizedBox(height: 10),
                if (_supervisors.isNotEmpty)
                  DropdownButtonFormField<String>(
                    value: selectedSupervisorId,
                    isExpanded: true,
                    decoration: const InputDecoration(labelText: 'Assign Supervisor', border: OutlineInputBorder()),
                    items: _supervisors
                        .map((sup) => DropdownMenuItem<String>(
                              value: sup['id']?.toString(),
                              child: Text(
                                '${sup['supervisorCode'] ?? ''} · ${sup['fullName'] ?? ''}',
                                overflow: TextOverflow.ellipsis,
                              ),
                            ))
                        .toList(),
                    onChanged: (val) => setM(() => selectedSupervisorId = val),
                  ),
                const SizedBox(height: 16),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF059669),
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: saving
                      ? null
                      : () async {
                          final name = nameCtrl.text.trim();
                          final phone = phoneCtrl.text.trim();
                          final email = emailCtrl.text.trim();
                          if (name.isEmpty || phone.isEmpty || email.isEmpty) {
                            _snack('Enter full name, phone, and email', isError: true);
                            return;
                          }
                          setM(() => saving = true);
                          final res = await ApiService().createEmployee(
                            fullName: name,
                            phone: phone,
                            email: email,
                            employeeType: 'PERMANENT',
                            designation: designationCtrl.text.trim().isEmpty
                                ? 'Retail Associate'
                                : designationCtrl.text.trim(),
                            currentShopId: selectedShopId,
                            supervisorId: selectedSupervisorId,
                          );
                          setM(() => saving = false);
                          if (res['success'] == true) {
                            if (ctx.mounted) Navigator.pop(ctx);
                            final creds = (res['credentials'] ?? res['data']) as Map<String, dynamic>?;
                            final emp = res['employee'] as Map<String, dynamic>?;
                            _showCredentialsDialog(
                              title: 'Employee Created',
                              name: name,
                              username: creds?['username']?.toString() ?? emp?['user']?['username']?.toString() ?? '',
                              password: creds?['password']?.toString() ?? creds?['tempPassword']?.toString() ?? 'Kvr@1234',
                            );
                            _loadAllData();
                          } else {
                            _snack(res['message']?.toString() ?? 'Failed to create employee', isError: true);
                          }
                        },
                  child: saving
                      ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                      : const Text('Create Employee', style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  void _showCredentialsDialog({
    required String title,
    required String name,
    required String username,
    required String password,
  }) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(title, style: const TextStyle(fontWeight: FontWeight.w800)),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Account created for $name.'),
            const SizedBox(height: 12),
            SelectableText('Username: $username', style: const TextStyle(fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            SelectableText('Password: $password', style: const TextStyle(fontWeight: FontWeight.w700)),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Done')),
        ],
      ),
    );
  }

  Future<void> _handleLeaveAction(String id, bool approve) async {
    final res = approve
        ? await ApiService().approveLeave(id)
        : await ApiService().rejectLeave(id, remarks: 'Rejected by Operations Manager');
    if (res['success'] == true) {
      _snack(approve ? 'Leave approved' : 'Leave rejected');
      _loadAllData();
    } else {
      _snack(res['message']?.toString() ?? 'Action failed', isError: true);
    }
  }

  Widget _buildDashboardTab() {
    final name = _user?['name']?.toString() ?? 'Operations Manager';
    final username = _user?['username']?.toString() ?? '';
    final isCheckedIn = _todayAttendance != null &&
        _todayAttendance!['checkInTime'] != null &&
        _todayAttendance!['checkOutTime'] == null;
    final isCompletedToday = _todayAttendance != null && _todayAttendance!['checkOutTime'] != null;

    return RefreshIndicator(
      onRefresh: _loadAllData,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // Header Card
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [Color(0xFF1B357F), Color(0xFF3730A3)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(20),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    UserAvatar(name: name, photoUrl: _user?['avatarUrl']?.toString(), size: 46),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(name, style: const TextStyle(color: Colors.white, fontSize: 18, fontWeight: FontWeight.w800)),
                          const SizedBox(height: 2),
                          Text('Operations Manager · @$username', style: const TextStyle(color: Color(0xFFBAE6FD), fontSize: 12, fontWeight: FontWeight.w600)),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  decoration: BoxDecoration(
                    color: Colors.white.withOpacity(0.14),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: Colors.white.withOpacity(0.22)),
                  ),
                  child: Row(
                    children: [
                      Icon(
                        isCompletedToday
                            ? Icons.verified_rounded
                            : isCheckedIn
                                ? (_activePauseType == 'BREAK'
                                    ? Icons.coffee_rounded
                                    : _activePauseType == 'LUNCH'
                                        ? Icons.restaurant_rounded
                                        : Icons.check_circle_rounded)
                                : Icons.fingerprint_rounded,
                        color: isCompletedToday || isCheckedIn ? const Color(0xFF6EE7B7) : const Color(0xFFBAE6FD),
                        size: 18,
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: isCheckedIn && !isCompletedToday && _activePauseType != null && _activePauseStart != null
                            ? Row(
                                children: [
                                  Text(
                                    _activePauseType == 'BREAK' ? 'On Break · ' : 'On Lunch · ',
                                    style: const TextStyle(color: Colors.white, fontSize: 12, fontWeight: FontWeight.w800),
                                  ),
                                  LivePauseTimerText(
                                    startTime: _activePauseStart!,
                                    style: const TextStyle(color: Color(0xFFFDE68A), fontSize: 12.5, fontWeight: FontWeight.w900),
                                  ),
                                  const Text(
                                    ' · Tap center btn',
                                    style: TextStyle(color: Color(0xFFBAE6FD), fontSize: 11, fontWeight: FontWeight.w600),
                                  ),
                                ],
                              )
                            : Text(
                                isCompletedToday
                                    ? 'Shift Completed Today'
                                    : isCheckedIn
                                        ? 'On Duty · Checked in at ${_todayAttendance!['checkInTime'] != null ? DateFormat('h:mm a').format(DateTime.parse(_todayAttendance!['checkInTime'].toString()).toLocal()) : 'Today'}'
                                        : 'Tap the center Check In button below to start duty',
                                style: const TextStyle(color: Colors.white, fontSize: 11.5, fontWeight: FontWeight.w700),
                              ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // Summary KPI Grid
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 12,
            crossAxisSpacing: 12,
            childAspectRatio: 1.55,
            children: [
              _kpiCard('Managed Shops', '${_shops.length}', Icons.store_rounded, const Color(0xFF0284C7)),
              _kpiCard('Supervisors', '${_supervisors.length}', Icons.verified_user_rounded, const Color(0xFF0D9488)),
              _kpiCard('Total Staff', '${_employees.length}', Icons.groups_rounded, const Color(0xFF4F46E5)),
              _kpiCard('Pending Leaves', '${_leaveRequests.length}', Icons.event_note_rounded, const Color(0xFFD97706)),
            ],
          ),
          if (_leaveRequests.isNotEmpty) ...[
            const SizedBox(height: 20),
            Text(
              'Pending Leave Approvals (${_leaveRequests.length})',
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
            ),
            const SizedBox(height: 10),
            ..._leaveRequests.map((lr) {
              final emp = lr['employee'];
              return Container(
                margin: const EdgeInsets.only(bottom: 10),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(emp?['fullName']?.toString() ?? 'Employee', style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 4),
                    Text(lr['reason']?.toString() ?? 'Leave request', style: const TextStyle(fontSize: 12, color: Color(0xFF475569))),
                    const SizedBox(height: 10),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton(
                            onPressed: () => _handleLeaveAction(lr['id'].toString(), false),
                            style: OutlinedButton.styleFrom(foregroundColor: const Color(0xFFEF4444)),
                            child: const Text('Reject'),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: ElevatedButton(
                            onPressed: () => _handleLeaveAction(lr['id'].toString(), true),
                            style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF10B981), foregroundColor: Colors.white),
                            child: const Text('Approve'),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              );
            }),
          ],
        ],
      ),
    );
  }

  Widget _kpiCard(String label, String value, IconData icon, Color color) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Icon(icon, color: color, size: 22),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(value, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w900, color: Color(0xFF0F172A))),
              Text(label, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Color(0xFF64748B))),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildShopsTab() {
    return RefreshIndicator(
      onRefresh: _loadAllData,
      child: _shops.isEmpty
          ? Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.store_mall_directory_outlined, size: 52, color: Colors.grey),
                  const SizedBox(height: 8),
                  const Text('No shops found yet.', style: TextStyle(color: Colors.grey)),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    onPressed: _openCreateShopSheet,
                    icon: const Icon(Icons.add),
                    label: const Text('Add First Shop'),
                  ),
                ],
              ),
            )
          : ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: _shops.length,
              itemBuilder: (_, i) {
                final s = _shops[i];
                final sups = (s['supervisors'] as List<dynamic>? ?? []);
                return Container(
                  margin: const EdgeInsets.only(bottom: 12),
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: const Color(0xFFE0F2FE),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              s['shopCode']?.toString() ?? 'SHOP',
                              style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Color(0xFF0369A1)),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              s['name']?.toString() ?? '',
                              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
                            ),
                          ),
                        ],
                      ),
                      if (s['address'] != null && s['address'].toString().isNotEmpty) ...[
                        const SizedBox(height: 6),
                        Text(s['address'].toString(), style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                      ],
                      const SizedBox(height: 8),
                      Text(
                        'Supervisors: ${sups.isEmpty ? 'None assigned' : sups.map((x) => x['fullName'] ?? '').join(', ')}',
                        style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF0D9488)),
                      ),
                    ],
                  ),
                );
              },
            ),
    );
  }

  Widget _buildSupervisorsTab() {
    return RefreshIndicator(
      onRefresh: _loadAllData,
      child: _supervisors.isEmpty
          ? Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.supervisor_account_outlined, size: 52, color: Colors.grey),
                  const SizedBox(height: 8),
                  const Text('No supervisors assigned yet.', style: TextStyle(color: Colors.grey)),
                  const SizedBox(height: 12),
                  ElevatedButton.icon(
                    onPressed: _openCreateSupervisorSheet,
                    icon: const Icon(Icons.person_add),
                    label: const Text('Add Supervisor'),
                  ),
                ],
              ),
            )
          : ListView.builder(
              padding: const EdgeInsets.all(16),
              itemCount: _supervisors.length,
              itemBuilder: (_, i) {
                final sup = _supervisors[i] as Map<String, dynamic>;
                final assignedShops = (sup['assignedShops'] as List<dynamic>? ?? []);
                return Container(
                  margin: const EdgeInsets.only(bottom: 12),
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          UserAvatar(name: sup['fullName']?.toString() ?? 'S', photoUrl: sup['avatarUrl']?.toString(), size: 40),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(sup['fullName']?.toString() ?? '', style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800)),
                                Text('${sup['supervisorCode'] ?? ''} · ${sup['phone'] ?? ''}', style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
                              ],
                            ),
                          ),
                          TextButton.icon(
                            onPressed: () => _openAssignShopsSheet(sup),
                            icon: const Icon(Icons.storefront_rounded, size: 16),
                            label: const Text('Assign Shops', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12)),
                          ),
                        ],
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: assignedShops.isEmpty
                            ? [
                                const Chip(
                                  label: Text('No shops assigned', style: TextStyle(fontSize: 11, color: Colors.grey)),
                                  visualDensity: VisualDensity.compact,
                                ),
                              ]
                            : assignedShops
                                .map((sh) => Chip(
                                      label: Text('${sh['shopCode'] ?? ''} · ${sh['name'] ?? ''}', style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600)),
                                      backgroundColor: const Color(0xFFF0F9FF),
                                      visualDensity: VisualDensity.compact,
                                    ))
                                .toList(),
                      ),
                    ],
                  ),
                );
              },
            ),
    );
  }

  Widget _buildAddSpeedDialFab() {
    final shopAnimation = CurvedAnimation(
      parent: _addMenuAnimationController,
      curve: const Interval(0.0, 0.72, curve: Curves.easeOutBack),
      reverseCurve: const Interval(0.25, 1.0, curve: Curves.easeInCubic),
    );
    final supervisorAnimation = CurvedAnimation(
      parent: _addMenuAnimationController,
      curve: const Interval(0.15, 0.86, curve: Curves.easeOutBack),
      reverseCurve: const Interval(0.12, 0.85, curve: Curves.easeInCubic),
    );
    final employeeAnimation = CurvedAnimation(
      parent: _addMenuAnimationController,
      curve: const Interval(0.28, 1.0, curve: Curves.easeOutBack),
      reverseCurve: const Interval(0.0, 0.72, curve: Curves.easeInCubic),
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
            onTap: _openCreateEmployeeSheet,
          ),
          _buildAnimatedSpeedDialItem(
            animation: supervisorAnimation,
            icon: Icons.supervisor_account_rounded,
            label: 'Supervisor',
            color: const Color(0xFF4F46E5),
            bgColor: const Color(0xFFE0E7FF),
            onTap: _openCreateSupervisorSheet,
          ),
          _buildAnimatedSpeedDialItem(
            animation: shopAnimation,
            icon: Icons.storefront_rounded,
            label: 'Shop',
            color: const Color(0xFFEA580C),
            bgColor: const Color(0xFFFFEDD5),
            onTap: _openCreateShopSheet,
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
                const SizedBox(width: 10),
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
                      width: 44,
                      height: 44,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(color: color.withOpacity(0.35)),
                      ),
                      child: Icon(icon, color: color, size: 20),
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
                      _floatingDutyIconBtn(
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
                      const SizedBox(width: 22),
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
                      _floatingDutyIconBtn(
                        icon: Icons.logout_rounded,
                        label: 'Check Out',
                        color: AppTheme.error,
                        isActive: false,
                        onTap: () async {
                          _closeDutyMenu();
                          if (_activePauseType != null) {
                            await _togglePause(_activePauseType!);
                          }
                          await _handleCheckInOut();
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

  Widget _buildShopsAndSupervisorsTab() {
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
                          Icon(Icons.storefront_rounded, size: 15, color: activeSub == 0 ? AppTheme.primary : const Color(0xFF64748B)),
                          const SizedBox(width: 6),
                          Text(
                            'Shops (${_shops.length})',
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
                          Icon(Icons.verified_user_rounded, size: 15, color: activeSub == 1 ? AppTheme.primary : const Color(0xFF64748B)),
                          const SizedBox(width: 6),
                          Text(
                            'Supervisors (${_supervisors.length})',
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
          child: activeSub == 0 ? _buildShopsTab() : _buildSupervisorsTab(),
        ),
      ],
    );
  }

  Widget _buildCurrentTab() {
    switch (_currentIndex) {
      case 1:
        return _buildShopsAndSupervisorsTab();
      case 2:
        return const LateLogAndRequestsTab(roleLabel: 'Operations Manager');
      case 3:
        return const ProfileScreen(showAppBar: false);
      default:
        return _buildDashboardTab();
    }
  }

  @override
  Widget build(BuildContext context) {
    final isCheckedIn = _todayAttendance != null &&
        _todayAttendance!['checkInTime'] != null &&
        _todayAttendance!['checkOutTime'] == null;
    final isCompletedToday = _todayAttendance != null && _todayAttendance!['checkOutTime'] != null;

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      drawer: const ProfileDrawer(),
      appBar: AppBar(
        title: Image.asset('assets/logo.png', height: 34, fit: BoxFit.contain),
        actions: [
          NotificationBell(key: _bellKey),
        ],
      ),
      floatingActionButton: _currentIndex != 3 && !(_isDutyMenuOpen ?? false)
          ? _buildAddSpeedDialFab()
          : null,
      body: _isLoading
          ? const Center(child: KvrLoadingAnimation(message: 'Loading Manager Workspace...'))
          : Stack(
              fit: StackFit.expand,
              children: [
                AnimatedSwitcher(
                  duration: const Duration(milliseconds: 220),
                  switchInCurve: Curves.easeOutCubic,
                  switchOutCurve: Curves.easeInCubic,
                  transitionBuilder: (child, animation) {
                    return FadeTransition(
                      opacity: animation,
                      child: SlideTransition(
                        position: Tween<Offset>(
                          begin: const Offset(0.0, 0.02),
                          end: Offset.zero,
                        ).animate(animation),
                        child: child,
                      ),
                    );
                  },
                  child: KeyedSubtree(
                    key: ValueKey<int>(_currentIndex),
                    child: _buildCurrentTab(),
                  ),
                ),
                if (_isAddMenuOpen)
                  Positioned.fill(
                    child: GestureDetector(
                      behavior: HitTestBehavior.translucent,
                      onTap: _closeAddMenu,
                      child: const SizedBox.expand(),
                    ),
                  ),
                if (!(_isDutyMenuOpen ?? false) &&
                    isCheckedIn &&
                    !isCompletedToday &&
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
                if ((_isDutyMenuOpen ?? false) && isCheckedIn && !isCompletedToday) ...[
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
      bottomNavigationBar: ElevatedBottomNavBar(
        currentIndex: _currentIndex,
        onTap: (idx) {
          _closeAddMenu();
          _closeDutyMenu();
          setState(() => _currentIndex = idx);
        },
        items: const [
          NavBarItemData(
            index: 0,
            icon: Icons.dashboard_outlined,
            activeIcon: Icons.dashboard_rounded,
            label: 'Home',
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
        centerAction: _isPunching
            ? const CenterActionData(
                color: AppTheme.primary,
                icon: Icons.hourglass_top_rounded,
                label: 'Syncing',
                isLoading: true,
              )
            : isCompletedToday
                ? const CenterActionData(
                    color: AppTheme.primary,
                    icon: Icons.verified_rounded,
                    label: 'Done',
                  )
                : isCheckedIn
                    ? CenterActionData(
                        color: (_isDutyMenuOpen ?? false)
                            ? const Color(0xFF475569)
                            : _activePauseType == 'BREAK'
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
                        onTap: _toggleDutyMenu,
                      )
                    : CenterActionData(
                        color: AppTheme.success,
                        icon: Icons.login_rounded,
                        label: 'Check In',
                        onTap: _handleCheckInOut,
                      ),
      ),
    );
  }
}
