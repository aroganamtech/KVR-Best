import 'dart:async';
import 'package:flutter/material.dart';
import '../constants/app_info.dart';
import '../constants/theme.dart';
import '../services/api_service.dart';
import '../services/connection_manager.dart';
import '../services/notification_service.dart';
import '../widgets/password_reminder_dialog.dart';
import 'employee/employee_home_screen.dart';
import 'supervisor/supervisor_home_screen.dart';
import 'manager/manager_home_screen.dart';
import 'hr/hr_home_screen.dart';
import 'marketing/marketing_home_screen.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _isLoading = false;
  bool _showPassword = false;
  bool _showServerConfig = false;
  String? _errorMessage;

  Future<void> _handleLogin() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    final email = _emailController.text.trim();
    final pass = _passwordController.text;

    if (email.isEmpty || pass.isEmpty) {
      setState(() {
        _isLoading = false;
        _errorMessage = 'Enter your Employee ID and password.';
      });
      return;
    }
    if (email.contains('@') || email.contains(' ')) {
      setState(() {
        _isLoading = false;
        _errorMessage = 'Use your Employee ID only (for example kvrbhr001), not an email address.';
      });
      return;
    }

    final result = await ApiService().login(email, pass);

    setState(() {
      _isLoading = false;
    });

    if (!mounted) return;

    if (result['success'] == true) {
      final user = result['user'];
      final role = user['role'] as String?;

      // Accounts created with temporary credentials are prompted to set a new password,
      // or they can tap "Later" to continue and receive a daily reminder until changed.
      if (user['mustChangePassword'] == true) {
        final changed = await _promptPasswordChange(pass);
        if (!mounted) return;
        if (!changed) {
          await PasswordReminderHelper.markDismissedToday();
        }
      }

      // Fetch and trigger any unread notifications in the background so navigation is instant.
      unawaited(_syncLoginNotifications());
      NotificationService().startPolling();

      if (!mounted) return;

      if (role == 'HR') {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(builder: (_) => const HrHomeScreen()),
        );
      } else if (role == 'MANAGER') {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(builder: (_) => const ManagerHomeScreen()),
        );
      } else if (role == 'SUPERVISOR') {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(builder: (_) => const SupervisorHomeScreen()),
        );
      } else if (role == 'MARKETING_EXECUTIVE') {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(builder: (_) => const MarketingHomeScreen()),
        );
      } else if (role == 'SUPER_ADMIN') {
        setState(() {
          _errorMessage =
              'Super Admin manages operations on the Web Portal (http://localhost:3000). Please sign in as HR Manager, Field Supervisor, or Employee to use the Mobile App.';
        });
        return;
      } else {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(builder: (_) => const EmployeeHomeScreen()),
        );
      }
    } else {
      setState(() {
        _errorMessage = result['message'] ?? 'Login failed';
      });
    }
  }

  Future<void> _syncLoginNotifications() async {
    try {
      final notifData = await ApiService().getNotificationData();
      final notifs = notifData['notifications'] as List? ?? [];
      for (final n in notifs) {
        if (n['isRead'] != true) {
          final title = n['title']?.toString() ?? 'Admin Announcement';
          final body = n['message']?.toString() ?? '';
          final type = n['type']?.toString();
          await NotificationService().showAdminMessageNotification(
            title: title,
            message: body,
            type: type,
          );
        }
      }
    } catch (_) {}
  }

  Future<bool> _promptPasswordChange(String currentPassword) async {
    final newCtrl = TextEditingController();
    final confirmCtrl = TextEditingController();
    String? error;
    bool busy = false;
    bool showNewPassword = false;
    bool showConfirmPassword = false;
    final ok = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (dialogCtx) => StatefulBuilder(
        builder: (ctx, setD) => AlertDialog(
          title: const Text('Set a new password', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'You signed in with a temporary password. Choose a new one (8+ characters, letters and numbers).',
                style: TextStyle(fontSize: 12, color: Colors.grey),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: newCtrl,
                obscureText: !showNewPassword,
                decoration: InputDecoration(
                  labelText: 'New password',
                  suffixIcon: IconButton(
                    tooltip: showNewPassword ? 'Hide password' : 'Show password',
                    icon: Icon(
                      showNewPassword ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                      color: const Color(0xFF94A3B8),
                      size: 20,
                    ),
                    onPressed: () => setD(() => showNewPassword = !showNewPassword),
                  ),
                ),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: confirmCtrl,
                obscureText: !showConfirmPassword,
                decoration: InputDecoration(
                  labelText: 'Confirm new password',
                  suffixIcon: IconButton(
                    tooltip: showConfirmPassword ? 'Hide password' : 'Show password',
                    icon: Icon(
                      showConfirmPassword ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                      color: const Color(0xFF94A3B8),
                      size: 20,
                    ),
                    onPressed: () => setD(() => showConfirmPassword = !showConfirmPassword),
                  ),
                ),
              ),
              if (error != null) ...[
                const SizedBox(height: 8),
                Text(error!, style: const TextStyle(color: Colors.red, fontSize: 12)),
              ],
            ],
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
                      final np = newCtrl.text;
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
                      final r = await ApiService().changePassword(currentPassword, np);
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
    return ok == true;
  }

  Future<void> _pickMode(BuildContext dialogCtx, String mode, {String? url}) async {
    Navigator.of(dialogCtx).pop();
    await ConnectionManager().setMode(mode, url: url);
    if (mounted) setState(() {});
  }

  void _showServerHostDialog() {
    final mgr = ConnectionManager();
    final customCtrl = TextEditingController(text: mgr.customUrl ?? '');
    showDialog(
      context: context,
      builder: (dialogCtx) {
        Widget tile(String title, String sub, String mode) => ListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              leading: Icon(
                mgr.mode == mode ? Icons.radio_button_checked : Icons.radio_button_off,
                size: 18,
                color: AppTheme.primary,
              ),
              title: Text(title, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
              subtitle: Text(sub, style: const TextStyle(fontSize: 10)),
              onTap: () => _pickMode(dialogCtx, mode),
            );
        final c = mgr.info.value;
        return AlertDialog(
          title: const Text('Backend connection', style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold)),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  c.connected ? 'Connected: ${c.label}\n${c.baseUrl}' : 'Not connected',
                  style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold),
                ),
                const SizedBox(height: 10),
                tile('Automatic (recommended)', 'Connects to Render cloud first, then USB/Wi-Fi fallback.', 'auto'),
                const Divider(height: 8),
                tile('Cloud only (Render)', 'https://kvr-best.onrender.com/api - 24/7 online', 'cloud'),
                const Divider(height: 8),
                tile('USB cable only', 'http://127.0.0.1:5000/api - run connect-phone-usb.bat on the PC', 'usb'),
                const Divider(height: 8),
                tile(
                  'Wi-Fi only',
                  mgr.lanUrls.isEmpty ? 'The PC address is learned automatically after one successful connection' : mgr.lanUrls.join('\n'),
                  'wifi',
                ),
                const Divider(height: 8),
                const SizedBox(height: 8),
                TextField(
                  controller: customCtrl,
                  decoration: const InputDecoration(labelText: 'Custom URL', hintText: 'http://<PC_IP>:5000/api'),
                  style: const TextStyle(fontSize: 12),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.of(dialogCtx).pop(), child: const Text('Cancel')),
            TextButton(
              onPressed: () async {
                Navigator.of(dialogCtx).pop();
                await mgr.select(force: true);
                if (mounted) setState(() {});
              },
              child: const Text('Test now'),
            ),
            ElevatedButton(
              onPressed: () {
                final u = customCtrl.text.trim();
                if (u.isEmpty) {
                  Navigator.of(dialogCtx).pop();
                } else {
                  _pickMode(dialogCtx, 'custom', url: u);
                }
              },
              child: const Text('Use custom'),
            ),
          ],
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: LayoutBuilder(
          builder: (context, constraints) {
            return SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 24),
              child: ConstrainedBox(
                constraints: BoxConstraints(
                  minHeight: constraints.maxHeight - 48,
                ),
                child: IntrinsicHeight(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      // Animated Logo
                      const Center(
                        child: _AnimatedKvrLogo(height: 80),
                      ),
                      const SizedBox(height: 10),
                      Center(
                        child: GestureDetector(
                          behavior: HitTestBehavior.opaque,
                          onTap: () {
                            setState(() {
                              _showServerConfig = !_showServerConfig;
                            });
                          },
                          child: const Padding(
                            padding: EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                            child: Text(
                              'Workforce Mobility Portal · KVR BEST IFMS',
                              style: TextStyle(
                                fontSize: 12,
                                color: AppTheme.textSecondary,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ),
                        ),
                      ),
                      if (_showServerConfig) ...[
                        const SizedBox(height: 14),
                        // Server Host Selector
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          decoration: BoxDecoration(
                            color: const Color(0xFFF1F5F9),
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: const Color(0xFFE2E8F0)),
                          ),
                          child: Row(
                            children: [
                              const Icon(Icons.dns_rounded, size: 16, color: AppTheme.primary),
                              const SizedBox(width: 8),
                              Expanded(
                                child: ValueListenableBuilder<ConnInfo>(
                                  valueListenable: ConnectionManager().info,
                                  builder: (context, c, _) => Row(
                                    children: [
                                      Icon(
                                        Icons.circle,
                                        size: 9,
                                        color: c.connected ? Colors.green : (c.searching ? Colors.orange : Colors.red),
                                      ),
                                      const SizedBox(width: 6),
                                      Expanded(
                                        child: Text(
                                          c.connected ? '${c.label} · ${c.baseUrl!.replaceAll("/api", "")}' : c.label,
                                          style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: AppTheme.textSecondary),
                                          overflow: TextOverflow.ellipsis,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                              TextButton(
                                style: TextButton.styleFrom(
                                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                  minimumSize: Size.zero,
                                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                ),
                                onPressed: _showServerHostDialog,
                                child: const Text('Change', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: AppTheme.primary)),
                              ),
                            ],
                          ),
                        ),
                      ],
                      const SizedBox(height: 20),

                      if (_errorMessage != null) ...[
                        Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: const Color(0xFFFEF2F2),
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: const Color(0xFFFCA5A5)),
                          ),
                          child: Text(
                            _errorMessage!,
                            style: const TextStyle(color: Color(0xFFB91C1C), fontSize: 12),
                          ),
                        ),
                        const SizedBox(height: 16),
                      ],

                      // Employee ID Input (uses username login function)
                      const Text(
                        'EMPLOYEE ID',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          letterSpacing: 0.8,
                          color: AppTheme.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 6),
                      TextField(
                        controller: _emailController,
                        keyboardType: TextInputType.text,
                        autocorrect: false,
                        enableSuggestions: false,
                        textCapitalization: TextCapitalization.none,
                        style: const TextStyle(fontSize: 14),
                        decoration: InputDecoration(
                          prefixIcon: const Icon(Icons.person_outline, color: Color(0xFF94A3B8), size: 20),
                          hintText: 'Employee ID (e.g. kvrbxxx)',
                        ),
                      ),
                      const SizedBox(height: 18),

                      // Password Input
                      const Text(
                        'PASSWORD',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                          letterSpacing: 0.8,
                          color: AppTheme.textSecondary,
                        ),
                      ),
                      const SizedBox(height: 6),
                      TextField(
                        controller: _passwordController,
                        obscureText: !_showPassword,
                        style: const TextStyle(fontSize: 14),
                        onSubmitted: (_) => _isLoading ? null : _handleLogin(),
                        decoration: InputDecoration(
                          prefixIcon: const Icon(Icons.lock_outline, color: Color(0xFF94A3B8), size: 20),
                          suffixIcon: IconButton(
                            tooltip: _showPassword ? 'Hide password' : 'Show password',
                            icon: Icon(
                              _showPassword ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                              color: const Color(0xFF94A3B8),
                              size: 20,
                            ),
                            onPressed: () => setState(() => _showPassword = !_showPassword),
                          ),
                          hintText: '••••••••',
                        ),
                      ),
                      const SizedBox(height: 28),

                      // Sign In Button
                      ElevatedButton(
                        onPressed: _isLoading ? null : _handleLogin,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppTheme.primary,
                          padding: const EdgeInsets.symmetric(vertical: 16),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                        ),
                        child: _isLoading
                          ? const SizedBox(
                              height: 20,
                              width: 20,
                              child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                            )
                          : const Text(
                              'Sign In to Workspace',
                              style: TextStyle(fontSize: 15, fontWeight: FontWeight.bold),
                            ),
                      ),
                      const SizedBox(height: 24),

                      const Center(
                        child: Text(
                          'GPS Geofence Protected Platform',
                          style: TextStyle(
                            fontSize: 11,
                            color: Color(0xFF94A3B8),
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ),
                      const SizedBox(height: 6),
                      const Center(
                        child: Text(
                          AppInfo.versionLabel,
                          style: TextStyle(
                            fontSize: 11,
                            color: Color(0xFF94A3B8),
                            fontWeight: FontWeight.w600,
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
      ),
    );
  }
}

class _AnimatedKvrLogo extends StatefulWidget {
  final double height;
  const _AnimatedKvrLogo({required this.height});

  @override
  State<_AnimatedKvrLogo> createState() => _AnimatedKvrLogoState();
}

class _AnimatedKvrLogoState extends State<_AnimatedKvrLogo> with TickerProviderStateMixin {
  late final AnimationController _entranceCtrl;
  late final AnimationController _floatCtrl;
  late final Animation<double> _fadeAnim;
  late final Animation<double> _scaleAnim;
  late final Animation<Offset> _slideAnim;
  late final Animation<double> _floatAnim;
  late final Animation<double> _breatheAnim;

  @override
  void initState() {
    super.initState();
    _entranceCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 800),
    );
    _fadeAnim = CurvedAnimation(parent: _entranceCtrl, curve: Curves.easeOut);
    _scaleAnim = Tween<double>(begin: 0.82, end: 1.0).animate(
      CurvedAnimation(parent: _entranceCtrl, curve: Curves.easeOutBack),
    );
    _slideAnim = Tween<Offset>(begin: const Offset(0, -0.18), end: Offset.zero).animate(
      CurvedAnimation(parent: _entranceCtrl, curve: Curves.easeOutCubic),
    );

    _floatCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2400),
    )..repeat(reverse: true);
    _floatAnim = Tween<double>(begin: -3.5, end: 3.5).animate(
      CurvedAnimation(parent: _floatCtrl, curve: Curves.easeInOut),
    );
    _breatheAnim = Tween<double>(begin: 1.0, end: 1.028).animate(
      CurvedAnimation(parent: _floatCtrl, curve: Curves.easeInOut),
    );

    _entranceCtrl.forward();
  }

  @override
  void dispose() {
    _entranceCtrl.dispose();
    _floatCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: _fadeAnim,
      child: SlideTransition(
        position: _slideAnim,
        child: ScaleTransition(
          scale: _scaleAnim,
          child: AnimatedBuilder(
            animation: _floatCtrl,
            builder: (context, child) {
              return Transform.translate(
                offset: Offset(0, _floatAnim.value),
                child: Transform.scale(
                  scale: _breatheAnim.value,
                  child: child,
                ),
              );
            },
            child: Image.asset(
              'assets/logo.png',
              height: widget.height,
              fit: BoxFit.contain,
            ),
          ),
        ),
      ),
    );
  }
}
