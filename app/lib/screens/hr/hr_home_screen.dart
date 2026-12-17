import 'package:flutter/material.dart';
import '../../constants/theme.dart';
import '../../services/api_service.dart';
import '../../services/location_service.dart';
import '../../services/notification_service.dart';
import '../../widgets/elevated_bottom_nav_bar.dart';
import '../../widgets/kvr_loading_animation.dart';
import '../../widgets/late_log_requests_tab.dart';
import '../../widgets/notification_bell.dart';
import '../../widgets/password_reminder_dialog.dart';
import '../../widgets/result_badge.dart';
import '../../widgets/user_avatar.dart';
import '../profile_screen.dart';

class HrHomeScreen extends StatefulWidget {
  const HrHomeScreen({super.key});

  @override
  State<HrHomeScreen> createState() => _HrHomeScreenState();
}

class _HrHomeScreenState extends State<HrHomeScreen> with SingleTickerProviderStateMixin {
  int _currentIndex = 0;
  int? _manageSubTab; // 0 = Staff, 1 = Shops
  bool _isLoading = true;
  bool _isPunching = false;

  Map<String, dynamic>? _user;
  Map<String, dynamic>? _employee;
  Map<String, dynamic>? _assignedShop;
  Map<String, dynamic>? _assignedShift;
  Map<String, dynamic>? _todayAttendance;
  Map<String, dynamic>? _pendingCheckInApproval;

  Map<String, dynamic>? _dashboardStats;
  List<dynamic> _leaveRequests = [];
  List<dynamic> _employees = [];
  List<dynamic> _supervisors = [];
  List<dynamic> _shops = [];
  String _staffFilter = 'ALL';
  String _staffSearch = '';
  String _supervisorSearch = '';
  bool _isStaffSearching = false;
  bool _isAddMenuOpen = false;
  bool _showWelcomeHeader = false;
  final GlobalKey<NotificationBellState> _bellKey = GlobalKey<NotificationBellState>();
  final TextEditingController _staffSearchController = TextEditingController();

  late AnimationController _addMenuAnimationController;
  late Animation<double> _rotateAnimation;

  @override
  void initState() {
    super.initState();
    _addMenuAnimationController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 280),
      reverseDuration: const Duration(milliseconds: 200),
    );
    _rotateAnimation = Tween<double>(begin: 0.0, end: 0.125).animate(
      CurvedAnimation(
        parent: _addMenuAnimationController,
        curve: Curves.easeInOut,
      ),
    );
    _checkFirstTimeWelcome();
    _loadAllData();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) PasswordReminderHelper.checkAndShowDailyReminder(context);
    });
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

  @override
  void dispose() {
    _addMenuAnimationController.dispose();
    _staffSearchController.dispose();
    super.dispose();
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

  Future<void> _loadAllData() async {
    setState(() => _isLoading = true);

    // All requests run in parallel (was one-after-another, which made the loader last much longer)
    final results = await Future.wait<dynamic>([
      _loadPersonal(),
      ApiService().getDashboardStats(),
      ApiService().getLeaveRequests(status: 'PENDING'),
      ApiService().getEmployees(),
      ApiService().getSupervisors(),
      ApiService().getShops(),
    ]);
    _dashboardStats = results[1];
    _leaveRequests = results[2];
    _employees = results[3];
    _supervisors = results[4];
    _shops = results[5];

    if (!mounted) return;
    setState(() => _isLoading = false);
  }

  Future<void> _loadPersonal() async {
    final meRes = await ApiService().getMe();
    if (meRes['success'] == true) {
      _user = meRes['user'];
      _employee = _user?['employee'];
      _todayAttendance = null;
      _pendingCheckInApproval = null;
      if (_employee != null) {
        _assignedShop = _employee!['assignedShop'];
        _assignedShift = _employee!['assignedShift'];

        final hist = await ApiService().getAttendanceHistory(_employee!['id']);
        final todayStr = DateTime.now().toIso8601String().split('T')[0];
        for (var att in hist) {
          if (att['date'] != null && att['date'].toString().startsWith(todayStr)) {
            _todayAttendance = att;
            break;
          }
        }

        if (_todayAttendance != null && _todayAttendance!['checkOutTime'] != null) {
          final myReqs = await ApiService().getMyCheckInApprovalRequests();
          for (var req in myReqs) {
            if (req['attendanceId'] == _todayAttendance!['id'] && req['status'] == 'PENDING') {
              _pendingCheckInApproval = req;
              break;
            }
          }
        }
      }
    }
  }

  // --- HR PERSONAL CHECK-IN (NO LOCATION/GEOFENCE RESTRICTION) ---
  Future<void> _handleCheckIn() async {
    final empId = _employee?['id'] ?? _user?['id'];

    setState(() => _isPunching = true);
    final pos = await LocationService().getCurrentPosition();
    // For HR, geofencing does not apply (only for supervisor and employee).
    // Send workplace coordinates so HR check-in is universally accepted regardless of device location.
    double lat = (_assignedShop?['latitude'] as num?)?.toDouble()
        ?? (_shops.isNotEmpty ? (_shops[0]['latitude'] as num?)?.toDouble() : null)
        ?? pos?.latitude
        ?? 0.0;
    double lng = (_assignedShop?['longitude'] as num?)?.toDouble()
        ?? (_shops.isNotEmpty ? (_shops[0]['longitude'] as num?)?.toDouble() : null)
        ?? pos?.longitude
        ?? 0.0;
    double accuracy = pos?.accuracy ?? 5.0;
    String shopId = _assignedShop?['id']?.toString() ?? (_shops.isNotEmpty ? _shops[0]['id'].toString() : '');

    final res = await ApiService().checkInGPS(
      employeeId: empId?.toString() ?? '',
      shopId: shopId,
      shiftId: _assignedShift?['id']?.toString(),
      latitude: lat,
      longitude: lng,
      accuracy: accuracy,
    );

    setState(() => _isPunching = false);

    if (!mounted) return;
    if (res['success'] == true) {
      final name = _user?['name']?.toString() ?? 'HR Manager';
      final shop = _assignedShop?['name']?.toString() ?? 'HR Operations HQ';
      NotificationService().showCheckInNotification(name: name, shopName: shop);

      _showResultDialog(
        title: 'HR CHECK-IN ACCEPTED',
        isSuccess: true,
        message: 'Your official HR duty has been recorded successfully.',
        shopName: _assignedShop?['name'] ?? 'HR Operations Headquarters',
        distance: 'Direct HR Duty (Exempt from Geofence)',
        accuracy: 'Verified',
      );
      _loadAllData();
    } else {
      _showResultDialog(
        title: 'CHECK-IN REJECTED',
        isSuccess: false,
        message: res['message'] ?? 'Check-in failed.',
        shopName: _assignedShop?['name'] ?? 'HQ',
        distance: '-',
        accuracy: '-',
      );
    }
  }

  // --- HR PERSONAL CHECK-OUT (NO LOCATION/GEOFENCE RESTRICTION) ---
  Future<void> _handleCheckOut() async {
    final empId = _employee?['id'] ?? _user?['id'];
    if (empId == null) return;

    setState(() => _isPunching = true);
    final pos = await LocationService().getCurrentPosition();
    double lat = (_assignedShop?['latitude'] as num?)?.toDouble()
        ?? (_shops.isNotEmpty ? (_shops[0]['latitude'] as num?)?.toDouble() : null)
        ?? pos?.latitude
        ?? 0.0;
    double lng = (_assignedShop?['longitude'] as num?)?.toDouble()
        ?? (_shops.isNotEmpty ? (_shops[0]['longitude'] as num?)?.toDouble() : null)
        ?? pos?.longitude
        ?? 0.0;

    final res = await ApiService().checkOutGPS(
      employeeId: empId.toString(),
      latitude: lat,
      longitude: lng,
      accuracy: pos?.accuracy ?? 5.0,
    );

    setState(() => _isPunching = false);

    if (!mounted) return;
    if (res['success'] == true) {
      final name = _user?['name']?.toString() ?? 'HR Manager';
      final shop = _assignedShop?['name']?.toString() ?? 'HR Operations HQ';
      NotificationService().showCheckOutNotification(name: name, shopName: shop);

      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('HR Check-Out successfully recorded'), backgroundColor: AppTheme.success),
      );
      _loadAllData();
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res['message'] ?? 'Check-out failed'), backgroundColor: AppTheme.error),
      );
    }
  }

  // --- LEAVE MANAGEMENT APPROVALS ---
  Future<void> _handleApproveLeave(String reqId) async {
    final res = await ApiService().approveLeave(reqId, remarks: 'Approved by HR Manager via KVR BEST Mobile App');
    if (!mounted) return;
    if (res['success'] == true) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Leave Approved by HR!'), backgroundColor: AppTheme.success),
      );
      _loadAllData();
    }
  }

  Future<void> _handleRejectLeave(String reqId) async {
    final res = await ApiService().rejectLeave(reqId, remarks: 'Rejected by HR due to operational staffing limits');
    if (!mounted) return;
    if (res['success'] == true) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Leave request rejected'), backgroundColor: AppTheme.error),
      );
      _loadAllData();
    }
  }

  String mathRound(dynamic val) {
    if (val is num) return val.round().toString();
    return '14';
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
                  _dialogRow('Workplace', shopName),
                  const Divider(height: 10),
                  _dialogRow('GPS Accuracy', accuracy),
                  const Divider(height: 10),
                  _dialogRow('Distance', distance),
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
    final hrName = _user?['name'] ?? 'HR Manager';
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
        children: [
          _isLoading
              ? const Center(
                  child: KvrLoadingAnimation(message: 'Loading HR Operations...'),
                )
              : RefreshIndicator(
                  onRefresh: _loadAllData,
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
                      child: _buildCurrentTab(isCheckedIn, isCheckedOut, hrName),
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
        ],
      ),
      floatingActionButton: _currentIndex != 3 ? _buildFloatingAddButton() : null,
      floatingActionButtonLocation: FloatingActionButtonLocation.endFloat,
      bottomNavigationBar: ElevatedBottomNavBar(
        currentIndex: _currentIndex,
        onTap: (index) {
          _closeAddMenu();
          setState(() => _currentIndex = index);
        },
        items: const [
          NavBarItemData(
            index: 0,
            icon: Icons.home_work_outlined,
            activeIcon: Icons.home_work_rounded,
            label: 'HR Duty',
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

  Widget _buildStaffAndShopsTab() {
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
                          Icon(Icons.people_alt_rounded, size: 15, color: activeSub == 0 ? AppTheme.primary : const Color(0xFF64748B)),
                          const SizedBox(width: 6),
                          Text(
                            'Staff & Sup (${_supervisors.length + _employees.length})',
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
                          Icon(Icons.storefront_rounded, size: 15, color: activeSub == 1 ? AppTheme.primary : const Color(0xFF64748B)),
                          const SizedBox(width: 6),
                          Text(
                            'Shops (${_shops.length})',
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
          child: activeSub == 0 ? _buildStaffDirectoryTab() : _buildShopsTab(),
        ),
      ],
    );
  }

  Widget _buildCurrentTab(bool isCheckedIn, bool isCheckedOut, String hrName) {
    if (_currentIndex == 1) {
      return _buildStaffAndShopsTab();
    } else if (_currentIndex == 2) {
      return const LateLogAndRequestsTab(roleLabel: 'HR Manager');
    } else if (_currentIndex == 3) {
      return const ProfileScreen(showAppBar: false);
    }
    return _buildDutyAndApprovalsTab(isCheckedIn, isCheckedOut, hrName);
  }

  CenterActionData _buildCenterActionData(bool isCheckedIn, bool isCheckedOut) {
    if (_isPunching) {
      return const CenterActionData(
        color: AppTheme.primary,
        icon: Icons.hourglass_top_rounded,
        label: 'Syncing',
        isLoading: true,
      );
    } else if (!isCheckedIn) {
      return CenterActionData(
        color: AppTheme.primary,
        icon: Icons.fingerprint_rounded,
        label: 'Check In',
        onTap: _handleCheckIn,
      );
    } else if (!isCheckedOut) {
      return CenterActionData(
        color: const Color(0xFFDC2626),
        icon: Icons.logout_rounded,
        label: 'Check Out',
        onTap: _handleCheckOut,
      );
    } else if (_pendingCheckInApproval != null) {
      return CenterActionData(
        color: const Color(0xFFD97706),
        icon: Icons.hourglass_bottom_rounded,
        label: 'Pending',
        onTap: () {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Your Check-In Approval request is pending Admin review.'),
              backgroundColor: Color(0xFFD97706),
              duration: Duration(seconds: 3),
            ),
          );
        },
      );
    } else {
      return CenterActionData(
        color: const Color(0xFFD97706),
        icon: Icons.verified_user_rounded,
        label: 'Re-CheckIn',
        onTap: _showRequestCheckInApprovalSheet,
      );
    }
  }

  Widget _buildFloatingAddButton() {
    final shopAnimation = CurvedAnimation(
      parent: _addMenuAnimationController,
      curve: const Interval(0.0, 0.65, curve: Curves.easeOutBack),
      reverseCurve: const Interval(0.35, 1.0, curve: Curves.easeInCubic),
    );
    final employeeAnimation = CurvedAnimation(
      parent: _addMenuAnimationController,
      curve: const Interval(0.18, 0.82, curve: Curves.easeOutBack),
      reverseCurve: const Interval(0.18, 0.82, curve: Curves.easeInCubic),
    );
    final supervisorAnimation = CurvedAnimation(
      parent: _addMenuAnimationController,
      curve: const Interval(0.35, 1.0, curve: Curves.easeOutBack),
      reverseCurve: const Interval(0.0, 0.65, curve: Curves.easeInCubic),
    );

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        if (_isAddMenuOpen) ...[
          _buildAnimatedSpeedDialItem(
            animation: supervisorAnimation,
            icon: Icons.manage_accounts_rounded,
            label: 'Manager',
            color: const Color(0xFF4338CA),
            bgColor: const Color(0xFFE0E7FF),
            onTap: _showAddManagerDialog,
          ),
          _buildAnimatedSpeedDialItem(
            animation: supervisorAnimation,
            icon: Icons.supervisor_account_rounded,
            label: 'Supervisor',
            color: const Color(0xFF4F46E5),
            bgColor: const Color(0xFFEEF2FF),
            onTap: _showAddSupervisorDialog,
          ),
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
        // Standalone Message button (outside the Add menu), directly under the Add button
        Material(
          elevation: 4,
          shape: const CircleBorder(),
          color: AppTheme.primary,
          child: InkWell(
            customBorder: const CircleBorder(),
            onTap: () {
              if (_isAddMenuOpen) _closeAddMenu();
              _bellKey.currentState?.openSendMessage();
            },
            child: const SizedBox(
              width: 52,
              height: 52,
              child: Padding(
                padding: EdgeInsets.only(left: 3),
                child: Icon(Icons.send_rounded, color: Colors.white, size: 24),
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
          child: _buildSpeedDialItem(
            icon: icon,
            label: label,
            color: color,
            bgColor: bgColor,
            onTap: onTap,
          ),
        ),
      ),
    );
  }

  Widget _buildSpeedDialItem({
    required IconData icon,
    required String label,
    required Color color,
    required Color bgColor,
    required VoidCallback onTap,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Material(
            elevation: 0,
            borderRadius: BorderRadius.circular(8),
            color: Colors.transparent,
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
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  label,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
                    color: AppTheme.textPrimary,
                  ),
                ),
              ),
            ),
          ),
          const SizedBox(width: 4),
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
    String? selectedSupervisorId;
    bool isSubmitting = false;
    bool gettingLocation = false;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setModalState) {
          return Container(
            constraints: BoxConstraints(
              maxHeight: MediaQuery.of(context).size.height * 0.90,
            ),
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
                        decoration: BoxDecoration(
                          color: Colors.grey.shade300,
                          borderRadius: BorderRadius.circular(2),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFFEDD5),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: const Icon(Icons.storefront_rounded, color: Color(0xFFEA580C), size: 22),
                        ),
                        const SizedBox(width: 12),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Add New Shop',
                                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppTheme.primary),
                              ),
                              Text(
                                'Create workplace branch with GPS geofence',
                                style: TextStyle(fontSize: 11, color: AppTheme.textSecondary),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.close, color: Colors.grey),
                          onPressed: () => Navigator.pop(ctx),
                        ),
                      ],
                    ),
                    const SizedBox(height: 20),
                    // Shop Name
                    TextFormField(
                      controller: nameCtrl,
                      decoration: InputDecoration(
                        labelText: 'Shop Name *',
                        hintText: 'e.g. KVR Best - Velachery Store',
                        prefixIcon: const Icon(Icons.store_outlined, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                      validator: (val) => (val == null || val.trim().isEmpty) ? 'Please enter shop name' : null,
                    ),
                    const SizedBox(height: 14),
                    // Address
                    TextFormField(
                      controller: addressCtrl,
                      decoration: InputDecoration(
                        labelText: 'Address',
                        hintText: 'Street, Area, City',
                        prefixIcon: const Icon(Icons.location_on_outlined, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                    ),
                    const SizedBox(height: 14),
                    // Phone
                    TextFormField(
                      controller: phoneCtrl,
                      keyboardType: TextInputType.phone,
                      decoration: InputDecoration(
                        labelText: 'Contact Phone',
                        hintText: 'e.g. 9876543210',
                        prefixIcon: const Icon(Icons.phone_outlined, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                    ),
                    const SizedBox(height: 14),
                    // GPS row
                    Row(
                      children: [
                        Expanded(
                          child: TextFormField(
                            controller: latCtrl,
                            keyboardType: const TextInputType.numberWithOptions(decimal: true),
                            decoration: InputDecoration(
                              labelText: 'Latitude *',
                              hintText: '13.0827',
                              prefixIcon: const Icon(Icons.pin_drop_outlined, size: 20),
                              border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                            ),
                            validator: (v) => (v == null || double.tryParse(v.trim()) == null) ? 'Valid lat' : null,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: TextFormField(
                            controller: lngCtrl,
                            keyboardType: const TextInputType.numberWithOptions(decimal: true),
                            decoration: InputDecoration(
                              labelText: 'Longitude *',
                              hintText: '80.2707',
                              prefixIcon: const Icon(Icons.pin_drop_outlined, size: 20),
                              border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                              contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                            ),
                            validator: (v) => (v == null || double.tryParse(v.trim()) == null) ? 'Valid lng' : null,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    // Use GPS button
                    SizedBox(
                      width: double.infinity,
                      child: OutlinedButton.icon(
                        style: OutlinedButton.styleFrom(
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                        icon: gettingLocation
                            ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                            : const Icon(Icons.my_location, size: 18, color: AppTheme.primary),
                        label: Text(
                          gettingLocation ? 'Fetching GPS Coordinates...' : 'Use Current Device GPS Location',
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: AppTheme.primary),
                        ),
                        onPressed: gettingLocation
                            ? null
                            : () async {
                                setModalState(() => gettingLocation = true);
                                try {
                                  final pos = await LocationService().getCurrentPosition();
                                  if (pos != null) {
                                    latCtrl.text = pos.latitude.toStringAsFixed(6);
                                    lngCtrl.text = pos.longitude.toStringAsFixed(6);
                                  }
                                } catch (_) {}
                                setModalState(() => gettingLocation = false);
                              },
                      ),
                    ),
                    const SizedBox(height: 14),
                    // Geofence Radius
                    TextFormField(
                      controller: radiusCtrl,
                      keyboardType: TextInputType.number,
                      decoration: InputDecoration(
                        labelText: 'Geofence Radius (meters)',
                        hintText: '100',
                        prefixIcon: const Icon(Icons.radar_outlined, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                    ),
                    if (_supervisors.isNotEmpty) ...[
                      const SizedBox(height: 14),
                      DropdownButtonFormField<String>(
                        value: selectedSupervisorId,
                        decoration: InputDecoration(
                          labelText: 'Assign Supervisor (Optional)',
                          prefixIcon: const Icon(Icons.supervisor_account_outlined, size: 20),
                          border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                          contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                        ),
                        items: [
                          const DropdownMenuItem<String>(
                            value: null,
                            child: Text('None', style: TextStyle(fontSize: 13)),
                          ),
                          ..._supervisors.map(
                            (s) => DropdownMenuItem<String>(
                              value: s['id']?.toString(),
                              child: Text(s['fullName'] ?? 'Supervisor', style: const TextStyle(fontSize: 13)),
                            ),
                          ),
                        ],
                        onChanged: (v) => setModalState(() => selectedSupervisorId = v),
                      ),
                    ],
                    const SizedBox(height: 24),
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
                                final lat = double.parse(latCtrl.text.trim());
                                final lng = double.parse(lngCtrl.text.trim());
                                final rad = double.tryParse(radiusCtrl.text.trim()) ?? 100.0;
                                final res = await ApiService().createShop(
                                  name: nameCtrl.text.trim(),
                                  latitude: lat,
                                  longitude: lng,
                                  address: addressCtrl.text.trim().isEmpty ? null : addressCtrl.text.trim(),
                                  phone: phoneCtrl.text.trim().isEmpty ? null : phoneCtrl.text.trim(),
                                  geofenceRadius: rad,
                                  supervisorId: selectedSupervisorId,
                                );
                                setModalState(() => isSubmitting = false);
                                if (!mounted || !ctx.mounted) return;
                                if (res['success'] == true) {
                                  Navigator.of(ctx).pop();
                                  _loadAllData();
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text('Shop "${nameCtrl.text.trim()}" created successfully!'),
                                      backgroundColor: AppTheme.success,
                                    ),
                                  );
                                } else {
                                  ScaffoldMessenger.of(ctx).showSnackBar(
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
    final phoneCtrl = TextEditingController(text: '+91');
    final emailCtrl = TextEditingController();
    final desigCtrl = TextEditingController(text: 'Store Staff');
    final deptCtrl = TextEditingController(text: 'Retail Operations');
    final addrCtrl = TextEditingController();
    final pwdCtrl = TextEditingController();
    String employeeType = 'PERMANENT';
    String? selectedShopId = _shops.isNotEmpty ? _shops[0]['id']?.toString() : null;
    String? selectedSupervisorId;
    bool isSubmitting = false;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setModalState) {
          return Container(
            constraints: BoxConstraints(
              maxHeight: MediaQuery.of(context).size.height * 0.90,
            ),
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
                        decoration: BoxDecoration(
                          color: Colors.grey.shade300,
                          borderRadius: BorderRadius.circular(2),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: const Color(0xFFD1FAE5),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: const Icon(Icons.badge_rounded, color: Color(0xFF059669), size: 22),
                        ),
                        const SizedBox(width: 12),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Add New Employee',
                                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppTheme.primary),
                              ),
                              Text(
                                'Register associate & assign store shift',
                                style: TextStyle(fontSize: 11, color: AppTheme.textSecondary),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.close, color: Colors.grey),
                          onPressed: () => Navigator.pop(ctx),
                        ),
                      ],
                    ),
                    const SizedBox(height: 20),
                    // Full Name
                    TextFormField(
                      controller: nameCtrl,
                      decoration: InputDecoration(
                        labelText: 'Employee Full Name *',
                        hintText: 'e.g. Ramesh Kumar',
                        prefixIcon: const Icon(Icons.person_outline, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                      validator: (val) => (val == null || val.trim().isEmpty) ? 'Please enter employee name' : null,
                    ),
                    const SizedBox(height: 14),
                    // Phone
                    TextFormField(
                      controller: phoneCtrl,
                      keyboardType: TextInputType.phone,
                      decoration: InputDecoration(
                        labelText: 'Phone Number (10 digits) *',
                        hintText: '+919876543210',
                        prefixIcon: const Icon(Icons.phone_outlined, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                      validator: (v) {
                        final clean = (v ?? '').replaceAll(RegExp(r'\D'), '');
                        return clean.length < 10 ? 'Enter valid 10-digit phone' : null;
                      },
                    ),
                    const SizedBox(height: 14),
                    // Email
                    TextFormField(
                      controller: emailCtrl,
                      keyboardType: TextInputType.emailAddress,
                      decoration: InputDecoration(
                        labelText: 'Email Address *',
                        hintText: 'employee@gmail.com',
                        prefixIcon: const Icon(Icons.email_outlined, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                      validator: (v) {
                        final em = (v ?? '').trim().toLowerCase();
                        if (em.isEmpty) return 'Email is required';
                        if (!RegExp(r'^[a-zA-Z0-9._%+-]+@gmail\.com$').hasMatch(em)) {
                          return 'Must be a valid @gmail.com address';
                        }
                        return null;
                      },
                    ),
                    const SizedBox(height: 14),
                    // Employee Type
                    DropdownButtonFormField<String>(
                      value: employeeType,
                      decoration: InputDecoration(
                        labelText: 'Employee Type *',
                        prefixIcon: const Icon(Icons.category_outlined, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                      items: const [
                        DropdownMenuItem(value: 'PERMANENT', child: Text('Permanent Staff', style: TextStyle(fontSize: 13))),
                        DropdownMenuItem(value: 'TEMPORARY', child: Text('Temporary Staff', style: TextStyle(fontSize: 13))),
                        DropdownMenuItem(value: 'MARKETING_EXECUTIVE', child: Text('Marketing Executive', style: TextStyle(fontSize: 13))),
                      ],
                      onChanged: (v) => setModalState(() => employeeType = v ?? 'PERMANENT'),
                    ),
                    const SizedBox(height: 14),
                    // Designation
                    TextFormField(
                      controller: desigCtrl,
                      decoration: InputDecoration(
                        labelText: 'Designation',
                        hintText: 'e.g. Store Staff',
                        prefixIcon: const Icon(Icons.work_outline, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                    ),
                    const SizedBox(height: 14),
                    // Department
                    TextFormField(
                      controller: deptCtrl,
                      decoration: InputDecoration(
                        labelText: 'Department',
                        hintText: 'e.g. Retail Operations',
                        prefixIcon: const Icon(Icons.business_outlined, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                    ),
                    if (_shops.isNotEmpty) ...[
                      const SizedBox(height: 14),
                      DropdownButtonFormField<String>(
                        value: selectedShopId,
                        decoration: InputDecoration(
                          labelText: 'Assigned Shop / Workplace Branch',
                          prefixIcon: const Icon(Icons.storefront_outlined, size: 20),
                          border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                          contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                        ),
                        items: [
                          const DropdownMenuItem<String>(value: null, child: Text('None', style: TextStyle(fontSize: 13))),
                          ..._shops.map(
                            (sh) => DropdownMenuItem<String>(
                              value: sh['id']?.toString(),
                              child: Text(sh['name'] ?? 'Shop', style: const TextStyle(fontSize: 13)),
                            ),
                          ),
                        ],
                        onChanged: (v) => setModalState(() => selectedShopId = v),
                      ),
                    ],
                    if (_supervisors.isNotEmpty) ...[
                      const SizedBox(height: 14),
                      DropdownButtonFormField<String>(
                        value: selectedSupervisorId,
                        decoration: InputDecoration(
                          labelText: 'Reporting Supervisor (Optional)',
                          prefixIcon: const Icon(Icons.supervisor_account_outlined, size: 20),
                          border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                          contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                        ),
                        items: [
                          const DropdownMenuItem<String>(value: null, child: Text('None', style: TextStyle(fontSize: 13))),
                          ..._supervisors.map(
                            (s) => DropdownMenuItem<String>(
                              value: s['id']?.toString(),
                              child: Text(s['fullName'] ?? 'Supervisor', style: const TextStyle(fontSize: 13)),
                            ),
                          ),
                        ],
                        onChanged: (v) => setModalState(() => selectedSupervisorId = v),
                      ),
                    ],
                    const SizedBox(height: 14),
                    // Address
                    TextFormField(
                      controller: addrCtrl,
                      decoration: InputDecoration(
                        labelText: 'Address (Optional)',
                        hintText: 'Home address',
                        prefixIcon: const Icon(Icons.home_outlined, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                    ),
                    const SizedBox(height: 14),
                    // Temporary Password
                    TextFormField(
                      controller: pwdCtrl,
                      decoration: InputDecoration(
                        labelText: 'Initial Password (Optional)',
                        hintText: 'Leave empty for auto-generated',
                        prefixIcon: const Icon(Icons.lock_outline, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                    ),
                    const SizedBox(height: 24),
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
                                  phone: cleanPh.startsWith('91') && cleanPh.length > 10 ? cleanPh.substring(cleanPh.length - 10) : cleanPh,
                                  email: emailCtrl.text.trim().toLowerCase(),
                                  employeeType: employeeType,
                                  designation: desigCtrl.text.trim().isEmpty ? null : desigCtrl.text.trim(),
                                  department: deptCtrl.text.trim().isEmpty ? null : deptCtrl.text.trim(),
                                  currentShopId: selectedShopId,
                                  supervisorId: selectedSupervisorId,
                                  address: addrCtrl.text.trim().isEmpty ? null : addrCtrl.text.trim(),
                                  password: pwdCtrl.text.trim().isNotEmpty ? pwdCtrl.text.trim() : null,
                                );
                                setModalState(() => isSubmitting = false);
                                if (!mounted || !ctx.mounted) return;
                                if (res['success'] == true) {
                                  Navigator.of(ctx).pop();
                                  _loadAllData();
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text('Employee "${nameCtrl.text.trim()}" created successfully!'),
                                      backgroundColor: AppTheme.success,
                                    ),
                                  );
                                } else {
                                  ScaffoldMessenger.of(ctx).showSnackBar(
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

  void _showRequestCheckInApprovalSheet() {
    final formKey = GlobalKey<FormState>();
    final reasonCtrl = TextEditingController();
    bool isSubmitting = false;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setModalState) {
          return Container(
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
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                    child: Container(
                      width: 40,
                      height: 4,
                      decoration: BoxDecoration(
                        color: Colors.grey.shade300,
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFEF3C7),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: const Icon(Icons.verified_user_rounded, color: Color(0xFFD97706), size: 22),
                      ),
                      const SizedBox(width: 12),
                      const Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Request Check-In Approval',
                              style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: AppTheme.primary),
                            ),
                            Text(
                              'Accidentally checked out during duty? Submit a reason for Admin approval.',
                              style: TextStyle(fontSize: 11, color: AppTheme.textSecondary),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        icon: const Icon(Icons.close, color: Colors.grey),
                        onPressed: () => Navigator.pop(ctx),
                      ),
                    ],
                  ),
                  const SizedBox(height: 16),
                  TextFormField(
                    controller: reasonCtrl,
                    maxLines: 3,
                    decoration: InputDecoration(
                      labelText: 'Valid Reason *',
                      hintText: 'e.g. Accidentally tapped Check-Out button while still on duty',
                      alignLabelWithHint: true,
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                    ),
                    validator: (val) => (val == null || val.trim().length < 5)
                        ? 'Please enter a valid reason (at least 5 characters)'
                        : null,
                  ),
                  const SizedBox(height: 20),
                  SizedBox(
                    width: double.infinity,
                    height: 48,
                    child: ElevatedButton.icon(
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFFD97706),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      icon: isSubmitting
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                            )
                          : const Icon(Icons.send_rounded, size: 18, color: Colors.white),
                      label: Text(
                        isSubmitting ? 'Submitting Request...' : 'Send to Admin for Approval',
                        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: Colors.white),
                      ),
                      onPressed: isSubmitting
                          ? null
                          : () async {
                              if (!formKey.currentState!.validate()) return;
                              setModalState(() => isSubmitting = true);

                              final res = await ApiService().requestCheckInApproval(
                                attendanceId: _todayAttendance?['id']?.toString(),
                                employeeId: _employee?['id']?.toString(),
                                reason: reasonCtrl.text.trim(),
                              );

                              setModalState(() => isSubmitting = false);
                              if (!mounted || !ctx.mounted) return;

                              if (res['success'] == true) {
                                Navigator.pop(ctx);
                                _loadAllData();
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(
                                    content: Text(res['message'] ?? 'Check-In approval request sent to Admin!'),
                                    backgroundColor: AppTheme.success,
                                  ),
                                );
                              } else {
                                ScaffoldMessenger.of(ctx).showSnackBar(
                                  SnackBar(
                                    content: Text(res['message'] ?? 'Failed to submit request'),
                                    backgroundColor: Colors.red,
                                  ),
                                );
                              }
                            },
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

  // --- TAB 0: HR PERSONAL ATTENDANCE & LEAVE APPROVALS ---
  Widget _buildDutyAndApprovalsTab(bool isCheckedIn, bool isCheckedOut, String hrName) {
    return SingleChildScrollView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header (First-time login only)
          if (_showWelcomeHeader) ...[
            Text(
              'Welcome, $hrName',
              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: AppTheme.textPrimary),
            ),
            const SizedBox(height: 2),
            const Text(
              'HR Operations Manager · KVR BEST IFMS',
              style: TextStyle(fontSize: 12, color: AppTheme.textSecondary, fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 16),
          ],

          // --- HR PERSONAL ATTENDANCE CARD ---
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
                        _assignedShift?['name'] ?? 'Morning Shift',
                        style: const TextStyle(fontSize: 10, fontWeight: FontWeight.bold, color: AppTheme.primary),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    const Icon(Icons.location_on_rounded, size: 14, color: AppTheme.accent),
                    const SizedBox(width: 4),
                    Expanded(
                      child: Text(
                        _assignedShop?['name'] ?? 'HQ Operations · Chennai',
                        style: const TextStyle(fontSize: 11, color: AppTheme.textSecondary, fontWeight: FontWeight.w600),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),

                // Button State
                if (!isCheckedIn) ...[
                  SizedBox(
                    width: double.infinity,
                    height: 48,
                    child: ElevatedButton(
                      onPressed: _isPunching ? null : _handleCheckIn,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppTheme.primary,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                      ),
                      child: _isPunching
                          ? const CircularProgressIndicator(color: Colors.white)
                          : const Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(Icons.check_circle_outline, size: 18),
                                SizedBox(width: 8),
                                Text('✔ HR CHECK-IN', style: TextStyle(fontWeight: FontWeight.w900, fontSize: 13)),
                              ],
                            ),
                    ),
                  ),
                ] else if (isCheckedOut) ...[
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF0FDF4),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: const Color(0xFFBBF7D0)),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Row(
                          children: [
                            Icon(Icons.check_circle_rounded, color: AppTheme.success, size: 18),
                            SizedBox(width: 6),
                            Text('CHECKED OUT TODAY', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: Color(0xFF166534))),
                          ],
                        ),
                        Text(
                          _todayAttendance!['checkOutTime'] != null
                              ? DateTime.parse(_todayAttendance!['checkOutTime']).toLocal().toString().split(' ')[1].substring(0, 5)
                              : 'Done',
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: Color(0xFF166534)),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  if (_pendingCheckInApproval != null)
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: const Color(0xFFFFFBEB),
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: const Color(0xFFFDE68A)),
                      ),
                      child: Row(
                        children: [
                          const Icon(Icons.hourglass_bottom_rounded, color: Color(0xFFD97706), size: 18),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  'CHECK-IN APPROVAL PENDING',
                                  style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: Color(0xFFB45309)),
                                ),
                                Text(
                                  'Waiting for Admin to approve your Re-Check-In request.',
                                  style: TextStyle(fontSize: 11, color: Colors.amber.shade900),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    )
                  else
                    SizedBox(
                      width: double.infinity,
                      height: 44,
                      child: OutlinedButton.icon(
                        onPressed: _showRequestCheckInApprovalSheet,
                        style: OutlinedButton.styleFrom(
                          foregroundColor: const Color(0xFFB45309),
                          side: const BorderSide(color: Color(0xFFF59E0B), width: 1.5),
                          backgroundColor: const Color(0xFFFFFBEB),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                        ),
                        icon: const Icon(Icons.verified_user_outlined, size: 18),
                        label: const Text(
                          'REQUEST CHECK-IN APPROVAL',
                          style: TextStyle(fontSize: 12, fontWeight: FontWeight.w900),
                        ),
                      ),
                    ),
                ] else ...[
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF0F9FF),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: const Color(0xFFBAE6FD)),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Row(
                          children: [
                            Icon(Icons.verified_rounded, color: AppTheme.success, size: 18),
                            SizedBox(width: 6),
                            Text('DUTY VERIFIED', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w900, color: AppTheme.primaryDark)),
                          ],
                        ),
                        Text(
                          _todayAttendance!['checkInTime'] != null
                              ? DateTime.parse(_todayAttendance!['checkInTime']).toLocal().toString().split(' ')[1].substring(0, 5)
                              : 'Online',
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: AppTheme.primaryDark),
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 20),

          // --- ORG LIVE METRICS ---
          Row(
            children: [
              Expanded(child: _metricCard('${_dashboardStats?['totalEmployees'] ?? _employees.length}', 'Total Staff', AppTheme.primary)),
              const SizedBox(width: 10),
              Expanded(child: _metricCard('${_dashboardStats?['presentEmployees'] ?? 0}', 'Present Today', AppTheme.success)),
              const SizedBox(width: 10),
              Expanded(child: _metricCard('${_leaveRequests.length}', 'Leaves Queue', Colors.orange)),
            ],
          ),
          const SizedBox(height: 24),

          // --- LEAVE APPROVAL QUEUE ---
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
                child: Text('No pending leave requests at this time', style: TextStyle(color: Colors.grey, fontSize: 12)),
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
                            child: const Text('Approve', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold)),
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

  // --- TAB 1: WORKFORCE (STAFF & SUPERVISORS) DIRECTORY ---
  Widget _buildFilterDropdown() {
    return Container(
      height: 40,
      padding: const EdgeInsets.symmetric(horizontal: 10),
      decoration: BoxDecoration(
        color: const Color(0xFFF1F5F9),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          value: _staffFilter,
          icon: const Icon(Icons.keyboard_arrow_down_rounded, size: 18, color: AppTheme.textSecondary),
          isDense: true,
          items: [
            DropdownMenuItem(
              value: 'ALL',
              child: Text('All (${_employees.length})', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: AppTheme.textPrimary)),
            ),
            DropdownMenuItem(
              value: 'SUPERVISOR',
              child: Text('Supervisors (${_supervisors.length})', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: AppTheme.textPrimary)),
            ),
            const DropdownMenuItem(
              value: 'PERMANENT',
              child: Text('Permanent', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: AppTheme.textPrimary)),
            ),
            const DropdownMenuItem(
              value: 'TEMPORARY',
              child: Text('Temporary', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold, color: AppTheme.textPrimary)),
            ),
          ],
          onChanged: (val) {
            if (val != null) {
              setState(() => _staffFilter = val);
            }
          },
        ),
      ),
    );
  }

  Widget _buildStaffHeader() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(bottom: BorderSide(color: Color(0xFFE2E8F0))),
      ),
      child: _isStaffSearching
          ? Row(
              children: [
                Expanded(
                  child: Container(
                    height: 40,
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF1F5F9),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.search, size: 18, color: AppTheme.primary),
                        const SizedBox(width: 8),
                        Expanded(
                          child: TextField(
                            autofocus: true,
                            controller: _staffSearchController,
                            style: const TextStyle(fontSize: 13),
                            decoration: InputDecoration(
                              hintText: _staffFilter == 'SUPERVISOR' ? 'Search supervisors...' : 'Search staff by name or code...',
                              hintStyle: const TextStyle(fontSize: 12, color: Colors.grey),
                              border: InputBorder.none,
                              isDense: true,
                              contentPadding: EdgeInsets.zero,
                            ),
                            onChanged: (val) => setState(() => _staffSearch = val),
                          ),
                        ),
                        if (_staffSearch.isNotEmpty)
                          GestureDetector(
                            onTap: () {
                              _staffSearchController.clear();
                              setState(() => _staffSearch = '');
                            },
                            child: const Icon(Icons.clear, size: 16, color: Colors.grey),
                          ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                _buildFilterDropdown(),
                const SizedBox(width: 4),
                IconButton(
                  icon: const Icon(Icons.close, size: 20, color: Colors.grey),
                  padding: EdgeInsets.zero,
                  constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                  onPressed: () {
                    _staffSearchController.clear();
                    setState(() {
                      _isStaffSearching = false;
                      _staffSearch = '';
                    });
                  },
                ),
              ],
            )
          : Row(
              children: [
                // Only the search icon
                InkWell(
                  borderRadius: BorderRadius.circular(8),
                  onTap: () => setState(() => _isStaffSearching = true),
                  child: Container(
                    padding: const EdgeInsets.all(9),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF1F5F9),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: const Icon(Icons.search, size: 20, color: AppTheme.textPrimary),
                  ),
                ),
                const SizedBox(width: 10),
                // Near to the search icon: the dropdown
                _buildFilterDropdown(),
                const Spacer(),
                if (_staffFilter == 'SUPERVISOR')
                  ElevatedButton.icon(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppTheme.primary,
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
                      minimumSize: Size.zero,
                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                      elevation: 0,
                    ),
                    icon: const Icon(Icons.person_add_rounded, size: 14, color: Colors.white),
                    label: const Text('Add Supervisor', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.white)),
                    onPressed: _showAddSupervisorDialog,
                  ),
              ],
            ),
    );
  }

  Widget _buildStaffDirectoryTab() {
    if (_staffFilter == 'SUPERVISOR') {
      final query = _staffSearch.trim().toLowerCase();
      final filteredSups = _supervisors.where((s) {
        if (query.isEmpty) return true;
        final name = (s['fullName'] ?? '').toString().toLowerCase();
        final code = (s['supervisorCode'] ?? '').toString().toLowerCase();
        final phone = (s['phone'] ?? '').toString().toLowerCase();
        final username = (s['user']?['username'] ?? '').toString().toLowerCase();
        final shops = (s['assignedShops'] as List? ?? [])
            .map((shp) => (shp['name'] ?? '').toString().toLowerCase())
            .join(' ');
        return name.contains(query) || code.contains(query) || phone.contains(query) || username.contains(query) || shops.contains(query);
      }).toList();

      return Column(
        children: [
          _buildStaffHeader(),
          Expanded(
            child: filteredSups.isEmpty
                ? Center(
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(Icons.supervisor_account_outlined, size: 56, color: Colors.grey.shade400),
                        const SizedBox(height: 12),
                        Text(
                          _supervisors.isEmpty ? 'No supervisors enrolled yet' : 'No supervisors match your search',
                          style: const TextStyle(fontSize: 14, color: Colors.grey, fontWeight: FontWeight.w600),
                        ),
                        const SizedBox(height: 14),
                        ElevatedButton.icon(
                          style: ElevatedButton.styleFrom(backgroundColor: AppTheme.primary),
                          icon: const Icon(Icons.add, size: 16, color: Colors.white),
                          label: const Text('Add Supervisor Now', style: TextStyle(color: Colors.white)),
                          onPressed: _showAddSupervisorDialog,
                        ),
                      ],
                    ),
                  )
                : ListView.separated(
                    physics: const AlwaysScrollableScrollPhysics(),
                    padding: const EdgeInsets.all(14),
                    itemCount: filteredSups.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (context, idx) {
                      final sup = filteredSups[idx];
                      final assignedShops = (sup['assignedShops'] as List? ?? []);
                      String shopNames = 'No Shop Assigned';
                      if (assignedShops.isNotEmpty) {
                        shopNames = assignedShops.map((sh) => sh['name']?.toString() ?? 'Shop').join(', ');
                      }
                      final empCount = sup['employeesCount'] ?? (sup['employees'] as List? ?? []).length;

                      return Container(
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: const Color(0xFFE2E8F0)),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withOpacity(0.02),
                              blurRadius: 4,
                              offset: const Offset(0, 2),
                            ),
                          ],
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                UserAvatar(
                                  name: (sup['fullName'] ?? 'S').toString(),
                                  photoUrl: UserAvatar.extractPhoto(sup),
                                  size: 44,
                                  backgroundColor: const Color(0xFFE8EEF9),
                                  textColor: AppTheme.primary,
                                  fontSize: 16,
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        sup['fullName'] ?? 'Supervisor',
                                        style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        '${sup['supervisorCode']} · ${sup['user']?['username'] ?? ''}',
                                        style: const TextStyle(fontSize: 11, color: Colors.grey, fontWeight: FontWeight.w600),
                                      ),
                                    ],
                                  ),
                                ),
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFD1FAE5),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: const Text(
                                    'ACTIVE',
                                    style: TextStyle(
                                      fontSize: 9,
                                      fontWeight: FontWeight.bold,
                                      color: AppTheme.success,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const Divider(height: 18),
                            Row(
                              children: [
                                const Icon(Icons.phone, size: 13, color: Colors.grey),
                                const SizedBox(width: 6),
                                Text(
                                  sup['phone'] ?? sup['user']?['phone'] ?? 'N/A',
                                  style: const TextStyle(fontSize: 11, color: AppTheme.textSecondary),
                                ),
                                const Spacer(),
                                const Icon(Icons.people_outline, size: 14, color: AppTheme.primary),
                                const SizedBox(width: 4),
                                Text(
                                  '$empCount staff reporting',
                                  style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: AppTheme.primary),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Icon(Icons.storefront, size: 13, color: AppTheme.accent),
                                const SizedBox(width: 6),
                                Expanded(
                                  child: Text(
                                    shopNames,
                                    style: const TextStyle(fontSize: 11, color: AppTheme.textSecondary, fontWeight: FontWeight.w500),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      );
                    },
                  ),
          ),
        ],
      );
    }

    final filtered = _employees.filterEmployees(_staffFilter, _staffSearch);

    return Column(
      children: [
        _buildStaffHeader(),
        Expanded(
          child: filtered.isEmpty
              ? const Center(child: Text('No employees found matching filter', style: TextStyle(color: Colors.grey)))
              : ListView.separated(
                  physics: const AlwaysScrollableScrollPhysics(),
                  padding: const EdgeInsets.all(14),
                  itemCount: filtered.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (context, idx) {
                    final emp = filtered[idx];
                    String shop = 'Unassigned Shop';
                    if (emp['shopAssignments'] is List && (emp['shopAssignments'] as List).isNotEmpty) {
                      final firstAssign = (emp['shopAssignments'] as List)[0];
                      shop = firstAssign['shop']?['name']?.toString() ?? 'Unassigned Shop';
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
                                Text(emp['fullName'] ?? 'Associate', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                                Text('${emp['employeeCode']} · ${emp['designation']}', style: const TextStyle(fontSize: 11, color: Colors.grey)),
                                const SizedBox(height: 4),
                                Row(
                                  children: [
                                    const Icon(Icons.storefront, size: 12, color: AppTheme.accent),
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
                                if (emp['supervisor'] != null) ...[
                                  const SizedBox(height: 2),
                                  Row(
                                    children: [
                                      const Icon(Icons.supervisor_account, size: 12, color: Colors.indigo),
                                      const SizedBox(width: 4),
                                      Expanded(
                                        child: Text(
                                          'Supervisor: ${emp['supervisor']?['fullName'] ?? ''}',
                                          style: const TextStyle(fontSize: 10, color: Colors.indigo, fontWeight: FontWeight.w600),
                                          overflow: TextOverflow.ellipsis,
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ],
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                            decoration: BoxDecoration(
                              color: emp['designation'] == 'Supervisor' || emp['user']?['role']?['name'] == 'SUPERVISOR'
                                  ? const Color(0xFFFEF3C7)
                                  : emp['employeeType'] == 'PERMANENT'
                                  ? const Color(0xFFE8EEF9)
                                  : const Color(0xFFFEF3C7),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              emp['designation'] == 'Supervisor' || emp['user']?['role']?['name'] == 'SUPERVISOR'
                                  ? 'SUPERVISOR'
                                  : (emp['employeeType'] ?? 'STAFF'),
                              style: TextStyle(
                                fontSize: 9,
                                fontWeight: FontWeight.bold,
                                color: emp['designation'] == 'Supervisor' || emp['user']?['role']?['name'] == 'SUPERVISOR'
                                    ? Colors.amber.shade900
                                    : emp['employeeType'] == 'PERMANENT'
                                    ? AppTheme.primary
                                    : Colors.amber.shade900,
                              ),
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }

  void _showAddSupervisorDialog() {
    final formKey = GlobalKey<FormState>();
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController(text: '+91');
    final emailCtrl = TextEditingController();
    final deptCtrl = TextEditingController(text: 'Retail & Field Operations');
    final pwdCtrl = TextEditingController();
    String? selectedShopId = _shops.isNotEmpty ? _shops[0]['id']?.toString() : null;
    bool isSubmitting = false;

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => StatefulBuilder(
        builder: (context, setModalState) {
          return Container(
            padding: EdgeInsets.only(
              left: 20,
              right: 20,
              top: 20,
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
                        decoration: BoxDecoration(
                          color: Colors.grey.shade300,
                          borderRadius: BorderRadius.circular(2),
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Row(
                      children: [
                        Container(
                          padding: const EdgeInsets.all(8),
                          decoration: BoxDecoration(
                            color: AppTheme.primary.withOpacity(0.1),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: const Icon(Icons.person_add_rounded, color: AppTheme.primary, size: 22),
                        ),
                        const SizedBox(width: 12),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Add New Supervisor',
                                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppTheme.primary),
                              ),
                              Text(
                                'Create account and assign to shop branch',
                                style: TextStyle(fontSize: 11, color: AppTheme.textSecondary),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.close, color: Colors.grey),
                          onPressed: () => Navigator.pop(ctx),
                        ),
                      ],
                    ),
                    const SizedBox(height: 20),
                    // Full Name
                    TextFormField(
                      controller: nameCtrl,
                      decoration: InputDecoration(
                        labelText: 'Supervisor Full Name *',
                        hintText: 'e.g. Ramesh Kumar',
                        prefixIcon: const Icon(Icons.badge_outlined, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                      validator: (val) => (val == null || val.trim().isEmpty) ? 'Please enter supervisor name' : null,
                    ),
                    const SizedBox(height: 14),
                    // Phone
                    TextFormField(
                      controller: phoneCtrl,
                      keyboardType: TextInputType.phone,
                      decoration: InputDecoration(
                        labelText: 'Phone Number (with +91) *',
                        hintText: '+919876543210',
                        prefixIcon: const Icon(Icons.phone_outlined, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                      validator: (val) => (val == null || val.trim().length < 10) ? 'Enter valid phone number' : null,
                    ),
                    const SizedBox(height: 14),
                    // Email
                    TextFormField(
                      controller: emailCtrl,
                      keyboardType: TextInputType.emailAddress,
                      decoration: InputDecoration(
                        labelText: 'Email Address (Optional)',
                        hintText: 'supervisor@kvrbest.in',
                        prefixIcon: const Icon(Icons.email_outlined, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                    ),
                    const SizedBox(height: 14),
                    // Assigned Shop
                    DropdownButtonFormField<String>(
                      value: selectedShopId,
                      decoration: InputDecoration(
                        labelText: 'Assigned Shop / Workplace Branch',
                        prefixIcon: const Icon(Icons.storefront_outlined, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                      items: _shops.map<DropdownMenuItem<String>>((s) {
                        return DropdownMenuItem<String>(
                          value: s['id']?.toString(),
                          child: Text(
                            '${s['name']} (${s['district'] ?? ''})',
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 13),
                          ),
                        );
                      }).toList(),
                      onChanged: (val) => setModalState(() => selectedShopId = val),
                    ),
                    const SizedBox(height: 14),
                    // Department
                    TextFormField(
                      controller: deptCtrl,
                      decoration: InputDecoration(
                        labelText: 'Department / Scope',
                        hintText: 'Retail & Field Operations',
                        prefixIcon: const Icon(Icons.business_outlined, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                    ),
                    const SizedBox(height: 14),
                    // Temporary Password
                    TextFormField(
                      controller: pwdCtrl,
                      decoration: InputDecoration(
                        labelText: 'Temporary Password (Optional)',
                        hintText: 'Leave empty for auto-generated',
                        prefixIcon: const Icon(Icons.lock_outline, size: 20),
                        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
                      ),
                    ),
                    const SizedBox(height: 24),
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

                                final res = await ApiService().createSupervisor(
                                  fullName: nameCtrl.text.trim(),
                                  phone: phoneCtrl.text.trim(),
                                  email: emailCtrl.text.trim().isNotEmpty ? emailCtrl.text.trim() : null,
                                  department: deptCtrl.text.trim().isNotEmpty ? deptCtrl.text.trim() : null,
                                  shopId: selectedShopId,
                                  password: pwdCtrl.text.trim().isNotEmpty ? pwdCtrl.text.trim() : null,
                                );

                                setModalState(() => isSubmitting = false);
                                if (!mounted || !ctx.mounted) return;

                                if (res['success'] == true) {
                                  Navigator.of(ctx).pop();
                                  _loadAllData();
                                  final data = res['data'] ?? {};
                                  final supCode = data['supervisorCode'] ?? '';
                                  final username = data['username'] ?? '';
                                  final pwd = data['tempPassword'] ?? '';
                                  _showSupervisorCreatedDialog(
                                    name: nameCtrl.text.trim(),
                                    code: supCode,
                                    username: username,
                                    tempPassword: pwd,
                                  );
                                } else {
                                  ScaffoldMessenger.of(ctx).showSnackBar(
                                    SnackBar(
                                      content: Text(res['message'] ?? 'Failed to create supervisor'),
                                      backgroundColor: AppTheme.error,
                                    ),
                                  );
                                }
                              },
                        child: isSubmitting
                            ? const SizedBox(
                                width: 22,
                                height: 22,
                                child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2.5),
                              )
                            : const Text(
                                'Save & Create Supervisor',
                                style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: Colors.white),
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

  void _showSupervisorCreatedDialog({
    required String name,
    required String code,
    required String username,
    required String tempPassword,
  }) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        contentPadding: const EdgeInsets.all(22),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 58,
              height: 58,
              decoration: const BoxDecoration(
                color: Color(0xFFD1FAE5),
                shape: BoxShape.circle,
              ),
              child: const Icon(Icons.check_circle_rounded, color: AppTheme.success, size: 36),
            ),
            const SizedBox(height: 14),
            const Text(
              'Supervisor Created Successfully!',
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: AppTheme.primary),
            ),
            const SizedBox(height: 8),
            Text(
              '$name has been registered in the IFMS system. Share these login credentials:',
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary),
            ),
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: Column(
                children: [
                  _dialogRow('Supervisor Code', code),
                  const Divider(height: 12),
                  _dialogRow('System Username', username),
                  const Divider(height: 12),
                  _dialogRow('Temporary Password', tempPassword),
                ],
              ),
            ),
            const SizedBox(height: 18),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppTheme.primary,
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                ),
                onPressed: () => Navigator.pop(ctx),
                child: const Text('Done', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showAddManagerDialog() async {
    _closeAddMenu();
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final selectedShopIds = <String>{};
    bool isSubmitting = false;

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
                  'Assign Operations Manager',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppTheme.primary),
                ),
                const SizedBox(height: 4),
                const Text(
                  'Username auto-generated as kvrbm001... · Default password: kvrbm123',
                  style: TextStyle(fontSize: 11, color: AppTheme.textSecondary),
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
                  'Assign Shops (${selectedShopIds.length} selected · Optional)',
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppTheme.primary),
                ),
                const SizedBox(height: 6),
                if (_shops.isNotEmpty)
                  Container(
                    constraints: const BoxConstraints(maxHeight: 180),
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
                          title: Text('${s['shopCode'] ?? ''} · ${s['name'] ?? ''}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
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
                  onPressed: isSubmitting
                      ? null
                      : () async {
                          final name = nameCtrl.text.trim();
                          final phone = phoneCtrl.text.trim();
                          if (name.isEmpty || phone.isEmpty) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('Full name and phone number are required'), backgroundColor: Colors.red),
                            );
                            return;
                          }
                          setM(() => isSubmitting = true);
                          final res = await ApiService().createManager(
                            fullName: name,
                            phone: phone,
                            email: emailCtrl.text.trim(),
                            shopIds: selectedShopIds.toList(),
                          );
                          setM(() => isSubmitting = false);
                          if (res['success'] == true) {
                            if (ctx.mounted) Navigator.pop(ctx);
                            final d = res['data'] as Map<String, dynamic>?;
                            if (mounted) {
                              showDialog(
                                context: context,
                                builder: (dCtx) => AlertDialog(
                                  title: const Text('Manager Created Successfully!', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                                  content: Column(
                                    mainAxisSize: MainAxisSize.min,
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text('$name has been assigned as Operations Manager.'),
                                      const SizedBox(height: 10),
                                      SelectableText('Username: ${d?['username'] ?? ''}', style: const TextStyle(fontWeight: FontWeight.w700)),
                                      const SizedBox(height: 4),
                                      SelectableText('Password: ${d?['tempPassword'] ?? 'kvrbm123'}', style: const TextStyle(fontWeight: FontWeight.w700)),
                                    ],
                                  ),
                                  actions: [
                                    TextButton(onPressed: () => Navigator.pop(dCtx), child: const Text('Done')),
                                  ],
                                ),
                              );
                            }
                            _loadAllData();
                          } else {
                            if (mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(content: Text(res['message']?.toString() ?? 'Failed to create manager'), backgroundColor: Colors.red),
                              );
                            }
                          }
                        },
                  child: isSubmitting
                      ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                      : const Text('Create Manager', style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  // --- TAB 3: SHOPS & GEOFENCES ---
  Widget _buildShopsTab() {
    return ListView.separated(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(14),
      itemCount: _shops.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (context, idx) {
        final s = _shops[idx];
        return Container(
          padding: const EdgeInsets.all(14),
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
                  Expanded(
                    child: Text(s['name'] ?? 'Shop', style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                  ),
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
              const SizedBox(height: 8),
              Row(
                children: [
                  const Icon(Icons.schedule, size: 12, color: Colors.grey),
                  const SizedBox(width: 4),
                  Text('${s['openingTime'] ?? "06:00"} - ${s['closingTime'] ?? "22:00"}', style: const TextStyle(fontSize: 11, color: Colors.grey)),
                  const Spacer(),
                  const Icon(Icons.pin_drop, size: 12, color: AppTheme.accent),
                  const SizedBox(width: 4),
                  Text('${(s['latitude'] as num?)?.toStringAsFixed(4)}, ${(s['longitude'] as num?)?.toStringAsFixed(4)}', style: const TextStyle(fontSize: 10, color: Colors.grey)),
                ],
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _metricCard(String val, String label, Color col) {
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
          Text(val, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: col)),
          const SizedBox(height: 2),
          Text(label, style: const TextStyle(fontSize: 10, color: Colors.grey, fontWeight: FontWeight.bold)),
        ],
      ),
    );
  }
}

extension EmployeeFilterExt on List<dynamic> {
  List<dynamic> filterEmployees(String type, String search) {
    return where((e) {
      if (type == 'SUPERVISOR') {
        final isSup = e['designation'] == 'Supervisor' || e['user']?['role']?['name'] == 'SUPERVISOR' || (e['employeeCode'] as String? ?? '').startsWith('SUP');
        if (!isSup) return false;
      } else if (type != 'ALL') {
        if (e['employeeType'] != type) return false;
      }
      if (search.isNotEmpty) {
        final name = (e['fullName'] ?? '').toString().toLowerCase();
        final code = (e['employeeCode'] ?? '').toString().toLowerCase();
        final q = search.toLowerCase();
        if (!name.contains(q) && !code.contains(q)) return false;
      }
      return true;
    }).toList();
  }
}
