import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../constants/theme.dart';

/// Branded KVR Best Geo-Pulse loader:
/// Expanding concentric GPS radar ripples, orbiting satellite dots around a gently
/// breathing KVR emblem, and animated wave dots under the message.
class KvrLoadingAnimation extends StatefulWidget {
  final String? message;
  final double size;
  final bool onDarkBackground;

  const KvrLoadingAnimation({
    super.key,
    this.message,
    this.size = 96,
    this.onDarkBackground = false,
  });

  @override
  State<KvrLoadingAnimation> createState() => _KvrLoadingAnimationState();
}

class _KvrLoadingAnimationState extends State<KvrLoadingAnimation>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2000),
    )..repeat();
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final dark = widget.onDarkBackground;
    final primaryColor = dark ? Colors.white : AppTheme.primary;
    final accentColor = AppTheme.accent;
    final canvasSize = widget.size * 1.45;

    return RepaintBoundary(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          SizedBox(
            width: canvasSize,
            height: canvasSize,
            child: AnimatedBuilder(
              animation: _controller,
              builder: (context, _) {
                final t = _controller.value;
                final pulse = 1.0 + 0.05 * math.sin(t * math.pi * 2);

                return Stack(
                  alignment: Alignment.center,
                  children: [
                    // Concentric GPS radar ripples + orbiting dots
                    CustomPaint(
                      size: Size(canvasSize, canvasSize),
                      painter: _GeoPulsePainter(
                        t: t,
                        primary: primaryColor,
                        accent: accentColor,
                        dark: dark,
                      ),
                    ),
                    // Breathing center KVR emblem
                    Transform.scale(
                      scale: pulse,
                      child: Container(
                        width: widget.size * 0.56,
                        height: widget.size * 0.56,
                        padding: EdgeInsets.all(widget.size * 0.085),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          shape: BoxShape.circle,
                          boxShadow: [
                            BoxShadow(
                              color: (dark ? Colors.black : AppTheme.primary).withOpacity(0.18),
                              blurRadius: 16,
                              offset: const Offset(0, 4),
                            ),
                          ],
                        ),
                        child: Image.asset('assets/icon.png', fit: BoxFit.contain),
                      ),
                    ),
                  ],
                );
              },
            ),
          ),
          if (widget.message != null) ...[
            const SizedBox(height: 10),
            Text(
              widget.message!,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                letterSpacing: 0.3,
                color: dark ? Colors.white.withOpacity(0.92) : AppTheme.primary,
              ),
            ),
            const SizedBox(height: 10),
            AnimatedBuilder(
              animation: _controller,
              builder: (context, _) {
                return Row(
                  mainAxisSize: MainAxisSize.min,
                  children: List.generate(3, (i) {
                    final phase = (_controller.value * 2 + i * 0.25) % 1.0;
                    final bounce = math.sin(phase * math.pi);
                    return Container(
                      margin: const EdgeInsets.symmetric(horizontal: 4),
                      child: Transform.translate(
                        offset: Offset(0, -5 * bounce),
                        child: Container(
                          width: 7,
                          height: 7,
                          decoration: BoxDecoration(
                            color: Color.lerp(primaryColor.withOpacity(0.35), accentColor, bounce),
                            shape: BoxShape.circle,
                          ),
                        ),
                      ),
                    );
                  }),
                );
              },
            ),
          ],
        ],
      ),
    );
  }
}

class _GeoPulsePainter extends CustomPainter {
  final double t;
  final Color primary;
  final Color accent;
  final bool dark;

  _GeoPulsePainter({
    required this.t,
    required this.primary,
    required this.accent,
    required this.dark,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = size.center(Offset.zero);
    final maxR = size.width / 2;
    final innerR = maxR * 0.36;

    // 3 expanding sonar/geofence ripples
    for (int i = 0; i < 3; i++) {
      final p = (t + i / 3.0) % 1.0;
      final eased = Curves.easeOut.transform(p);
      final radius = innerR + (maxR - innerR) * eased;
      final opacity = (1.0 - eased) * (dark ? 0.42 : 0.32);

      canvas.drawCircle(
        center,
        radius,
        Paint()
          ..color = accent.withOpacity(opacity.clamp(0.0, 1.0))
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.0 * (1.0 - eased * 0.5),
      );
    }

    // Subtle dashed/thin orbit track
    final orbitR = maxR * 0.68;
    canvas.drawCircle(
      center,
      orbitR,
      Paint()
        ..color = primary.withOpacity(dark ? 0.14 : 0.08)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.2,
    );

    // 3 orbiting glowing dots
    for (int i = 0; i < 3; i++) {
      final angle = -math.pi / 2 + (t * math.pi * 2) + (i * math.pi * 2 / 3);
      final dx = center.dx + orbitR * math.cos(angle);
      final dy = center.dy + orbitR * math.sin(angle);
      final dotColor = i == 0 ? accent : primary;
      final dotR = i == 0 ? 4.5 : 3.2;

      // Soft glow behind dot
      canvas.drawCircle(
        Offset(dx, dy),
        dotR * 2.1,
        Paint()..color = dotColor.withOpacity(0.22),
      );
      canvas.drawCircle(
        Offset(dx, dy),
        dotR,
        Paint()..color = dotColor,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _GeoPulsePainter old) =>
      old.t != t || old.primary != primary || old.accent != accent || old.dark != dark;
}
