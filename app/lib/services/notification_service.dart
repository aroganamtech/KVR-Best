import 'dart:async';
import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'api_service.dart';

class NotificationService {
  static final NotificationService _instance = NotificationService._internal();
  factory NotificationService() => _instance;
  NotificationService._internal();

  final FlutterLocalNotificationsPlugin _notificationsPlugin = FlutterLocalNotificationsPlugin();
  bool _isInitialized = false;
  bool _isChecking = false;
  Timer? _pollingTimer;
  final Set<String> _alertedNotificationIds = {};
  final ValueNotifier<int> unreadCountNotifier = ValueNotifier<int>(0);

  Future<void> init() async {
    if (_isInitialized) return;

    const androidSettings = AndroidInitializationSettings('@mipmap/ic_launcher');
    const darwinSettings = DarwinInitializationSettings(
      requestAlertPermission: true,
      requestBadgePermission: true,
      requestSoundPermission: true,
    );

    const initSettings = InitializationSettings(
      android: androidSettings,
      iOS: darwinSettings,
      macOS: darwinSettings,
    );

    await _notificationsPlugin.initialize(
      settings: initSettings,
      onDidReceiveNotificationResponse: (NotificationResponse response) {
        // Can be used to navigate to notifications sheet
      },
    );

    // Request permissions and register Android Notification Channels
    final androidImpl = _notificationsPlugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
    if (androidImpl != null) {
      await androidImpl.requestNotificationsPermission();

      const adminChannel = AndroidNotificationChannel(
        'admin_messages_channel',
        'Supervisor & Admin Messages',
        description: 'Instant phone notifications for messages and announcements from Admin and Supervisors',
        importance: Importance.max,
        playSound: true,
        enableVibration: true,
        showBadge: true,
      );

      const attendanceChannel = AndroidNotificationChannel(
        'attendance_channel',
        'Attendance Alerts',
        description: 'Notifications for duty check-in and check-out events',
        importance: Importance.max,
        playSound: true,
        enableVibration: true,
        showBadge: true,
      );

      await androidImpl.createNotificationChannel(adminChannel);
      await androidImpl.createNotificationChannel(attendanceChannel);
    }

    // Load previously alerted notification IDs to avoid duplicate phone rings
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedAlerts = prefs.getStringList('alerted_notification_ids');
      if (savedAlerts != null) {
        _alertedNotificationIds.addAll(savedAlerts);
      }
    } catch (_) {}

    _isInitialized = true;
  }

  /// Start background polling for new messages from Admin or Supervisors
  void startPolling() {
    _pollingTimer?.cancel();
    // Poll every 30 seconds (initial fetch is already triggered by NotificationBell)
    _pollingTimer = Timer.periodic(const Duration(seconds: 30), (_) {
      checkNewMessages();
    });
  }

  void stopPolling() {
    _pollingTimer?.cancel();
    _pollingTimer = null;
  }

  Future<void> checkNewMessages() async {
    if (!ApiService().isLoggedIn || _isChecking) return;
    _isChecking = true;
    try {
      final prefs = await SharedPreferences.getInstance();
      if (!kIsWeb) {
        await prefs.reload();
      }
      final savedAlerts = prefs.getStringList('alerted_notification_ids');
      if (savedAlerts != null) {
        _alertedNotificationIds.addAll(savedAlerts);
      }

      final data = await ApiService().getNotificationData();
      final notifs = data['notifications'] as List? ?? [];
      final unreadCount = data['unreadCount'] as int? ?? 0;
      unreadCountNotifier.value = unreadCount;

      for (final n in notifs) {
        final id = n['id']?.toString() ?? '';
        final isRead = n['isRead'] == true;
        if (!isRead && id.isNotEmpty && !_alertedNotificationIds.contains(id)) {
          _alertedNotificationIds.add(id);
          await _saveAlertedIds();

          final title = n['title']?.toString() ?? 'New Official Message';
          final message = n['message']?.toString() ?? '';
          final type = n['type']?.toString();

          await showAdminMessageNotification(
            notificationId: id,
            title: title,
            message: message,
            type: type,
          );
        }
      }
    } catch (_) {} finally {
      _isChecking = false;
    }
  }

  Future<void> _saveAlertedIds() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      // Keep up to 200 recent alerted IDs
      final list = _alertedNotificationIds.toList();
      if (list.length > 200) {
        list.removeRange(0, list.length - 200);
      }
      await prefs.setStringList('alerted_notification_ids', list);
    } catch (_) {}
  }

  Future<void> showCheckInNotification({
    required String name,
    required String shopName,
    String? time,
  }) async {
    await init();
    final currentTime = time ?? DateFormat('hh:mm a').format(DateTime.now());

    const androidDetails = AndroidNotificationDetails(
      'attendance_channel',
      'Attendance Alerts',
      channelDescription: 'Notifications for duty check-in and check-out events',
      importance: Importance.max,
      priority: Priority.high,
      icon: '@mipmap/ic_launcher',
      color: Color(0xFF1E3A8A),
      playSound: true,
      enableVibration: true,
    );

    final notificationDetails = NotificationDetails(
      android: androidDetails,
      iOS: const DarwinNotificationDetails(
        presentAlert: true,
        presentBadge: true,
        presentSound: true,
      ),
    );

    await _notificationsPlugin.show(
      id: 1001,
      title: '✔ Check-In Recorded',
      body: 'Hi $name, your check-in has been verified at $shopName at $currentTime.',
      notificationDetails: notificationDetails,
    );
  }

  Future<void> showCheckOutNotification({
    required String name,
    required String shopName,
    String? time,
    String? duration,
  }) async {
    await init();
    final currentTime = time ?? DateFormat('hh:mm a').format(DateTime.now());
    final durationText = duration != null ? ' (Work Duration: $duration)' : '';

    const androidDetails = AndroidNotificationDetails(
      'attendance_channel',
      'Attendance Alerts',
      channelDescription: 'Notifications for duty check-in and check-out events',
      importance: Importance.max,
      priority: Priority.high,
      icon: '@mipmap/ic_launcher',
      color: Color(0xFFDC2626),
      playSound: true,
      enableVibration: true,
    );

    final notificationDetails = NotificationDetails(
      android: androidDetails,
      iOS: const DarwinNotificationDetails(
        presentAlert: true,
        presentBadge: true,
        presentSound: true,
      ),
    );

    await _notificationsPlugin.show(
      id: 1002,
      title: '👋 Check-Out Completed',
      body: 'Hi $name, your check-out has been recorded at $shopName at $currentTime$durationText. Great work today!',
      notificationDetails: notificationDetails,
    );
  }

  Future<void> showAdminMessageNotification({
    String? notificationId,
    required String title,
    required String message,
    String? type,
  }) async {
    await init();

    String displayTitle = title;
    Color iconColor = const Color(0xFF1E3A8A);

    if (type == 'ALERT' || type == 'URGENT') {
      displayTitle = '⚠️ $title';
      iconColor = const Color(0xFFEA580C);
    } else if (type == 'ANNOUNCEMENT') {
      displayTitle = '📢 $title';
      iconColor = const Color(0xFF7C3AED);
    } else if (type == 'CHECKIN_APPROVAL') {
      displayTitle = '✅ $title';
      iconColor = const Color(0xFF059669);
    }

    final androidDetails = AndroidNotificationDetails(
      'admin_messages_channel',
      'Supervisor & Admin Messages',
      channelDescription: 'Instant phone notifications for messages and announcements from Admin and Supervisors',
      importance: Importance.max,
      priority: Priority.high,
      icon: '@mipmap/ic_launcher',
      color: iconColor,
      playSound: true,
      enableVibration: true,
      styleInformation: BigTextStyleInformation(
        message,
        contentTitle: displayTitle,
        summaryText: 'KVR BEST Notice',
      ),
    );

    final notificationDetails = NotificationDetails(
      android: androidDetails,
      iOS: const DarwinNotificationDetails(
        presentAlert: true,
        presentBadge: true,
        presentSound: true,
      ),
    );

    final id = (notificationId != null && notificationId.isNotEmpty)
        ? notificationId.hashCode.abs() % 2000000000
        : DateTime.now().microsecondsSinceEpoch % 2000000000;
    await _notificationsPlugin.show(
      id: id,
      title: displayTitle,
      body: message,
      notificationDetails: notificationDetails,
    );
  }
}
