import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { Order } from '../../types';
import { formatTime } from '../../utils/format';

interface RecentOrdersSectionProps {
  orders: Order[];
  onViewAll?: () => void;
  onSelectOrder?: (order: Order) => void;
}

export const RecentOrdersSection: React.FC<RecentOrdersSectionProps> = ({
  orders,
  onViewAll,
  onSelectOrder,
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Đơn hàng gần đây</Text>
        <TouchableOpacity activeOpacity={0.7} onPress={onViewAll}>
          <Text style={styles.viewAllText}>Xem tất cả</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.list}>
        {orders.map((order) => {
          const isCompleted = order.status === 'COMPLETED';
          const isCancelled = order.status === 'CANCELLED';
          const formattedAmount = order.totalAmount.toLocaleString('vi-VN') + 'đ';

          return (
            <TouchableOpacity
              key={order.id}
              style={styles.orderItem}
              activeOpacity={0.7}
              onPress={() => onSelectOrder && onSelectOrder(order)}
            >
              {/* Icon bên trái */}
              <View style={styles.iconBox}>
                <Ionicons name="receipt-outline" size={20} color={Colors.primary} />
              </View>

              {/* Thông tin ở giữa */}
              <View style={styles.infoCol}>
                <Text style={styles.orderCode}>{order.code}</Text>
                <Text style={styles.cashierTime}>
                  {order.cashierName} · {formatTime(order.createdAt)}
                </Text>
              </View>

              {/* Số tiền và trạng thái bên phải */}
              <View style={styles.rightCol}>
                <Text style={styles.amountText}>{formattedAmount}</Text>
                <View
                  style={[
                    styles.statusBadge,
                    isCompleted
                      ? styles.statusBadgeCompleted
                      : isCancelled
                        ? styles.statusBadgeCancelled
                        : styles.statusBadgeProcessing,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      isCompleted
                        ? styles.statusTextCompleted
                        : isCancelled
                          ? styles.statusTextCancelled
                          : styles.statusTextProcessing,
                    ]}
                  >
                    {isCompleted ? 'Hoàn tất' : isCancelled ? 'Đã huỷ' : 'Đang xử lý'}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 20,
    marginBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.primary,
  },
  list: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  orderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#EBF4F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  infoCol: {
    flex: 1,
  },
  orderCode: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 2,
  },
  cashierTime: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  rightCol: {
    alignItems: 'flex-end',
  },
  amountText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 4,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusBadgeCompleted: {
    backgroundColor: '#DCFCE7',
  },
  statusBadgeProcessing: {
    backgroundColor: '#FEF3C7',
  },
  statusBadgeCancelled: {
    backgroundColor: '#FEE2E2',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  statusTextCompleted: {
    color: '#166534',
  },
  statusTextProcessing: {
    color: '#92400E',
  },
  statusTextCancelled: {
    color: '#991B1B',
  },
});
