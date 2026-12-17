import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../constants/theme.dart';
import '../services/api_service.dart';
import '../services/notification_service.dart';

/// Handles the "Later" deferral and daily reminder popup/notification for users
/// still signed in with a temporary password (`mustChangePassword == true`).
class PasswordReminderHelper {
  static bool _dialogOpen = false;

  static String _todayKey() => DateFormat('yyyy-MM-dd').format(DateTime.now());

  static String _prefKey(String userId) => 'pw_reminder_last_shown_$userId';

  /// Records that the user dismissed the password change prompt for today (via "Later"),
  /// so the reminder will trigger again starting tomorrow and every day thereafter until changed.
  static Future<void> markDismissedToday() async {
    final userId = ApiService().currentUser?['id']?.toString();
    if (userId == null || userId.isEmpty) return;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_prefKey(userId), _todayKey());
  }

  /// Checks if the current logged-in user still has `mustChangePassword == true` and has not
  /// yet been reminded today. If so, triggers a daily reminder notification and dialog.
  static Future<void> checkAndShowDailyReminder(BuildContext context) async {
    if (_dialogOpen) return;
    final user = ApiService().currentUser;
    if (user == null || user['mustChangePassword'] != true) return;

    final userId = user['id']?.toString();
    if (userId == null || userId.isEmpty) return;

    final prefs = await SharedPreferences.getInstance();
    final today = _todayKey();
    final lastShown = prefs.getString(_prefKey(userId));
    if (lastShown == today) return;

    // Mark shown for today so it reminds once per day every day until password is updated.
    await prefs.setString(_prefKey(userId), today);

    // Also fire a local notification reminder
    NotificationService().showAdminMessageNotification(
      title: 'Password Change Reminder',
      message: 'You are still using a temporary password. Please update your password for account security.',
      type: 'SECURITY_REMINDER',
    );

    if (!context.mounted) return;
    _dialogOpen = true;
    try {
      await _showDailyReminderDialog(context);
    } finally {
      _dialogOpen = false;
    }
  }

  static Future<void> _showDailyReminderDialog(BuildContext context) async {
    final currentCtrl = TextEditingController();
    final newCtrl = TextEditingController();
    final confirmCtrl = TextEditingController();
    String? error;
    bool busy = false;
    bool showCurrent = false;
    bool showNew = false;
    bool showConfirm = false;

    final changed = await showDialog<bool>(
      context: context,
      barrierDismissible: true,
      builder: (dialogCtx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
          title: const Row(
            children: [
              Icon(Icons.lock_reset_rounded, color: AppTheme.primary, size: 22),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Change Your Password',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                ),
              ),
            ],
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFFBEB),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: const Color(0xFFFCD34D)),
                  ),
                  child: const Text(
                    'Daily Security Reminder: You are still using a temporary password. Please set a new password (8+ characters with letters and numbers).',
                    style: TextStyle(fontSize: 11.5, color: Color(0xFF92400E), fontWeight: FontWeight.w600),
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: currentCtrl,
                  obscureText: !showCurrent,
                  decoration: InputDecoration(
                    labelText: 'Current temporary password',
                    suffixIcon: IconButton(
                      icon: Icon(
                        showCurrent ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                        color: const Color(0xFF94A3B8),
                        size: 20,
                      ),
                      onPressed: () => setD(() => showCurrent = !showCurrent),
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: newCtrl,
                  obscureText: !showNew,
                  decoration: InputDecoration(
                    labelText: 'New password',
                    suffixIcon: IconButton(
                      icon: Icon(
                        showNew ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                        color: const Color(0xFF94A3B8),
                        size: 20,
                      ),
                      onPressed: () => setD(() => showNew = !showNew),
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: confirmCtrl,
                  obscureText: !showConfirm,
                  decoration: InputDecoration(
                    labelText: 'Confirm new password',
                    suffixIcon: IconButton(
                      icon: Icon(
                        showConfirm ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                        color: const Color(0xFF94A3B8),
                        size: 20,
                      ),
                      onPressed: () => setD(() => showConfirm = !showConfirm),
                    ),
                  ),
                ),
                if (error != null) ...[
                  const SizedBox(height: 8),
                  Text(error!, style: const TextStyle(color: Colors.red, fontSize: 12)),
                ],
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: busy ? null : () => Navigator.of(dialogCtx).pop(false),
              child: const Text('Later'),
            ),
            ElevatedButton(
              onPressed: busy
                  ? null
                  : () async {
                      final cp = currentCtrl.text;
                      final np = newCtrl.text;
                      if (cp.isEmpty) {
                        setD(() => error = 'Enter your current temporary password');
                        return;
                      }
                      if (!RegExp(r'^(?=.*[A-Za-z])(?=.*\d).{8,64}$').hasMatch(np)) {
                        setD(() => error = 'Use 8+ characters with letters and numbers');
                        return;
                      }
                      if (np != confirmCtrl.text) {
                        setD(() => error = 'Passwords do not match');
                        return;
                      }
                      setD(() {
                        busy = true;
                        error = null;
                      });
                      final r = await ApiService().changePassword(cp, np);
                      if (r['success'] == true) {
                        if (dialogCtx.mounted) Navigator.of(dialogCtx).pop(true);
                      } else {
                        setD(() {
                          busy = false;
                          error = r['message']?.toString() ?? 'Could not change password';
                        });
                      }
                    },
              child: Text(busy ? 'Saving…' : 'Save password'),
            ),
          ],
        ),
      ),
    );

    if (changed == true && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Password updated successfully!'),
          backgroundColor: AppTheme.success,
        ),
      );
    }
  }
}
