import 'package:flutter/material.dart';
import '../../constants/theme.dart';
import '../../services/api_service.dart';
import '../../services/location_service.dart';
import '../../services/notification_service.dart';
import '../../widgets/notification_bell.dart';
import '../../widgets/password_reminder_dialog.dart';
import '../profile_screen.dart';

class MarketingHomeScreen extends StatefulWidget {
  const MarketingHomeScreen({super.key});

  @override
  State<MarketingHomeScreen> createState() => _MarketingHomeScreenState();
}

class _MarketingHomeScreenState extends State<MarketingHomeScreen> {
  int _currentIndex = 0;
  List<dynamic> _visits = [];
  bool _isLoading = true;

  @override
  void initState() {
    super.initState();
    _fetchVisits();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) PasswordReminderHelper.checkAndShowDailyReminder(context);
    });
  }

  Future<void> _fetchVisits() async {
    setState(() => _isLoading = true);
    final v = await ApiService().getMarketingVisits();
    setState(() {
      _visits = v;
      _isLoading = false;
    });
  }

  Future<void> _handleCheckInVisit(String visitId, Map<String, dynamic> shop) async {
    final position = await LocationService().getCurrentPosition();
    double lat = position?.latitude ?? (shop['latitude'] as num).toDouble();
    double lng = position?.longitude ?? (shop['longitude'] as num).toDouble();

    final res = await ApiService().checkInMarketingVisit(visitId, lat, lng);
    if (!mounted) return;

    if (res['success'] == true) {
      final shopName = shop['name']?.toString() ?? 'Retail Outlet';
      NotificationService().showCheckInNotification(name: 'Marketing Executive', shopName: shopName);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('VISIT CHECK-IN ACCEPTED (GPS Verified)'), backgroundColor: AppTheme.success),
      );
      _fetchVisits();
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(res['message'] ?? 'Check-in failed'), backgroundColor: AppTheme.error),
      );
    }
  }

  void _showCompleteVisitModal(String visitId, Map<String, dynamic> shop) {
    final remarksCtrl = TextEditingController();
    final stockCtrl = TextEditingController();
    final competitorCtrl = TextEditingController();

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(
          left: 20,
          right: 20,
          top: 20,
          bottom: MediaQuery.of(ctx).viewInsets.bottom + 20,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'Complete Field Visit',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: remarksCtrl,
              maxLines: 2,
              decoration: const InputDecoration(
                labelText: 'Mandatory Visit Remarks *',
                hintText: 'e.g. Verified brand displays and stock levels',
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: stockCtrl,
              decoration: const InputDecoration(
                labelText: 'Stock Issues (Optional)',
                hintText: 'e.g. 500g SKU out of stock',
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: competitorCtrl,
              decoration: const InputDecoration(
                labelText: 'Competitor Observations (Optional)',
                hintText: 'e.g. Competitor offering 10% discount promo',
              ),
            ),
            const SizedBox(height: 16),
            ElevatedButton(
              onPressed: () async {
                if (remarksCtrl.text.trim().isEmpty) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(content: Text('Visit remarks are mandatory')),
                  );
                  return;
                }
                Navigator.pop(ctx);
                final pos = await LocationService().getCurrentPosition();
                double lat = pos?.latitude ?? (shop['latitude'] as num).toDouble();
                double lng = pos?.longitude ?? (shop['longitude'] as num).toDouble();

                final checkOutRes = await ApiService().checkOutMarketingVisit(
                  visitId,
                  lat: lat,
                  lng: lng,
                  remarks: remarksCtrl.text.trim(),
                  stockIssues: stockCtrl.text.trim().isNotEmpty ? stockCtrl.text.trim() : null,
                  competitorNotes: competitorCtrl.text.trim().isNotEmpty ? competitorCtrl.text.trim() : null,
                );
                if (checkOutRes['success'] == true) {
                  final shopName = shop['name']?.toString() ?? 'Retail Outlet';
                  NotificationService().showCheckOutNotification(name: 'Marketing Executive', shopName: shopName);
                }
                _fetchVisits();
              },
              child: const Text('Complete & Record Visit'),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      drawer: const ProfileDrawer(),
      appBar: AppBar(
        title: Image.asset('assets/logo.png', height: 36, fit: BoxFit.contain),
        actions: const [
          NotificationBell(),
        ],
      ),
      body: _currentIndex == 1
          ? const ProfileScreen(showAppBar: false)
          : _isLoading
              ? const Center(child: CircularProgressIndicator(color: AppTheme.primary))
              : RefreshIndicator(
              onRefresh: _fetchVisits,
              color: AppTheme.primary,
              child: SingleChildScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Daily Field Visit Schedule',
                      style: TextStyle(fontSize: 20, fontWeight: FontWeight.w900, color: AppTheme.textPrimary),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'GPS Check-in required at each shop geofence',
                      style: TextStyle(fontSize: 12, color: AppTheme.textSecondary),
                    ),
                    const SizedBox(height: 18),

                    if (_visits.isEmpty)
                      Container(
                        padding: const EdgeInsets.all(24),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: const Color(0xFFE2E8F0)),
                        ),
                        child: const Center(
                          child: Text('No visits scheduled for today', style: TextStyle(color: Colors.grey, fontSize: 12)),
                        ),
                      )
                    else
                      ListView.separated(
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        itemCount: _visits.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 12),
                        itemBuilder: (context, idx) {
                          final v = _visits[idx];
                          final shop = v['shop'] ?? {};
                          final status = v['status'] as String? ?? 'SCHEDULED';
                          final timeSlot = '${v['scheduledStartTime']} – ${v['scheduledEndTime']}';
                          final isDelayed = v['isDelayed'] == true;

                          Color statusColor = Colors.grey;
                          if (status == 'IN_PROGRESS') statusColor = Colors.blue;
                          if (status == 'COMPLETED') statusColor = AppTheme.success;

                          return Container(
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(16),
                              border: Border.all(
                                color: status == 'IN_PROGRESS' ? AppTheme.primary : const Color(0xFFE2E8F0),
                                width: status == 'IN_PROGRESS' ? 2 : 1,
                              ),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                      decoration: BoxDecoration(
                                        color: const Color(0xFFF1F5F9),
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: Text(
                                        'Stop #${v['visitOrder'] ?? (idx + 1)} · $timeSlot',
                                        style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 11),
                                      ),
                                    ),
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                                      decoration: BoxDecoration(
                                        color: statusColor.withOpacity(0.1),
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: Text(
                                        status,
                                        style: TextStyle(color: statusColor, fontWeight: FontWeight.bold, fontSize: 11),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 10),
                                Text(
                                  shop['name'] ?? 'Shop Name',
                                  style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  shop['address'] ?? '',
                                  style: TextStyle(fontSize: 11, color: Colors.grey.shade600),
                                ),
                                if (isDelayed) ...[
                                  const SizedBox(height: 6),
                                  Text(
                                    '⚠ ${v['delayMinutes']}m Arrival Delay Recorded',
                                    style: const TextStyle(color: Colors.orange, fontSize: 11, fontWeight: FontWeight.bold),
                                  ),
                                ],
                                const SizedBox(height: 14),
                                if (status == 'SCHEDULED')
                                  SizedBox(
                                    width: double.infinity,
                                    child: ElevatedButton.icon(
                                      onPressed: () => _handleCheckInVisit(v['id'], shop),
                                      icon: const Icon(Icons.location_on_rounded, size: 18),
                                      label: const Text('GPS Check-In at Shop'),
                                    ),
                                  )
                                else if (status == 'IN_PROGRESS')
                                  SizedBox(
                                    width: double.infinity,
                                    child: ElevatedButton.icon(
                                      style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF0F172A)),
                                      onPressed: () => _showCompleteVisitModal(v['id'], shop),
                                      icon: const Icon(Icons.check_circle_outline, size: 18),
                                      label: const Text('Submit Remarks & Check-Out'),
                                    ),
                                  )
                                else
                                  Container(
                                    padding: const EdgeInsets.all(8),
                                    decoration: BoxDecoration(
                                      color: const Color(0xFFF8FAFC),
                                      borderRadius: BorderRadius.circular(8),
                                    ),
                                    child: const Row(
                                      children: [
                                        Icon(Icons.check_circle_rounded, color: AppTheme.success, size: 16),
                                        SizedBox(width: 6),
                                        Text('Visit Completed & Remarks Stored', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: AppTheme.primaryDark)),
                                      ],
                                    ),
                                  ),
                              ],
                            ),
                          );
                        },
                      ),
                  ],
                ),
              ),
            ),
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _currentIndex,
        onTap: (idx) => setState(() => _currentIndex = idx),
        selectedItemColor: AppTheme.primary,
        unselectedItemColor: Colors.grey,
        items: const [
          BottomNavigationBarItem(icon: Icon(Icons.directions_walk_rounded), label: 'Visits'),
          BottomNavigationBarItem(icon: Icon(Icons.person_rounded), label: 'Profile'),
        ],
      ),
    );
  }
}
