import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Colors } from '../../constants/Colors';
import { formatCurrency } from '../../utils/format';

interface InventorySummaryCardProps {
  totalItems: number;
  lowStockCount: number;
  outOfStockCount: number;
  stockValue: number;
  showStockValue?: boolean;
}

export const InventorySummaryCard: React.FC<InventorySummaryCardProps> = ({
  totalItems,
  lowStockCount,
  outOfStockCount,
  stockValue,
  showStockValue = true,
}) => {
  return (
    <View style={styles.card}>
      {showStockValue && (
        <>
          <Text style={styles.label}>Giá trị tồn kho</Text>
          <Text style={styles.amount}>{formatCurrency(stockValue)}</Text>
          <View style={styles.divider} />
        </>
      )}

      <View style={styles.statsRow}>
        <View style={styles.statCol}>
          <Text style={styles.statValue}>{totalItems}</Text>
          <Text style={styles.statLabel}>Mặt hàng</Text>
        </View>
        <View style={styles.statCol}>
          <Text style={[styles.statValue, styles.warningValue]}>{lowStockCount}</Text>
          <Text style={styles.statLabel}>Sắp hết</Text>
        </View>
        <View style={styles.statCol}>
          <Text style={[styles.statValue, styles.dangerValue]}>{outOfStockCount}</Text>
          <Text style={styles.statLabel}>Hết hàng</Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.primary,
    borderRadius: 20,
    marginHorizontal: 20,
    padding: 18,
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '500',
  },
  amount: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 4,
    letterSpacing: -0.5,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginVertical: 14,
  },
  statsRow: {
    flexDirection: 'row',
  },
  statCol: {
    flex: 1,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  warningValue: {
    color: '#FDE68A',
  },
  dangerValue: {
    color: '#FCA5A5',
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 2,
  },
});
