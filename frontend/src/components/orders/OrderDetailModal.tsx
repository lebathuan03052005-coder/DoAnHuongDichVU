import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { Order } from '../../types';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { useToast } from '../../context/ToastContext';
import { OrderStatusBadge } from './OrderStatusBadge';

const CANCEL_REASONS = [
  'Khách đổi ý, không lấy hàng',
  'Nhập sai sản phẩm',
  'Không đủ hàng để giao',
  'Lý do khác',
];

interface OrderDetailModalProps {
  order: Order | null;
  onClose: () => void;
  onCancelOrder?: (orderId: string, reason: string) => void;
  /** Không có quyền huỷ đơn: nút vẫn hiển thị nhưng bị làm mờ, bấm không được. */
  cancelDisabled?: boolean;
}

export const OrderDetailModal: React.FC<OrderDetailModalProps> = ({
  order,
  onClose,
  onCancelOrder,
  cancelDisabled = false,
}) => {
  const { showError } = useToast();
  const [cancelStep, setCancelStep] = useState(false);
  const [reason, setReason] = useState(CANCEL_REASONS[0]);

  const close = () => {
    setCancelStep(false);
    onClose();
  };

  if (!order) return null;

  const canCancel = order.status !== 'CANCELLED';

  return (
    <Modal visible transparent animationType="slide" onRequestClose={close}>
      <Pressable style={styles.overlay} onPress={close}>
        <Pressable style={styles.sheet} onPress={() => {}}>
          <View style={styles.handle} />

          {cancelStep ? (
            <>
              <Text style={styles.sheetTitle}>Huỷ đơn {order.code}</Text>
              <Text style={styles.sheetSubtitle}>Chọn lý do huỷ đơn hàng</Text>

              {CANCEL_REASONS.map((option) => {
                const isSelected = option === reason;
                return (
                  <TouchableOpacity
                    key={option}
                    style={[styles.reasonRow, isSelected && styles.reasonRowActive]}
                    activeOpacity={0.8}
                    onPress={() => setReason(option)}
                  >
                    <Ionicons
                      name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                      size={18}
                      color={isSelected ? Colors.primary : Colors.textMuted}
                    />
                    <Text style={[styles.reasonText, isSelected && styles.reasonTextActive]}>
                      {option}
                    </Text>
                  </TouchableOpacity>
                );
              })}

              <View style={styles.footerRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.actionBtnGhost]}
                  activeOpacity={0.8}
                  onPress={() => setCancelStep(false)}
                >
                  <Text style={styles.actionBtnGhostText}>Quay lại</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.actionBtnDanger]}
                  activeOpacity={0.85}
                  onPress={() => {
                    onCancelOrder?.(order.id, reason);
                    setCancelStep(false);
                  }}
                >
                  <Text style={styles.actionBtnPrimaryText}>Xác nhận huỷ</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <>
              <View style={styles.headerRow}>
                <View style={styles.headerLeft}>
                  <Text style={styles.sheetTitle}>{order.code}</Text>
                  <Text style={styles.sheetSubtitle}>{formatDateTime(order.createdAt)}</Text>
                </View>
                <TouchableOpacity onPress={close} hitSlop={8}>
                  <Ionicons name="close" size={22} color={Colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={styles.badgeRow}>
                <OrderStatusBadge status={order.status} />
                <Text style={styles.cashierText}>Thu ngân: {order.cashierName}</Text>
              </View>

              <ScrollView style={styles.itemList} showsVerticalScrollIndicator={false}>
                {order.items.map((item) => (
                  <View key={item.id} style={styles.itemRow}>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={styles.itemMeta}>
                        {item.quantity} × {formatCurrency(item.price)}
                      </Text>
                    </View>
                    <Text style={styles.itemTotal}>{formatCurrency(item.total)}</Text>
                  </View>
                ))}

                {!!order.customerName && (
                  <View style={styles.metaBlock}>
                    <Text style={styles.metaLabel}>Khách hàng</Text>
                    <Text style={styles.metaValue}>
                      {order.customerName}
                      {order.customerPhone ? ` · ${order.customerPhone}` : ''}
                    </Text>
                  </View>
                )}

                {!!order.cancelReason && (
                  <View style={styles.metaBlock}>
                    <Text style={styles.metaLabel}>Lý do huỷ</Text>
                    <Text style={[styles.metaValue, styles.cancelReason]}>{order.cancelReason}</Text>
                  </View>
                )}
              </ScrollView>

              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Tổng thanh toán</Text>
                <Text style={styles.totalValue}>{formatCurrency(order.totalAmount)}</Text>
              </View>

              {canCancel && (
                <>
                  <TouchableOpacity
                    style={[
                      styles.actionBtn,
                      styles.actionBtnDanger,
                      cancelDisabled && styles.actionBtnDisabled,
                    ]}
                    activeOpacity={0.85}
                    accessibilityState={{ disabled: cancelDisabled }}
                    onPress={() => {
                      if (cancelDisabled) {
                        showError(undefined, 'Tài khoản của bạn không có quyền huỷ đơn hàng.');
                        return;
                      }
                      setCancelStep(true);
                    }}
                  >
                    <Text style={styles.actionBtnPrimaryText}>Huỷ đơn hàng</Text>
                  </TouchableOpacity>
                  {cancelDisabled && (
                    <Text style={styles.permissionNote}>
                      Tài khoản của bạn không có quyền huỷ đơn hàng.
                    </Text>
                  )}
                </>
              )}
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 28,
    maxHeight: '85%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    marginBottom: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flex: 1,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  sheetSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 3,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    marginBottom: 8,
  },
  cashierText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  itemList: {
    marginTop: 8,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.borderLight,
  },
  itemInfo: {
    flex: 1,
    paddingRight: 12,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  itemMeta: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  itemTotal: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  metaBlock: {
    marginTop: 14,
  },
  metaLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  metaValue: {
    fontSize: 13,
    color: Colors.textPrimary,
    marginTop: 3,
  },
  cancelReason: {
    color: '#991B1B',
    fontStyle: 'italic',
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    marginTop: 6,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  totalLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  totalValue: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.primary,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    marginTop: 8,
  },
  reasonRowActive: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primaryBorder,
  },
  reasonText: {
    fontSize: 14,
    color: Colors.textPrimary,
    flex: 1,
  },
  reasonTextActive: {
    fontWeight: '700',
    color: Colors.primary,
  },
  footerRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  actionBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnDanger: {
    backgroundColor: '#DC2626',
  },
  actionBtnDisabled: {
    opacity: 0.4,
  },
  permissionNote: {
    fontSize: 11,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 8,
  },
  actionBtnGhost: {
    backgroundColor: Colors.borderLight,
  },
  actionBtnGhostText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  actionBtnPrimaryText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
