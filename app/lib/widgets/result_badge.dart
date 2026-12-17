import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../constants/theme.dart';

/// Animated status badge for result dialogs (check-in / check-out accepted or rejected).
/// Success: a ring draws itself, a tick is drawn inside it, and a ripple radiates outwards.
/// Failure: the badge pops in, a cross is drawn, then it gives a short horizontal shake.
class ResultBadge extends StatefulWidget {
  final bool isSuccess;
  final double size;

  const ResultBadge({super.key, required this.isSuccess, this.size = 84});

  @override
  State<ResultBadge> createState() => _ResultBadgeState();
}

class _ResultBadgeState extends State<ResultBadge> with SingleTickerProviderStateMixin {
  late final AnimationController _c;

  @override
  void initState() {
    super.initState();
    _c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1100))..forward();
  }

  @override
  void dispose() {
    _c.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final color = widget.isSuccess ? AppTheme.success : AppTheme.error;
    return SizedBox(
      width: widget.size,
      height: widget.size,
      child: AnimatedBuilder(
        animation: _c,
        builder: (context, _) {
          final shake = widget.isSuccess
              ? 0.0
              : math.sin(((_c.value - 0.6).clamp(0.0, 0.4)) / 0.4 * math.pi * 4) * 5 * (1 - ((_c.value - 0.6) / 0.4).clamp(0.0, 1.0));
          return Transform.translate(
            offset: Offset(shake, 0),
            child: CustomPaint(
              painter: _BadgePainter(t: _c.value, color: color, success: widget.isSuccess),
            ),
          );
        },
      ),
    );
  }
}

class _BadgePainter extends CustomPainter {
  final double t;
  final Color color;
  final bool success;

  _BadgePainter({required this.t, required this.color, required this.success});

  double _seg(double a, double b, [Curve curve = Curves.easeOut]) =>
      curve.transform(((t - a) / (b - a)).clamp(0.0, 1.0));

  @override
  void paint(Canvas canvas, Size size) {
    final c = size.center(Offset.zero);
    final r = size.width * 0.34;

    // ripple radiating once
    final rip = _seg(0.35, 1.0);
    if (rip > 0 && rip < 1) {
      canvas.drawCircle(
        c,
        r + (size.width * 0.5 - r) * rip,
        Paint()
          ..color = color.withOpacity(0.28 * (1 - rip))
          ..style = PaintingStyle.stroke
          ..strokeWidth = 3,
      );
    }

    // soft filled disc pops in
    final pop = _seg(0.0, 0.35, Curves.easeOutBack);
    canvas.drawCircle(c, r * pop, Paint()..color = color.withOpacity(0.14));

    // ring draws around the disc
    final ring = _seg(0.05, 0.55, Curves.easeInOut);
    canvas.drawArc(
      Rect.fromCircle(center: c, radius: r),
      -math.pi / 2,
      math.pi * 2 * ring,
      false,
      Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeCap = StrokeCap.round
        ..strokeWidth = 3.5,
    );

    // tick or cross is drawn
    final mark = _seg(0.5, 0.9, Curves.easeOut);
    final p = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..strokeWidth = 4.5;

    final path = Path();
    if (success) {
      path
        ..moveTo(c.dx - r * 0.38, c.dy + r * 0.02)
        ..lineTo(c.dx - r * 0.08, c.dy + r * 0.32)
        ..lineTo(c.dx + r * 0.42, c.dy - r * 0.28);
    } else {
      path
        ..moveTo(c.dx - r * 0.3, c.dy - r * 0.3)
        ..lineTo(c.dx + r * 0.3, c.dy + r * 0.3)
        ..moveTo(c.dx + r * 0.3, c.dy - r * 0.3)
        ..lineTo(c.dx - r * 0.3, c.dy + r * 0.3);
    }
    for (final m in path.computeMetrics()) {
      // success is one stroke; the cross has two, each drawn in parallel
      canvas.drawPath(m.extractPath(0, m.length * mark), p);
    }
  }

  @override
  bool shouldRepaint(covariant _BadgePainter old) => old.t != t || old.color != color || old.success != success;
}
