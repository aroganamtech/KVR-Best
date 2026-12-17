import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import '../constants/theme.dart';

/// Reusable circular avatar that renders a saved profile image (data URI or HTTP URL)
/// with a crisp initials fallback.
class UserAvatar extends StatelessWidget {
  final String? photoUrl;
  final String name;
  final double size;
  final Color backgroundColor;
  final Color textColor;
  final double? fontSize;
  final Border? border;

  const UserAvatar({
    super.key,
    required this.name,
    this.photoUrl,
    this.size = 40,
    this.backgroundColor = AppTheme.primaryLight,
    this.textColor = AppTheme.primary,
    this.fontSize,
    this.border,
  });

  /// Extracts a profile image URL or data URI from common API payload shapes
  /// (Employee, Supervisor, User, Attendance, LeaveRequest).
  static String? extractPhoto(dynamic record) {
    if (record is! Map) return null;
    final candidates = <dynamic>[
      record['avatarUrl'],
      record['profilePhoto'],
      if (record['user'] is Map) record['user']['avatarUrl'],
      if (record['employee'] is Map) record['employee']['avatarUrl'],
      if (record['employee'] is Map) record['employee']['profilePhoto'],
      if (record['employee'] is Map && record['employee']['user'] is Map)
        record['employee']['user']['avatarUrl'],
    ];
    for (final c in candidates) {
      final s = c?.toString().trim() ?? '';
      if (s.isNotEmpty) return s;
    }
    return null;
  }

  static Uint8List? _decodeDataUri(String? raw) {
    if (raw == null || !raw.startsWith('data:image/')) return null;
    final idx = raw.indexOf(',');
    if (idx < 0) return null;
    try {
      return base64Decode(raw.substring(idx + 1));
    } catch (_) {
      return null;
    }
  }

  String _initial() {
    final trimmed = name.trim();
    if (trimmed.isEmpty) return 'U';
    return trimmed[0].toUpperCase();
  }

  @override
  Widget build(BuildContext context) {
    final cleanUrl = photoUrl?.trim();
    final bytes = _decodeDataUri(cleanUrl);
    final isNetwork = cleanUrl != null &&
        (cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://'));

    final fallback = Center(
      child: Text(
        _initial(),
        style: TextStyle(
          color: textColor,
          fontSize: fontSize ?? (size * 0.4),
          fontWeight: FontWeight.w800,
        ),
      ),
    );

    Widget child;
    if (bytes != null) {
      child = Image.memory(
        bytes,
        width: size,
        height: size,
        fit: BoxFit.cover,
        errorBuilder: (_, __, ___) => fallback,
      );
    } else if (isNetwork) {
      child = Image.network(
        cleanUrl,
        width: size,
        height: size,
        fit: BoxFit.cover,
        errorBuilder: (_, __, ___) => fallback,
      );
    } else {
      child = fallback;
    }

    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: backgroundColor,
        shape: BoxShape.circle,
        border: border,
      ),
      clipBehavior: Clip.antiAlias,
      child: child,
    );
  }
}
