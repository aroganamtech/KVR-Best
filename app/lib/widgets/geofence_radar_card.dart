import 'dart:math' as math;
import 'package:flutter/material.dart';
import '../constants/theme.dart';

/// Displays the assigned Shop location, its Geofence radius circle, and the
/// Employee's live GPS location with real-time radar sweep, ripple, and beacon animations.
class GeofenceRadarCard extends StatefulWidget {
  final String shopName;
  final String? shopAddress;
  final double shopLat;
  final double shopLng;
  final double geofenceRadiusMeters;
  final double? userLat;
  final double? userLng;
  final double? distanceMeters;
  final double? gpsAccuracyMeters;
  final bool isLocating;
  final VoidCallback onRefreshLocation;

  const GeofenceRadarCard({
    super.key,
    required this.shopName,
    this.shopAddress,
    required this.shopLat,
    required this.shopLng,
    required this.geofenceRadiusMeters,
    this.userLat,
    this.userLng,
    this.distanceMeters,
    this.gpsAccuracyMeters,
    this.isLocating = false,
    required this.onRefreshLocation,
  });

  @override
  State<GeofenceRadarCard> createState() => _GeofenceRadarCardState();
}

class _GeofenceRadarCardState extends State<GeofenceRadarCard>
    with SingleTickerProviderStateMixin {
  late final AnimationController _radarCtrl;
  int? _zoomOffset;

  int get _defaultZoom => widget.geofenceRadiusMeters <= 120
      ? 18
      : widget.geofenceRadiusMeters <= 350
          ? 17
          : 16;

  int get _effectiveZoom => (_defaultZoom + (_zoomOffset ?? 0)).clamp(14, 19);

  double get _radarScale => math.pow(1.35, (_zoomOffset ?? 0)).toDouble().clamp(0.45, 2.2);

  void _zoomIn() {
    if (_effectiveZoom >= 19) return;
    setState(() => _zoomOffset = (_zoomOffset ?? 0) + 1);
  }

  void _zoomOut() {
    if (_effectiveZoom <= 14) return;
    setState(() => _zoomOffset = (_zoomOffset ?? 0) - 1);
  }

  void _resetZoom() {
    setState(() => _zoomOffset = 0);
    widget.onRefreshLocation();
  }

  @override
  void initState() {
    super.initState();
    _radarCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 3600),
    )..repeat();
  }

  @override
  void dispose() {
    _radarCtrl.dispose();
    super.dispose();
  }

  bool get hasUserLocation =>
      widget.userLat != null && widget.userLng != null && widget.distanceMeters != null;
  bool get isInsideFence =>
      hasUserLocation && widget.distanceMeters! <= widget.geofenceRadiusMeters;

  String _formatDistance(double meters) {
    if (meters >= 1000) {
      return '${(meters / 1000).toStringAsFixed(2)} km';
    }
    return '${meters.round()} m';
  }

  /// Calculates bearing in radians (0 = East/Right, -pi/2 = North/Up) from shop -> employee.
  double _bearingRadians() {
    if (!hasUserLocation) return 0;
    final dLat = widget.userLat! - widget.shopLat;
    final dLng = (widget.userLng! - widget.shopLng) * math.cos(widget.shopLat * math.pi / 180.0);
    if (dLat == 0 && dLng == 0) return 0;
    return math.atan2(-dLat, dLng);
  }

  /// Renders OpenStreetMap / OpenMapTiles-compatible building & street tiles centered on the shop.
  /// Styled with the exact OpenMapTiles palette from `openmaptiles-master/style/style-header.json`
  /// and `openmaptiles-master/layers/building/style.json`.
  Widget _buildMapTileBackground() {
    final lat = widget.shopLat;
    final lng = widget.shopLng;
    if (lat == 0.0 && lng == 0.0) return const SizedBox.shrink();

    // Use user-adjusted zoom level (14..19) so Zoom In / Zoom Out / Reset control real map tiles
    final int zoom = _effectiveZoom;

    final double n = math.pow(2.0, zoom).toDouble();
    final double xTileFloat = (lng + 180.0) / 360.0 * n;
    final double latRad = lat * math.pi / 180.0;
    final double yTileFloat =
        (1.0 - math.log(math.tan(latRad) + 1.0 / math.cos(latRad)) / math.pi) / 2.0 * n;

    final int centerX = xTileFloat.floor();
    final int centerY = yTileFloat.floor();
    final double fracX = xTileFloat - centerX;
    final double fracY = yTileFloat - centerY;
    const double tileSize = 256.0;

    return LayoutBuilder(
      builder: (context, constraints) {
        final double centerPxX = constraints.maxWidth / 2;
        final double centerPxY = constraints.maxHeight / 2 + 4;
        final double originX = centerPxX - (1 + fracX) * tileSize;
        final double originY = centerPxY - (1 + fracY) * tileSize;

        final tiles = <Widget>[];
        for (int dx = -1; dx <= 1; dx++) {
          for (int dy = -1; dy <= 1; dy++) {
            final tx = centerX + dx;
            final ty = centerY + dy;
            final osmUrl = 'https://tile.openstreetmap.org/$zoom/$tx/$ty.png';
            final sub = ['a', 'b', 'c'][(tx + ty).abs() % 3];
            final fallbackUrl = 'https://$sub.basemaps.cartocdn.com/rastertiles/voyager/$zoom/$tx/$ty.png';
            tiles.add(
              Positioned(
                left: originX + (dx + 1) * tileSize,
                top: originY + (dy + 1) * tileSize,
                width: tileSize,
                height: tileSize,
                child: Image.network(
                  osmUrl,
                  fit: BoxFit.cover,
                  gaplessPlayback: true,
                  errorBuilder: (_, __, ___) => Image.network(
                    fallbackUrl,
                    fit: BoxFit.cover,
                    gaplessPlayback: true,
                    errorBuilder: (_, __, ___) => const SizedBox.shrink(),
                  ),
                ),
              ),
            );
          }
        }

        return Opacity(
          opacity: 0.88,
          child: Stack(
            clipBehavior: Clip.hardEdge,
            children: tiles,
          ),
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final shopName = widget.shopName;
    final geofenceRadiusMeters = widget.geofenceRadiusMeters;
    final distanceMeters = widget.distanceMeters;
    final isLocating = widget.isLocating;
    final onRefreshLocation = widget.onRefreshLocation;
    final Color statusColor = !hasUserLocation
        ? const Color(0xFFD97706)
        : isInsideFence
            ? AppTheme.success
            : AppTheme.error;
    final Color statusBg = !hasUserLocation
        ? const Color(0xFFFFFBEB)
        : isInsideFence
            ? const Color(0xFFECFDF5)
            : const Color(0xFFFEF2F2);
    final Color statusBorder = !hasUserLocation
        ? const Color(0xFFFCD34D)
        : isInsideFence
            ? const Color(0xFFA7F3D0)
            : const Color(0xFFFECACA);

    final String statusTitle = isLocating
        ? 'Locating your GPS position...'
        : !hasUserLocation
            ? 'GPS Location Unavailable'
            : isInsideFence
                ? 'Inside Geofence · Ready to Check In'
                : 'Outside Geofence · Check-In Blocked';

    final String statusSubtitle = isLocating
        ? 'Checking distance to $shopName'
        : !hasUserLocation
            ? 'Enable Location Services and tap refresh to verify your position'
            : isInsideFence
                ? '${_formatDistance(distanceMeters!)} from shop (within ${geofenceRadiusMeters.round()}m radius)'
                : '${_formatDistance(distanceMeters!)} away · Must be within ${geofenceRadiusMeters.round()}m to check in';

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF0F172A).withOpacity(0.05),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Clean Header Bar (Shop Name + Radius + Refresh GPS)
          Padding(
            padding: const EdgeInsets.fromLTRB(12, 10, 8, 8),
            child: Row(
              children: [
                Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(
                    color: const Color(0xFFECFDF5),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(
                    Icons.storefront_rounded,
                    color: AppTheme.success,
                    size: 18,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        shopName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w900,
                          color: Color(0xFF0F172A),
                        ),
                      ),
                      const SizedBox(height: 1),
                      Text(
                        'Geofence Radius: ${geofenceRadiusMeters.round()}m',
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          color: Color(0xFF64748B),
                        ),
                      ),
                    ],
                  ),
                ),
                Material(
                  color: const Color(0xFFF1F5F9),
                  shape: const CircleBorder(),
                  child: IconButton(
                    tooltip: 'Refresh GPS Location',
                    visualDensity: VisualDensity.compact,
                    onPressed: isLocating ? null : onRefreshLocation,
                    icon: isLocating
                        ? const SizedBox(
                            width: 16,
                            height: 16,
                            child: CircularProgressIndicator(strokeWidth: 2, color: AppTheme.primary),
                          )
                        : const Icon(Icons.my_location_rounded, color: AppTheme.primary, size: 18),
                  ),
                ),
              ],
            ),
          ),

          // Compact Sleek Geofence Radar Canvas
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Container(
                height: 230,
                width: double.infinity,
                decoration: BoxDecoration(
                  // OpenMapTiles base land background color: hsl(40, 26%, 93%) from style-header.json
                  color: const Color(0xFFF2EFE9),
                  border: Border.all(color: const Color(0xFFE2E8F0)),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    // Real map building & street tiles centered on shop coordinates
                    _buildMapTileBackground(),
                    // Animated radar sweep, ripples, and pins overlaid on the building map
                    AnimatedBuilder(
                      animation: _radarCtrl,
                      builder: (context, child) {
                        return CustomPaint(
                          painter: _GeofenceRadarPainter(
                            radiusMeters: geofenceRadiusMeters,
                            distanceMeters: distanceMeters,
                            bearingRadians: _bearingRadians(),
                            isInside: isInsideFence,
                            hasUser: hasUserLocation,
                            progress: _radarCtrl.value,
                            zoomScale: _radarScale,
                          ),
                          child: child,
                        );
                      },
                      child: Stack(
                        children: [
                          // Top-left Shop Legend (Green)
                          Positioned(
                            top: 8,
                            left: 8,
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3.5),
                              decoration: BoxDecoration(
                                color: Colors.white.withOpacity(0.95),
                                borderRadius: BorderRadius.circular(20),
                                border: Border.all(color: const Color(0xFFA7F3D0)),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Container(
                                    width: 7,
                                    height: 7,
                                    decoration: const BoxDecoration(
                                      color: AppTheme.success,
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                                  const SizedBox(width: 5),
                                  Text(
                                    'Shop · ${geofenceRadiusMeters.round()}m',
                                    style: const TextStyle(
                                      fontSize: 10,
                                      fontWeight: FontWeight.w800,
                                      color: Color(0xFF065F46),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                          // Top-right Employee Pin Legend (Red)
                          Positioned(
                            top: 8,
                            right: 8,
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3.5),
                              decoration: BoxDecoration(
                                color: Colors.white.withOpacity(0.95),
                                borderRadius: BorderRadius.circular(20),
                                border: Border.all(color: const Color(0xFFFECACA)),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Container(
                                    width: 7,
                                    height: 7,
                                    decoration: const BoxDecoration(
                                      color: AppTheme.error,
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                                  const SizedBox(width: 5),
                                  Text(
                                    hasUserLocation
                                        ? 'You · ${_formatDistance(distanceMeters!)}'
                                        : 'You · No GPS',
                                    style: const TextStyle(
                                      fontSize: 10,
                                      fontWeight: FontWeight.w800,
                                      color: AppTheme.error,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                          // Bottom-right Zoom In / Zoom Out / Reset Controls
                          Positioned(
                            right: 8,
                            bottom: 8,
                            child: Container(
                              decoration: BoxDecoration(
                                color: Colors.white.withOpacity(0.95),
                                borderRadius: BorderRadius.circular(10),
                                border: Border.all(color: const Color(0xFFE2E8F0)),
                                boxShadow: [
                                  BoxShadow(
                                    color: const Color(0xFF0F172A).withOpacity(0.10),
                                    blurRadius: 8,
                                    offset: const Offset(0, 2),
                                  ),
                                ],
                              ),
                              child: Column(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  _mapCtrlBtn(
                                    icon: Icons.add_rounded,
                                    tooltip: 'Zoom In',
                                    enabled: _effectiveZoom < 19,
                                    onTap: _zoomIn,
                                  ),
                                  const SizedBox(
                                    width: 24,
                                    child: Divider(height: 1, color: Color(0xFFE2E8F0)),
                                  ),
                                  _mapCtrlBtn(
                                    icon: Icons.remove_rounded,
                                    tooltip: 'Zoom Out',
                                    enabled: _effectiveZoom > 14,
                                    onTap: _zoomOut,
                                  ),
                                  const SizedBox(
                                    width: 24,
                                    child: Divider(height: 1, color: Color(0xFFE2E8F0)),
                                  ),
                                  _mapCtrlBtn(
                                    icon: Icons.restart_alt_rounded,
                                    tooltip: 'Reset View',
                                    enabled: true,
                                    onTap: _resetZoom,
                                  ),
                                ],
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
          ),

          const SizedBox(height: 10),

          // Clean Bottom Status Footer
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
            decoration: BoxDecoration(
              color: statusBg,
              borderRadius: const BorderRadius.vertical(bottom: Radius.circular(15)),
              border: Border(top: BorderSide(color: statusBorder)),
            ),
            child: Row(
              children: [
                Icon(
                  !hasUserLocation
                      ? Icons.gps_off_rounded
                      : isInsideFence
                          ? Icons.check_circle_rounded
                          : Icons.block_rounded,
                  color: statusColor,
                  size: 17,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        statusTitle,
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w900,
                          color: statusColor,
                        ),
                      ),
                      Text(
                        statusSubtitle,
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w600,
                          color: statusColor.withOpacity(0.85),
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
    );
  }
  Widget _mapCtrlBtn({
    required IconData icon,
    required String tooltip,
    required bool enabled,
    required VoidCallback onTap,
  }) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        onTap: enabled ? onTap : null,
        borderRadius: BorderRadius.circular(8),
        child: SizedBox(
          width: 30,
          height: 30,
          child: Icon(
            icon,
            size: 17,
            color: enabled ? AppTheme.primaryDark : const Color(0xFFCBD5E1),
          ),
        ),
      ),
    );
  }
}

class _GeofenceRadarPainter extends CustomPainter {
  final double radiusMeters;
  final double? distanceMeters;
  final double bearingRadians;
  final bool isInside;
  final bool hasUser;
  final double progress;
  final double zoomScale;

  _GeofenceRadarPainter({
    required this.radiusMeters,
    required this.distanceMeters,
    required this.bearingRadians,
    required this.isInside,
    required this.hasUser,
    required this.progress,
    this.zoomScale = 1.0,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2 + 4);

    // Geofence circle radius on screen (always Green, scales with zoom)
    final fencePx = (math.min(size.width, size.height) * 0.34 * zoomScale).clamp(28.0, size.height * 0.46);
    const Color fenceColor = AppTheme.success;
    const Color userPinColor = AppTheme.error;

    // Soft breathing green geofence fill (no harsh sweep seam)
    final breathe = 0.5 + 0.5 * math.sin(progress * 2 * math.pi);
    canvas.drawCircle(
      center,
      fencePx,
      Paint()
        ..color = fenceColor.withOpacity(0.09 + breathe * 0.08)
        ..style = PaintingStyle.fill,
    );

    // 3 smooth expanding sonar wave rings radiating from the Shop center
    for (int i = 0; i < 3; i++) {
      final waveT = (progress + i / 3.0) % 1.0;
      final waveRadius = 8.0 + waveT * (fencePx - 8.0);
      final waveAlpha = math.pow(1.0 - waveT, 1.6).toDouble() * 0.55;
      canvas.drawCircle(
        center,
        waveRadius,
        Paint()
          ..color = fenceColor.withOpacity(waveAlpha)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 1.8 - waveT * 0.8,
      );
    }

    // Orbiting dashed green perimeter ring (smooth gliding dashes around the fence)
    const int dashCount = 24;
    final double stepAngle = (2 * math.pi) / dashCount;
    final double dashSweep = stepAngle * 0.56;
    final double rotOffset = progress * 2 * math.pi * 0.25;
    final Rect fenceRect = Rect.fromCircle(center: center, radius: fencePx);
    final dashPaint = Paint()
      ..color = fenceColor.withOpacity(0.92)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.4
      ..strokeCap = StrokeCap.round;

    for (int i = 0; i < dashCount; i++) {
      final start = rotOffset + i * stepAngle;
      canvas.drawArc(fenceRect, start, dashSweep, false, dashPaint);
    }

    // Subtle glowing outer orbit accent dot circling the geofence perimeter
    final orbitAngle = progress * 2 * math.pi;
    final orbitDot = Offset(
      center.dx + math.cos(orbitAngle) * fencePx,
      center.dy + math.sin(orbitAngle) * fencePx,
    );
    canvas.drawCircle(orbitDot, 5.0, Paint()..color = fenceColor.withOpacity(0.28));
    canvas.drawCircle(orbitDot, 2.8, Paint()..color = fenceColor);

    // Center Shop Pin in Green (gentle glow)
    canvas.drawCircle(
      center,
      10.5 + breathe * 2.5,
      Paint()..color = fenceColor.withOpacity(0.24),
    );
    canvas.drawCircle(
      center,
      7.5,
      Paint()..color = Colors.white,
    );
    canvas.drawCircle(
      center,
      5.5,
      Paint()..color = fenceColor,
    );

    // Draw Employee Location Pin in Red on top with marching-dots link & gentle bounce
    if (hasUser && distanceMeters != null) {
      final ratio = radiusMeters > 0 ? (distanceMeters! / radiusMeters) : 0.0;
      double dotDistPx;
      if (ratio <= 1.0) {
        final scaled = ratio * (fencePx - 10);
        dotDistPx = distanceMeters! >= 2.0 ? math.max(16.0, scaled) : scaled;
      } else {
        final extra = math.min(1.0, math.log(ratio) / math.log(20.0));
        dotDistPx = fencePx + 14 + extra * (math.min(size.width, size.height) * 0.16);
      }

      final baseUserPos = Offset(
        center.dx + math.cos(bearingRadians) * dotDistPx,
        center.dy + math.sin(bearingRadians) * dotDistPx,
      );

      // Animated marching dots along the line from Shop -> Employee
      const int linkDots = 5;
      for (int i = 0; i < linkDots; i++) {
        final t = ((i / linkDots) + progress * 1.5) % 1.0;
        final p = Offset.lerp(center, baseUserPos, t)!;
        canvas.drawCircle(
          p,
          2.0,
          Paint()..color = userPinColor.withOpacity(0.25 + 0.65 * math.sin(t * math.pi)),
        );
      }

      // Soft ground shadow under employee pin
      canvas.drawOval(
        Rect.fromCenter(center: baseUserPos.translate(0, 5), width: 12, height: 5),
        Paint()..color = userPinColor.withOpacity(0.22),
      );

      // Double expanding red beacon rings anchored at employee location
      for (int i = 0; i < 2; i++) {
        final beaconT = (progress * 1.4 + i * 0.5) % 1.0;
        final beaconRadius = 6.0 + beaconT * 15.0;
        canvas.drawCircle(
          baseUserPos,
          beaconRadius,
          Paint()
            ..color = userPinColor.withOpacity((1.0 - beaconT) * 0.55)
            ..style = PaintingStyle.stroke
            ..strokeWidth = 1.8,
        );
      }

      // Gentle vertical floating bounce for the Red Employee Pin
      final bounceY = -math.sin(progress * 4 * math.pi).abs() * 3.5;
      final pinCenter = baseUserPos.translate(0, bounceY);

      canvas.drawCircle(pinCenter, 7.5, Paint()..color = Colors.white);
      canvas.drawCircle(pinCenter, 5.2, Paint()..color = userPinColor);
    }
  }

  @override
  bool shouldRepaint(covariant _GeofenceRadarPainter oldDelegate) {
    return oldDelegate.progress != progress ||
        oldDelegate.zoomScale != zoomScale ||
        oldDelegate.distanceMeters != distanceMeters ||
        oldDelegate.radiusMeters != radiusMeters ||
        oldDelegate.bearingRadians != bearingRadians ||
        oldDelegate.isInside != isInside ||
        oldDelegate.hasUser != hasUser;
  }
}
