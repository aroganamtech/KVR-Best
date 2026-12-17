import 'package:flutter/material.dart';
import '../constants/app_info.dart';
import '../constants/theme.dart';
import '../services/api_service.dart';
import '../services/notification_service.dart';
import '../widgets/kvr_loading_animation.dart';
import 'login_screen.dart';
import 'employee/employee_home_screen.dart';
import 'supervisor/supervisor_home_screen.dart';
import 'manager/manager_home_screen.dart';
import 'hr/hr_home_screen.dart';
import 'marketing/marketing_home_screen.dart';

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> {
  @override
  void initState() {
    super.initState();
    _checkAuth();
  }

  Future<void> _checkAuth() async {
    await ApiService().init();
    await Future.delayed(const Duration(milliseconds: 800));

    if (!mounted) return;

    if (ApiService().isSessionValid && ApiService().currentUser != null) {
      NotificationService().startPolling();
      final user = ApiService().currentUser!;
      final role = user['role'] as String?;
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
      } else {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(builder: (_) => const EmployeeHomeScreen()),
        );
      }
    } else {
      Navigator.of(context).pushReplacement(
        MaterialPageRoute(builder: (_) => const LoginScreen()),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Container(
        decoration: const BoxDecoration(
          gradient: AppTheme.splashGradient,
        ),
        child: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const KvrLoadingAnimation(
                size: 115,
                onDarkBackground: true,
              ),
              const SizedBox(height: 20),
              const Text(
                'KVR BEST',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 28,
                  fontWeight: FontWeight.w900,
                  letterSpacing: -0.5,
                ),
              ),
              const SizedBox(height: 6),
              const Text(
                'THE IFMS COMPANY · WORKFORCE SYSTEM',
                style: TextStyle(
                  color: Color(0xFFBAE6FD),
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 1.0,
                ),
              ),
              const SizedBox(height: 28),
              Text(
                'Syncing Workspace & GPS Engine...',
                style: TextStyle(
                  color: Colors.white.withOpacity(0.75),
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const SizedBox(height: 16),
              Text(
                AppInfo.fullVersion,
                style: TextStyle(
                  color: Colors.white.withOpacity(0.55),
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                  letterSpacing: 0.8,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
