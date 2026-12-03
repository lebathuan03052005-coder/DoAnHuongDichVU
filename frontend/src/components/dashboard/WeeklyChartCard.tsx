import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { SevenDayPoint } from '../../services/api/dashboardService';

interface WeeklyChartCardProps {
  points: SevenDayPoint[];
  onPressDetail?: () => void;
}

export const WeeklyChartCard: React.FC<WeeklyChartCardProps> = ({ points, onPressDetail }) => {
  const maxRevenue = Math.max(...points.map((point) => point.value), 0);
  const gridValues = [maxRevenue, (maxRevenue * 2) / 3, maxRevenue / 3];

  return (
    <View style={styles.card}>
      <TouchableOpacity
        style={styles.headerRow}
        activeOpacity={0.7}
        onPress={onPressDetail}
      >
        <View>
          <Text style={styles.title}>Doanh thu 7 ngày</Text>
          <Text style={styles.subTitle}>7 ngày gần nhất</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
      </TouchableOpacity>

      <View style={styles.chartWrapper}>
        <View style={styles.gridLines}>
          {gridValues.map((value, index) => (
            <View key={index} style={styles.gridLineRow}>
              <Text style={styles.gridLabel}>
                {value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}tr
              </Text>
              <View style={styles.gridLine} />
            </View>
          ))}
        </View>

        <View style={styles.barsContainer}>
          {points.map((item, index) => (
            <View key={`${item.day}-${index}`} style={styles.barCol}>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { height: `${item.heightPercent}%` },
                    item.isActive ? styles.barFillActive : styles.barFillInactive,
                  ]}
                />
              </View>
              <Text style={[styles.dayLabel, item.isActive && styles.dayLabelActive]}>
                {item.day}
              </Text>
            </View>
          ))}
        </View>
        {points.length === 0 || maxRevenue === 0 ? (
          <Text style={styles.emptyText}>Chưa có doanh thu trong 7 ngày gần nhất.</Text>
        ) : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 20,
    marginHorizontal: 20,
    padding: 18,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  subTitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  chartWrapper: {
    height: 150,
    position: 'relative',
    justifyContent: 'flex-end',
  },
  gridLines: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-between',
    paddingBottom: 24,
  },
  gridLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  gridLabel: {
    fontSize: 10,
    color: Colors.textMuted,
    width: 26,
  },
  gridLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#F3F4F6',
  },
  barsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: '100%',
    paddingLeft: 30,
    paddingRight: 6,
  },
  barCol: {
    alignItems: 'center',
    height: '100%',
    justifyContent: 'flex-end',
    width: 24,
  },
  barTrack: {
    flex: 1,
    width: 14,
    justifyContent: 'flex-end',
    borderRadius: 7,
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 7,
  },
  barFillInactive: {
    backgroundColor: '#D1E7DD',
  },
  barFillActive: {
    backgroundColor: Colors.primary,
  },
  dayLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 8,
  },
  dayLabelActive: {
    color: Colors.primary,
    fontWeight: '800',
  },
  emptyText: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: 56,
    fontSize: 12,
    color: Colors.textMuted,
  },
});
