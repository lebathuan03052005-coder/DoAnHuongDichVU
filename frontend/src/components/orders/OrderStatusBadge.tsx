import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { OrderStatus } from '../../types';

const CONFIG: Record<OrderStatus, { label: string; bg: string; text: string }> = {
  COMPLETED: { label: 'Hoàn tất', bg: '#DCFCE7', text: '#166534' },
  PENDING: { label: 'Đang xử lý', bg: '#FEF3C7', text: '#92400E' },
  CANCELLED: { label: 'Đã huỷ', bg: '#FEE2E2', text: '#991B1B' },
};

interface OrderStatusBadgeProps {
  status: OrderStatus;
}

export const OrderStatusBadge: React.FC<OrderStatusBadgeProps> = ({ status }) => {
  const config = CONFIG[status];
  return (
    <View style={[styles.badge, { backgroundColor: config.bg }]}>
      <Text style={[styles.text, { color: config.text }]}>{config.label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
  },
});
