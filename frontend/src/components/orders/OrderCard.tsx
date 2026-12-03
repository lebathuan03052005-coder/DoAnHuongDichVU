import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { Order } from '../../types';
import { formatCurrency, formatTime, isToday, formatShortDate } from '../../utils/format';
import { OrderStatusBadge } from './OrderStatusBadge';

interface OrderCardProps {
  order: Order;
  onPress?: () => void;
}

export const OrderCard: React.FC<OrderCardProps> = ({ order, onPress }) => {
  const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const timeLabel = isToday(order.createdAt)
    ? `Hôm nay · ${formatTime(order.createdAt)}`
    : `${formatShortDate(order.createdAt)} · ${formatTime(order.createdAt)}`;

  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.75} onPress={onPress}>
      <View style={styles.iconBox}>
        <Ionicons name="receipt-outline" size={20} color={Colors.primary} />
      </View>

      <View style={styles.infoCol}>
        <Text style={styles.code} numberOfLines={1}>
          {order.code}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {order.cashierName} · {itemCount} sản phẩm
        </Text>
        <Text style={styles.time}>{timeLabel}</Text>
      </View>

      <View style={styles.rightCol}>
        <Text style={styles.amount}>{formatCurrency(order.totalAmount)}</Text>
        <OrderStatusBadge status={order.status} />
      </View>

      <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} style={styles.chevron} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 14,
    marginHorizontal: 20,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#EBF4F0',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  infoCol: {
    flex: 1,
  },
  code: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  meta: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  time: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
  },
  rightCol: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  amount: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  chevron: {
    marginLeft: 6,
  },
});
