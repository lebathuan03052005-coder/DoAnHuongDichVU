import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { DailyOverview } from '../../types';

interface RevenueCardProps {
  overview: DailyOverview;
  label?: string;
  comparisonLabel?: string;
  onPress?: () => void;
}

export const RevenueCard: React.FC<RevenueCardProps> = ({
  overview,
  label = 'Doanh thu hôm nay',
  comparisonLabel = 'so với hôm qua',
  onPress,
}) => {
  const formattedRevenue = overview.todayRevenue.toLocaleString('vi-VN');
  const isGrowing = overview.revenueChangePercent > 0;
  const isDeclining = overview.revenueChangePercent < 0;

  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.9} onPress={onPress}>
      <View style={styles.headerRow}>
        <Text style={styles.cardLabel}>{label}</Text>
        <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.7)" />
      </View>

      <View style={styles.amountRow}>
        <Text style={styles.amountText}>{formattedRevenue}</Text>
        <Text style={styles.currencySymbol}>đ</Text>
      </View>

      <View style={styles.footerRow}>
        <View
          style={[
            styles.growthBadge,
            isDeclining && styles.growthBadgeDown,
            !isGrowing && !isDeclining && styles.growthBadgeFlat,
          ]}
        >
          <Ionicons
            name={isGrowing ? 'trending-up' : isDeclining ? 'trending-down' : 'remove'}
            size={14}
            color={isGrowing ? '#166534' : isDeclining ? '#991B1B' : Colors.textSecondary}
          />
          <Text
            style={[
              styles.growthText,
              isDeclining && styles.growthTextDown,
              !isGrowing && !isDeclining && styles.growthTextFlat,
            ]}
          >
            {overview.revenueChangePercent > 0 ? '+' : ''}
            {overview.revenueChangePercent}%
          </Text>
        </View>
        <Text style={styles.comparisonText}>{comparisonLabel}</Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.primary,
    borderRadius: 20,
    marginHorizontal: 20,
    padding: 20,
    marginBottom: 16,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 4,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardLabel: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '500',
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 16,
  },
  amountText: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  currencySymbol: {
    fontSize: 20,
    fontWeight: '700',
    color: '#86EFAC',
    marginLeft: 6,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  growthBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    marginRight: 10,
  },
  growthBadgeDown: {
    backgroundColor: '#FEE2E2',
  },
  growthBadgeFlat: {
    backgroundColor: '#E5E7EB',
  },
  growthText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#166534',
    marginLeft: 3,
  },
  growthTextDown: {
    color: '#991B1B',
  },
  growthTextFlat: {
    color: Colors.textSecondary,
  },
  comparisonText: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.75)',
  },
});
