import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_background_service/flutter_background_service.dart';
import 'package:intl/intl.dart';
import 'package:permission_handler/permission_handler.dart';
import '../constants/theme.dart';
import '../services/api_service.dart';
import '../services/notification_service.dart';

class NotificationBell extends StatefulWidget {
  const NotificationBell({super.key});

  @override
  State<NotificationBell> createState() => NotificationBellState();
}

class NotificationBellState extends State<NotificationBell> {
  /// Opens the "send message" sheet (used by the HR Add menu).
  void openSendMessage() => _openSendMessageSheet();

  int _unreadCount = 0;
  List<dynamic> _notifications = [];
  static final Set<String> _sessionAlertedIds = {};
  StreamSubscription? _bgSub;

  @override
  void initState() {
    super.initState();
    _requestNotificationPermission();
    _fetchNotifications();
    // Pre-warm role-scoped messaging directory in the background so opening Send Message is instant
    ApiService().getMessageRecipients();
    NotificationService().startPolling();
    NotificationService().unreadCountNotifier.addListener(_onNotificationCountChanged);
    try {
      _bgSub = FlutterBackgroundService().on('notifications_updated').listen((event) {
        if (!mounted) return;
        final count = event?['unreadCount'];
        if (count is int && count != _unreadCount) {
          _fetchNotifications();
        }
      });
    } catch (_) {}
  }

  @override
  void dispose() {
    _bgSub?.cancel();
    NotificationService().unreadCountNotifier.removeListener(_onNotificationCountChanged);
    super.dispose();
  }

  void _onNotificationCountChanged() {
    if (mounted) {
      final nextCount = NotificationService().unreadCountNotifier.value;
      if (nextCount != _unreadCount) {
        setState(() {
          _unreadCount = nextCount;
        });
        _fetchNotifications();
      }
    }
  }

  Future<void> _requestNotificationPermission() async {
    try {
      final status = await Permission.notification.status;
      if (status.isDenied) {
        await Permission.notification.request();
      }
    } catch (_) {}
  }

  Future<void> _fetchNotifications() async {
    final data = await ApiService().getNotificationData();
    if (mounted) {
      final notifs = data['notifications'] as List? ?? [];
      setState(() {
        _unreadCount = data['unreadCount'] as int? ?? 0;
        _notifications = notifs;
      });
      _checkAndAlertUnreadNotifications(notifs);
    }
  }

  Future<void> _checkAndAlertUnreadNotifications(List<dynamic> notifs) async {
    final unreadList = notifs.where((n) {
      final isRead = n['isRead'] == true;
      final id = n['id']?.toString() ?? '';
      return !isRead && id.isNotEmpty && !_sessionAlertedIds.contains(id);
    }).toList();

    if (unreadList.isEmpty) return;

    for (final n in unreadList) {
      _sessionAlertedIds.add(n['id'].toString());
    }

    // Trigger deduplicated OS notifications via NotificationService (shared with background service)
    NotificationService().checkNewMessages();

    // Display dialog modal for the latest announcement
    if (!mounted) return;
    final latest = unreadList.first;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _showLoginAnnouncementDialog(latest);
      }
    });
  }

  void _showLoginAnnouncementDialog(dynamic notif) {
    final id = notif['id']?.toString() ?? '';
    final title = notif['title']?.toString() ?? 'Official Notice';
    final message = notif['message']?.toString() ?? '';
    final type = notif['type']?.toString() ?? 'ANNOUNCEMENT';
    final dateStr = notif['createdAt'] != null
        ? DateFormat('dd MMM yyyy, hh:mm a').format(DateTime.tryParse(notif['createdAt'].toString())?.toLocal() ?? DateTime.now())
        : DateFormat('dd MMM yyyy, hh:mm a').format(DateTime.now());

    final targetCtx = ApiService.navigatorKey.currentContext ?? context;
    showDialog(
      context: targetCtx,
      barrierDismissible: true,
      builder: (ctx) => Dialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
        clipBehavior: Clip.antiAlias,
        child: Container(
          width: double.infinity,
          constraints: const BoxConstraints(maxWidth: 420),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Header
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
                decoration: const BoxDecoration(
                  gradient: LinearGradient(
                    colors: [Color(0xFF1B357F), Color(0xFF142963)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                ),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: Colors.white.withOpacity(0.15),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Icon(Icons.campaign_rounded, color: Colors.white, size: 24),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'Admin Announcement',
                            style: TextStyle(
                              color: Colors.white,
                              fontSize: 15,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                          Text(
                            dateStr,
                            style: TextStyle(
                              color: Colors.white.withOpacity(0.8),
                              fontSize: 11,
                            ),
                          ),
                        ],
                      ),
                    ),
                    IconButton(
                      icon: const Icon(Icons.close_rounded, color: Colors.white, size: 20),
                      onPressed: () => Navigator.of(ctx).pop(),
                      padding: EdgeInsets.zero,
                      constraints: const BoxConstraints(),
                    ),
                  ],
                ),
              ),

              // Body
              Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    // Badge
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: type == 'URGENT'
                            ? Colors.red.shade50
                            : const Color(0xFF1B357F).withOpacity(0.08),
                        borderRadius: BorderRadius.circular(6),
                        border: Border.all(
                          color: type == 'URGENT' ? Colors.red.shade200 : const Color(0xFF1B357F).withOpacity(0.2),
                        ),
                      ),
                      child: Text(
                        type == 'URGENT' ? 'URGENT NOTICE' : 'ANNOUNCEMENT',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.bold,
                          color: type == 'URGENT' ? Colors.red.shade700 : const Color(0xFF1B357F),
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Title
                    Text(
                      title,
                      style: const TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.bold,
                        color: AppTheme.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 8),

                    // Message
                    Text(
                      message,
                      style: TextStyle(
                        fontSize: 14,
                        height: 1.45,
                        color: Colors.grey.shade800,
                      ),
                    ),
                  ],
                ),
              ),

              // Actions
              Padding(
                padding: const EdgeInsets.only(left: 16, right: 16, bottom: 16),
                child: Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () => Navigator.of(ctx).pop(),
                        style: OutlinedButton.styleFrom(
                          side: BorderSide(color: Colors.grey.shade300),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          padding: const EdgeInsets.symmetric(vertical: 12),
                        ),
                        child: Text(
                          'Dismiss',
                          style: TextStyle(fontSize: 13, color: Colors.grey.shade700, fontWeight: FontWeight.w600),
                        ),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: ElevatedButton(
                        onPressed: () async {
                          Navigator.of(ctx).pop();
                          if (id.isNotEmpty) {
                            await ApiService().markNotificationAsRead(id);
                            _fetchNotifications();
                          }
                        },
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFF1B357F),
                          foregroundColor: Colors.white,
                          elevation: 0,
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                          padding: const EdgeInsets.symmetric(vertical: 12),
                        ),
                        child: const Text(
                          'Mark as Read',
                          style: TextStyle(fontSize: 13, fontWeight: FontWeight.bold),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  String get _currentRole {
    final role = ApiService().currentUser?['role'];
    if (role is String) return role.toUpperCase();
    if (role is Map) return (role['name'] ?? '').toString().toUpperCase();
    return '';
  }

  bool get _canSendMessage {
    const allowed = {
      'SUPER_ADMIN',
      'ADMIN',
      'HR',
      'MANAGER',
      'SUPERVISOR',
      'EMPLOYEE',
      'MARKETING_EXECUTIVE',
    };
    return allowed.contains(_currentRole);
  }

  void _openNotificationsSheet() {
    _fetchNotifications();
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetCtx) => StatefulBuilder(
        builder: (context, setSheetState) {
          return Container(
            constraints: BoxConstraints(
              maxHeight: MediaQuery.of(context).size.height * 0.85,
            ),
            padding: EdgeInsets.only(
              bottom: MediaQuery.of(context).viewInsets.bottom + 16,
            ),
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const SizedBox(height: 12),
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
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(8),
                        decoration: BoxDecoration(
                          color: AppTheme.primary.withOpacity(0.1),
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: const Icon(Icons.notifications_rounded, color: AppTheme.primary, size: 20),
                      ),
                      const SizedBox(width: 12),
                      const Text(
                        'Notifications',
                        style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: AppTheme.textPrimary),
                      ),
                      if (_unreadCount > 0) ...[
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                          decoration: BoxDecoration(
                            color: Colors.redAccent,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text(
                            '$_unreadCount',
                            style: const TextStyle(color: Colors.white, fontSize: 11, fontWeight: FontWeight.bold),
                          ),
                        ),
                      ],
                      const Spacer(),
                      if (_notifications.isNotEmpty && _unreadCount > 0)
                        TextButton(
                          style: TextButton.styleFrom(
                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                            minimumSize: Size.zero,
                            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          ),
                          onPressed: () async {
                            await ApiService().markAllNotificationsAsRead();
                            setSheetState(() {
                              _unreadCount = 0;
                              for (var n in _notifications) {
                                n['isRead'] = true;
                              }
                            });
                            setState(() => _unreadCount = 0);
                          },
                          child: const Text('Mark all read', style: TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
                        ),
                      IconButton(
                        icon: const Icon(Icons.close, color: Colors.grey, size: 20),
                        padding: EdgeInsets.zero,
                        constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                        onPressed: () => Navigator.pop(sheetCtx),
                      ),
                    ],
                  ),
                ),
                const Divider(height: 1),
                Expanded(
                  child: Stack(
                    children: [
                      _notifications.isEmpty
                          ? Center(
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Icon(Icons.notifications_off_outlined, size: 48, color: Colors.grey.shade400),
                                  const SizedBox(height: 12),
                                  const Text(
                                    'No notifications yet',
                                    style: TextStyle(fontSize: 14, color: Colors.grey, fontWeight: FontWeight.w600),
                                  ),
                                  const SizedBox(height: 4),
                                  const Text(
                                    'Updates, alerts, and attendance notices will appear here',
                                    style: TextStyle(fontSize: 11, color: Colors.grey),
                                  ),
                                ],
                              ),
                            )
                          : ListView.separated(
                              padding: const EdgeInsets.fromLTRB(16, 12, 16, 80),
                              itemCount: _notifications.length,
                              separatorBuilder: (_, __) => const SizedBox(height: 8),
                              itemBuilder: (context, idx) {
                                final item = _notifications[idx];
                                final isRead = item['isRead'] == true;
                                final title = item['title'] ?? 'Notification';
                                final message = item['message'] ?? '';
                                final type = item['type']?.toString().toUpperCase() ?? 'INFO';
                                final createdAt = item['createdAt']?.toString();

                                Color iconColor = AppTheme.primary;
                                Color iconBg = const Color(0xFFEFF6FF);
                                IconData iconData = Icons.notifications_none_rounded;

                                if (type.contains('LEAVE')) {
                                  iconColor = const Color(0xFF2563EB);
                                  iconBg = const Color(0xFFDBEAFE);
                                  iconData = Icons.event_note_rounded;
                                } else if (type.contains('ATTENDANCE') || type.contains('PUNCH')) {
                                  iconColor = const Color(0xFF059669);
                                  iconBg = const Color(0xFFD1FAE5);
                                  iconData = Icons.check_circle_outline_rounded;
                                } else if (type.contains('ALERT') || type.contains('WARNING')) {
                                  iconColor = const Color(0xFFEA580C);
                                  iconBg = const Color(0xFFFFEDD5);
                                  iconData = Icons.warning_amber_rounded;
                                } else if (type.contains('ANNOUNCEMENT')) {
                                  iconColor = const Color(0xFF7C3AED);
                                  iconBg = const Color(0xFFEDE9FE);
                                  iconData = Icons.campaign_rounded;
                                }

                                return InkWell(
                                  borderRadius: BorderRadius.circular(12),
                                  onTap: () async {
                                    if (!isRead && item['id'] != null) {
                                      await ApiService().markNotificationAsRead(item['id'].toString());
                                      setSheetState(() {
                                        item['isRead'] = true;
                                        if (_unreadCount > 0) _unreadCount--;
                                      });
                                      setState(() {
                                        if (_unreadCount > 0) _unreadCount--;
                                      });
                                    }
                                  },
                                  child: Container(
                                    padding: const EdgeInsets.all(12),
                                    decoration: BoxDecoration(
                                      color: isRead ? Colors.white : const Color(0xFFF8FAFC),
                                      borderRadius: BorderRadius.circular(12),
                                      border: Border.all(
                                        color: isRead ? const Color(0xFFE2E8F0) : AppTheme.primary.withOpacity(0.3),
                                        width: isRead ? 1 : 1.5,
                                      ),
                                    ),
                                    child: Row(
                                      crossAxisAlignment: CrossAxisAlignment.start,
                                      children: [
                                        Container(
                                          padding: const EdgeInsets.all(8),
                                          decoration: BoxDecoration(
                                            color: iconBg,
                                            borderRadius: BorderRadius.circular(10),
                                          ),
                                          child: Icon(iconData, color: iconColor, size: 20),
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
                                                      title,
                                                      style: TextStyle(
                                                        fontSize: 13,
                                                        fontWeight: isRead ? FontWeight.w600 : FontWeight.bold,
                                                        color: AppTheme.textPrimary,
                                                      ),
                                                    ),
                                                  ),
                                                  if (!isRead)
                                                    Container(
                                                      width: 8,
                                                      height: 8,
                                                      decoration: const BoxDecoration(
                                                        color: Colors.blueAccent,
                                                        shape: BoxShape.circle,
                                                      ),
                                                    ),
                                                ],
                                              ),
                                              const SizedBox(height: 4),
                                              Text(
                                                message,
                                                style: const TextStyle(fontSize: 12, color: AppTheme.textSecondary, height: 1.3),
                                              ),
                                              if (createdAt != null) ...[
                                                const SizedBox(height: 6),
                                                Text(
                                                  _formatTime(createdAt),
                                                  style: TextStyle(fontSize: 10, color: Colors.grey.shade500),
                                                ),
                                              ],
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                );
                              },
                            ),
                      if (_canSendMessage)
                        Positioned(
                          bottom: 20,
                          right: 20,
                          child: Material(
                            elevation: 5,
                            shadowColor: AppTheme.primary.withOpacity(0.5),
                            shape: const CircleBorder(),
                            color: AppTheme.primary,
                            child: InkWell(
                              customBorder: const CircleBorder(),
                              onTap: () {
                                Navigator.pop(sheetCtx);
                                _openSendMessageSheet();
                              },
                              child: Container(
                                width: 54,
                                height: 54,
                                alignment: Alignment.center,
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
                        ),
                    ],
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  void _openSendMessageSheet() {
    if (!mounted) return;
    final parentContext = context;
    showModalBottomSheet(
      context: parentContext,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (ctx) => _SendMessageSheet(
        senderRole: _currentRole,
        onSent: (msg) {
          _fetchNotifications();
          if (mounted) {
            ScaffoldMessenger.of(parentContext).showSnackBar(
              SnackBar(
                content: Text(msg),
                backgroundColor: AppTheme.success,
              ),
            );
          }
        },
      ),
    );
  }

  String _formatTime(String iso) {
    try {
      final dt = DateTime.parse(iso).toLocal();
      final diff = DateTime.now().difference(dt);
      if (diff.inMinutes < 1) return 'Just now';
      if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
      if (diff.inHours < 24) return '${diff.inHours}h ago';
      return '${dt.day}/${dt.month}/${dt.year} ${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}';
    } catch (_) {
      return '';
    }
  }

  @override
  Widget build(BuildContext context) {
    return IconButton(
      tooltip: 'Notifications',
      icon: _unreadCount > 0
          ? Badge.count(
              count: _unreadCount,
              backgroundColor: Colors.redAccent,
              child: const Icon(Icons.notifications_outlined, size: 24),
            )
          : const Icon(Icons.notifications_outlined, size: 24),
      onPressed: _openNotificationsSheet,
    );
  }
}

class _SendMessageSheet extends StatefulWidget {
  final String senderRole;
  final void Function(String message) onSent;

  const _SendMessageSheet({
    required this.senderRole,
    required this.onSent,
  });

  @override
  State<_SendMessageSheet> createState() => _SendMessageSheetState();
}

class _SendMessageSheetState extends State<_SendMessageSheet> {
  final _formKey = GlobalKey<FormState>();
  final _titleCtrl = TextEditingController();
  final _msgCtrl = TextEditingController();

  String _mode = 'INDIVIDUAL'; // 'INDIVIDUAL' (Separated) | 'GROUP' (Group)
  String _notifType = 'ANNOUNCEMENT'; // 'ANNOUNCEMENT' | 'ALERT' | 'URGENT'
  String? _selectedGroupKey;
  String? _selectedShopId;
  String _shopFilterId = 'ALL';
  String _roleFilter = 'ALL';
  final Set<String> _selectedUserIds = {};

  bool _loadingDirectory = false;
  bool _isSubmitting = false;
  List<Map<String, dynamic>> _recipients = [];
  List<Map<String, dynamic>> _shops = [];
  List<Map<String, dynamic>> _groups = [];

  @override
  void initState() {
    super.initState();
    final cached = ApiService().cachedMessageRecipients;
    if (cached != null && cached['success'] == true) {
      _applyDirectory(cached);
      // Silent background refresh to keep directory fresh without blocking UI
      _loadDirectory(silent: true);
    } else {
      _loadDirectory(silent: false);
    }
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _msgCtrl.dispose();
    super.dispose();
  }

  void _applyDirectory(Map<String, dynamic> data) {
    final recs = (data['recipients'] as List? ?? [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final shs = (data['shops'] as List? ?? [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    final grps = (data['groups'] as List? ?? [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();

    _recipients = recs;
    _shops = shs;
    _groups = grps;

    if (_selectedGroupKey == null || !_groups.any((g) => g['key']?.toString() == _selectedGroupKey)) {
      _selectedGroupKey = _groups.isNotEmpty ? _groups.first['key']?.toString() : null;
    }
    if (_selectedShopId == null || !_shops.any((s) => s['id']?.toString() == _selectedShopId)) {
      _selectedShopId = _shops.isNotEmpty ? _shops.first['id']?.toString() : null;
    }
  }

  Future<void> _loadDirectory({required bool silent}) async {
    if (!silent && mounted) {
      setState(() => _loadingDirectory = true);
    }
    final data = await ApiService().getMessageRecipients(forceRefresh: silent);
    if (!mounted) return;
    setState(() {
      _applyDirectory(data);
      _loadingDirectory = false;
    });
  }

  String get _scopeSubtitle {
    switch (widget.senderRole) {
      case 'EMPLOYEE':
      case 'MARKETING_EXECUTIVE':
        return 'Message your assigned Supervisor & Manager (Separated or Group)';
      case 'SUPERVISOR':
        return 'Message your Employees, Shop Team & Manager (Separated or Group)';
      case 'MANAGER':
        return 'Message Supervisors, Shop Employees & HR (Separated or Group)';
      case 'HR':
        return 'Message Managers & Admin (Separated or Group)';
      default:
        return 'Broadcast or send direct messages across your workforce';
    }
  }

  List<String> get _availableRoleFilters {
    final roles = <String>{};
    for (final r in _recipients) {
      final role = (r['role'] ?? '').toString().toUpperCase();
      if (role.isNotEmpty) roles.add(role);
    }
    if (roles.length <= 1) return [];
    const order = ['SUPER_ADMIN', 'ADMIN', 'HR', 'MANAGER', 'SUPERVISOR', 'EMPLOYEE'];
    final sorted = order.where(roles.contains).toList();
    return ['ALL', ...sorted];
  }

  List<Map<String, dynamic>> get _filteredRecipients {
    return _recipients.where((r) {
      final role = (r['role'] ?? '').toString().toUpperCase();
      if (_roleFilter != 'ALL' && role != _roleFilter) return false;
      if (_shopFilterId != 'ALL') {
        final shopIds = (r['shopIds'] as List? ?? []).map((e) => e.toString()).toList();
        if (!shopIds.contains(_shopFilterId)) return false;
      }
      return true;
    }).toList();
  }

  Color _roleColor(String role) {
    switch (role) {
      case 'SUPER_ADMIN':
      case 'ADMIN':
        return const Color(0xFF7C3AED);
      case 'HR':
        return const Color(0xFF0284C7);
      case 'MANAGER':
        return const Color(0xFFD97706);
      case 'SUPERVISOR':
        return const Color(0xFF2563EB);
      default:
        return const Color(0xFF059669);
    }
  }

  String _roleLabel(String role) {
    switch (role) {
      case 'SUPER_ADMIN':
        return 'Super Admin';
      case 'ADMIN':
        return 'Admin';
      case 'HR':
        return 'HR';
      case 'MANAGER':
        return 'Manager';
      case 'SUPERVISOR':
        return 'Supervisor';
      case 'EMPLOYEE':
        return 'Employee';
      default:
        return role;
    }
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;

    if (_mode == 'INDIVIDUAL' && _selectedUserIds.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Please select at least one recipient')),
      );
      return;
    }

    if (_mode == 'GROUP') {
      if (_selectedGroupKey == null || _selectedGroupKey!.isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Please select a recipient group')),
        );
        return;
      }
      if (_selectedGroupKey == 'SHOP' && (_selectedShopId == null || _selectedShopId!.isEmpty)) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Please select a shop')),
        );
        return;
      }
    }

    setState(() => _isSubmitting = true);
    final res = await ApiService().sendNotification(
      title: _titleCtrl.text.trim(),
      message: _msgCtrl.text.trim(),
      target: _mode,
      groupType: _mode == 'GROUP' ? _selectedGroupKey : null,
      shopId: _mode == 'GROUP' && _selectedGroupKey == 'SHOP' ? _selectedShopId : null,
      userIds: _mode == 'INDIVIDUAL' ? _selectedUserIds.toList() : null,
      type: _notifType,
    );
    if (!mounted) return;
    setState(() => _isSubmitting = false);

    if (res['success'] == true) {
      Navigator.pop(context);
      widget.onSent(res['message']?.toString() ?? 'Message sent successfully!');
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res['message']?.toString() ?? 'Failed to send message'),
          backgroundColor: Colors.red,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final roleFilters = _availableRoleFilters;
    final filtered = _filteredRecipients;
    final selectedGroup = _groups.cast<Map<String, dynamic>?>().firstWhere(
          (g) => g?['key']?.toString() == _selectedGroupKey,
          orElse: () => null,
        );
    final showShopFilterInIndividual = _shops.isNotEmpty &&
        (widget.senderRole == 'SUPERVISOR' ||
            widget.senderRole == 'MANAGER' ||
            widget.senderRole == 'SUPER_ADMIN' ||
            widget.senderRole == 'ADMIN');

    return Container(
      constraints: BoxConstraints(
        maxHeight: MediaQuery.of(context).size.height * 0.90,
      ),
      padding: EdgeInsets.only(
        left: 20,
        right: 20,
        top: 14,
        bottom: MediaQuery.of(context).viewInsets.bottom + 20,
      ),
      decoration: const BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      child: Form(
        key: _formKey,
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
              const SizedBox(height: 14),
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(8),
                    decoration: BoxDecoration(
                      color: const Color(0xFFEDE9FE),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: const Icon(Icons.send_rounded, color: Color(0xFF7C3AED), size: 20),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Send Message',
                          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900, color: AppTheme.primary),
                        ),
                        Text(
                          _scopeSubtitle,
                          style: const TextStyle(fontSize: 11, color: AppTheme.textSecondary),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close, color: Colors.grey),
                    onPressed: () => Navigator.pop(context),
                  ),
                ],
              ),
              const SizedBox(height: 16),

              // Mode Selector: Separated vs Group
              const Text(
                'SEND MODE',
                style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: AppTheme.textSecondary, letterSpacing: 0.5),
              ),
              const SizedBox(height: 8),
              Container(
                decoration: BoxDecoration(
                  color: const Color(0xFFF1F5F9),
                  borderRadius: BorderRadius.circular(10),
                ),
                padding: const EdgeInsets.all(3),
                child: Row(
                  children: [
                    _modeTab('INDIVIDUAL', 'Separated (Direct)', Icons.person_outline_rounded),
                    _modeTab('GROUP', 'Group Message', Icons.groups_outlined),
                  ],
                ),
              ),
              const SizedBox(height: 14),

              if (_loadingDirectory)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 16),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)),
                      SizedBox(width: 10),
                      Text('Loading recipients...', style: TextStyle(fontSize: 12, color: AppTheme.textSecondary)),
                    ],
                  ),
                )
              else if (_mode == 'INDIVIDUAL') ...[
                // Optional Role Filter Chips
                if (roleFilters.isNotEmpty) ...[
                  SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(
                      children: roleFilters.map((rf) {
                        final selected = _roleFilter == rf;
                        return Padding(
                          padding: const EdgeInsets.only(right: 6),
                          child: ChoiceChip(
                            label: Text(
                              rf == 'ALL' ? 'All (${_recipients.length})' : _roleLabel(rf),
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: selected ? Colors.white : AppTheme.textPrimary,
                              ),
                            ),
                            selected: selected,
                            selectedColor: AppTheme.primary,
                            backgroundColor: const Color(0xFFF1F5F9),
                            visualDensity: VisualDensity.compact,
                            onSelected: (_) => setState(() => _roleFilter = rf),
                          ),
                        );
                      }).toList(),
                    ),
                  ),
                  const SizedBox(height: 10),
                ],

                // Optional Shop Filter (for Supervisor / Manager / Admin to pick shop-based employees)
                if (showShopFilterInIndividual) ...[
                  DropdownButtonFormField<String>(
                    value: _shopFilterId,
                    isExpanded: true,
                    decoration: InputDecoration(
                      labelText: 'Filter by Shop (Optional)',
                      prefixIcon: const Icon(Icons.storefront_outlined, size: 19),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                    ),
                    items: [
                      const DropdownMenuItem(
                        value: 'ALL',
                        child: Text('All Authorized Recipients', style: TextStyle(fontSize: 12.5)),
                      ),
                      ..._shops.map(
                        (sh) => DropdownMenuItem(
                          value: sh['id']?.toString(),
                          child: Text(
                            sh['name']?.toString() ?? 'Shop',
                            style: const TextStyle(fontSize: 12.5),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ),
                    ],
                    onChanged: (v) => setState(() => _shopFilterId = v ?? 'ALL'),
                  ),
                  const SizedBox(height: 10),
                ],

                // Recipient Checklist
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Text(
                      'SELECT RECIPIENT${_selectedUserIds.isNotEmpty ? ' (${_selectedUserIds.length} selected)' : ''}',
                      style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: AppTheme.textSecondary),
                    ),
                    if (filtered.isNotEmpty)
                      GestureDetector(
                        onTap: () {
                          setState(() {
                            final allSelected = filtered.every((r) => _selectedUserIds.contains(r['userId']?.toString()));
                            if (allSelected) {
                              for (final r in filtered) {
                                _selectedUserIds.remove(r['userId']?.toString());
                              }
                            } else {
                              for (final r in filtered) {
                                final id = r['userId']?.toString();
                                if (id != null && id.isNotEmpty) _selectedUserIds.add(id);
                              }
                            }
                          });
                        },
                        child: Text(
                          filtered.every((r) => _selectedUserIds.contains(r['userId']?.toString()))
                              ? 'Clear'
                              : 'Select All',
                          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: AppTheme.primary),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 6),
                Container(
                  constraints: const BoxConstraints(maxHeight: 180),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: filtered.isEmpty
                      ? const Padding(
                          padding: EdgeInsets.all(16),
                          child: Center(
                            child: Text(
                              'No recipients available for this filter',
                              style: TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                            ),
                          ),
                        )
                      : ListView.separated(
                          shrinkWrap: true,
                          padding: const EdgeInsets.symmetric(vertical: 4),
                          itemCount: filtered.length,
                          separatorBuilder: (_, __) => const Divider(height: 1, indent: 12, endIndent: 12),
                          itemBuilder: (_, idx) {
                            final r = filtered[idx];
                            final uId = r['userId']?.toString() ?? '';
                            final role = (r['role'] ?? '').toString().toUpperCase();
                            final color = _roleColor(role);
                            final isSelected = _selectedUserIds.contains(uId);

                            return InkWell(
                              onTap: () {
                                setState(() {
                                  if (isSelected) {
                                    _selectedUserIds.remove(uId);
                                  } else {
                                    _selectedUserIds.add(uId);
                                  }
                                });
                              },
                              child: Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                                child: Row(
                                  children: [
                                    Icon(
                                      isSelected ? Icons.check_box_rounded : Icons.check_box_outline_blank_rounded,
                                      size: 20,
                                      color: isSelected ? AppTheme.primary : Colors.grey.shade400,
                                    ),
                                    const SizedBox(width: 10),
                                    Expanded(
                                      child: Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          Text(
                                            r['name']?.toString() ?? 'User',
                                            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppTheme.textPrimary),
                                            overflow: TextOverflow.ellipsis,
                                          ),
                                          Text(
                                            r['subtitle']?.toString() ?? '',
                                            style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
                                            overflow: TextOverflow.ellipsis,
                                          ),
                                        ],
                                      ),
                                    ),
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2.5),
                                      decoration: BoxDecoration(
                                        color: color.withOpacity(0.1),
                                        borderRadius: BorderRadius.circular(6),
                                      ),
                                      child: Text(
                                        _roleLabel(role),
                                        style: TextStyle(fontSize: 10, fontWeight: FontWeight.w800, color: color),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
                ),
                const SizedBox(height: 14),
              ] else ...[
                // GROUP MODE
                DropdownButtonFormField<String>(
                  value: _groups.any((g) => g['key']?.toString() == _selectedGroupKey)
                      ? _selectedGroupKey
                      : (_groups.isNotEmpty ? _groups.first['key']?.toString() : null),
                  isExpanded: true,
                  decoration: InputDecoration(
                    labelText: 'Select Group *',
                    prefixIcon: const Icon(Icons.group_outlined, size: 20),
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                  ),
                  items: _groups.map<DropdownMenuItem<String>>((g) {
                    return DropdownMenuItem<String>(
                      value: g['key']?.toString(),
                      child: Text(
                        g['label']?.toString() ?? 'Group',
                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                        overflow: TextOverflow.ellipsis,
                      ),
                    );
                  }).toList(),
                  onChanged: (v) => setState(() => _selectedGroupKey = v),
                ),
                if (selectedGroup != null && (selectedGroup['description']?.toString().isNotEmpty ?? false)) ...[
                  const SizedBox(height: 6),
                  Text(
                    selectedGroup['description'].toString(),
                    style: const TextStyle(fontSize: 11, color: AppTheme.textSecondary),
                  ),
                ],
                if (_selectedGroupKey == 'SHOP') ...[
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    value: _shops.any((sh) => sh['id']?.toString() == _selectedShopId)
                        ? _selectedShopId
                        : (_shops.isNotEmpty ? _shops.first['id']?.toString() : null),
                    isExpanded: true,
                    decoration: InputDecoration(
                      labelText: 'Select Shop Branch *',
                      prefixIcon: const Icon(Icons.storefront_outlined, size: 20),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                    ),
                    items: _shops.isEmpty
                        ? const [
                            DropdownMenuItem(value: null, child: Text('No shops assigned', style: TextStyle(fontSize: 12))),
                          ]
                        : _shops.map<DropdownMenuItem<String>>((sh) {
                            return DropdownMenuItem<String>(
                              value: sh['id']?.toString(),
                              child: Text(
                                sh['name']?.toString() ?? 'Shop',
                                style: const TextStyle(fontSize: 13),
                                overflow: TextOverflow.ellipsis,
                              ),
                            );
                          }).toList(),
                    onChanged: (v) => setState(() => _selectedShopId = v),
                  ),
                ],
                const SizedBox(height: 14),
              ],

              // Title
              TextFormField(
                controller: _titleCtrl,
                decoration: InputDecoration(
                  labelText: 'Message Title *',
                  hintText: 'e.g. Shift Update, Urgent Notice, Follow-up',
                  prefixIcon: const Icon(Icons.title_rounded, size: 20),
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
                ),
                validator: (val) => (val == null || val.trim().isEmpty) ? 'Please enter message title' : null,
              ),
              const SizedBox(height: 12),

              // Message Body
              TextFormField(
                controller: _msgCtrl,
                maxLines: 3,
                decoration: InputDecoration(
                  labelText: 'Message Body *',
                  hintText: 'Type your message...',
                  alignLabelWithHint: true,
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
                ),
                validator: (val) => (val == null || val.trim().isEmpty) ? 'Please enter message body' : null,
              ),
              const SizedBox(height: 12),

              // Priority / Type
              const Text(
                'MESSAGE TYPE',
                style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: AppTheme.textSecondary, letterSpacing: 0.5),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  _typeChip('ANNOUNCEMENT', 'General', const Color(0xFF7C3AED)),
                  const SizedBox(width: 8),
                  _typeChip('ALERT', 'Important', const Color(0xFFEA580C)),
                  const SizedBox(width: 8),
                  _typeChip('URGENT', 'Urgent', const Color(0xFFDC2626)),
                ],
              ),
              const SizedBox(height: 20),

              // Send Button
              SizedBox(
                width: double.infinity,
                height: 48,
                child: ElevatedButton.icon(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppTheme.primary,
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                  icon: _isSubmitting
                      ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2))
                      : const Icon(Icons.send_rounded, size: 18, color: Colors.white),
                  label: Text(
                    _isSubmitting ? 'Sending...' : 'Send Message',
                    style: const TextStyle(fontSize: 15, fontWeight: FontWeight.bold, color: Colors.white),
                  ),
                  onPressed: _isSubmitting ? null : _submit,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _modeTab(String key, String label, IconData icon) {
    final isSelected = _mode == key;
    return Expanded(
      child: GestureDetector(
        onTap: () => setState(() => _mode = key),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 9),
          decoration: BoxDecoration(
            color: isSelected ? Colors.white : Colors.transparent,
            borderRadius: BorderRadius.circular(8),
            boxShadow: isSelected
                ? [BoxShadow(color: Colors.black.withOpacity(0.05), blurRadius: 4, offset: const Offset(0, 1))]
                : null,
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 15, color: isSelected ? AppTheme.primary : AppTheme.textSecondary),
              const SizedBox(width: 6),
              Text(
                label,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: isSelected ? FontWeight.bold : FontWeight.w600,
                  color: isSelected ? AppTheme.primary : AppTheme.textSecondary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _typeChip(String key, String label, Color color) {
    final isSelected = _notifType == key;
    return Expanded(
      child: GestureDetector(
        onTap: () => setState(() => _notifType = key),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 7),
          decoration: BoxDecoration(
            color: isSelected ? color : color.withOpacity(0.08),
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: color.withOpacity(isSelected ? 1.0 : 0.3)),
          ),
          child: Text(
            label,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.bold,
              color: isSelected ? Colors.white : color,
            ),
          ),
        ),
      ),
    );
  }
}
