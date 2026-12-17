import 'dart:async';
import 'dart:convert';
import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter_background_service/flutter_background_service.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'connection_manager.dart';

const String kBgSyncChannelId = 'kvr_bg_sync_channel';
const int kBgSyncNotificationId = 8888;
const String kAdminMessagesChannelId = 'admin_messages_channel';

/// Initializes the persistent Android background service that polls for new
/// messages/notifications even when the app is closed or swiped away.
Future<void> initializeBackgroundNotificationService() async {
  final service = FlutterBackgroundService();

  // Create the low-priority silent channel for the persistent sync service
  // and the high-priority channel for incoming messages BEFORE starting the service.
  final localNotif = FlutterLocalNotificationsPlugin();
  final androidImpl = localNotif.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
  if (androidImpl != null) {
    await androidImpl.createNotificationChannel(
      const AndroidNotificationChannel(
        kBgSyncChannelId,
        'KVR Best Message Sync',
        description: 'Keeps KVR Best connected to receive instant messages when the app is closed',
        importance: Importance.low,
        playSound: false,
        enableVibration: false,
        showBadge: false,
      ),
    );
    await androidImpl.createNotificationChannel(
      const AndroidNotificationChannel(
        kAdminMessagesChannelId,
        'Supervisor & Admin Messages',
        description: 'Instant phone notifications for messages and announcements from Admin, HR, and Supervisors',
        importance: Importance.max,
        playSound: true,
        enableVibration: true,
        showBadge: true,
      ),
    );
  }

  await service.configure(
    androidConfiguration: AndroidConfiguration(
      onStart: onBackgroundServiceStart,
      autoStart: true,
      autoStartOnBoot: true,
      isForegroundMode: true,
      notificationChannelId: kBgSyncChannelId,
      initialNotificationTitle: 'KVR Best',
      initialNotificationContent: 'Listening for new messages & notices',
      foregroundServiceNotificationId: kBgSyncNotificationId,
      foregroundServiceTypes: [AndroidForegroundType.dataSync],
    ),
    iosConfiguration: IosConfiguration(
      autoStart: true,
      onForeground: onBackgroundServiceStart,
      onBackground: onIosBackground,
    ),
  );
}

@pragma('vm:entry-point')
Future<bool> onIosBackground(ServiceInstance service) async {
  WidgetsFlutterBinding.ensureInitialized();
  DartPluginRegistrant.ensureInitialized();
  await _pollOnceInBackground(service);
  return true;
}

@pragma('vm:entry-point')
void onBackgroundServiceStart(ServiceInstance service) async {
  DartPluginRegistrant.ensureInitialized();

  service.on('stopService').listen((event) {
    service.stopSelf();
  });

  // Poll immediately on service start, then every 15 seconds even when app is closed
  await _pollOnceInBackground(service);
  Timer.periodic(const Duration(seconds: 15), (_) async {
    await _pollOnceInBackground(service);
  });
}

Future<void> _pollOnceInBackground(ServiceInstance service) async {
  try {
    final prefs = await SharedPreferences.getInstance();
    await prefs.reload();

    final token = prefs.getString('auth_token');
    if (token == null || token.isEmpty) return;

    final customUrl = prefs.getString('conn_custom_url');
    final connMode = prefs.getString('conn_mode') ?? 'auto';
    final baseUrl = (connMode == 'custom' && customUrl != null && customUrl.isNotEmpty)
        ? customUrl
        : (prefs.getString('active_base_url') ?? ConnectionManager.cloudUrl);

    final response = await http
        .get(
          Uri.parse('$baseUrl/notifications'),
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer $token',
          },
        )
        .timeout(const Duration(seconds: 12));

    if (response.statusCode != 200) return;

    final data = jsonDecode(response.body);
    if (data['success'] != true) return;

    final notifs = data['notifications'] as List? ?? [];
    final unreadCount = data['unreadCount'] as int? ?? 0;

    final savedAlerts = prefs.getStringList('alerted_notification_ids') ?? <String>[];
    final alertedSet = savedAlerts.toSet();
    bool changed = false;

    final plugin = FlutterLocalNotificationsPlugin();
    const initSettings = InitializationSettings(
      android: AndroidInitializationSettings('@mipmap/ic_launcher'),
      iOS: DarwinInitializationSettings(),
    );
    await plugin.initialize(settings: initSettings);

    for (final n in notifs) {
      final id = n['id']?.toString() ?? '';
      final isRead = n['isRead'] == true;
      if (!isRead && id.isNotEmpty && !alertedSet.contains(id)) {
        alertedSet.add(id);
        changed = true;

        final rawTitle = n['title']?.toString() ?? 'New Official Message';
        final message = n['message']?.toString() ?? '';
        final type = n['type']?.toString();

        String displayTitle = rawTitle;
        Color iconColor = const Color(0xFF1E3A8A);
        if (type == 'ALERT' || type == 'URGENT') {
          displayTitle = '⚠️ $rawTitle';
          iconColor = const Color(0xFFEA580C);
        } else if (type == 'ANNOUNCEMENT') {
          displayTitle = '📢 $rawTitle';
          iconColor = const Color(0xFF7C3AED);
        } else if (type == 'CHECKIN_APPROVAL') {
          displayTitle = '✅ $rawTitle';
          iconColor = const Color(0xFF059669);
        }

        final androidDetails = AndroidNotificationDetails(
          kAdminMessagesChannelId,
          'Supervisor & Admin Messages',
          channelDescription: 'Instant phone notifications for messages and announcements from Admin, HR, and Supervisors',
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

        final notifIdInt = id.hashCode.abs() % 2000000000;
        await plugin.show(
          id: notifIdInt,
          title: displayTitle,
          body: message,
          notificationDetails: NotificationDetails(
            android: androidDetails,
            iOS: const DarwinNotificationDetails(
              presentAlert: true,
              presentBadge: true,
              presentSound: true,
            ),
          ),
        );
      }
    }

    if (changed) {
      final list = alertedSet.toList();
      if (list.length > 200) {
        list.removeRange(0, list.length - 200);
      }
      await prefs.setStringList('alerted_notification_ids', list);
    }

    // Notify foreground UI (if app is open) so NotificationBell badge & list refresh immediately
    service.invoke('notifications_updated', {'unreadCount': unreadCount});
  } catch (_) {
    // Silent retry on next interval if network temporarily drops
  }
}
