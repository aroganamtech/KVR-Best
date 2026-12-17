import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import '../constants/app_info.dart';
import '../constants/theme.dart';
import '../services/api_service.dart';
import '../services/notification_service.dart';
import '../widgets/shop_time_card.dart';
import '../widgets/user_avatar.dart';
import 'login_screen.dart';

/// Shared notifier so uploading or removing a profile photo updates every avatar in real time.
final ValueNotifier<String?> _profileAvatarNotifier = ValueNotifier<String?>(null);

Uint8List? _decodeDataUriBytes(String? raw) {
  if (raw == null || raw.isEmpty || !raw.startsWith('data:image')) return null;
  try {
    final commaIdx = raw.indexOf(',');
    if (commaIdx == -1) return null;
    return base64Decode(raw.substring(commaIdx + 1));
  } catch (_) {
    return null;
  }
}

/// Reusable circular profile avatar with optional camera/gallery photo picker.
class _ProfileAvatar extends StatefulWidget {
  final String name;
  final double size;
  final bool editable;
  final VoidCallback? onTapOverride;

  const _ProfileAvatar({
    required this.name,
    required this.size,
    this.editable = false,
    this.onTapOverride,
  });

  @override
  State<_ProfileAvatar> createState() => _ProfileAvatarState();
}

class _ProfileAvatarState extends State<_ProfileAvatar> {
  bool _isUploading = false;

  String? _currentAvatarUrl() {
    final fromNotifier = _profileAvatarNotifier.value;
    if (fromNotifier != null) {
      return fromNotifier.isEmpty ? null : fromNotifier;
    }
    final user = ApiService().currentUser;
    final fromUser = user?['avatarUrl']?.toString();
    if (fromUser != null && fromUser.isNotEmpty) return fromUser;
    final emp = user?['employee'] as Map<String, dynamic>?;
    final fromEmp = emp?['profilePhoto']?.toString();
    if (fromEmp != null && fromEmp.isNotEmpty) return fromEmp;
    return null;
  }

  Future<void> _pickAndUpload(ImageSource source) async {
    try {
      final picker = ImagePicker();
      final picked = await picker.pickImage(
        source: source,
        maxWidth: 512,
        maxHeight: 512,
        imageQuality: 75,
      );
      if (picked == null) return;

      setState(() => _isUploading = true);
      final bytes = await picked.readAsBytes();
      final dataUri = 'data:image/jpeg;base64,${base64Encode(bytes)}';
      final res = await ApiService().updateProfilePhoto(dataUri);

      if (!mounted) return;
      setState(() => _isUploading = false);

      if (res['success'] == true) {
        _profileAvatarNotifier.value = dataUri;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Profile photo updated successfully'),
            backgroundColor: Color(0xFF10B981),
            behavior: SnackBarBehavior.floating,
          ),
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(res['message']?.toString() ?? 'Could not update profile photo'),
            backgroundColor: const Color(0xFFEF4444),
            behavior: SnackBarBehavior.floating,
          ),
        );
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _isUploading = false);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Could not pick image: $e'),
          backgroundColor: const Color(0xFFEF4444),
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  Future<void> _removePhoto() async {
    setState(() => _isUploading = true);
    final res = await ApiService().updateProfilePhoto(null);
    if (!mounted) return;
    setState(() => _isUploading = false);

    if (res['success'] == true) {
      _profileAvatarNotifier.value = '';
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Profile photo removed'),
          backgroundColor: Color(0xFF475569),
          behavior: SnackBarBehavior.floating,
        ),
      );
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res['message']?.toString() ?? 'Could not remove photo'),
          backgroundColor: const Color(0xFFEF4444),
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  void _openPhotoOptions() {
    final hasPhoto = _currentAvatarUrl() != null;
    showModalBottomSheet(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
      ),
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: const Color(0xFFCBD5E1),
                  borderRadius: BorderRadius.circular(4),
                ),
              ),
              const SizedBox(height: 14),
              const Text(
                'Profile Photo',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
              ),
              const SizedBox(height: 12),
              ListTile(
                leading: Container(
                  padding: const EdgeInsets.all(9),
                  decoration: BoxDecoration(
                    color: const Color(0xFFEFF6FF),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(Icons.camera_alt_rounded, color: AppTheme.primary, size: 20),
                ),
                title: const Text('Take Photo', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                subtitle: const Text('Use device camera', style: TextStyle(fontSize: 11.5, color: Color(0xFF64748B))),
                onTap: () {
                  Navigator.pop(ctx);
                  _pickAndUpload(ImageSource.camera);
                },
              ),
              ListTile(
                leading: Container(
                  padding: const EdgeInsets.all(9),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF0FDF4),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(Icons.photo_library_rounded, color: Color(0xFF16A34A), size: 20),
                ),
                title: const Text('Choose from Gallery', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                subtitle: const Text('Pick an existing photo', style: TextStyle(fontSize: 11.5, color: Color(0xFF64748B))),
                onTap: () {
                  Navigator.pop(ctx);
                  _pickAndUpload(ImageSource.gallery);
                },
              ),
              if (hasPhoto)
                ListTile(
                  leading: Container(
                    padding: const EdgeInsets.all(9),
                    decoration: BoxDecoration(
                      color: const Color(0xFFFEF2F2),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Icon(Icons.delete_outline_rounded, color: Color(0xFFDC2626), size: 20),
                  ),
                  title: const Text(
                    'Remove Photo',
                    style: TextStyle(fontWeight: FontWeight.w700, fontSize: 14, color: Color(0xFFDC2626)),
                  ),
                  onTap: () {
                    Navigator.pop(ctx);
                    _removePhoto();
                  },
                ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<String?>(
      valueListenable: _profileAvatarNotifier,
      builder: (context, _, __) {
        final avatarUrl = _currentAvatarUrl();
        final bytes = _decodeDataUriBytes(avatarUrl);
        final isNetwork = avatarUrl != null && (avatarUrl.startsWith('http://') || avatarUrl.startsWith('https://'));
        final initial = widget.name.isNotEmpty ? widget.name[0].toUpperCase() : 'U';

        Widget circle = Container(
          width: widget.size,
          height: widget.size,
          decoration: BoxDecoration(
            color: AppTheme.primary,
            shape: BoxShape.circle,
            boxShadow: widget.size >= 70
                ? const [BoxShadow(color: Color(0x331B357F), blurRadius: 12, offset: Offset(0, 4))]
                : null,
          ),
          clipBehavior: Clip.antiAlias,
          child: bytes != null
              ? Image.memory(bytes, fit: BoxFit.cover, width: widget.size, height: widget.size)
              : isNetwork
                  ? Image.network(
                      avatarUrl,
                      fit: BoxFit.cover,
                      width: widget.size,
                      height: widget.size,
                      errorBuilder: (_, __, ___) => Center(
                        child: Text(
                          initial,
                          style: TextStyle(
                            fontSize: widget.size * 0.4,
                            fontWeight: FontWeight.bold,
                            color: Colors.white,
                          ),
                        ),
                      ),
                    )
                  : Center(
                      child: Text(
                        initial,
                        style: TextStyle(
                          fontSize: widget.size * 0.4,
                          fontWeight: FontWeight.bold,
                          color: Colors.white,
                        ),
                      ),
                    ),
        );

        if (_isUploading) {
          circle = Stack(
            alignment: Alignment.center,
            children: [
              circle,
              Container(
                width: widget.size,
                height: widget.size,
                decoration: const BoxDecoration(
                  color: Color(0x88000000),
                  shape: BoxShape.circle,
                ),
                child: const Padding(
                  padding: EdgeInsets.all(20),
                  child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5),
                ),
              ),
            ],
          );
        }

        if (!widget.editable) {
          return GestureDetector(
            onTap: widget.onTapOverride,
            child: circle,
          );
        }

        return GestureDetector(
          onTap: _isUploading ? null : _openPhotoOptions,
          child: Stack(
            clipBehavior: Clip.none,
            children: [
              circle,
              Positioned(
                right: -2,
                bottom: -2,
                child: Container(
                  width: 28,
                  height: 28,
                  decoration: BoxDecoration(
                    color: AppTheme.primary,
                    shape: BoxShape.circle,
                    border: Border.all(color: Colors.white, width: 2.5),
                    boxShadow: const [
                      BoxShadow(color: Color(0x26000000), blurRadius: 6, offset: Offset(0, 2)),
                    ],
                  ),
                  child: const Icon(Icons.camera_alt_rounded, color: Colors.white, size: 14),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

class ProfileScreen extends StatefulWidget {
  final bool showAppBar;
  const ProfileScreen({super.key, this.showAppBar = true});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  bool _isLoading = true;
  Map<String, dynamic>? _user;
  List<dynamic> _myLeaves = [];
  List<dynamic> _employeeLeaves = [];
  List<dynamic>? _teamEmployees;
  List<dynamic> _attendanceHistory = [];
  List<dynamic> _assignedShops = [];
  int? _leaveTaken;
  int _totalLeaveBalance = 0;
  int? _monthlyLeaveTaken;
  int? _totalYearlyLeave;
  int? _addOnLastYearLeave;

  int get _safeLeaveTaken => _leaveTaken ?? 0;
  int get _safeMonthlyLeaveTaken => _monthlyLeaveTaken ?? 0;
  int get _safeTotalYearlyLeave => _totalYearlyLeave ?? 12;
  int get _safeAddOnLastYearLeave => _addOnLastYearLeave ?? 0;

  @override
  void initState() {
    super.initState();
    _user = ApiService().currentUser;
    _loadDashboard();
  }

  Future<void> _loadDashboard() async {
    setState(() => _isLoading = true);

    try {
      final meRes = await ApiService().getMe();
      if (meRes['success'] == true && meRes['user'] != null) {
        _user = meRes['user'];
        final freshAvatar = _user?['avatarUrl']?.toString();
        _profileAvatarNotifier.value = (freshAvatar != null && freshAvatar.isNotEmpty) ? freshAvatar : '';
      } else {
        _user = ApiService().currentUser;
      }

      final emp = _user?['employee'] as Map<String, dynamic>?;
      final sup = _user?['supervisor'] as Map<String, dynamic>?;
      final empId = emp?['id']?.toString();
      final role = (_user?['role'] as String?)?.toUpperCase() ?? 'EMPLOYEE';

      final futures = <Future<dynamic>>[
        empId != null ? ApiService().getLeaveRequests(employeeId: empId) : Future.value(<dynamic>[]),
        (role == 'SUPERVISOR' || role == 'MANAGER' || role == 'HR' || role == 'SUPER_ADMIN')
            ? ApiService().getLeaveRequests()
            : Future.value(<dynamic>[]),
        empId != null ? ApiService().getAttendanceHistory(empId) : Future.value(<dynamic>[]),
        empId != null ? ApiService().getLeaveBalances(empId) : Future.value(<dynamic>[]),
        (role == 'SUPERVISOR' || role == 'MANAGER' || role == 'HR' || role == 'SUPER_ADMIN')
            ? ApiService().getEmployees()
            : Future.value(<dynamic>[]),
      ];

      final results = await Future.wait(futures);
      _myLeaves = (results[0] as List<dynamic>?) ?? [];
      final allLeaves = (results[1] as List<dynamic>?) ?? [];
      // Employee leaves exclude the supervisor's/HR's own personal leave rows
      _employeeLeaves = empId != null
          ? allLeaves.where((l) => l['employeeId']?.toString() != empId).toList()
          : allLeaves;
      _attendanceHistory = (results[2] as List<dynamic>?) ?? [];
      _teamEmployees = (results[4] as List<dynamic>?) ?? [];

      final balances = (results[3] as List<dynamic>?) ?? [];
      final now = DateTime.now();
      final currentYear = now.year;

      int yearlyAllowed = 0;
      int yearlyUsed = 0;
      int yearlyRemaining = 0;
      int lastYearCarryForward = 0;
      bool hasCurrentYearBalance = false;

      for (final b in balances) {
        final yr = b['year'];
        final allowed = (b['totalAllowed'] ?? 0);
        final used = (b['usedDays'] ?? 0);
        final rem = (b['remainingDays'] ?? b['remaining'] ?? 0);

        if (yr == currentYear || yr == null) {
          hasCurrentYearBalance = true;
          if (allowed is num) yearlyAllowed += allowed.toInt();
          if (used is num) yearlyUsed += used.toInt();
          if (rem is num) yearlyRemaining += rem.toInt();
        } else if (yr == currentYear - 1) {
          if (rem is num) lastYearCarryForward += rem.toInt();
        }
      }

      // Calculate monthly and yearly approved leave days from leave requests
      int monthDays = 0;
      int approvedYearDays = 0;
      for (final l in _myLeaves) {
        final status = (l['status'] ?? '').toString().toUpperCase();
        if (status != 'APPROVED') continue;
        try {
          final start = DateTime.parse(l['startDate'].toString()).toLocal();
          final end = DateTime.parse(l['endDate'].toString()).toLocal();
          final days = (end.difference(start).inDays + 1).clamp(1, 365);
          if (start.year == currentYear) {
            approvedYearDays += days;
          }
          if (start.year == currentYear && start.month == now.month) {
            monthDays += days;
          }
        } catch (_) {}
      }

      _totalYearlyLeave = hasCurrentYearBalance && yearlyAllowed > 0 ? yearlyAllowed : 12;
      _addOnLastYearLeave = lastYearCarryForward;
      _leaveTaken = hasCurrentYearBalance ? yearlyUsed : approvedYearDays;
      _monthlyLeaveTaken = monthDays;
      _totalLeaveBalance = hasCurrentYearBalance
          ? yearlyRemaining
          : (_safeTotalYearlyLeave + _safeAddOnLastYearLeave - _safeLeaveTaken).clamp(0, 999);

      if (sup != null && sup['assignedShops'] is List) {
        _assignedShops = sup['assignedShops'] as List<dynamic>;
      } else if (emp != null && emp['assignedShop'] != null) {
        _assignedShops = [emp['assignedShop']];
      } else {
        _assignedShops = [];
      }
    } catch (_) {}

    if (!mounted) return;
    setState(() => _isLoading = false);
  }

  String _formatDate(dynamic raw) {
    if (raw == null) return '-';
    try {
      return DateFormat('dd MMM yyyy').format(DateTime.parse(raw.toString()).toLocal());
    } catch (_) {
      return raw.toString().split('T').first;
    }
  }

  String _formatTime(dynamic raw) {
    if (raw == null) return '--:--';
    try {
      return DateFormat('hh:mm a').format(DateTime.parse(raw.toString()).toLocal());
    } catch (_) {
      return '--:--';
    }
  }

  static String _formatRoleName(String role) {
    switch (role) {
      case 'HR':
        return 'HR Operations Manager';
      case 'MANAGER':
        return 'Operations Manager';
      case 'SUPERVISOR':
        return 'Field Supervisor';
      case 'MARKETING_EXECUTIVE':
        return 'Marketing Executive';
      case 'EMPLOYEE':
        return 'Staff Associate';
      case 'SUPER_ADMIN':
        return 'Super Administrator';
      default:
        return role;
    }
  }

  @override
  Widget build(BuildContext context) {
    final user = _user ?? ApiService().currentUser;
    final emp = user?['employee'] as Map<String, dynamic>?;
    final sup = user?['supervisor'] as Map<String, dynamic>?;
    final name = (user?['name'] as String?)?.trim() ?? 'User';
    final username = (user?['username'] as String?) ?? '';
    final role = (user?['role'] as String?)?.toUpperCase() ?? 'EMPLOYEE';
    final roleDisplayName = (user?['roleDisplayName'] as String?) ?? _formatRoleName(role);
    final isManager = role == 'SUPERVISOR' || role == 'MANAGER' || role == 'HR' || role == 'SUPER_ADMIN';

    String userCode;
    if (emp?['employeeCode'] != null && (emp!['employeeCode'] as String).isNotEmpty) {
      userCode = emp['employeeCode'];
    } else if (sup?['supervisorCode'] != null && (sup!['supervisorCode'] as String).isNotEmpty) {
      userCode = sup['supervisorCode'];
    } else if (username.isNotEmpty) {
      userCode = username;
    } else {
      userCode = 'KVRB-$role';
    }

    String workScope;
    if (role == 'HR') {
      workScope = (user?['district'] != null && (user!['district'] as String).isNotEmpty)
          ? '${user['district']}, ${user['state'] ?? 'India'}'
          : 'Headquarters / All Branches';
    } else if (role == 'MANAGER') {
      final managedShops = user?['managedShops'] as List<dynamic>?;
      if (managedShops != null && managedShops.isNotEmpty) {
        workScope = managedShops.map((s) => s['name'] ?? s['shopCode'] ?? '').where((s) => s.isNotEmpty).join(', ');
      } else {
        workScope = 'Multi-Shop Operations';
      }
    } else if (role == 'SUPERVISOR') {
      final assignedShops = sup?['assignedShops'] as List<dynamic>?;
      if (assignedShops != null && assignedShops.isNotEmpty) {
        workScope = assignedShops.map((s) => s['name'] ?? s['shopCode'] ?? '').where((s) => s.isNotEmpty).join(', ');
      } else {
        workScope = 'Assigned to Multi-Stores';
      }
    } else if (role == 'MARKETING_EXECUTIVE') {
      workScope = emp?['district'] != null ? '${emp!['district']} Territory Route' : 'Assigned Multi-Shop Circuit';
    } else {
      final shop = emp?['assignedShop'] as Map<String, dynamic>?;
      workScope = shop?['name'] ?? 'Assigned Workplace';
    }

    final empPendingLeaves = _employeeLeaves.where((l) => (l['status'] ?? '').toString().toUpperCase() == 'PENDING').length;
    final empApprovedLeaves = _employeeLeaves.where((l) => (l['status'] ?? '').toString().toUpperCase() == 'APPROVED').length;
    final empRejectedLeaves = _employeeLeaves.where((l) => (l['status'] ?? '').toString().toUpperCase() == 'REJECTED').length;

    int totalMinutesWorked = 0;
    for (final att in _attendanceHistory) {
      final mins = att['workDurationMinutes'];
      if (mins is num) totalMinutesWorked += mins.toInt();
    }
    final totalHoursStr = '${totalMinutesWorked ~/ 60}h ${totalMinutesWorked % 60}m';

    final bodyContent = RefreshIndicator(
      onRefresh: _loadDashboard,
      color: AppTheme.primary,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Compact Profile Header Card (tap avatar to open top-left sidebar)
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: const Color(0xFFE2E8F0)),
                boxShadow: const [
                  BoxShadow(color: Color(0x08000000), blurRadius: 8, offset: Offset(0, 2)),
                ],
              ),
              child: Row(
                children: [
                  _ProfileAvatar(
                    name: name,
                    size: 48,
                    editable: false,
                    onTapOverride: () => Scaffold.maybeOf(context)?.openDrawer(),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          name,
                          style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: Color(0xFF0F172A)),
                          overflow: TextOverflow.ellipsis,
                        ),
                        const SizedBox(height: 2),
                        Text(
                          '$userCode · $roleDisplayName',
                          style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w600),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),

              if (_isLoading)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 40),
                  child: Center(child: CircularProgressIndicator()),
                )
              else ...[
                // Small Overview Dashboard Grid (2x2)
                Row(
                  children: [
                    Expanded(
                      child: _kpiCard(
                        icon: Icons.event_note_rounded,
                        color: const Color(0xFF7C3AED),
                        bg: const Color(0xFFF5F3FF),
                        value: '$_safeLeaveTaken',
                        title: 'Leave',
                        subtitle: 'Bal: $_totalLeaveBalance d Â· Tap details',
                        onTap: _showLeaveSummaryPopup,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: isManager
                          ? _kpiCard(
                              icon: Icons.people_alt_rounded,
                              color: const Color(0xFFEA580C),
                              bg: const Color(0xFFFFF7ED),
                              value: '${_employeeLeaves.length}',
                              title: 'Employee Leaves',
                              subtitle: '$empPendingLeaves pending Â· $empApprovedLeaves ok',
                              onTap: _showEmployeeLeavesPopup,
                            )
                          : _kpiCard(
                              icon: Icons.storefront_rounded,
                              color: AppTheme.primary,
                              bg: const Color(0xFFEFF6FF),
                              value: '${_assignedShops.length}',
                              title: 'Shop Work',
                              subtitle: workScope,
                              onTap: _showShopWorkPopup,
                            ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    if (isManager) ...[
                      Expanded(
                        child: _kpiCard(
                          icon: Icons.storefront_rounded,
                          color: AppTheme.primary,
                          bg: const Color(0xFFEFF6FF),
                          value: '${_assignedShops.length}',
                          title: 'Shop Work',
                          subtitle: workScope,
                          onTap: _showShopWorkPopup,
                        ),
                      ),
                      const SizedBox(width: 10),
                    ],
                    Expanded(
                      child: _kpiCard(
                        icon: Icons.schedule_rounded,
                        color: const Color(0xFF059669),
                        bg: const Color(0xFFECFDF5),
                        value: '${_attendanceHistory.length}d',
                        title: 'Work Logged',
                        subtitle: 'Total: $totalHoursStr',
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 20),

                // SECTION 1: My Leaves Taken (Personal / Supervisor Leaves)
                _sectionHeader(
                  title: role == 'SUPERVISOR' ? 'Supervisor Leaves Taken' : 'My Leaves Taken',
                  badge: '${_myLeaves.length} records',
                  badgeColor: const Color(0xFF7C3AED),
                ),
                const SizedBox(height: 8),
                if (_myLeaves.isEmpty)
                  _emptyCard(Icons.event_available_rounded, 'No personal leaves taken yet')
                else
                  ..._myLeaves.take(5).map((l) => _leaveRowCard(l, showEmployeeName: false)),
                const SizedBox(height: 20),

                // SECTION 2: Employee Leave Mini-Dashboard (for Supervisor & HR)
                if (isManager) ...[
                  _sectionHeader(
                    title: 'Employee Leave Dashboard',
                    badge: '$empPendingLeaves pending',
                    badgeColor: const Color(0xFFEA580C),
                  ),
                  const SizedBox(height: 8),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Row(
                      children: [
                        _miniStatPill('Pending', empPendingLeaves, const Color(0xFFD97706), const Color(0xFFFFFBEB)),
                        const SizedBox(width: 8),
                        _miniStatPill('Approved', empApprovedLeaves, const Color(0xFF059669), const Color(0xFFECFDF5)),
                        const SizedBox(width: 8),
                        _miniStatPill('Rejected', empRejectedLeaves, const Color(0xFFDC2626), const Color(0xFFFEF2F2)),
                      ],
                    ),
                  ),
                  const SizedBox(height: 8),
                  if (_employeeLeaves.isEmpty)
                    _emptyCard(Icons.group_off_outlined, 'No employee leave requests recorded')
                  else
                    ..._employeeLeaves.take(5).map((l) => _leaveRowCard(l, showEmployeeName: true)),
                  const SizedBox(height: 20),
                ],

                // SECTION 3: Shop Work & Recent Attendance
                _sectionHeader(
                  title: 'Shop Work & Recent Activity',
                  badge: '${_attendanceHistory.length} shifts',
                  badgeColor: AppTheme.primary,
                ),
                const SizedBox(height: 8),
                if (_assignedShops.isNotEmpty) ...[
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Column(
                      children: _assignedShops.map((sh) {
                        final shopName = sh['name']?.toString() ?? 'Shop';
                        final radius = sh['geofenceRadius'] ?? 100;
                        final addr = sh['address']?.toString() ?? '';
                        return Padding(
                          padding: const EdgeInsets.symmetric(vertical: 4),
                          child: Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.all(8),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFEFF6FF),
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: const Icon(Icons.store_rounded, color: AppTheme.primary, size: 18),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(shopName, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: Color(0xFF0F172A))),
                                    if (addr.isNotEmpty)
                                      Text(addr, style: const TextStyle(fontSize: 11, color: Color(0xFF64748B)), maxLines: 1, overflow: TextOverflow.ellipsis),
                                  ],
                                ),
                              ),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFECFDF5),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                child: Text(
                                  '${radius}m GPS',
                                  style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: Color(0xFF059669)),
                                ),
                              ),
                            ],
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                  const SizedBox(height: 10),
                ],
                if (_attendanceHistory.isEmpty)
                  _emptyCard(Icons.history_toggle_off_rounded, 'No recent shop work attendance logged')
                else
                  ..._attendanceHistory.take(5).map(_attendanceRowCard),
              ],
            ],
          ),
        ),
      );

    if (!widget.showAppBar) {
      return bodyContent;
    }

    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      drawer: const ProfileDrawer(),
      appBar: AppBar(
        title: const Text('My Profile', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 17)),
      ),
      body: bodyContent,
    );
  }

  void _showEmployeeLeavesPopup() {
    showDialog(
      context: context,
      builder: (ctx) => _EmployeeLeavesPopup(
        initialEmployees: _teamEmployees ?? const [],
        employeeLeaves: _employeeLeaves,
      ),
    );
  }

  void _showLeaveSummaryPopup() {
    final monthName = DateFormat('MMMM').format(DateTime.now());
    final currentYear = DateTime.now().year;
    final leaveTaken = _safeLeaveTaken;
    final monthlyTaken = _safeMonthlyLeaveTaken;
    final yearlyTotal = _safeTotalYearlyLeave;
    final lastYearAddOn = _safeAddOnLastYearLeave;
    final monthlyQuota = (yearlyTotal / 12);
    final monthlyQuotaLabel = monthlyQuota == monthlyQuota.roundToDouble()
        ? '${monthlyQuota.toInt()} day${monthlyQuota.toInt() == 1 ? '' : 's'}'
        : '${monthlyQuota.toStringAsFixed(1)} days';

    showDialog(
      context: context,
      builder: (ctx) => Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        insetPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 380),
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(18),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(9),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF5F3FF),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Icon(Icons.event_note_rounded, color: Color(0xFF7C3AED), size: 22),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Leave Summary',
                          style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: Color(0xFF0F172A)),
                        ),
                        Text(
                          '$monthName $currentYear Overview',
                          style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w500),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close_rounded, color: Colors.grey),
                    onPressed: () => Navigator.pop(ctx),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: _leaveSquareCard(
                      icon: Icons.event_busy_rounded,
                      color: const Color(0xFFDC2626),
                      bg: const Color(0xFFFEF2F2),
                      value: '$leaveTaken ${leaveTaken == 1 ? 'Day' : 'Days'}',
                      label: 'Leave Taken',
                      sublabel: 'Used in $currentYear',
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _leaveSquareCard(
                      icon: Icons.event_available_rounded,
                      color: const Color(0xFF059669),
                      bg: const Color(0xFFECFDF5),
                      value: '$_totalLeaveBalance ${_totalLeaveBalance == 1 ? 'Day' : 'Days'}',
                      label: 'Balance Leave',
                      sublabel: 'Available',
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(
                    child: _leaveSquareCard(
                      icon: Icons.calendar_view_month_rounded,
                      color: const Color(0xFF2563EB),
                      bg: const Color(0xFFEFF6FF),
                      value: '$monthlyTaken / $monthlyQuotaLabel',
                      label: 'Month Leave',
                      sublabel: monthName,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: _leaveSquareCard(
                      icon: Icons.calendar_month_rounded,
                      color: const Color(0xFF7C3AED),
                      bg: const Color(0xFFF5F3FF),
                      value: '$yearlyTotal Days',
                      label: 'Year Leave',
                      sublabel: '$currentYear Total',
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Center(
                child: SizedBox(
                  width: 150,
                  child: _leaveSquareCard(
                    icon: Icons.add_circle_outline_rounded,
                    color: const Color(0xFFD97706),
                    bg: const Color(0xFFFFFBEB),
                    value: '+$lastYearAddOn ${lastYearAddOn == 1 ? 'Day' : 'Days'}',
                    label: 'Last Year Add-On',
                    sublabel: 'From ${currentYear - 1}',
                  ),
                ),
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                height: 44,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.primary,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: () => Navigator.pop(ctx),
                  child: const Text('Close', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.white)),
                ),
              ),
            ],
          ),
        ),
      ),
      ),
    );
  }

  Widget _leaveSquareCard({
    required IconData icon,
    required Color color,
    required Color bg,
    required String value,
    required String label,
    required String sublabel,
  }) {
    return Container(
      constraints: const BoxConstraints(minHeight: 104),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: color.withOpacity(0.22)),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(9)),
            child: Icon(icon, color: color, size: 17),
          ),
          const SizedBox(height: 5),
          FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              value,
              style: TextStyle(fontSize: 14, fontWeight: FontWeight.w900, color: color),
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            textAlign: TextAlign.center,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Color(0xFF0F172A)),
          ),
          Text(
            sublabel,
            textAlign: TextAlign.center,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 9.5, color: Color(0xFF64748B)),
          ),
        ],
      ),
    );
  }

  Widget _kpiCard({
    required IconData icon,
    required Color color,
    required Color bg,
    required String value,
    required String title,
    required String subtitle,
    VoidCallback? onTap,
  }) {
    final card = Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: onTap != null ? color.withOpacity(0.35) : const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Container(
                padding: const EdgeInsets.all(7),
                decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(9)),
                child: Icon(icon, color: color, size: 18),
              ),
              Text(
                value,
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: color),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: Text(title, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Color(0xFF0F172A))),
              ),
              if (onTap != null) Icon(Icons.chevron_right_rounded, size: 16, color: color),
            ],
          ),
          const SizedBox(height: 2),
          Text(
            subtitle,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(fontSize: 10.5, color: Color(0xFF64748B)),
          ),
        ],
      ),
    );

    if (onTap == null) return card;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: onTap,
        child: card,
      ),
    );
  }

  Widget _sectionHeader({required String title, required String badge, required Color badgeColor}) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Color(0xFF0F172A))),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
          decoration: BoxDecoration(
            color: badgeColor.withOpacity(0.1),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Text(badge, style: TextStyle(fontSize: 10.5, fontWeight: FontWeight.bold, color: badgeColor)),
        ),
      ],
    );
  }

  Widget _miniStatPill(String label, int count, Color color, Color bg) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 8),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(10)),
        child: Column(
          children: [
            Text('$count', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: color)),
            const SizedBox(height: 2),
            Text(label, style: TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: color)),
          ],
        ),
      ),
    );
  }

  Future<void> _showShopWorkPopup() async {
    final emp = _user?['employee'] is Map ? Map<String, dynamic>.from(_user!['employee'] as Map) : null;
    Map<String, dynamic>? initialSupervisor;
    if (emp?['supervisor'] is Map) {
      initialSupervisor = Map<String, dynamic>.from(emp!['supervisor'] as Map);
    } else if (_assignedShops.isNotEmpty && _assignedShops.first is Map) {
      final firstShop = _assignedShops.first as Map;
      final supShops = firstShop['supervisorShops'];
      if (supShops is List && supShops.isNotEmpty && supShops.first is Map && supShops.first['supervisor'] is Map) {
        initialSupervisor = Map<String, dynamic>.from(supShops.first['supervisor'] as Map);
      }
    }

    Map<String, dynamic>? supervisor = initialSupervisor;
    bool loadingSup = supervisor == null && emp?['id'] != null;
    bool startedFetch = false;

    await showDialog(
      context: context,
      builder: (dialogCtx) => StatefulBuilder(
        builder: (ctx, setD) {
          if (loadingSup && !startedFetch) {
            startedFetch = true;
            ApiService().getEmployeeById(emp!['id'].toString()).then((fullEmp) {
              if (!dialogCtx.mounted) return;
              Map<String, dynamic>? fetchedSup;
              if (fullEmp?['supervisor'] is Map) {
                fetchedSup = Map<String, dynamic>.from(fullEmp!['supervisor'] as Map);
              }
              setD(() {
                supervisor = fetchedSup;
                loadingSup = false;
              });
            }).catchError((_) {
              if (!dialogCtx.mounted) return;
              setD(() => loadingSup = false);
            });
          }

          return Dialog(
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
            insetPadding: const EdgeInsets.symmetric(horizontal: 18, vertical: 24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 400, maxHeight: 620),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  // Header
                  Padding(
                    padding: const EdgeInsets.fromLTRB(18, 16, 12, 12),
                    child: Row(
                      children: [
                        Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            color: const Color(0xFFEFF6FF),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: const Icon(Icons.storefront_rounded, color: AppTheme.primary, size: 22),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text(
                                'Shop Work & Supervisor',
                                style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w900, color: Color(0xFF0F172A)),
                              ),
                              Text(
                                '${_assignedShops.length} assigned workplace${_assignedShops.length == 1 ? '' : 's'}',
                                style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w600),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          onPressed: () => Navigator.of(dialogCtx).pop(),
                          icon: const Icon(Icons.close_rounded, color: Color(0xFF64748B)),
                        ),
                      ],
                    ),
                  ),
                  const Divider(height: 1),

                  // Scrollable Body
                  Flexible(
                    child: SingleChildScrollView(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          // 1. Assigned Shop Details
                          const Text(
                            'ASSIGNED SHOP DETAILS',
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w800,
                              color: Color(0xFF64748B),
                              letterSpacing: 0.6,
                            ),
                          ),
                          const SizedBox(height: 8),
                          if (_assignedShops.isEmpty)
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: const Color(0xFFF8FAFC),
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(color: const Color(0xFFE2E8F0)),
                              ),
                              child: const Text(
                                'No shop assigned to your profile yet.',
                                style: TextStyle(fontSize: 12.5, color: Color(0xFF64748B)),
                              ),
                            )
                          else
                            ..._assignedShops.whereType<Map>().map((rawShop) {
                              final shop = Map<String, dynamic>.from(rawShop);
                              final shopName = (shop['name'] ?? 'Assigned Shop').toString();
                              final shopCode = (shop['shopCode'] ?? '').toString();
                              final addressParts = [
                                shop['address'],
                                shop['district'],
                                shop['state'],
                                shop['pinCode'],
                              ].where((e) => e != null && e.toString().trim().isNotEmpty).map((e) => e.toString().trim()).toList();
                              final addressText = addressParts.isNotEmpty ? addressParts.join(', ') : 'Address not available';
                              final shopPhone = (shop['phone'] ?? '').toString().trim();
                              final radius = (shop['geofenceRadius'] as num?)?.round() ?? 100;
                              final workingDays = shop['workingDays'] is List && (shop['workingDays'] as List).isNotEmpty
                                  ? (shop['workingDays'] as List).join(', ')
                                  : 'Mon – Sun';
                              final shopWin = ShopTimeHelper.resolve(shop);

                              return Container(
                                width: double.infinity,
                                margin: const EdgeInsets.only(bottom: 12),
                                padding: const EdgeInsets.all(14),
                                decoration: BoxDecoration(
                                  color: Colors.white,
                                  borderRadius: BorderRadius.circular(14),
                                  border: Border.all(color: const Color(0xFFBAE6FD)),
                                  boxShadow: const [
                                    BoxShadow(color: Color(0x0A000000), blurRadius: 8, offset: Offset(0, 2)),
                                  ],
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Row(
                                      children: [
                                        Expanded(
                                          child: Text(
                                            shopName,
                                            style: const TextStyle(
                                              fontSize: 14.5,
                                              fontWeight: FontWeight.w900,
                                              color: Color(0xFF0F172A),
                                            ),
                                          ),
                                        ),
                                        if (shopCode.isNotEmpty)
                                          Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                                            decoration: BoxDecoration(
                                              color: const Color(0xFFEFF6FF),
                                              borderRadius: BorderRadius.circular(6),
                                              border: Border.all(color: const Color(0xFFBFDBFE)),
                                            ),
                                            child: Text(
                                              shopCode,
                                              style: const TextStyle(
                                                fontSize: 10,
                                                fontWeight: FontWeight.w800,
                                                color: AppTheme.primary,
                                              ),
                                            ),
                                          ),
                                      ],
                                    ),
                                    const SizedBox(height: 10),
                                    _shopDetailRow(Icons.location_on_rounded, 'Address', addressText),
                                    const SizedBox(height: 7),
                                    _shopDetailRow(
                                      Icons.schedule_rounded,
                                      'Shop Time (${shopWin.day})',
                                      shopWin.status == 'CLOSED' ? 'Closed Today' : shopWin.label,
                                    ),
                                    if (shopWin.status != 'CLOSED' && shopWin.status != 'UNASSIGNED') ...[
                                      const SizedBox(height: 7),
                                      _shopDetailRow(
                                        Icons.login_rounded,
                                        'Check-In / Check-Out',
                                        'In: ${shopWin.checkInOpenLabel} – ${shopWin.openLabel}  |  Out: up to ${shopWin.closeLabel}',
                                      ),
                                    ],
                                    const SizedBox(height: 7),
                                    _shopDetailRow(Icons.calendar_today_rounded, 'Working Days', workingDays),
                                    const SizedBox(height: 7),
                                    _shopDetailRow(Icons.radar_rounded, 'Geofence Radius', '${radius}m'),
                                    if (shopPhone.isNotEmpty) ...[
                                      const SizedBox(height: 7),
                                      _shopDetailRow(Icons.phone_rounded, 'Shop Contact', shopPhone),
                                    ],
                                  ],
                                ),
                              );
                            }),

                          const SizedBox(height: 4),
                          // 2. Assigned Supervisor Section
                          const Text(
                            'ASSIGNED SUPERVISOR',
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w800,
                              color: Color(0xFF64748B),
                              letterSpacing: 0.6,
                            ),
                          ),
                          const SizedBox(height: 8),
                          if (loadingSup)
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.all(16),
                              decoration: BoxDecoration(
                                color: const Color(0xFFF8FAFC),
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(color: const Color(0xFFE2E8F0)),
                              ),
                              child: const Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  SizedBox(
                                    width: 16,
                                    height: 16,
                                    child: CircularProgressIndicator(strokeWidth: 2, color: AppTheme.primary),
                                  ),
                                  SizedBox(width: 10),
                                  Text(
                                    'Loading supervisor details...',
                                    style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                                  ),
                                ],
                              ),
                            )
                          else if (supervisor == null)
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: const Color(0xFFF8FAFC),
                                borderRadius: BorderRadius.circular(14),
                                border: Border.all(color: const Color(0xFFE2E8F0)),
                              ),
                              child: const Row(
                                children: [
                                  Icon(Icons.person_off_outlined, size: 18, color: Color(0xFF94A3B8)),
                                  SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      'No supervisor assigned yet.',
                                      style: TextStyle(fontSize: 12.5, color: Color(0xFF64748B)),
                                    ),
                                  ),
                                ],
                              ),
                            )
                          else
                            Builder(
                              builder: (_) {
                                final sup = supervisor!;
                                final supName = (sup['fullName'] ?? sup['name'] ?? 'Field Supervisor').toString();
                                final supCode = (sup['supervisorCode'] ?? '').toString();
                                final supDept = (sup['department'] ?? 'Retail & Field Operations').toString();
                                final supPhone = (sup['phone'] ?? sup['user']?['phone'] ?? '').toString().trim();
                                final supEmail = (sup['email'] ?? sup['user']?['email'] ?? '').toString().trim();

                                return Container(
                                  width: double.infinity,
                                  padding: const EdgeInsets.all(14),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFF0F9FF),
                                    borderRadius: BorderRadius.circular(14),
                                    border: Border.all(color: const Color(0xFFBAE6FD)),
                                  ),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        children: [
                                          UserAvatar(
                                            name: supName,
                                            photoUrl: UserAvatar.extractPhoto(sup),
                                            size: 46,
                                            backgroundColor: const Color(0xFFDBEAFE),
                                            textColor: AppTheme.primary,
                                            fontSize: 17,
                                          ),
                                          const SizedBox(width: 12),
                                          Expanded(
                                            child: Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  supName,
                                                  style: const TextStyle(
                                                    fontSize: 14.5,
                                                    fontWeight: FontWeight.w900,
                                                    color: Color(0xFF0F172A),
                                                  ),
                                                ),
                                                const SizedBox(height: 2),
                                                Text(
                                                  supCode.isNotEmpty ? '$supCode · $supDept' : supDept,
                                                  style: const TextStyle(
                                                    fontSize: 11.5,
                                                    fontWeight: FontWeight.w600,
                                                    color: AppTheme.primary,
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                        ],
                                      ),
                                      if (supPhone.isNotEmpty || supEmail.isNotEmpty) ...[
                                        const SizedBox(height: 10),
                                        const Divider(height: 1, color: Color(0xFFBAE6FD)),
                                        const SizedBox(height: 10),
                                        if (supPhone.isNotEmpty)
                                          _shopDetailRow(Icons.phone_rounded, 'Phone', supPhone),
                                        if (supPhone.isNotEmpty && supEmail.isNotEmpty)
                                          const SizedBox(height: 6),
                                        if (supEmail.isNotEmpty)
                                          _shopDetailRow(Icons.email_outlined, 'Email', supEmail),
                                      ],
                                    ],
                                  ),
                                );
                              },
                            ),
                        ],
                      ),
                    ),
                  ),

                  // Footer Close Button
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 14),
                    child: SizedBox(
                      width: double.infinity,
                      child: ElevatedButton(
                        onPressed: () => Navigator.of(dialogCtx).pop(),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppTheme.primary,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                          padding: const EdgeInsets.symmetric(vertical: 12),
                        ),
                        child: const Text('Close', style: TextStyle(fontWeight: FontWeight.bold)),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      ),
    );
  }

  Widget _shopDetailRow(IconData icon, String label, String value) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Icon(icon, size: 15, color: AppTheme.primary),
        const SizedBox(width: 8),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: Color(0xFF64748B)),
              ),
              Text(
                value,
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _leaveRowCard(dynamic leave, {required bool showEmployeeName}) {
    final status = (leave['status'] ?? 'PENDING').toString().toUpperCase();
    final typeName = leave['leaveType']?['name']?.toString() ?? 'Leave';
    final empName = leave['employee']?['fullName']?.toString() ?? 'Employee';
    final reason = leave['reason']?.toString() ?? '';
    final start = _formatDate(leave['startDate']);
    final end = _formatDate(leave['endDate']);

    Color statusColor = const Color(0xFFD97706);
    Color statusBg = const Color(0xFFFFFBEB);
    if (status == 'APPROVED') {
      statusColor = const Color(0xFF059669);
      statusBg = const Color(0xFFECFDF5);
    } else if (status == 'REJECTED') {
      statusColor = const Color(0xFFDC2626);
      statusBg = const Color(0xFFFEF2F2);
    }

    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  showEmployeeName ? '$empName Â· $typeName' : typeName,
                  style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.bold, color: Color(0xFF0F172A)),
                ),
                const SizedBox(height: 3),
                Text(
                  '$start â†’ $end',
                  style: const TextStyle(fontSize: 11, color: Color(0xFF64748B), fontWeight: FontWeight.w600),
                ),
                if (reason.isNotEmpty) ...[
                  const SizedBox(height: 3),
                  Text(
                    reason,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 11, color: Color(0xFF94A3B8)),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
            decoration: BoxDecoration(color: statusBg, borderRadius: BorderRadius.circular(8)),
            child: Text(status, style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: statusColor)),
          ),
        ],
      ),
    );
  }

  Widget _attendanceRowCard(dynamic att) {
    final date = _formatDate(att['date']);
    final shopName = att['shop']?['name']?.toString() ?? 'Workplace';
    final inTime = _formatTime(att['checkInTime']);
    final outTime = att['checkOutTime'] != null ? _formatTime(att['checkOutTime']) : 'On Duty';
    final mins = att['workDurationMinutes'];
    final duration = (mins is num && mins > 0) ? '${mins ~/ 60}h ${mins % 60}m' : 'Active';

    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: const Color(0xFFECFDF5),
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Icon(Icons.work_history_rounded, color: Color(0xFF059669), size: 18),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(shopName, style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.bold, color: Color(0xFF0F172A))),
                const SizedBox(height: 2),
                Text('$date Â· In: $inTime Â· Out: $outTime', style: const TextStyle(fontSize: 11, color: Color(0xFF64748B))),
              ],
            ),
          ),
          Text(duration, style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: AppTheme.primary)),
        ],
      ),
    );
  }

  Widget _emptyCard(IconData icon, String message) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Row(
        children: [
          Icon(icon, color: const Color(0xFF94A3B8), size: 20),
          const SizedBox(width: 10),
          Text(message, style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
        ],
      ),
    );
  }
}

class _EmployeeLeavesPopup extends StatefulWidget {
  final List<dynamic> initialEmployees;
  final List<dynamic> employeeLeaves;
  const _EmployeeLeavesPopup({
    required this.initialEmployees,
    required this.employeeLeaves,
  });

  @override
  State<_EmployeeLeavesPopup> createState() => _EmployeeLeavesPopupState();
}

class _EmployeeLeavesPopupState extends State<_EmployeeLeavesPopup> {
  bool _loading = true;
  List<Map<String, dynamic>> _items = [];

  @override
  void initState() {
    super.initState();
    // Immediately populate from pre-loaded employees so popup shows data right away
    if (widget.initialEmployees.isNotEmpty) {
      _items = _buildInitialItems(widget.initialEmployees);
      _loading = false;
    }
    _loadEmployeesWithBalances();
  }

  List<Map<String, dynamic>> _buildInitialItems(List<dynamic> emps) {
    final currentYear = DateTime.now().year;
    return emps.map((emp) {
      final empId = emp['id']?.toString() ?? '';
      int approvedDays = 0;
      for (final l in widget.employeeLeaves) {
        if (l['employeeId']?.toString() != empId) continue;
        if ((l['status'] ?? '').toString().toUpperCase() != 'APPROVED') continue;
        try {
          final start = DateTime.parse(l['startDate'].toString()).toLocal();
          final end = DateTime.parse(l['endDate'].toString()).toLocal();
          if (start.year == currentYear) {
            approvedDays += (end.difference(start).inDays + 1).clamp(1, 365);
          }
        } catch (_) {}
      }
      return {
        'emp': emp,
        'taken': approvedDays,
        'balance': (12 - approvedDays).clamp(0, 999),
        'addOn': 0,
      };
    }).toList();
  }

  Future<void> _loadEmployeesWithBalances() async {
    try {
      final emps = widget.initialEmployees.isNotEmpty
          ? widget.initialEmployees
          : await ApiService().getEmployees();

      if (mounted && _items.isEmpty) {
        setState(() {
          _items = _buildInitialItems(emps);
          _loading = false;
        });
      }

      final currentYear = DateTime.now().year;
      final futures = emps.map((emp) async {
        final empId = emp['id']?.toString() ?? '';
        List<dynamic> balances = [];
        if (empId.isNotEmpty) {
          balances = await ApiService().getLeaveBalances(empId);
        }

        int yearlyAllowed = 0;
        int yearlyUsed = 0;
        int yearlyRemaining = 0;
        int lastYearAddOn = 0;
        bool hasCurrentYear = false;

        for (final b in balances) {
          final yr = b['year'];
          final allowed = b['totalAllowed'] ?? 0;
          final used = b['usedDays'] ?? 0;
          final rem = b['remainingDays'] ?? b['remaining'] ?? 0;

          if (yr == currentYear || yr == null) {
            hasCurrentYear = true;
            if (allowed is num) yearlyAllowed += allowed.toInt();
            if (used is num) yearlyUsed += used.toInt();
            if (rem is num) yearlyRemaining += rem.toInt();
          } else if (yr == currentYear - 1) {
            if (rem is num) lastYearAddOn += rem.toInt();
          }
        }

        int approvedDays = 0;
        for (final l in widget.employeeLeaves) {
          if (l['employeeId']?.toString() != empId) continue;
          if ((l['status'] ?? '').toString().toUpperCase() != 'APPROVED') continue;
          try {
            final start = DateTime.parse(l['startDate'].toString()).toLocal();
            final end = DateTime.parse(l['endDate'].toString()).toLocal();
            if (start.year == currentYear) {
              approvedDays += (end.difference(start).inDays + 1).clamp(1, 365);
            }
          } catch (_) {}
        }

        final totalAllowed = hasCurrentYear && yearlyAllowed > 0 ? yearlyAllowed : 12;
        final taken = hasCurrentYear ? yearlyUsed : approvedDays;
        final balance = hasCurrentYear
            ? yearlyRemaining
            : (totalAllowed + lastYearAddOn - taken).clamp(0, 999);

        return {
          'emp': emp,
          'taken': taken,
          'balance': balance,
          'addOn': lastYearAddOn,
        };
      }).toList();

      final loaded = await Future.wait(futures);
      if (mounted) {
        setState(() {
          _items = loaded;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _formatWorkType(dynamic rawType, dynamic designation) {
    final t = (rawType ?? '').toString().toUpperCase();
    switch (t) {
      case 'PERMANENT':
        return 'Permanent Staff';
      case 'TEMPORARY':
        return 'Temporary Staff';
      case 'MARKETING_EXECUTIVE':
        return 'Marketing Executive';
      default:
        final d = (designation ?? '').toString().trim();
        return d.isNotEmpty ? d : 'Store Staff';
    }
  }

  @override
  Widget build(BuildContext context) {
    return Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
      insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
      backgroundColor: const Color(0xFFF8FAFC),
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: 420,
          maxHeight: MediaQuery.of(context).size.height * 0.80,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 8, 10),
              child: Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: const Color(0xFFFFF7ED),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Icon(Icons.people_alt_rounded, color: Color(0xFFEA580C), size: 20),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Employee Leave Details',
                          style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: Color(0xFF0F172A)),
                        ),
                        Text(
                          '${_items.length} employee${_items.length == 1 ? '' : 's'}',
                          style: const TextStyle(fontSize: 11, color: Color(0xFF64748B), fontWeight: FontWeight.w600),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close_rounded, color: Colors.grey),
                    onPressed: () => Navigator.pop(context),
                  ),
                ],
              ),
            ),
            const Divider(height: 1, color: Color(0xFFE2E8F0)),
            Flexible(
              child: _loading
                  ? const Padding(
                      padding: EdgeInsets.symmetric(vertical: 48),
                      child: Center(child: CircularProgressIndicator()),
                    )
                  : _items.isEmpty
                      ? const Padding(
                          padding: EdgeInsets.symmetric(vertical: 48),
                          child: Center(
                            child: Text('No employees found', style: TextStyle(fontSize: 13, color: Color(0xFF64748B))),
                          ),
                        )
                      : GridView.builder(
                          padding: const EdgeInsets.all(14),
                          shrinkWrap: true,
                          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                            crossAxisCount: 2,
                            crossAxisSpacing: 10,
                            mainAxisSpacing: 10,
                            childAspectRatio: 0.84,
                          ),
                          itemCount: _items.length,
                          itemBuilder: (context, idx) => _buildEmployeeSquareBox(_items[idx]),
                        ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(14, 4, 14, 14),
              child: SizedBox(
                width: double.infinity,
                height: 42,
                child: ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.primary,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  onPressed: () => Navigator.pop(context),
                  child: const Text('Close', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.white)),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildEmployeeSquareBox(Map<String, dynamic> data) {
    final emp = data['emp'] as Map<String, dynamic>;
    final empCode = (emp['employeeCode'] ?? 'EMP').toString();
    final fullName = (emp['fullName'] ?? 'Employee').toString().trim();
    final workType = _formatWorkType(emp['employeeType'], emp['designation']);
    final photoUrl = UserAvatar.extractPhoto(emp);
    final taken = data['taken'] as int? ?? 0;
    final balance = data['balance'] as int? ?? 0;
    final addOn = data['addOn'] as int? ?? 0;

    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: const [
          BoxShadow(color: Color(0x08000000), blurRadius: 8, offset: Offset(0, 2)),
        ],
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          // Top-Left Corner: Employee ID
          Align(
            alignment: Alignment.topLeft,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2.5),
              decoration: BoxDecoration(
                color: const Color(0xFFEFF6FF),
                borderRadius: BorderRadius.circular(6),
                border: Border.all(color: const Color(0xFFBFDBFE)),
              ),
              child: Text(
                empCode,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  fontSize: 9.5,
                  fontWeight: FontWeight.w800,
                  color: AppTheme.primary,
                  letterSpacing: 0.2,
                ),
              ),
            ),
          ),

          // Center: Profile Photo, Name & Work Type
          Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              UserAvatar(
                name: fullName,
                photoUrl: photoUrl,
                size: 48,
                backgroundColor: AppTheme.primary.withOpacity(0.12),
                textColor: AppTheme.primary,
                fontSize: 18,
              ),
              const SizedBox(height: 6),
              Text(
                fullName,
                textAlign: TextAlign.center,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
              ),
              const SizedBox(height: 2),
              Text(
                workType,
                textAlign: TextAlign.center,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w600, color: Color(0xFF64748B)),
              ),
            ],
          ),

          // Bottom: Red (Leave Taken), Green (Balance Leave), Yellow (Last Year Add-On)
          Row(
            children: [
              _colorLeaveChip(
                value: '$taken',
                label: 'Taken',
                color: const Color(0xFFDC2626),
                bg: const Color(0xFFFEF2F2),
              ),
              const SizedBox(width: 4),
              _colorLeaveChip(
                value: '$balance',
                label: 'Bal',
                color: const Color(0xFF059669),
                bg: const Color(0xFFECFDF5),
              ),
              const SizedBox(width: 4),
              _colorLeaveChip(
                value: '+$addOn',
                label: 'Add-On',
                color: const Color(0xFFD97706),
                bg: const Color(0xFFFFFBEB),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _colorLeaveChip({
    required String value,
    required String label,
    required Color color,
    required Color bg,
  }) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 2),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: color.withOpacity(0.25)),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            FittedBox(
              fit: BoxFit.scaleDown,
              child: Text(
                value,
                style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w900, color: color),
              ),
            ),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 8.5, fontWeight: FontWeight.w700, color: color),
            ),
          ],
        ),
      ),
    );
  }
}

/// Global Sidebar Drawer attached to the top-left menu (â‰¡) icon next to the KVR BEST logo.
class ProfileDrawer extends StatelessWidget {
  const ProfileDrawer({super.key});

  static String _formatRoleName(String role) {
    switch (role) {
      case 'HR':
        return 'HR Operations Manager';
      case 'MANAGER':
        return 'Operations Manager';
      case 'SUPERVISOR':
        return 'Field Supervisor';
      case 'MARKETING_EXECUTIVE':
        return 'Marketing Executive';
      case 'EMPLOYEE':
        return 'Staff Associate';
      case 'SUPER_ADMIN':
        return 'Super Administrator';
      default:
        return role;
    }
  }

  Future<void> _confirmSignOut(BuildContext context) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Sign Out', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
        content: const Text('Are you sure you want to sign out of this account?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFFDC2626)),
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Sign Out', style: TextStyle(color: Colors.white)),
          ),
        ],
      ),
    );
    if (confirm != true) return;
    NotificationService().stopPolling();
    _profileAvatarNotifier.value = null;
    await ApiService().logout();
    if (!context.mounted) return;
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(builder: (_) => const LoginScreen()),
      (route) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = ApiService().currentUser;
    final emp = user?['employee'] as Map<String, dynamic>?;
    final sup = user?['supervisor'] as Map<String, dynamic>?;
    final name = (user?['name'] as String?)?.trim() ?? 'User';
    final email = (user?['email'] as String?) ?? '';
    final username = (user?['username'] as String?) ?? '';
    final phone = (user?['phone'] as String?) ?? '';
    final role = (user?['role'] as String?)?.toUpperCase() ?? 'EMPLOYEE';
    final roleDisplayName = (user?['roleDisplayName'] as String?) ?? _formatRoleName(role);

    String userCode;
    if (emp?['employeeCode'] != null && (emp!['employeeCode'] as String).isNotEmpty) {
      userCode = emp['employeeCode'];
    } else if (sup?['supervisorCode'] != null && (sup!['supervisorCode'] as String).isNotEmpty) {
      userCode = sup['supervisorCode'];
    } else if (username.isNotEmpty) {
      userCode = username;
    } else {
      userCode = 'KVRB-$role';
    }

    String department;
    String designation;
    String workScope;
    String gpsScope;

    if (role == 'HR') {
      department = 'Human Resources & Administration';
      designation = 'HR Operations Manager';
      workScope = (user?['district'] != null && (user!['district'] as String).isNotEmpty)
          ? '${user['district']}, ${user['state'] ?? 'India'}'
          : 'Headquarters / All Branches';
      gpsScope = 'Direct HR Duty Active';
    } else if (role == 'SUPERVISOR') {
      department = sup?['department'] ?? 'Retail Operations & Team Supervision';
      designation = 'Field Operations Supervisor';
      final assignedShops = sup?['assignedShops'] as List<dynamic>?;
      if (assignedShops != null && assignedShops.isNotEmpty) {
        workScope = assignedShops.map((s) => s['name'] ?? s['shopCode'] ?? '').where((s) => s.isNotEmpty).join(', ');
      } else {
        workScope = 'Assigned to Multi-Stores';
      }
      gpsScope = 'Hardware Geofence Active (100m)';
    } else if (role == 'MARKETING_EXECUTIVE') {
      department = emp?['department'] ?? 'Field Outreach & Territory Marketing';
      designation = 'Marketing Executive';
      workScope = emp?['district'] != null ? '${emp!['district']} Territory Route' : 'Assigned Multi-Shop Circuit';
      gpsScope = 'Multi-Stop GPS Tracking Active';
    } else {
      department = emp?['department'] ?? 'Retail Operations';
      designation = emp?['designation'] ?? (emp?['employeeType'] == 'TEMPORARY' ? 'Temporary Cover Staff' : 'Store Associate');
      final shop = emp?['assignedShop'] as Map<String, dynamic>?;
      workScope = shop?['name'] ?? 'Assigned Workplace';
      final shift = emp?['assignedShift'] as Map<String, dynamic>?;
      final shiftName = shift?['name'] ?? 'Morning Shift';
      gpsScope = '$shiftName (Geofence Enforced)';
    }

    return Drawer(
      backgroundColor: const Color(0xFFF8FAFC),
      child: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
                child: Column(
                  children: [
                    Align(
                      alignment: Alignment.centerRight,
                      child: IconButton(
                        icon: const Icon(Icons.close_rounded, color: Color(0xFF64748B)),
                        onPressed: () => Navigator.pop(context),
                      ),
                    ),
                    _ProfileAvatar(
                      name: name,
                      size: 80,
                      editable: true,
                    ),
                    const SizedBox(height: 12),
                    Text(
                      name,
                      style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w900, color: Color(0xFF0F172A)),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '$userCode · $email',
                      style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w500),
                      textAlign: TextAlign.center,
                    ),
                    if (phone.isNotEmpty) ...[
                      const SizedBox(height: 2),
                      Text(
                        phone,
                        style: const TextStyle(fontSize: 11.5, color: Color(0xFF94A3B8)),
                        textAlign: TextAlign.center,
                      ),
                    ],
                    const SizedBox(height: 10),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
                      decoration: BoxDecoration(
                        color: const Color(0xFFEFF6FF),
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(color: const Color(0xFFBFDBFE)),
                      ),
                      child: Text(
                        roleDisplayName,
                        style: const TextStyle(color: Color(0xFF1B357F), fontWeight: FontWeight.bold, fontSize: 11),
                      ),
                    ),
                    const SizedBox(height: 22),

                    // Sidebar Menu Options: Profile & Settings
                    Container(
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: const Color(0xFFE2E8F0)),
                      ),
                      child: Column(
                        children: [
                          _menuOption(
                            icon: Icons.person_outline_rounded,
                            color: AppTheme.primary,
                            bg: const Color(0xFFEFF6FF),
                            title: 'Profile',
                            subtitle: 'Department, workplace & account info',
                            onTap: () => _showProfileDetailsPopup(
                              context,
                              name: name,
                              userCode: userCode,
                              email: email,
                              phone: phone,
                              role: role,
                              roleDisplayName: roleDisplayName,
                              department: department,
                              designation: designation,
                              workScope: workScope,
                              gpsScope: gpsScope,
                              username: username,
                            ),
                          ),
                          const Divider(height: 1, color: Color(0xFFF1F5F9)),
                          _menuOption(
                            icon: Icons.settings_outlined,
                            color: const Color(0xFF475569),
                            bg: const Color(0xFFF1F5F9),
                            title: 'Settings',
                            subtitle: 'Password, notifications & app info',
                            onTap: () => _showSettingsPopup(context),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 8, 18, 16),
              child: Column(
                children: [
                  SizedBox(
                    width: double.infinity,
                    height: 46,
                    child: OutlinedButton.icon(
                      style: OutlinedButton.styleFrom(
                        foregroundColor: const Color(0xFFDC2626),
                        side: const BorderSide(color: Color(0xFFFCA5A5), width: 1.5),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        backgroundColor: const Color(0xFFFEF2F2),
                      ),
                      onPressed: () => _confirmSignOut(context),
                      icon: const Icon(Icons.logout_rounded, size: 18),
                      label: const Text('Sign Out of Account', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                    ),
                  ),
                  const SizedBox(height: 10),
                  const Text(
                    'KVR BEST IFMS Â· ${AppInfo.versionLabel}',
                    style: TextStyle(fontSize: 11, color: Color(0xFF94A3B8), fontWeight: FontWeight.w600),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _menuOption({
    required IconData icon,
    required Color color,
    required Color bg,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(14),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(10)),
              child: Icon(icon, color: color, size: 20),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.bold, color: Color(0xFF0F172A))),
                  const SizedBox(height: 2),
                  Text(subtitle, style: const TextStyle(fontSize: 11, color: Color(0xFF64748B))),
                ],
              ),
            ),
            const Icon(Icons.chevron_right_rounded, color: Color(0xFF94A3B8), size: 20),
          ],
        ),
      ),
    );
  }

  void _showProfileDetailsPopup(
    BuildContext context, {
    required String name,
    required String userCode,
    required String email,
    required String phone,
    required String role,
    required String roleDisplayName,
    required String department,
    required String designation,
    required String workScope,
    required String gpsScope,
    required String username,
  }) {
    Navigator.pop(context);
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => ProfileDetailsPage(
          name: name,
          userCode: userCode,
          email: email,
          phone: phone,
          role: role,
          roleDisplayName: roleDisplayName,
          department: department,
          designation: designation,
          workScope: workScope,
          gpsScope: gpsScope,
          username: username,
        ),
      ),
    );
  }

  void _showSettingsPopup(BuildContext context) {
    Navigator.pop(context);
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => const SettingsPage(),
      ),
    );
  }
}

/// Dedicated full-screen Profile Details Page opened from the Sidebar.
class ProfileDetailsPage extends StatelessWidget {
  final String name;
  final String userCode;
  final String email;
  final String phone;
  final String role;
  final String roleDisplayName;
  final String department;
  final String designation;
  final String workScope;
  final String gpsScope;
  final String username;

  const ProfileDetailsPage({
    super.key,
    required this.name,
    required this.userCode,
    required this.email,
    required this.phone,
    required this.role,
    required this.roleDisplayName,
    required this.department,
    required this.designation,
    required this.workScope,
    required this.gpsScope,
    required this.username,
  });

  @override
  Widget build(BuildContext context) {
    final workLabel = role == 'HR'
        ? 'Operational Scope'
        : role == 'MARKETING_EXECUTIVE'
            ? 'Marketing Territory'
            : 'Assigned Shop / Workplace';

    return Scaffold(
      backgroundColor: const Color(0xFFF1F5F9),
      appBar: AppBar(
        backgroundColor: const Color(0xFF1B357F),
        foregroundColor: Colors.white,
        elevation: 0,
        title: const Text('My Profile', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
      ),
      body: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Hero Gradient Profile Banner
            Container(
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: [Color(0xFF1B357F), Color(0xFF284CA8)],
                ),
                borderRadius: BorderRadius.vertical(bottom: Radius.circular(28)),
              ),
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 26),
              child: Column(
                children: [
                  Container(
                    padding: const EdgeInsets.all(4),
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white.withOpacity(0.45), width: 2.5),
                    ),
                    child: _ProfileAvatar(
                      name: name,
                      size: 90,
                      editable: true,
                    ),
                  ),
                  const SizedBox(height: 14),
                  Text(
                    name,
                    style: const TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w900,
                      color: Colors.white,
                      letterSpacing: -0.3,
                    ),
                    textAlign: TextAlign.center,
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    alignment: WrapAlignment.center,
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                        decoration: BoxDecoration(
                          color: Colors.white.withOpacity(0.18),
                          borderRadius: BorderRadius.circular(20),
                          border: Border.all(color: Colors.white.withOpacity(0.3)),
                        ),
                        child: Text(
                          roleDisplayName,
                          style: const TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.w700,
                            fontSize: 11.5,
                          ),
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Text(
                          userCode,
                          style: const TextStyle(
                            color: Color(0xFF1B357F),
                            fontWeight: FontWeight.w800,
                            fontSize: 11.5,
                            letterSpacing: 0.4,
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),

            Padding(
              padding: const EdgeInsets.fromLTRB(16, 18, 16, 28),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // Section 1: Work Assignment
                  const Padding(
                    padding: EdgeInsets.only(left: 4, bottom: 10),
                    child: Text(
                      'WORK DETAILS',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF64748B),
                        letterSpacing: 0.8,
                      ),
                    ),
                  ),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: _gridInfoCard(
                          icon: Icons.business_rounded,
                          iconColor: const Color(0xFF2563EB),
                          iconBg: const Color(0xFFEFF6FF),
                          label: 'Department',
                          value: department,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: _gridInfoCard(
                          icon: Icons.badge_rounded,
                          iconColor: const Color(0xFF7C3AED),
                          iconBg: const Color(0xFFF5F3FF),
                          label: 'Designation',
                          value: designation,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),

                  // Highlighted Assigned Shop / Workplace Card
                  Container(
                    padding: const EdgeInsets.all(15),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: const Color(0xFFBAE6FD)),
                      boxShadow: const [
                        BoxShadow(color: Color(0x0A000000), blurRadius: 10, offset: Offset(0, 3)),
                      ],
                    ),
                    child: Row(
                      children: [
                        Container(
                          width: 44,
                          height: 44,
                          decoration: BoxDecoration(
                            color: const Color(0xFFE0F2FE),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Icon(
                            role == 'HR' ? Icons.public_rounded : Icons.storefront_rounded,
                            color: const Color(0xFF0284C7),
                            size: 22,
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                workLabel,
                                style: const TextStyle(
                                  fontSize: 11,
                                  color: Color(0xFF64748B),
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                workScope,
                                style: const TextStyle(
                                  fontSize: 14.5,
                                  fontWeight: FontWeight.w800,
                                  color: Color(0xFF0F172A),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),

                  const SizedBox(height: 20),

                  // Section 2: Account & GPS Verification
                  const Padding(
                    padding: EdgeInsets.only(left: 4, bottom: 10),
                    child: Text(
                      'ACCOUNT & CONTACT',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF64748B),
                        letterSpacing: 0.8,
                      ),
                    ),
                  ),
                  Container(
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                      boxShadow: const [
                        BoxShadow(color: Color(0x08000000), blurRadius: 8, offset: Offset(0, 2)),
                      ],
                    ),
                    child: Column(
                      children: [
                        _modernInfoRow(
                          icon: Icons.radar_rounded,
                          iconColor: const Color(0xFF059669),
                          iconBg: const Color(0xFFECFDF5),
                          label: 'GPS Duty Status',
                          value: gpsScope,
                          trailing: Container(
                            width: 9,
                            height: 9,
                            decoration: const BoxDecoration(
                              color: Color(0xFF10B981),
                              shape: BoxShape.circle,
                            ),
                          ),
                        ),
                        if (username.isNotEmpty) ...[
                          const Divider(height: 1, indent: 64, color: Color(0xFFF1F5F9)),
                          _modernInfoRow(
                            icon: Icons.alternate_email_rounded,
                            iconColor: const Color(0xFF1B357F),
                            iconBg: const Color(0xFFEFF6FF),
                            label: 'System Username',
                            value: username,
                          ),
                        ],
                        if (email.isNotEmpty) ...[
                          const Divider(height: 1, indent: 64, color: Color(0xFFF1F5F9)),
                          _modernInfoRow(
                            icon: Icons.mail_outline_rounded,
                            iconColor: const Color(0xFFD97706),
                            iconBg: const Color(0xFFFFFBEB),
                            label: 'Email Address',
                            value: email,
                          ),
                        ],
                        if (phone.isNotEmpty) ...[
                          const Divider(height: 1, indent: 64, color: Color(0xFFF1F5F9)),
                          _modernInfoRow(
                            icon: Icons.phone_outlined,
                            iconColor: const Color(0xFF0D9488),
                            iconBg: const Color(0xFFF0FDFA),
                            label: 'Phone Number',
                            value: phone,
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _gridInfoCard({
    required IconData icon,
    required Color iconColor,
    required Color iconBg,
    required String label,
    required String value,
  }) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: const [
          BoxShadow(color: Color(0x08000000), blurRadius: 8, offset: Offset(0, 2)),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: iconBg,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: iconColor, size: 19),
          ),
          const SizedBox(height: 10),
          Text(
            label,
            style: const TextStyle(
              fontSize: 10.5,
              color: Color(0xFF64748B),
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 3),
          Text(
            value,
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w800,
              color: Color(0xFF0F172A),
              height: 1.3,
            ),
          ),
        ],
      ),
    );
  }

  Widget _modernInfoRow({
    required IconData icon,
    required Color iconColor,
    required Color iconBg,
    required String label,
    required String value,
    Widget? trailing,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      child: Row(
        children: [
          Container(
            width: 38,
            height: 38,
            decoration: BoxDecoration(
              color: iconBg,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: iconColor, size: 19),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  style: const TextStyle(fontSize: 10.5, color: Color(0xFF64748B), fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 2),
                Text(
                  value,
                  style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                ),
              ],
            ),
          ),
          if (trailing != null) trailing,
        ],
      ),
    );
  }
}

/// Dedicated full-screen Settings Page opened from the Sidebar.
class SettingsPage extends StatelessWidget {
  const SettingsPage({super.key});

  void _showChangePasswordDialog(BuildContext context) {
    final formKey = GlobalKey<FormState>();
    final currentCtrl = TextEditingController();
    final newCtrl = TextEditingController();
    bool isSubmitting = false;

    showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setModalState) => Dialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          insetPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Form(
              key: formKey,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Change Password', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: AppTheme.primary)),
                      IconButton(icon: const Icon(Icons.close_rounded, color: Colors.grey), onPressed: () => Navigator.pop(ctx)),
                    ],
                  ),
                  const SizedBox(height: 10),
                  TextFormField(
                    controller: currentCtrl,
                    obscureText: true,
                    decoration: InputDecoration(
                      labelText: 'Current Password *',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    validator: (v) => (v == null || v.isEmpty) ? 'Enter current password' : null,
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: newCtrl,
                    obscureText: true,
                    decoration: InputDecoration(
                      labelText: 'New Password *',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                    validator: (v) => (v == null || v.length < 6) ? 'Minimum 6 characters' : null,
                  ),
                  const SizedBox(height: 18),
                  SizedBox(
                    width: double.infinity,
                    height: 44,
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
                              final res = await ApiService().changePassword(currentCtrl.text, newCtrl.text);
                              setModalState(() => isSubmitting = false);
                              if (!ctx.mounted) return;
                              if (res['success'] == true) {
                                Navigator.pop(ctx);
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                    content: Text('Password changed successfully!'),
                                    backgroundColor: AppTheme.success,
                                  ),
                                );
                              } else {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(
                                    content: Text(res['message'] ?? 'Failed to change password'),
                                    backgroundColor: Colors.red,
                                  ),
                                );
                              }
                            },
                      child: Text(
                        isSubmitting ? 'Updating...' : 'Update Password',
                        style: const TextStyle(fontWeight: FontWeight.bold, color: Colors.white),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        title: const Text('Settings', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 17)),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFE2E8F0)),
              boxShadow: const [
                BoxShadow(color: Color(0x08000000), blurRadius: 8, offset: Offset(0, 2)),
              ],
            ),
            child: Column(
              children: [
                ListTile(
                  leading: Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(color: const Color(0xFFEFF6FF), borderRadius: BorderRadius.circular(10)),
                    child: const Icon(Icons.lock_reset_rounded, color: AppTheme.primary, size: 20),
                  ),
                  title: const Text('Change Password', style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
                  subtitle: const Text('Update your account login password', style: TextStyle(fontSize: 11.5, color: Color(0xFF64748B))),
                  trailing: const Icon(Icons.chevron_right_rounded, color: Color(0xFF94A3B8)),
                  onTap: () => _showChangePasswordDialog(context),
                ),
                const Divider(height: 1, color: Color(0xFFF1F5F9)),
                ListTile(
                  leading: Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(color: const Color(0xFFECFDF5), borderRadius: BorderRadius.circular(10)),
                    child: const Icon(Icons.notifications_active_outlined, color: Color(0xFF059669), size: 20),
                  ),
                  title: const Text('Background Notifications', style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
                  subtitle: const Text('Active Â· Tap to sync notifications now', style: TextStyle(fontSize: 11.5, color: Color(0xFF64748B))),
                  trailing: const Icon(Icons.sync_rounded, color: Color(0xFF059669), size: 20),
                  onTap: () {
                    NotificationService().checkNewMessages();
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text('Notifications synced with server.'),
                        backgroundColor: AppTheme.success,
                      ),
                    );
                  },
                ),
                const Divider(height: 1, color: Color(0xFFF1F5F9)),
                ListTile(
                  leading: Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(color: const Color(0xFFF1F5F9), borderRadius: BorderRadius.circular(10)),
                    child: const Icon(Icons.info_outline_rounded, color: Color(0xFF475569), size: 20),
                  ),
                  title: const Text('App Version', style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
                  subtitle: const Text('${AppInfo.appName} IFMS Â· ${AppInfo.versionLabel}', style: TextStyle(fontSize: 11.5, color: Color(0xFF64748B))),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
