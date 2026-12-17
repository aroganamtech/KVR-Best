import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../constants/theme.dart';
import '../services/api_service.dart';
import 'kvr_loading_animation.dart';
import 'user_avatar.dart';

/// Shared Role-Based Late Log & Multi-Stage Late Request Approval screen
/// for HR, Manager, and Supervisor.
class LateLogAndRequestsTab extends StatefulWidget {
  final String roleLabel;
  const LateLogAndRequestsTab({super.key, this.roleLabel = 'Manager'});

  @override
  State<LateLogAndRequestsTab> createState() => _LateLogAndRequestsTabState();
}

class _LateLogAndRequestsTabState extends State<LateLogAndRequestsTab> {
  int _subTab = 0; // 0 = Late Log, 1 = Late Requests
  bool _isLoading = true;
  bool _onlyToday = false;
  String? _processingId;
  List<dynamic> _lateLogs = [];
  List<dynamic> _requests = [];
  List<dynamic>? _pauseLogs;

  String get _myRole => (ApiService().currentUser?['role'] ?? '').toString().toUpperCase();
  String get _myUserId => (ApiService().currentUser?['id'] ?? '').toString();

  String get _visibilityScopeLabel {
    switch (_myRole) {
      case 'HR':
        return "Managers' Late Logs";
      case 'MANAGER':
        return 'Assigned Supervisors & Employees';
      case 'SUPERVISOR':
        return 'Assigned Employees Late Logs';
      case 'SUPER_ADMIN':
      case 'ADMIN':
        return 'All Organization Late Logs';
      default:
        return 'My Late Logs';
    }
  }

  String get _nextAuthorityLabel {
    switch (_myRole) {
      case 'HR':
        return 'Super Admin';
      case 'MANAGER':
        return 'HR';
      case 'SUPERVISOR':
        return 'Manager';
      default:
        return 'Supervisor → Manager';
    }
  }

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() => _isLoading = true);
    try {
      final todayStr = _onlyToday ? DateFormat('yyyy-MM-dd').format(DateTime.now()) : null;
      final results = await Future.wait<List<dynamic>>([
        ApiService().getLateAttendanceLogs(date: todayStr),
        ApiService().getCheckInApprovalRequests(),
        ApiService().getPauseAttendanceLogs(date: todayStr),
      ]);
      _lateLogs = results[0];
      _requests = results[1];
      _pauseLogs = results[2];
    } catch (_) {}
    if (mounted) {
      setState(() => _isLoading = false);
    }
  }

  bool _canActOn(dynamic req) {
    if (req is! Map) return false;
    if (req['userId']?.toString() == _myUserId) return false; // Never self-approve
    if ((req['status'] ?? '').toString().toUpperCase() != 'PENDING') return false;
    if (req['canAct'] == true) return true;
    // Frontend guard matching backend stage rules
    final stage = (req['currentStage'] ?? '').toString().toUpperCase();
    if (stage == 'SUPER_ADMIN') return _myRole == 'SUPER_ADMIN' || _myRole == 'ADMIN';
    if (stage == 'HR') return _myRole == 'HR';
    if (stage == 'MANAGER') return _myRole == 'MANAGER';
    if (stage == 'SUPERVISOR') return _myRole == 'SUPERVISOR';
    return false;
  }

  Future<void> _promptActionWithComments(String requestId, bool approve, String empName, String stage) async {
    final commentCtrl = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Text(
          approve
              ? (stage == 'SUPERVISOR' ? 'Approve & Forward to Manager' : 'Approve Late Request')
              : 'Reject Late Request',
          style: const TextStyle(fontSize: 15.5, fontWeight: FontWeight.w800),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              approve
                  ? (stage == 'SUPERVISOR'
                      ? 'Approving $empName\'s request will automatically forward it to the Manager for final approval.'
                      : 'Grant final approval for $empName\'s late request.')
                  : 'Rejecting $empName\'s request will immediately mark it as Rejected.',
              style: const TextStyle(fontSize: 12, color: Color(0xFF475569)),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: commentCtrl,
              maxLines: 2,
              decoration: InputDecoration(
                labelText: approve ? 'Comments (optional)' : 'Rejection reason *',
                border: const OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: approve ? AppTheme.success : AppTheme.error,
              foregroundColor: Colors.white,
            ),
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(approve ? (stage == 'SUPERVISOR' ? 'Approve & Forward' : 'Approve') : 'Reject'),
          ),
        ],
      ),
    );

    if (confirmed != true || !mounted) return;
    await _handleRequestAction(requestId, approve, commentCtrl.text.trim());
  }

  Future<void> _handleRequestAction(String requestId, bool approve, String remarks) async {
    setState(() => _processingId = requestId);
    final res = approve
        ? await ApiService().approveCheckInApproval(
            requestId,
            remarks: remarks.isNotEmpty ? remarks : 'Approved by ${widget.roleLabel}',
          )
        : await ApiService().rejectCheckInApproval(
            requestId,
            remarks: remarks.isNotEmpty ? remarks : 'Rejected by ${widget.roleLabel}',
          );

    if (!mounted) return;
    setState(() => _processingId = null);

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          res['success'] == true
              ? (res['message']?.toString() ?? (approve ? 'Request Approved' : 'Request Rejected'))
              : (res['message']?.toString() ?? 'Action failed'),
        ),
        backgroundColor: res['success'] == true
            ? (approve ? AppTheme.success : const Color(0xFF475569))
            : AppTheme.error,
        behavior: SnackBarBehavior.floating,
      ),
    );
    if (res['success'] == true) {
      _loadData();
    }
  }

  Future<void> _openSubmitMyLateRequestDialog() async {
    final reasonCtrl = TextEditingController();
    bool submitting = false;

    await showDialog(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
          title: const Text('Submit Late Request', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Your request will be sent to $_nextAuthorityLabel for approval.',
                style: const TextStyle(fontSize: 12, color: Color(0xFF475569)),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: reasonCtrl,
                maxLines: 3,
                decoration: const InputDecoration(
                  labelText: 'Reason for Late Arrival *',
                  hintText: 'e.g. Traffic delay on route to shop',
                  border: OutlineInputBorder(),
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: submitting ? null : () => Navigator.pop(ctx),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              style: ElevatedButton.styleFrom(backgroundColor: AppTheme.primary, foregroundColor: Colors.white),
              onPressed: submitting
                  ? null
                  : () async {
                      final reason = reasonCtrl.text.trim();
                      if (reason.length < 3) return;
                      setD(() => submitting = true);
                      final res = await ApiService().requestCheckInApproval(
                        reason: reason,
                        requestType: 'LATE_CHECKIN',
                      );
                      setD(() => submitting = false);
                      if (ctx.mounted) Navigator.pop(ctx);
                      if (!mounted) return;
                      ScaffoldMessenger.of(context).showSnackBar(
                        SnackBar(
                          content: Text(res['message']?.toString() ?? 'Request submitted'),
                          backgroundColor: res['success'] == true ? AppTheme.success : AppTheme.error,
                          behavior: SnackBarBehavior.floating,
                        ),
                      );
                      if (res['success'] == true) _loadData();
                    },
              child: Text(submitting ? 'Submitting...' : 'Submit'),
            ),
          ],
        ),
      ),
    );
  }

  String _formatTime(dynamic iso) {
    if (iso == null) return '-';
    try {
      return DateFormat('h:mm a').format(DateTime.parse(iso.toString()).toLocal());
    } catch (_) {
      return '-';
    }
  }

  String _formatDate(dynamic iso) {
    if (iso == null) return '';
    try {
      return DateFormat('dd MMM yyyy').format(DateTime.parse(iso.toString()).toLocal());
    } catch (_) {
      return iso.toString().split('T').first;
    }
  }

  String _stageDisplay(String status, String stage) {
    if (status == 'APPROVED') return 'Approved';
    if (status == 'REJECTED') return 'Rejected';
    switch (stage) {
      case 'SUPERVISOR':
        return 'Awaiting Supervisor';
      case 'MANAGER':
        return 'Awaiting Manager';
      case 'HR':
        return 'Awaiting HR';
      case 'SUPER_ADMIN':
        return 'Awaiting Super Admin';
      default:
        return 'Pending';
    }
  }

  @override
  Widget build(BuildContext context) {
    final actionableCount = _requests.where(_canActOn).length;
    final pauseLogsList = _pauseLogs ?? const [];

    return Column(
      children: [
        // Top Segmented Sub-Tab Bar
        Container(
          color: Colors.white,
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
          child: Column(
            children: [
              Container(
                padding: const EdgeInsets.all(4),
                decoration: BoxDecoration(
                  color: const Color(0xFFF1F5F9),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: _segTab(
                        index: 0,
                        icon: Icons.access_time_filled_rounded,
                        label: 'Late Log (${_lateLogs.length})',
                        activeColor: const Color(0xFFD97706),
                      ),
                    ),
                    const SizedBox(width: 4),
                    Expanded(
                      child: _segTab(
                        index: 1,
                        icon: Icons.how_to_reg_rounded,
                        label: actionableCount > 0
                            ? 'Requests ($actionableCount)'
                            : 'Requests (${_requests.length})',
                        activeColor: AppTheme.primary,
                      ),
                    ),
                    const SizedBox(width: 4),
                    Expanded(
                      child: _segTab(
                        index: 2,
                        icon: Icons.coffee_rounded,
                        label: 'Break & Lunch (${pauseLogsList.length})',
                        activeColor: const Color(0xFF0284C7),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 10),
              if (_subTab == 0 || _subTab == 2)
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        _subTab == 2
                            ? _visibilityScopeLabel.replaceAll('Late Logs', 'Break & Lunch Logs')
                            : _visibilityScopeLabel,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: Color(0xFF334155)),
                      ),
                    ),
                    Row(
                      children: [
                        _filterChip('All', !_onlyToday, () {
                          if (_onlyToday) {
                            setState(() => _onlyToday = false);
                            _loadData();
                          }
                        }),
                        const SizedBox(width: 6),
                        _filterChip('Today', _onlyToday, () {
                          if (!_onlyToday) {
                            setState(() => _onlyToday = true);
                            _loadData();
                          }
                        }),
                      ],
                    ),
                  ],
                )
              else
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(
                      child: Text(
                        'Approval Queue & My Requests',
                        style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: Color(0xFF334155)),
                      ),
                    ),
                    if (_myRole != 'SUPER_ADMIN' && _myRole != 'ADMIN')
                      TextButton.icon(
                        style: TextButton.styleFrom(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          minimumSize: Size.zero,
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        ),
                        onPressed: _openSubmitMyLateRequestDialog,
                        icon: const Icon(Icons.add_circle_outline_rounded, size: 15),
                        label: const Text('New Request', style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800)),
                      ),
                  ],
                ),
            ],
          ),
        ),
        const Divider(height: 1, color: Color(0xFFE2E8F0)),

        // Body List
        Expanded(
          child: _isLoading
              ? const Center(child: KvrLoadingAnimation(size: 72, message: 'Loading Logs...'))
              : RefreshIndicator(
                  onRefresh: _loadData,
                  color: AppTheme.primary,
                  child: _subTab == 0
                      ? _buildLateLogList()
                      : _subTab == 1
                          ? _buildRequestsList()
                          : _buildBreakLunchLogList(pauseLogsList),
                ),
        ),
      ],
    );
  }

  Widget _segTab({
    required int index,
    required IconData icon,
    required String label,
    required Color activeColor,
  }) {
    final active = _subTab == index;
    return GestureDetector(
      onTap: () => setState(() => _subTab = index),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(vertical: 9, horizontal: 8),
        decoration: BoxDecoration(
          color: active ? Colors.white : Colors.transparent,
          borderRadius: BorderRadius.circular(9),
          boxShadow: active
              ? [
                  BoxShadow(
                    color: const Color(0xFF0F172A).withOpacity(0.06),
                    blurRadius: 6,
                    offset: const Offset(0, 2),
                  ),
                ]
              : null,
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 15, color: active ? activeColor : const Color(0xFF64748B)),
            const SizedBox(width: 6),
            Flexible(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                  color: active ? activeColor : const Color(0xFF64748B),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _filterChip(String label, bool active, VoidCallback onTap) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
        decoration: BoxDecoration(
          color: active ? AppTheme.primary : const Color(0xFFF1F5F9),
          borderRadius: BorderRadius.circular(14),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 10.5,
            fontWeight: FontWeight.w700,
            color: active ? Colors.white : const Color(0xFF475569),
          ),
        ),
      ),
    );
  }

  Widget _buildLateLogList() {
    if (_lateLogs.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(28),
        children: [
          const SizedBox(height: 60),
          const Icon(Icons.verified_rounded, size: 48, color: AppTheme.success),
          const SizedBox(height: 12),
          const Text(
            'No Late Arrivals Recorded',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Color(0xFF334155)),
          ),
          const SizedBox(height: 4),
          Text(
            'Showing: $_visibilityScopeLabel',
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
          ),
        ],
      );
    }

    return ListView.separated(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 95),
      itemCount: _lateLogs.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (context, idx) {
        final item = _lateLogs[idx];
        final emp = item['employee'] as Map<String, dynamic>?;
        final shop = item['shop'] as Map<String, dynamic>?;
        final empName = (emp?['fullName'] ?? 'Employee').toString();
        final empCode = (emp?['employeeCode'] ?? '').toString();
        final empRole = (emp?['user']?['role']?['name'] ?? '').toString();
        final shopName = (shop?['name'] ?? 'Assigned Shop').toString();
        final remarks = (item['remarks'] ?? '').toString().trim();

        return Container(
          padding: const EdgeInsets.all(13),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: const Color(0xFFFDE68A)),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF0F172A).withOpacity(0.03),
                blurRadius: 8,
                offset: const Offset(0, 2),
              ),
            ],
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              UserAvatar(
                name: empName,
                photoUrl: UserAvatar.extractPhoto(emp ?? item),
                size: 42,
                backgroundColor: const Color(0xFFFEF3C7),
                textColor: const Color(0xFFB45309),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            empName,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
                          ),
                        ),
                        if (empRole.isNotEmpty) ...[
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                              color: const Color(0xFFEFF6FF),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: Text(
                              empRole,
                              style: const TextStyle(fontSize: 8.5, fontWeight: FontWeight.w800, color: AppTheme.primary),
                            ),
                          ),
                          const SizedBox(width: 5),
                        ],
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2.5),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFEF3C7),
                            borderRadius: BorderRadius.circular(6),
                            border: Border.all(color: const Color(0xFFF59E0B)),
                          ),
                          child: const Text(
                            'LATE',
                            style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w900, color: Color(0xFF92400E)),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '${empCode.isNotEmpty ? '$empCode · ' : ''}$shopName',
                      style: const TextStyle(fontSize: 11.5, color: Color(0xFF64748B), fontWeight: FontWeight.w600),
                    ),
                    const SizedBox(height: 6),
                    Row(
                      children: [
                        const Icon(Icons.calendar_today_rounded, size: 12, color: Color(0xFF64748B)),
                        const SizedBox(width: 4),
                        Text(
                          _formatDate(item['date'] ?? item['checkInTime']),
                          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF334155)),
                        ),
                        const SizedBox(width: 12),
                        const Icon(Icons.login_rounded, size: 13, color: Color(0xFFB45309)),
                        const SizedBox(width: 4),
                        Text(
                          'In: ${_formatTime(item['checkInTime'])}',
                          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Color(0xFFB45309)),
                        ),
                      ],
                    ),
                    if (remarks.isNotEmpty) ...[
                      const SizedBox(height: 5),
                      Text(remarks, style: const TextStyle(fontSize: 10.5, color: Color(0xFF64748B))),
                    ],
                  ],
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  Widget _buildRequestsList() {
    if (_requests.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(28),
        children: const [
          SizedBox(height: 60),
          Icon(Icons.how_to_reg_rounded, size: 48, color: Color(0xFF94A3B8)),
          SizedBox(height: 12),
          Text(
            'No Late Requests Found',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: Color(0xFF334155)),
          ),
          SizedBox(height: 4),
          Text(
            'Requests pending your approval or submitted by you will appear here.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
          ),
        ],
      );
    }

    return ListView.separated(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 95),
      itemCount: _requests.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (context, idx) {
        final req = _requests[idx];
        final reqId = req['id']?.toString() ?? '';
        final status = (req['status'] ?? 'PENDING').toString().toUpperCase();
        final currentStage = (req['currentStage'] ?? 'SUPER_ADMIN').toString().toUpperCase();
        final requesterRole = (req['requesterRole'] ?? req['employee']?['user']?['role']?['name'] ?? '').toString();
        final isMine = req['userId']?.toString() == _myUserId;
        final canAct = _canActOn(req);
        final isBusy = _processingId == reqId;
        final emp = req['employee'] as Map<String, dynamic>?;
        final att = req['attendance'] as Map<String, dynamic>?;
        final empName = (emp?['fullName'] ?? 'Staff Member').toString();
        final empCode = (emp?['employeeCode'] ?? '').toString();
        final shopName = (att?['shop']?['name'] ?? 'Assigned Shop').toString();
        final reason = (req['reason'] ?? 'Late arrival request').toString();
        final history = (req['approvalHistory'] as List?) ?? const [];

        final Color badgeColor = status == 'APPROVED'
            ? AppTheme.success
            : status == 'REJECTED'
                ? AppTheme.error
                : const Color(0xFFD97706);
        final Color badgeBg = status == 'APPROVED'
            ? const Color(0xFFECFDF5)
            : status == 'REJECTED'
                ? const Color(0xFFFEF2F2)
                : const Color(0xFFFFFBEB);

        return Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: canAct ? const Color(0xFF93C5FD) : const Color(0xFFE2E8F0),
              width: canAct ? 1.4 : 1.0,
            ),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF0F172A).withOpacity(0.03),
                blurRadius: 8,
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
                    name: empName,
                    photoUrl: UserAvatar.extractPhoto(emp ?? req),
                    size: 40,
                    backgroundColor: const Color(0xFFEFF6FF),
                    textColor: AppTheme.primary,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Flexible(
                              child: Text(
                                isMine ? '$empName (You)' : empName,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: Color(0xFF0F172A)),
                              ),
                            ),
                            if (requesterRole.isNotEmpty) ...[
                              const SizedBox(width: 5),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFF1F5F9),
                                  borderRadius: BorderRadius.circular(5),
                                ),
                                child: Text(
                                  requesterRole,
                                  style: const TextStyle(fontSize: 8.5, fontWeight: FontWeight.w800, color: Color(0xFF475569)),
                                ),
                              ),
                            ],
                          ],
                        ),
                        Text(
                          '${empCode.isNotEmpty ? '$empCode · ' : ''}$shopName',
                          style: const TextStyle(fontSize: 11, color: Color(0xFF64748B), fontWeight: FontWeight.w600),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(color: badgeBg, borderRadius: BorderRadius.circular(8)),
                    child: Text(
                      _stageDisplay(status, currentStage),
                      style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w800, color: badgeColor),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: const Color(0xFFF8FAFC),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      reason,
                      style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF1E293B)),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Submitted: ${_formatDate(req['createdAt'])} · ${_formatTime(req['createdAt'])}',
                      style: const TextStyle(fontSize: 10.5, color: Color(0xFF64748B)),
                    ),
                  ],
                ),
              ),

              // Complete Approval History Timeline
              if (history.isNotEmpty) ...[
                const SizedBox(height: 10),
                const Text(
                  'APPROVAL HISTORY',
                  style: TextStyle(fontSize: 9.5, fontWeight: FontWeight.w800, color: Color(0xFF64748B), letterSpacing: 0.4),
                ),
                const SizedBox(height: 5),
                ...history.whereType<Map>().map((h) {
                  final approved = (h['action'] ?? '').toString().toUpperCase() == 'APPROVED';
                  final comments = (h['comments'] ?? '').toString().trim();
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 5),
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Icon(
                          approved ? Icons.check_circle_rounded : Icons.cancel_rounded,
                          size: 14,
                          color: approved ? AppTheme.success : AppTheme.error,
                        ),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                '${h['approverName'] ?? 'Approver'} (${h['approverRole'] ?? h['stage']}) · ${approved ? 'Approved' : 'Rejected'}',
                                style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF0F172A)),
                              ),
                              Text(
                                '${_formatDate(h['timestamp'])} · ${_formatTime(h['timestamp'])}${comments.isNotEmpty ? ' — "$comments"' : ''}',
                                style: const TextStyle(fontSize: 10, color: Color(0xFF64748B)),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  );
                }),
              ],

              // Action Buttons (strictly shown ONLY when authorized for currentStage & not own request)
              if (canAct) ...[
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: isBusy ? null : () => _promptActionWithComments(reqId, false, empName, currentStage),
                        style: OutlinedButton.styleFrom(
                          foregroundColor: AppTheme.error,
                          side: const BorderSide(color: Color(0xFFFECACA)),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                        icon: const Icon(Icons.close_rounded, size: 16),
                        label: const Text('Reject', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 12)),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: ElevatedButton.icon(
                        onPressed: isBusy ? null : () => _promptActionWithComments(reqId, true, empName, currentStage),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppTheme.success,
                          foregroundColor: Colors.white,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                        icon: isBusy
                            ? const SizedBox(
                                width: 14,
                                height: 14,
                                child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                              )
                            : const Icon(Icons.check_rounded, size: 16),
                        label: Text(
                          currentStage == 'SUPERVISOR' ? 'Approve & Forward' : 'Accept Check-In',
                          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ],
          ),
        );
      },
    );
  }

  Widget _buildBreakLunchLogList(List<dynamic> items) {
    if (items.isEmpty) {
      return ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(24),
        children: const [
          SizedBox(height: 60),
          Icon(Icons.coffee_outlined, size: 48, color: Color(0xFF94A3B8)),
          SizedBox(height: 12),
          Text(
            'No Break or Lunch logs found',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: Color(0xFF334155)),
          ),
          SizedBox(height: 4),
          Text(
            'Break & Lunch records for your team will appear here.',
            textAlign: TextAlign.center,
            style: TextStyle(fontSize: 12, color: Color(0xFF94A3B8)),
          ),
        ],
      );
    }

    return ListView.separated(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 95),
      itemCount: items.length,
      separatorBuilder: (_, __) => const SizedBox(height: 10),
      itemBuilder: (context, idx) {
        final item = items[idx];
        final emp = item['employee'] as Map?;
        final empName = emp?['fullName']?.toString() ?? 'Staff';
        final empCode = emp?['employeeCode']?.toString() ?? '';
        final roleName = emp?['user']?['role']?['displayName']?.toString() ??
            emp?['user']?['role']?['name']?.toString() ??
            '';
        final shopName = item['shop']?['name']?.toString() ?? 'Assigned Shop';
        final dateStr = _formatDate(item['date'] ?? item['checkInTime']);
        final breakMins = (item['breakMinutes'] as num?)?.toInt() ?? 0;
        final lunchMins = (item['lunchMinutes'] as num?)?.toInt() ?? 0;
        final activePause = item['activePauseType']?.toString();
        final rawLogs = (item['pauseLogs'] as List? ?? [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();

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
                children: [
                  UserAvatar(
                    name: empName,
                    photoUrl: UserAvatar.extractPhoto(emp ?? item),
                    size: 40,
                    backgroundColor: const Color(0xFFF0F9FF),
                    textColor: const Color(0xFF0284C7),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Flexible(
                              child: Text(
                                empName,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w800, color: AppTheme.textPrimary),
                              ),
                            ),
                            if (roleName.isNotEmpty) ...[
                              const SizedBox(width: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1.5),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFF1F5F9),
                                  borderRadius: BorderRadius.circular(5),
                                ),
                                child: Text(
                                  roleName,
                                  style: const TextStyle(fontSize: 9.5, fontWeight: FontWeight.w700, color: Color(0xFF475569)),
                                ),
                              ),
                            ],
                          ],
                        ),
                        Text(
                          '$empCode · $shopName',
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
                        ),
                      ],
                    ),
                  ),
                  if (activePause != null)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                      decoration: BoxDecoration(
                        color: const Color(0xFFFFFBEB),
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: const Color(0xFFFCD34D)),
                      ),
                      child: Text(
                        'ON $activePause',
                        style: const TextStyle(fontSize: 10, fontWeight: FontWeight.w900, color: Color(0xFFB45309)),
                      ),
                    ),
                ],
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF8FAFC),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      dateStr,
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF475569)),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: const Color(0xFFFFFBEB),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: const Color(0xFFFDE68A)),
                    ),
                    child: Text(
                      'Break: ${breakMins}m',
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Color(0xFFB45309)),
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF0F9FF),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: const Color(0xFFBAE6FD)),
                    ),
                    child: Text(
                      'Lunch: ${lunchMins}m',
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: Color(0xFF0369A1)),
                    ),
                  ),
                ],
              ),
              if (rawLogs.isNotEmpty) ...[
                const SizedBox(height: 8),
                const Divider(height: 1, color: Color(0xFFF1F5F9)),
                const SizedBox(height: 6),
                ...rawLogs.map((log) {
                  final upper = (log['type'] ?? 'BREAK').toString().toUpperCase();
                  final isLunch = upper == 'LUNCH';
                  final isPause = upper == 'PAUSE' || upper == 'PASS';
                  final label = isLunch ? 'Lunch' : (isPause ? 'Pause' : 'Break');
                  final color = isLunch
                      ? const Color(0xFF0284C7)
                      : isPause
                          ? const Color(0xFF7C3AED)
                          : const Color(0xFFD97706);
                  final startStr = _formatTime(log['startTime']);
                  final endStr = log['endTime'] != null ? _formatTime(log['endTime']) : 'Running';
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
                          isLunch
                              ? Icons.restaurant_outlined
                              : isPause
                                  ? Icons.pause_circle_outline_rounded
                                  : Icons.coffee_outlined,
                          size: 13,
                          color: color,
                        ),
                        const SizedBox(width: 6),
                        Text(
                          '$label: $startStr – $endStr',
                          style: TextStyle(fontSize: 11.5, color: Colors.grey.shade700),
                        ),
                        const Spacer(),
                        Text(
                          durLabel,
                          style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800, color: color),
                        ),
                      ],
                    ),
                  );
                }),
              ],
            ],
          ),
        );
      },
    );
  }
}
