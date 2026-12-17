import 'dart:async';
import 'package:flutter/material.dart';

/// Displays a live ticking elapsed duration (`MM:SS` or `HH:MM:SS`) from [startTime].
/// Rebuilds only itself every second so parent screens stay smooth.
class LivePauseTimerText extends StatefulWidget {
  final DateTime startTime;
  final TextStyle? style;
  final String prefix;

  const LivePauseTimerText({
    super.key,
    required this.startTime,
    this.style,
    this.prefix = '',
  });

  @override
  State<LivePauseTimerText> createState() => _LivePauseTimerTextState();
}

class _LivePauseTimerTextState extends State<LivePauseTimerText> {
  Timer? _timer;
  late Duration _elapsed;

  @override
  void initState() {
    super.initState();
    _elapsed = _computeElapsed();
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) return;
      setState(() {
        _elapsed = _computeElapsed();
      });
    });
  }

  @override
  void didUpdateWidget(covariant LivePauseTimerText oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.startTime != widget.startTime) {
      _elapsed = _computeElapsed();
    }
  }

  Duration _computeElapsed() {
    final diff = DateTime.now().difference(widget.startTime);
    return diff.isNegative ? Duration.zero : diff;
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  static String formatDuration(Duration d) {
    final totalSecs = d.inSeconds < 0 ? 0 : d.inSeconds;
    final h = totalSecs ~/ 3600;
    final m = (totalSecs % 3600) ~/ 60;
    final s = totalSecs % 60;
    final mm = m.toString().padLeft(2, '0');
    final ss = s.toString().padLeft(2, '0');
    if (h > 0) {
      return '${h.toString().padLeft(2, '0')}:$mm:$ss';
    }
    return '$mm:$ss';
  }

  @override
  Widget build(BuildContext context) {
    final baseStyle = widget.style ?? const TextStyle();
    return Text(
      '${widget.prefix}${formatDuration(_elapsed)}',
      style: baseStyle.copyWith(
        fontFeatures: const [FontFeature.tabularFigures()],
      ),
    );
  }
}

/// Floating live timer pill shown cleanly above the raised bottom bar
/// with a smooth entrance spring and subtle pulsing live indicator.
class LivePauseFloatingPill extends StatefulWidget {
  final String pauseType; // 'BREAK' | 'LUNCH'
  final DateTime startTime;
  final VoidCallback onEndTap;

  const LivePauseFloatingPill({
    super.key,
    required this.pauseType,
    required this.startTime,
    required this.onEndTap,
  });

  @override
  State<LivePauseFloatingPill> createState() => _LivePauseFloatingPillState();
}

class _LivePauseFloatingPillState extends State<LivePauseFloatingPill>
    with SingleTickerProviderStateMixin {
  late final AnimationController _pulseCtrl;

  @override
  void initState() {
    super.initState();
    _pulseCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1100),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _pulseCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final upper = widget.pauseType.toUpperCase();
    final isLunch = upper == 'LUNCH';
    final isPause = upper == 'PAUSE' || upper == 'PASS';
    final color = isLunch
        ? const Color(0xFF0284C7)
        : isPause
            ? const Color(0xFF7C3AED)
            : const Color(0xFFD97706);
    final label = isLunch ? 'Lunch' : (isPause ? 'Paused' : 'Break');
    final icon = isLunch
        ? Icons.restaurant_rounded
        : isPause
            ? Icons.pause_circle_filled_rounded
            : Icons.coffee_rounded;

    return TweenAnimationBuilder<double>(
      tween: Tween<double>(begin: 0.0, end: 1.0),
      duration: const Duration(milliseconds: 280),
      curve: Curves.easeOutBack,
      builder: (context, t, child) {
        return Opacity(
          opacity: t.clamp(0.0, 1.0),
          child: Transform.translate(
            offset: Offset(0, (1 - t) * 18),
            child: Transform.scale(
              scale: 0.86 + (0.14 * t),
              child: child,
            ),
          ),
        );
      },
      child: AnimatedBuilder(
        animation: _pulseCtrl,
        builder: (context, child) {
          final glow = 0.24 + (0.18 * _pulseCtrl.value);
          return Container(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(28),
              boxShadow: [
                BoxShadow(
                  color: color.withOpacity(glow),
                  blurRadius: 14 + (4 * _pulseCtrl.value),
                  offset: const Offset(0, 4),
                ),
              ],
            ),
            child: child,
          );
        },
        child: Material(
          elevation: 0,
          borderRadius: BorderRadius.circular(28),
          color: color,
          child: InkWell(
            onTap: widget.onEndTap,
            borderRadius: BorderRadius.circular(28),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(28),
                border: Border.all(color: Colors.white.withOpacity(0.9), width: 1.5),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  AnimatedBuilder(
                    animation: _pulseCtrl,
                    builder: (context, _) => Container(
                      width: 7,
                      height: 7,
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        color: Colors.white.withOpacity(0.45 + 0.55 * _pulseCtrl.value),
                      ),
                    ),
                  ),
                  const SizedBox(width: 7),
                  Icon(icon, color: Colors.white, size: 16),
                  const SizedBox(width: 6),
                  Text(
                    '$label · ',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  LivePauseTimerText(
                    startTime: widget.startTime,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 13.5,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Text(
                      'End',
                      style: TextStyle(
                        color: color,
                        fontSize: 10.5,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
