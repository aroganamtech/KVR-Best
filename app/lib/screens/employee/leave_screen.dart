import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../constants/theme.dart';
import '../../services/api_service.dart';

class LeaveScreen extends StatefulWidget {
  final bool showAppBar;
  const LeaveScreen({super.key, this.showAppBar = true});

  static Future<void> showApplyLeaveModal(
    BuildContext context, {
    VoidCallback? onSubmitted,
  }) async {
    final empId = ApiService().currentUser?['employee']?['id']?.toString();
    final results = await Future.wait<List<dynamic>>([
      ApiService().getLeaveTypes(),
      if (empId != null) ApiService().getLeaveBalances(empId) else Future.value(<dynamic>[]),
    ]);
    final leaveTypes = results[0];
    final balances = results[1];
    if (!context.mounted) return;

    final reasonController = TextEditingController();
    final today = DateTime(DateTime.now().year, DateTime.now().month, DateTime.now().day);
    DateTime startDate = today.add(const Duration(days: 1));
    DateTime endDate = today.add(const Duration(days: 2));
    String activeDateField = 'start'; // 'start' | 'end'
    String? leaveTypeId = leaveTypes.isNotEmpty ? leaveTypes.first['id']?.toString() : null;
    final DateFormat displayFmt = DateFormat('dd MMM yyyy');
    final DateFormat apiFmt = DateFormat('yyyy-MM-dd');

    int resolveAvailableFor(String? typeId) {
      if (balances.isEmpty) return 40;
      if (typeId != null) {
        for (final b in balances) {
          final bTypeId = (b['leaveTypeId'] ?? b['leaveType']?['id'])?.toString();
          if (bTypeId == typeId) {
            return (b['remainingDays'] as num?)?.toInt() ?? 0;
          }
        }
      }
      int total = 0;
      for (final b in balances) {
        total += (b['remainingDays'] as num?)?.toInt() ?? 0;
      }
      return total;
    }

    await showDialog(
      context: context,
      barrierDismissible: true,
      builder: (ctx) => StatefulBuilder(
        builder: (modalContext, setModalState) {
          final totalDays = endDate.difference(startDate).inDays + 1;
          final bool pickingStart = activeDateField == 'start';
          final DateTime calendarFirstDate = pickingStart ? today : startDate;
          final DateTime calendarInitialDate = pickingStart
              ? startDate
              : (endDate.isBefore(startDate) ? startDate : endDate);
          final int availableDays = resolveAvailableFor(leaveTypeId);

          return Dialog(
            backgroundColor: Colors.white,
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
            insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(18, 16, 18, 18),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Popup Header with Title, Days Pill & Close button
                    Row(
                      children: [
                        Container(
                          width: 36,
                          height: 36,
                          decoration: BoxDecoration(
                            color: const Color(0xFFEFF6FF),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: const Icon(Icons.event_note_rounded, color: AppTheme.primary, size: 20),
                        ),
                        const SizedBox(width: 10),
                        const Expanded(
                          child: Text(
                            'Apply for Leave',
                            style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900, color: Color(0xFF0F172A)),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                          decoration: BoxDecoration(
                            color: const Color(0xFFEFF6FF),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: const Color(0xFFBFDBFE)),
                          ),
                          child: Text(
                            '$totalDays ${totalDays == 1 ? 'Day' : 'Days'}',
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w800,
                              color: AppTheme.primary,
                            ),
                          ),
                        ),
                        const SizedBox(width: 4),
                        IconButton(
                          visualDensity: VisualDensity.compact,
                          onPressed: () => Navigator.of(ctx).pop(),
                          icon: const Icon(Icons.close_rounded, color: Color(0xFF64748B), size: 20),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),

                    // 1. FIRST: Start Date & End Date Selector Tabs
                    Row(
                      children: [
                        Expanded(
                          child: InkWell(
                            onTap: () => setModalState(() => activeDateField = 'start'),
                            borderRadius: BorderRadius.circular(12),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
                              decoration: BoxDecoration(
                                color: pickingStart ? const Color(0xFFEFF6FF) : const Color(0xFFF8FAFC),
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                  color: pickingStart ? AppTheme.primary : const Color(0xFFE2E8F0),
                                  width: pickingStart ? 1.8 : 1.0,
                                ),
                              ),
                              child: Row(
                                children: [
                                  Icon(
                                    Icons.calendar_today_rounded,
                                    size: 15,
                                    color: pickingStart ? AppTheme.primary : const Color(0xFF64748B),
                                  ),
                                  const SizedBox(width: 7),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          'START DATE',
                                          style: TextStyle(
                                            fontSize: 9,
                                            fontWeight: FontWeight.w800,
                                            color: pickingStart ? AppTheme.primary : const Color(0xFF64748B),
                                          ),
                                        ),
                                        const SizedBox(height: 1),
                                        Text(
                                          displayFmt.format(startDate),
                                          style: const TextStyle(
                                            fontSize: 12,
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
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: InkWell(
                            onTap: () => setModalState(() => activeDateField = 'end'),
                            borderRadius: BorderRadius.circular(12),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
                              decoration: BoxDecoration(
                                color: !pickingStart ? const Color(0xFFEFF6FF) : const Color(0xFFF8FAFC),
                                borderRadius: BorderRadius.circular(12),
                                border: Border.all(
                                  color: !pickingStart ? AppTheme.primary : const Color(0xFFE2E8F0),
                                  width: !pickingStart ? 1.8 : 1.0,
                                ),
                              ),
                              child: Row(
                                children: [
                                  Icon(
                                    Icons.event_rounded,
                                    size: 15,
                                    color: !pickingStart ? AppTheme.primary : const Color(0xFF64748B),
                                  ),
                                  const SizedBox(width: 7),
                                  Expanded(
                                    child: Column(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Text(
                                          'END DATE',
                                          style: TextStyle(
                                            fontSize: 9,
                                            fontWeight: FontWeight.w800,
                                            color: !pickingStart ? AppTheme.primary : const Color(0xFF64748B),
                                          ),
                                        ),
                                        const SizedBox(height: 1),
                                        Text(
                                          displayFmt.format(endDate),
                                          style: const TextStyle(
                                            fontSize: 12,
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
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),

                    // Inline Calendar (First!)
                    Container(
                      decoration: BoxDecoration(
                        color: const Color(0xFFF8FAFC),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: const Color(0xFFE2E8F0)),
                      ),
                      child: Column(
                        children: [
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                            decoration: const BoxDecoration(
                              color: Color(0xFFEFF6FF),
                              borderRadius: BorderRadius.vertical(top: Radius.circular(13)),
                            ),
                            child: Row(
                              children: [
                                const Icon(Icons.calendar_month_rounded, size: 15, color: AppTheme.primary),
                                const SizedBox(width: 6),
                                Text(
                                  pickingStart
                                      ? 'Select Start Date from calendar'
                                      : 'Select End Date from calendar',
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w800,
                                    color: AppTheme.primary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          SizedBox(
                            height: 255,
                            child: Theme(
                              data: Theme.of(modalContext).copyWith(
                                colorScheme: Theme.of(modalContext).colorScheme.copyWith(
                                      primary: AppTheme.primary,
                                      onPrimary: Colors.white,
                                      surface: const Color(0xFFF8FAFC),
                                    ),
                              ),
                              child: CalendarDatePicker(
                                key: ValueKey<String>('$activeDateField-${apiFmt.format(calendarFirstDate)}'),
                                initialDate: calendarInitialDate,
                                firstDate: calendarFirstDate,
                                lastDate: today.add(const Duration(days: 365)),
                                onDateChanged: (picked) {
                                  setModalState(() {
                                    if (pickingStart) {
                                      startDate = picked;
                                      if (endDate.isBefore(startDate)) {
                                        endDate = startDate;
                                      }
                                      activeDateField = 'end';
                                    } else {
                                      endDate = picked;
                                    }
                                  });
                                },
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),

                    // 2. SECOND: Leave Type + Available Leave Box on the Right Side
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        Expanded(
                          flex: 3,
                          child: DropdownButtonFormField<String>(
                            value: leaveTypeId,
                            isExpanded: true,
                            decoration: const InputDecoration(
                              labelText: 'Leave Type',
                              contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                            ),
                            items: leaveTypes
                                .map((t) => DropdownMenuItem<String>(
                                      value: t['id']?.toString(),
                                      child: Text(
                                        '${t['name']} (${t['code']})',
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(fontSize: 13),
                                      ),
                                    ))
                                .toList(),
                            onChanged: (val) {
                              if (val != null) setModalState(() => leaveTypeId = val);
                            },
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          decoration: BoxDecoration(
                            color: availableDays > 0 ? const Color(0xFFECFDF5) : const Color(0xFFFEF2F2),
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(
                              color: availableDays > 0 ? const Color(0xFFA7F3D0) : const Color(0xFFFECACA),
                            ),
                          ),
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                'AVAILABLE',
                                style: TextStyle(
                                  fontSize: 8.5,
                                  fontWeight: FontWeight.w800,
                                  color: availableDays > 0 ? const Color(0xFF065F46) : AppTheme.error,
                                  letterSpacing: 0.3,
                                ),
                              ),
                              const SizedBox(height: 2),
                              Text(
                                '$availableDays ${availableDays == 1 ? 'day' : 'days'}',
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w900,
                                  color: availableDays > 0 ? AppTheme.success : AppTheme.error,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),

                    // 3. Reason & Submit
                    TextField(
                      controller: reasonController,
                      maxLines: 2,
                      decoration: const InputDecoration(
                        labelText: 'Reason for Leave',
                        hintText: 'e.g. Attending family function',
                      ),
                    ),
                    const SizedBox(height: 14),
                    ElevatedButton(
                      onPressed: () async {
                        if (reasonController.text.trim().isEmpty) return;
                        Navigator.pop(ctx);
                        if (empId != null && leaveTypeId != null) {
                          final res = await ApiService().applyLeave(
                            employeeId: empId,
                            leaveTypeId: leaveTypeId!,
                            startDate: apiFmt.format(startDate),
                            endDate: apiFmt.format(endDate),
                            reason: reasonController.text.trim(),
                          );
                          if (context.mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text(
                                  res['success'] == true
                                      ? 'Leave application submitted!'
                                      : (res['message']?.toString() ?? 'Could not submit leave'),
                                ),
                                backgroundColor: res['success'] == true ? AppTheme.success : AppTheme.error,
                              ),
                            );
                          }
                          onSubmitted?.call();
                        }
                      },
                      child: const Text('Submit Application'),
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

  @override
  State<LeaveScreen> createState() => _LeaveScreenState();
}

class _LeaveScreenState extends State<LeaveScreen> {
  List<dynamic> _balances = [];
  List<dynamic> _requests = [];
  int? _daysPresent;
  int? _totalLeaveBalance;
  int? _totalAllowedLeave;
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _fetchLeaveData();
  }

  Future<void> _fetchLeaveData() async {
    setState(() => _isLoading = true);

    final user = ApiService().currentUser;
    final empId = user?['employee']?['id'] as String?;

    if (empId != null) {
      final results = await Future.wait<List<dynamic>>([
        ApiService().getLeaveBalances(empId),
        ApiService().getLeaveRequests(employeeId: empId),
        ApiService().getAttendanceHistory(empId),
      ]);
      _balances = results[0];
      _requests = results[1];
      final history = results[2];
      _daysPresent = history.where((a) => a['checkInTime'] != null).length;

      int balSum = 0;
      int allowedSum = 0;
      for (final b in _balances) {
        balSum += (b['remainingDays'] as num?)?.toInt() ?? 0;
        allowedSum += (b['totalAllowed'] as num?)?.toInt() ?? 0;
      }
      if (_balances.isNotEmpty) {
        _totalAllowedLeave = allowedSum > 0 ? allowedSum : 40;
        _totalLeaveBalance = balSum;
      } else {
        int takenOrPending = 0;
        for (final r in _requests) {
          final st = (r['status'] ?? '').toString().toUpperCase();
          if (st == 'APPROVED' || st == 'PENDING') {
            takenOrPending += (r['totalDays'] as num?)?.toInt() ?? 0;
          }
        }
        _totalAllowedLeave = 40;
        _totalLeaveBalance = (40 - takenOrPending).clamp(0, 40);
      }
    }

    if (mounted) {
      setState(() => _isLoading = false);
    }
  }

  Future<void> _showApplyLeaveModal() async {
    await LeaveScreen.showApplyLeaveModal(context, onSubmitted: _fetchLeaveData);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: widget.showAppBar
          ? AppBar(
              title: const Text('Leave Management'),
            )
          : null,
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _showApplyLeaveModal,
        backgroundColor: AppTheme.primary,
        icon: const Icon(Icons.add, color: Colors.white),
        label: const Text('Apply Leave', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: AppTheme.primary))
          : RefreshIndicator(
              onRefresh: _fetchLeaveData,
              color: AppTheme.primary,
              child: SingleChildScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Summary Metric Cards (Days present | Leave bal. | Alerts)
                    Row(
                      children: [
                        Expanded(
                          child: _metricCard(
                            '${_daysPresent ?? 0}',
                            'Days present',
                            AppTheme.primaryDark,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: _metricCard(
                            '${_totalLeaveBalance ?? 40}/${_totalAllowedLeave ?? 40}',
                            'Leave bal.',
                            AppTheme.accent,
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: _metricCard(
                            '${_requests.where((r) => (r['status'] ?? '').toString().toUpperCase() == 'PENDING').length}',
                            'Alerts',
                            const Color(0xFFE11D48),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 18),

                    // Balances Cards (dynamically calculated from backend 40-day allocation)
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text('Leave Balances', style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
                        Text(
                          'Total: ${_totalLeaveBalance ?? 40} / ${_totalAllowedLeave ?? 40} days',
                          style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: AppTheme.primary),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                    _buildLeaveBalanceRow(),
                    const SizedBox(height: 24),

                    // Submitted Requests
                    const Text('My Leave Requests', style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold)),
                    const SizedBox(height: 10),

                    if (_requests.isEmpty)
                      Container(
                        padding: const EdgeInsets.all(24),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: const Color(0xFFE2E8F0)),
                        ),
                        child: const Center(
                          child: Text('No leave applications submitted yet', style: TextStyle(color: Colors.grey, fontSize: 12)),
                        ),
                      )
                    else
                      ListView.separated(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        itemCount: _requests.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 10),
                        itemBuilder: (context, idx) {
                          final req = _requests[idx];
                          final status = req['status'] as String? ?? 'PENDING';
                          final start = req['startDate']?.toString().split('T')[0] ?? '';
                          final end = req['endDate']?.toString().split('T')[0] ?? '';

                          Color statusColor = Colors.orange;
                          if (status == 'APPROVED') statusColor = AppTheme.success;
                          if (status == 'REJECTED') statusColor = AppTheme.error;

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
                                    Text(
                                      req['leaveType']?['name'] ?? 'Leave',
                                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                                    ),
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                      decoration: BoxDecoration(
                                        color: statusColor.withOpacity(0.1),
                                        borderRadius: BorderRadius.circular(6),
                                      ),
                                      child: Text(
                                        status,
                                        style: TextStyle(color: statusColor, fontWeight: FontWeight.bold, fontSize: 10),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  '$start  to  $end (${req['totalDays']} Days)',
                                  style: TextStyle(fontSize: 12, color: Colors.grey.shade700, fontWeight: FontWeight.w500),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  '"${req['reason']}"',
                                  style: const TextStyle(fontSize: 11, fontStyle: FontStyle.italic, color: Colors.grey),
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                  ],
                ),
              ),
            ),
    );
  }

  Widget _metricCard(String value, String label, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 10),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        children: [
          Text(
            value,
            style: TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.w900,
              color: color,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            style: TextStyle(fontSize: 11, color: Colors.grey.shade600, fontWeight: FontWeight.w500),
          ),
        ],
      ),
    );
  }

  Widget _buildLeaveBalanceRow() {
    if (_balances.isEmpty) {
      int clTaken = 0;
      int slTaken = 0;
      int alTaken = 0;
      for (final r in _requests) {
        final st = (r['status'] ?? '').toString().toUpperCase();
        if (st != 'APPROVED' && st != 'PENDING') continue;
        final days = (r['totalDays'] as num?)?.toInt() ?? 0;
        final code = (r['leaveType']?['code'] ?? '').toString().toUpperCase();
        if (code == 'CL') {
          clTaken += days;
        } else if (code == 'SL') {
          slTaken += days;
        } else {
          alTaken += days;
        }
      }
      return Row(
        children: [
          Expanded(child: _balanceCard('Casual (CL)', '${(12 - clTaken).clamp(0, 12)} left', '12 total')),
          const SizedBox(width: 8),
          Expanded(child: _balanceCard('Sick (SL)', '${(12 - slTaken).clamp(0, 12)} left', '12 total')),
          const SizedBox(width: 8),
          Expanded(child: _balanceCard('Annual (AL)', '${(16 - alTaken).clamp(0, 16)} left', '16 total')),
        ],
      );
    }

    return Row(
      children: [
        for (int i = 0; i < _balances.length; i++) ...[
          if (i > 0) const SizedBox(width: 8),
          Expanded(
            child: Builder(
              builder: (_) {
                final b = _balances[i];
                final lt = b['leaveType'] as Map? ?? {};
                final code = (lt['code'] ?? '').toString();
                final name = (lt['name'] ?? 'Leave').toString().replaceAll(' Leave', '');
                final label = code.isNotEmpty ? '$name ($code)' : name;
                final remaining = (b['remainingDays'] as num?)?.toInt() ?? 0;
                final total = (b['totalAllowed'] as num?)?.toInt() ?? 0;
                final used = (b['usedDays'] as num?)?.toInt() ?? 0;
                final pending = (b['pendingDays'] as num?)?.toInt() ?? 0;
                final sub = pending > 0
                    ? '$total total · $used used · $pending pend'
                    : '$total total · $used used';
                return _balanceCard(label, '$remaining left', sub);
              },
            ),
          ),
        ],
      ],
    );
  }

  Widget _balanceCard(String type, String left, String total) {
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
          Text(type, style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: AppTheme.textSecondary)),
          const SizedBox(height: 4),
          Text(left, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w900, color: AppTheme.primaryDark)),
          Text(total, style: const TextStyle(fontSize: 10, color: Colors.grey)),
        ],
      ),
    );
  }
}
