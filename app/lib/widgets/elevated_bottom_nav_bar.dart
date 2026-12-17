import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../constants/theme.dart';

class NavBarItemData {
  final int index;
  final IconData icon;
  final IconData activeIcon;
  final String label;

  const NavBarItemData({
    required this.index,
    required this.icon,
    required this.activeIcon,
    required this.label,
  });
}

class CenterActionData {
  final Color color;
  final IconData icon;
  final String label;
  final bool isLoading;
  final VoidCallback? onTap;

  const CenterActionData({
    required this.color,
    required this.icon,
    required this.label,
    this.isLoading = false,
    this.onTap,
  });
}

/// Modern 5-slot bottom navigation bar with a dead-center raised action button (2 left, center, 2 right).
class ElevatedBottomNavBar extends StatelessWidget {
  final int currentIndex;
  final List<NavBarItemData> items; // Must have 4 items: 2 left, 2 right
  final CenterActionData centerAction;
  final ValueChanged<int> onTap;

  const ElevatedBottomNavBar({
    super.key,
    required this.currentIndex,
    required this.items,
    required this.centerAction,
    required this.onTap,
  }) : assert(items.length == 4, 'ElevatedBottomNavBar requires exactly 4 side items');

  @override
  Widget build(BuildContext context) {
    final bottomPadding = MediaQuery.of(context).padding.bottom;
    final leftItems = items.sublist(0, 2);
    final rightItems = items.sublist(2);

    return Stack(
      clipBehavior: Clip.none,
      alignment: Alignment.topCenter,
      children: [
        // Main curved bar surface
        Container(
          height: 66 + bottomPadding,
          padding: EdgeInsets.only(bottom: bottomPadding),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
            border: const Border(
              top: BorderSide(color: Color(0xFFE2E8F0), width: 0.8),
            ),
            boxShadow: [
              BoxShadow(
                color: const Color(0xFF0F172A).withOpacity(0.08),
                blurRadius: 20,
                offset: const Offset(0, -6),
              ),
            ],
          ),
          child: Row(
            children: [
              ...leftItems.map(_buildSideItem),
              // Center label slot below the raised button
              Expanded(
                child: GestureDetector(
                  behavior: HitTestBehavior.opaque,
                  onTap: centerAction.onTap,
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      Padding(
                        padding: const EdgeInsets.only(bottom: 8),
                        child: Text(
                          centerAction.label,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: items.length > 4 ? 9.5 : 10.5,
                            fontWeight: FontWeight.w800,
                            color: centerAction.color,
                            letterSpacing: 0.1,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              ...rightItems.map(_buildSideItem),
            ],
          ),
        ),

        // Raised middle circular action button
        Positioned(
          top: -22,
          child: GestureDetector(
            onTap: centerAction.onTap == null
                ? null
                : () {
                    HapticFeedback.mediumImpact();
                    centerAction.onTap?.call();
                  },
            child: Container(
              width: 60,
              height: 60,
              padding: const EdgeInsets.all(4.5),
              decoration: BoxDecoration(
                color: Colors.white,
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFF0F172A).withOpacity(0.10),
                    blurRadius: 12,
                    offset: const Offset(0, -2),
                  ),
                ],
              ),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 220),
                decoration: BoxDecoration(
                  color: centerAction.color,
                  shape: BoxShape.circle,
                  boxShadow: [
                    BoxShadow(
                      color: centerAction.color.withOpacity(0.42),
                      blurRadius: 12,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                child: Center(
                  child: centerAction.isLoading
                      ? const SizedBox(
                          width: 22,
                          height: 22,
                          child: CircularProgressIndicator(
                            color: Colors.white,
                            strokeWidth: 2.5,
                          ),
                        )
                      : Icon(
                          centerAction.icon,
                          color: Colors.white,
                          size: 26,
                        ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildSideItem(NavBarItemData item) {
    final isSelected = currentIndex == item.index;
    final color = isSelected ? AppTheme.primary : const Color(0xFF94A3B8);

    return Expanded(
      child: InkWell(
        onTap: () {
          HapticFeedback.selectionClick();
          onTap(item.index);
        },
        splashColor: AppTheme.primary.withOpacity(0.08),
        highlightColor: Colors.transparent,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            AnimatedContainer(
              duration: const Duration(milliseconds: 220),
              curve: Curves.easeOutCubic,
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
              decoration: BoxDecoration(
                color: isSelected ? AppTheme.primary.withOpacity(0.12) : Colors.transparent,
                borderRadius: BorderRadius.circular(14),
              ),
              child: AnimatedScale(
                scale: isSelected ? 1.08 : 1.0,
                duration: const Duration(milliseconds: 220),
                curve: Curves.easeOutBack,
                child: Icon(
                  isSelected ? item.activeIcon : item.icon,
                  color: color,
                  size: 22,
                ),
              ),
            ),
            const SizedBox(height: 3),
            Text(
              item.label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 10.5,
                fontWeight: isSelected ? FontWeight.w800 : FontWeight.w600,
                color: color,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
