import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../constants/Colors';

interface StatsRowProps {
  orderCount: number;
  newOrdersDelta?: number;
  profitAmount: number | null;
  profitIsEstimated?: boolean;
}

export const StatsRow: React.FC<StatsRowProps> = ({
  orderCount,
  newOrdersDelta = 0,
  profitAmount,
  profitIsEstimated = false,
}) => {
  const formattedProfit =
    profitAmount === null ? 'Thiếu giá vốn' : profitAmount.toLocaleString('vi-VN') + 'đ';

  return (
    <View style={styles.container}>
      {/* Box Đơn hàng */}
      <View style={styles.statBox}>
        <Text style={styles.statLabel}>Đơn hàng</Text>
        <View style={styles.valRow}>
          <Text style={styles.statVal}>{orderCount}</Text>
          {newOrdersDelta !== 0 && (
            <Text style={styles.deltaText}>
              {newOrdersDelta > 0 ? '+' : ''}
              {newOrdersDelta} đơn
            </Text>
          )}
        </View>
      </View>

      {/* Box Lợi nhuận */}
      <View style={styles.statBox}>
        <Text style={styles.statLabel}>
          Lợi nhuận gộp{profitIsEstimated ? ' (ước tính)' : ''}
        </Text>
        <View style={styles.valRow}>
          <Text
            style={[
              styles.profitVal,
              profitAmount === null && styles.profitUnavailable,
            ]}
          >
            {formattedProfit}
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: 12,
    marginHorizontal: 20,
    marginBottom: 20,
  },
  statBox: {
    flex: 1,
    backgroundColor: Colors.surface,
    padding: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '500',
    marginBottom: 8,
  },
  valRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  statVal: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  deltaText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  profitVal: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  profitUnavailable: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
});
