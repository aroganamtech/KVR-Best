import 'dart:async';
import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as raw;
import 'package:shared_preferences/shared_preferences.dart';

/// How the phone reaches the backend. Priority in automatic mode: Cloud (Render), USB, then Wi-Fi LAN, then localhost/emulator.
enum ConnType { cloud, usb, wifi, localhost, custom }

/// Snapshot of the current connection (shown on the login screen).
class ConnInfo {
  final ConnType? type;
  final String? baseUrl; // e.g. https://kvr-best.onrender.com/api
  final bool connected;
  final bool searching;
  final String db; // connected | unreachable | unknown (reported by /api/health)
  const ConnInfo({this.type, this.baseUrl, this.connected = false, this.searching = false, this.db = 'unknown'});

  String get label {
    if (searching) return 'Searching…';
    if (!connected) return 'Not connected';
    switch (type) {
      case ConnType.cloud:
        return 'Cloud (Render)';
      case ConnType.usb:
        return 'USB cable';
      case ConnType.wifi:
        return 'Wi-Fi';
      case ConnType.localhost:
        return 'Localhost / Emulator';
      case ConnType.custom:
        return 'Custom host';
      default:
        return 'Connected';
    }
  }
}

class _Cand {
  final ConnType type;
  final String url;
  const _Cand(this.type, this.url);
}

class _Probe {
  final bool ok;
  final String db;
  final List<String> lan;
  final String reason;
  const _Probe(this.ok, {this.db = 'unknown', this.lan = const [], this.reason = ''});
}

/// Chooses the backend address, checks it before use, and switches automatically when it stops answering.
/// No PC IP is hardcoded: Wi-Fi addresses are learned from the backend (/api/health -> connections.lan),
/// remembered on the phone, or typed in once by the user.
class ConnectionManager {
  static final ConnectionManager _instance = ConnectionManager._internal();
  factory ConnectionManager() => _instance;
  ConnectionManager._internal();

  static const String cloudUrl = 'https://kvr-best.onrender.com/api'; // Live Render backend
  static const String usbUrl = 'http://127.0.0.1:5000/api'; // phone localhost -> PC via `adb reverse`
  static const String emulatorUrl = 'http://10.0.2.2:5000/api'; // Android emulator -> PC localhost

  final ValueNotifier<ConnInfo> info = ValueNotifier<ConnInfo>(const ConnInfo(searching: true));

  /// auto | cloud | usb | wifi | custom
  String mode = 'auto';
  String? customUrl;
  List<String> lanUrls = <String>[];
  List<String> report = <String>[];

  Future<ConnInfo>? _inflight;
  DateTime? _lastSelect;
  Timer? _timer;
  bool _checking = false;

  /// Base URL requests should use right now.
  String get baseUrl => info.value.baseUrl ?? (customUrl != null && mode == 'custom' ? customUrl! : cloudUrl);

  Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    mode = prefs.getString('conn_mode') ?? 'auto';
    customUrl = prefs.getString('conn_custom_url');
    lanUrls = prefs.getStringList('conn_lan_urls') ?? <String>[];

    // Migration: an address saved by the old "Change host" dialog becomes a remembered Wi-Fi / custom address.
    final legacy = prefs.getString('custom_base_url');
    if (legacy != null && legacy.isNotEmpty && legacy != usbUrl && legacy != emulatorUrl && !lanUrls.contains(legacy)) {
      lanUrls = <String>[legacy, ...lanUrls];
      await prefs.setStringList('conn_lan_urls', lanUrls);
    }
  }

  List<_Cand> _candidates() {
    final wifi = <_Cand>[
      for (final u in lanUrls) _Cand(ConnType.wifi, u),
    ];
    switch (mode) {
      case 'cloud':
        return <_Cand>[const _Cand(ConnType.cloud, cloudUrl)];
      case 'usb':
        return <_Cand>[const _Cand(ConnType.usb, usbUrl)];
      case 'wifi':
        return wifi;
      case 'custom':
        return <_Cand>[if (customUrl != null && customUrl!.isNotEmpty) _Cand(ConnType.custom, customUrl!)];
      default:
        return <_Cand>[
          const _Cand(ConnType.cloud, cloudUrl),
          if (!kIsWeb) const _Cand(ConnType.usb, usbUrl),
          ...wifi,
          if (customUrl != null && customUrl!.isNotEmpty) _Cand(ConnType.custom, customUrl!),
          if (!kIsWeb) const _Cand(ConnType.localhost, emulatorUrl),
        ];
    }
  }

  final raw.Client _client = raw.Client();

  Future<_Probe> _probe(String url, {Duration timeout = const Duration(seconds: 3)}) async {
    try {
      final r = await _client.get(Uri.parse('$url/health')).timeout(timeout);
      if (r.statusCode != 200) return _Probe(false, reason: 'answered HTTP ${r.statusCode} (not the GA API?)');
      var db = 'unknown';
      var lan = <String>[];
      try {
        final j = jsonDecode(r.body);
        db = (j['database'] ?? 'unknown').toString();
        final c = j['connections'];
        if (c is Map && c['lan'] is List) lan = (c['lan'] as List).map((e) => e.toString()).toList();
      } catch (_) {}
      return _Probe(true, db: db, lan: lan);
    } catch (e) {
      final t = e.toString();
      if (t.contains('TimeoutException')) return const _Probe(false, reason: 'no response (not reachable from this phone)');
      if (t.contains('refused')) return const _Probe(false, reason: 'connection refused (nothing listening / USB link not set up)');
      return const _Probe(false, reason: 'unreachable');
    }
  }

  /// Picks the best working connection. Concurrent callers share one attempt, and a fresh good result is reused
  /// for 3 seconds so a burst of failing requests does not trigger a burst of connection attempts.
  Future<ConnInfo> select({bool force = false}) {
    if (_inflight != null) return _inflight!;
    final last = _lastSelect;
    if (!force && info.value.connected && last != null && DateTime.now().difference(last) < const Duration(seconds: 3)) {
      return Future<ConnInfo>.value(info.value);
    }
    _inflight = _select().whenComplete(() {
      _inflight = null;
      _lastSelect = DateTime.now();
    });
    return _inflight!;
  }

  Future<ConnInfo> _select() async {
    final cands = _candidates();
    if (!info.value.connected) info.value = const ConnInfo(searching: true);

    // Fast path: probe the highest-priority candidate (e.g. Cloud) first so we don't wait
    // for unreachable local/emulator hosts to time out before returning a working connection.
    if (cands.isNotEmpty) {
      final primary = cands.first;
      final firstProbe = await _probe(
        primary.url,
        timeout: primary.type == ConnType.cloud ? const Duration(seconds: 3) : const Duration(milliseconds: 1200),
      );
      if (firstProbe.ok) {
        report = <String>[];
        unawaited(_learn(firstProbe.lan));
        final chosen = ConnInfo(type: primary.type, baseUrl: primary.url, connected: true, db: firstProbe.db);
        info.value = chosen;
        return chosen;
      }
    }

    final results = await Future.wait(
      cands.map(
        (c) => _probe(
          c.url,
          timeout: c.type == ConnType.cloud ? const Duration(seconds: 3) : const Duration(milliseconds: 1200),
        ),
      ),
    );

    report = <String>[];
    ConnInfo? chosen;
    for (var i = 0; i < cands.length; i++) {
      final p = results[i];
      if (p.ok) {
        chosen ??= ConnInfo(type: cands[i].type, baseUrl: cands[i].url, connected: true, db: p.db);
        await _learn(p.lan);
      } else {
        report.add('• ${cands[i].url} → ${p.reason}');
      }
    }
    if (cands.isEmpty) report.add(mode == 'wifi' ? '• No Wi-Fi address known yet. Connect once by USB, or enter the address (Change).' : '• No address configured.');

    final next = chosen ?? const ConnInfo();
    info.value = next;
    return next;
  }

  /// Remembers the PC's current LAN addresses (reported by the backend) for later Wi-Fi use.
  Future<void> _learn(List<String> urls) async {
    if (urls.isEmpty) return;
    final merged = <String>[...urls, ...lanUrls.where((u) => !urls.contains(u))].take(6).toList();
    if (listEquals(merged, lanUrls)) return;
    lanUrls = merged;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setStringList('conn_lan_urls', lanUrls);
  }

  /// Manual selection. mode: auto | usb | wifi | custom (custom needs [url]).
  Future<ConnInfo> setMode(String newMode, {String? url}) async {
    mode = newMode;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString('conn_mode', mode);
    if (url != null && url.trim().isNotEmpty) {
      customUrl = url.trim().replaceAll(RegExp(r'/+$'), '');
      await prefs.setString('conn_custom_url', customUrl!);
    }
    return select(force: true);
  }

  String failureMessage() {
    return 'Cannot reach the backend.\n${report.join('\n')}\n\n'
        'USB: plug in the cable, run connect-phone-usb.bat on the PC.\n'
        'Wi-Fi: phone and PC on the same network, backend running (npm run dev).';
  }

  /// Light background watcher: re-checks the current connection, fails over when it drops,
  /// and moves up to USB when the cable is plugged in while running on Wi-Fi.
  void startMonitoring() {
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 60), (_) async {
      if (_checking || _inflight != null) return;
      _checking = true;
      try {
        final cur = info.value;
        if (!cur.connected || cur.baseUrl == null) {
          await select(force: true);
        } else {
          final alive = (await _probe(cur.baseUrl!)).ok;
          if (!alive) {
            await select(force: true);
          } else if (!kIsWeb &&
              mode == 'auto' &&
              cur.type != ConnType.cloud &&
              cur.type != ConnType.usb &&
              (await _probe(usbUrl)).ok) {
            await select(force: true); // USB became available: prefer it over Wi-Fi/emulator
          }
        }
      } finally {
        _checking = false;
      }
    });
  }

  void stopMonitoring() => _timer?.cancel();
}
