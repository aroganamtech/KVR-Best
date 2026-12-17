import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../constants/theme.dart';

class ShopTimeWindow {
  final String day;
  final String status; // UNASSIGNED | CLOSED | TOO_EARLY | ON_TIME | LATE | ENDED
  final String label;
  final String openLabel;
  final String closeLabel;
  final String checkInOpenLabel;
  final bool canCheckIn;
  final bool canCheckOut;
  final bool isLate;
  final int lateByMinutes;
  final String statusNote;

  const ShopTimeWindow({
    required this.day,
    required this.status,
    required this.label,
    required this.openLabel,
    required this.closeLabel,
    required this.checkInOpenLabel,
    required this.canCheckIn,
    required this.canCheckOut,
    required this.isLate,
    required this.lateByMinutes,
    required this.statusNote,
  });
}

class ShopTimeHelper {
  static const List<String> _weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  static int? parseTimeToMinutes(dynamic raw) {
    final s = (raw ?? '').toString().trim();
    if (s.isEmpty) return null;
    final parts = s.split(':');
    if (parts.length < 2) return null;
    final h = int.tryParse(parts[0]);
    final m = int.tryParse(parts[1].replaceAll(RegExp(r'[^0-9]'), ''));
    if (h == null || m == null) return null;
    return h * 60 + m;
  }

  static String formatMinutes12h(int totalMinutes) {
    final norm = ((totalMinutes % 1440) + 1440) % 1440;
    final h = norm ~/ 60;
    final m = norm % 60;
    final period = h >= 12 ? 'PM' : 'AM';
    final hour12 = h % 12 == 0 ? 12 : h % 12;
    return '$hour12:${m.toString().padLeft(2, '0')} $period';
  }

  static String formatClockTime(dynamic raw) {
    final s = (raw ?? '').toString().trim();
    if (s.isEmpty) return '--:--';
    final upper = s.toUpperCase();
    if (upper.contains('AM') || upper.contains('PM')) return s;
    final mins = parseTimeToMinutes(s);
    if (mins == null) return s;
    return formatMinutes12h(mins);
  }

  static String formatIsoTime(dynamic iso) {
    if (iso == null) return '-';
    try {
      final dt = DateTime.parse(iso.toString()).toLocal();
      return DateFormat('h:mm a').format(dt);
    } catch (_) {
      return '-';
    }
  }

  static String formatDuration(int minutes) {
    if (minutes < 60) return '${minutes}m';
    final h = minutes ~/ 60;
    final m = minutes % 60;
    return m == 0 ? '${h}h' : '${h}h ${m}m';
  }

  static ShopTimeWindow resolve(Map<String, dynamic>? shop) {
    final now = DateTime.now();
    final todayKey = _weekDays[now.weekday - 1];
    final nowMin = now.hour * 60 + now.minute;

    if (shop == null) {
      return ShopTimeWindow(
        day: todayKey,
        status: 'UNASSIGNED',
        label: 'Shop Time Not Assigned',
        openLabel: '--:--',
        closeLabel: '--:--',
        checkInOpenLabel: '--:--',
        canCheckIn: true,
        canCheckOut: true,
        isLate: false,
        lateByMinutes: 0,
        statusNote: 'No shop hours configured',
      );
    }

    final workingDaysRaw = shop['workingDays'];
    if (workingDaysRaw is List && workingDaysRaw.isNotEmpty) {
      final workingDays = workingDaysRaw.map((d) => d.toString()).toList();
      if (!workingDays.contains(todayKey)) {
        return ShopTimeWindow(
          day: todayKey,
          status: 'CLOSED',
          label: 'Shop Closed Today ($todayKey)',
          openLabel: 'Closed',
          closeLabel: 'Closed',
          checkInOpenLabel: 'Closed',
          canCheckIn: false,
          canCheckOut: false,
          isLate: false,
          lateByMinutes: 0,
          statusNote: 'Shop is closed today ($todayKey). Check-in & check-out unavailable.',
        );
      }
    }

    String? openRaw;
    String? closeRaw;
    final dayTimings = shop['dayTimings'];
    if (dayTimings is Map && dayTimings[todayKey] is Map) {
      final todayTiming = dayTimings[todayKey] as Map;
      openRaw = todayTiming['openingTime']?.toString();
      closeRaw = todayTiming['closingTime']?.toString();
    }
    openRaw = (openRaw != null && openRaw.trim().isNotEmpty)
        ? openRaw
        : shop['openingTime']?.toString();
    closeRaw = (closeRaw != null && closeRaw.trim().isNotEmpty)
        ? closeRaw
        : shop['closingTime']?.toString();

    final openMin = parseTimeToMinutes(openRaw ?? '09:00') ?? 540;
    final closeMin = parseTimeToMinutes(closeRaw ?? '18:00') ?? 1080;
    final checkInOpenMin = (openMin - 30).clamp(0, 1439);

    final openLabel = formatMinutes12h(openMin);
    final closeLabel = formatMinutes12h(closeMin);
    final checkInOpenLabel = formatMinutes12h(checkInOpenMin);
    final rangeLabel = '$openLabel – $closeLabel';

    if (nowMin < checkInOpenMin) {
      return ShopTimeWindow(
        day: todayKey,
        status: 'TOO_EARLY',
        label: rangeLabel,
        openLabel: openLabel,
        closeLabel: closeLabel,
        checkInOpenLabel: checkInOpenLabel,
        canCheckIn: false,
        canCheckOut: false,
        isLate: false,
        lateByMinutes: 0,
        statusNote: 'Check-in opens at $checkInOpenLabel (30 mins before $openLabel)',
      );
    }

    if (nowMin > closeMin) {
      return ShopTimeWindow(
        day: todayKey,
        status: 'ENDED',
        label: rangeLabel,
        openLabel: openLabel,
        closeLabel: closeLabel,
        checkInOpenLabel: checkInOpenLabel,
        canCheckIn: false,
        canCheckOut: false,
        isLate: false,
        lateByMinutes: 0,
        statusNote: 'Shop hours ($rangeLabel) have ended for today',
      );
    }

    if (nowMin > openMin) {
      final lateBy = nowMin - openMin;
      return ShopTimeWindow(
        day: todayKey,
        status: 'LATE',
        label: rangeLabel,
        openLabel: openLabel,
        closeLabel: closeLabel,
        checkInOpenLabel: checkInOpenLabel,
        canCheckIn: true,
        canCheckOut: true,
        isLate: true,
        lateByMinutes: lateBy,
        statusNote: 'Late arrival window (after $openLabel)',
      );
    }

    return ShopTimeWindow(
      day: todayKey,
      status: 'ON_TIME',
      label: rangeLabel,
      openLabel: openLabel,
      closeLabel: closeLabel,
      checkInOpenLabel: checkInOpenLabel,
      canCheckIn: true,
      canCheckOut: true,
      isLate: false,
      lateByMinutes: 0,
      statusNote: 'On-Time Check-In Window ($checkInOpenLabel – $openLabel)',
    );
  }
}

/// Clean unified Check-In & Check-Out schedule card shown on Employee & Supervisor pages.
class ShopCheckInOutTimeCard extends StatelessWidget {
  final ShopTimeWindow window;

  const ShopCheckInOutTimeCard({super.key, required this.window});

  @override
  Widget build(BuildContext context) {
    if (window.status == 'UNASSIGNED') {
      return const SizedBox.shrink();
    }

    final isClosed = window.status == 'CLOSED';
    final isBlocked = isClosed || window.status == 'ENDED' || window.status == 'TOO_EARLY';
    final isLate = window.status == 'LATE';

    final String badgeText = isClosed
        ? 'Closed'
        : window.status == 'ENDED'
            ? 'Ended'
            : window.status == 'TOO_EARLY'
                ? 'Opens ${window.checkInOpenLabel}'
                : isLate
                    ? 'Late Arrival'
                    : 'On Time';

    final Color badgeBg = isBlocked
        ? const Color(0xFFFEF2F2)
        : isLate
            ? const Color(0xFFFEF3C7)
            : const Color(0xFFECFDF5);
    final Color badgeTextColor = isBlocked
        ? AppTheme.error
        : isLate
            ? const Color(0xFFB45309)
            : const Color(0xFF047857);

    return Container(
      width: double.infinity,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withOpacity(0.04),
            blurRadius: 10,
            offset: const Offset(0, 3),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Unified Header Strip
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 10, 12, 8),
            child: Row(
              children: [
                const Icon(Icons.schedule_rounded, size: 15, color: AppTheme.primary),
                const SizedBox(width: 6),
                Expanded(
                  child: Text(
                    'Shop Hours · ${window.day}',
                    style: const TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w800,
                      color: Color(0xFF334155),
                    ),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: badgeBg,
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: 6,
                        height: 6,
                        decoration: BoxDecoration(
                          color: badgeTextColor,
                          shape: BoxShape.circle,
                        ),
                      ),
                      const SizedBox(width: 5),
                      Text(
                        badgeText,
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w800,
                          color: badgeTextColor,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),

          const Divider(height: 1, color: Color(0xFFF1F5F9)),

          if (isClosed)
            Padding(
              padding: const EdgeInsets.all(12),
              child: Row(
                children: [
                  const Icon(Icons.store_mall_directory_outlined, size: 16, color: AppTheme.error),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      window.statusNote,
                      style: const TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: AppTheme.error),
                    ),
                  ),
                ],
              ),
            )
          else
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              child: IntrinsicHeight(
                child: Row(
                  children: [
                    // Left: Check-In
                    Expanded(
                      child: Row(
                        children: [
                          Container(
                            width: 30,
                            height: 30,
                            decoration: BoxDecoration(
                              color: const Color(0xFFEFF6FF),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: const Icon(Icons.login_rounded, size: 15, color: AppTheme.primary),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                const Text(
                                  'CHECK-IN',
                                  style: TextStyle(
                                    fontSize: 9,
                                    fontWeight: FontWeight.w800,
                                    color: Color(0xFF64748B),
                                    letterSpacing: 0.4,
                                  ),
                                ),
                                const SizedBox(height: 1),
                                Text(
                                  '${window.checkInOpenLabel} – ${window.openLabel}',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w900,
                                    color: Color(0xFF0F172A),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),

                    const VerticalDivider(width: 18, thickness: 1, color: Color(0xFFE2E8F0)),

                    // Right: Check-Out
                    Expanded(
                      child: Row(
                        children: [
                          Container(
                            width: 30,
                            height: 30,
                            decoration: BoxDecoration(
                              color: const Color(0xFFF1F5F9),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: const Icon(Icons.logout_rounded, size: 15, color: Color(0xFF334155)),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                const Text(
                                  'CHECK-OUT',
                                  style: TextStyle(
                                    fontSize: 9,
                                    fontWeight: FontWeight.w800,
                                    color: Color(0xFF64748B),
                                    letterSpacing: 0.4,
                                  ),
                                ),
                                const SizedBox(height: 1),
                                Text(
                                  'Up to ${window.closeLabel}',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    fontWeight: FontWeight.w900,
                                    color: Color(0xFF0F172A),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
