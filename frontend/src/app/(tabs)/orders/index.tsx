import React, { useCallback, useMemo, useState } from 'react';
import { Modal, RefreshControl, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../../constants/Colors';
import { useApp } from '../../../context/AppContext';
import { OrderStatus } from '../../../types';
import { formatCurrency, isInCurrentMonth, isToday, isWithinLastDays } from '../../../utils/format';
import { ScreenHeader } from '../../../components/common/ScreenHeader';
import { SegmentedTabs } from '../../../components/common/SegmentedTabs';
import { FilterChips } from '../../../components/common/FilterChips';
import { EmptyState } from '../../../components/common/EmptyState';
import { ALL_BRANCHES, InlineBranchPicker } from '../../../components/common/InlineBranchPicker';
import { OrderCard } from '../../../components/orders/OrderCard';
import { OrderDetailModal } from '../../../components/orders/OrderDetailModal';

type DateFilter = 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH';
type StatusFilter = 'ALL' | OrderStatus;

const DATE_OPTIONS: { key: DateFilter; label: string }[] = [
  { key: 'TODAY', label: 'Hôm nay' },
  { key: 'THIS_WEEK', label: 'Tuần này' },
  { key: 'THIS_MONTH', label: 'Tháng này' },
];

const STATUS_OPTIONS: { key: StatusFilter; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'COMPLETED', label: 'Hoàn tất' },
  { key: 'PENDING', label: 'Đang xử lý' },
  { key: 'CANCELLED', label: 'Đã huỷ' },
];

const matchesDateFilter = (createdAt: string, filter: DateFilter): boolean => {
  if (filter === 'TODAY') return isToday(createdAt);
  if (filter === 'THIS_WEEK') return isWithinLastDays(createdAt, 7);
  return isInCurrentMonth(createdAt);
};

export default function OrdersScreen() {
  const { currentBranch, orders, staff, cancelOrder, refreshAll, can, switchBranch } = useApp();
  /** Chi nhánh đang xem đơn: id chi nhánh hoặc 'ALL' cho toàn hệ thống */
  const [branchFilter, setBranchFilter] = useState<string>(currentBranch.id);
  const [dateFilter, setDateFilter] = useState<DateFilter>('TODAY');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [cashierFilter, setCashierFilter] = useState<string>('ALL');
  const [cashierPickerVisible, setCashierPickerVisible] = useState(false);
  const [cashierSearch, setCashierSearch] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshAll();
    } finally {
      setRefreshing(false);
    }
  }, [refreshAll]);

  const filteredOrders = useMemo(
    () =>
      orders
        .filter((order) => branchFilter === ALL_BRANCHES || order.branchId === branchFilter)
        .filter((order) => matchesDateFilter(order.createdAt, dateFilter))
        .filter((order) => statusFilter === 'ALL' || order.status === statusFilter)
        .filter((order) => cashierFilter === 'ALL' || order.cashierId === cashierFilter)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [orders, branchFilter, dateFilter, statusFilter, cashierFilter]
  );

  const cashierOptions = useMemo(() => {
    const candidates = [
      ...staff.filter((member) =>
        member.isCashier &&
        (branchFilter === ALL_BRANCHES ||
          (member.branchIds?.length ? member.branchIds : [member.branchId]).includes(branchFilter))
      )
        .map((member) => ({ id: member.id, name: member.name })),
      ...orders.filter((order) => branchFilter === ALL_BRANCHES || order.branchId === branchFilter)
        .map((order) => ({ id: order.cashierId, name: order.cashierName })),
    ];
    const byId = new Map<string, { id: string; name: string }>();
    candidates.forEach((item) => byId.set(item.id, item));
    return [...byId.values()]
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  }, [staff, orders, branchFilter]);
  const selectedCashierName = cashierFilter === 'ALL'
    ? 'Tất cả thu ngân'
    : cashierOptions.find((option) => option.id === cashierFilter)?.name ?? 'Chọn thu ngân';
  const visibleCashiers = cashierOptions.filter((option) =>
    option.name.toLocaleLowerCase('vi').includes(cashierSearch.trim().toLocaleLowerCase('vi'))
  );

  const summary = useMemo(() => {
    const completed = filteredOrders.filter((order) => order.status === 'COMPLETED');
    return {
      count: filteredOrders.length,
      revenue: completed.reduce((sum, order) => sum + order.totalAmount, 0),
    };
  }, [filteredOrders]);

  const selectedOrder = orders.find((order) => order.id === selectedOrderId) ?? null;

  const handleCancelOrder = async (orderId: string, reason: string) => {
    try {
      await cancelOrder(orderId, reason);
      setSelectedOrderId(null);
    } catch {
      // Lỗi đã được ToastContext hiển thị; giữ nguyên modal để user thử lại
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
      >
        <ScreenHeader
          title="Đơn hàng"
          subtitleNode={
            <InlineBranchPicker
              value={branchFilter}
              onSelect={(branchId) => {
                setBranchFilter(branchId);
                setCashierFilter('ALL');
                if (branchId !== ALL_BRANCHES) switchBranch(branchId);
              }}
              includeAll
              allLabel="Tất cả chi nhánh"
            />
          }
        />

        <View style={styles.summaryCard}>
          <View>
            <Text style={styles.summaryLabel}>Đơn trong kỳ</Text>
            <Text style={styles.summaryValue}>{summary.count} đơn</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryRight}>
            <Text style={styles.summaryLabel}>Doanh thu hoàn tất</Text>
            <Text style={styles.summaryValue}>{formatCurrency(summary.revenue)}</Text>
          </View>
        </View>

        <SegmentedTabs options={DATE_OPTIONS} selected={dateFilter} onSelect={setDateFilter} />

        <FilterChips options={STATUS_OPTIONS} selected={statusFilter} onSelect={setStatusFilter} />

        <TouchableOpacity style={styles.cashierSelect} onPress={() => setCashierPickerVisible(true)} activeOpacity={0.8}>
          <Ionicons name="person-outline" size={17} color={Colors.textSecondary} />
          <Text style={styles.cashierSelectLabel}>Thu ngân</Text>
          <Text style={styles.cashierSelectValue} numberOfLines={1}>{selectedCashierName}</Text>
          <Ionicons name="chevron-down" size={17} color={Colors.textMuted} />
        </TouchableOpacity>

        {filteredOrders.length === 0 ? (
          <EmptyState
            icon="receipt-outline"
            title="Chưa có đơn hàng"
            description="Thử đổi bộ lọc thời gian hoặc trạng thái để xem đơn khác."
          />
        ) : (
          filteredOrders.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onPress={() => setSelectedOrderId(order.id)}
            />
          ))
        )}

        <View style={styles.bottomSpacer} />
      </ScrollView>

      <Modal visible={cashierPickerVisible} transparent animationType="fade" onRequestClose={() => setCashierPickerVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.cashierModal}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chọn thu ngân</Text>
              <TouchableOpacity onPress={() => setCashierPickerVisible(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={18} color={Colors.textMuted} />
              <TextInput
                value={cashierSearch}
                onChangeText={setCashierSearch}
                placeholder="Tìm tên thu ngân"
                placeholderTextColor={Colors.textMuted}
                style={styles.searchInput}
                autoCorrect={false}
              />
            </View>
            <ScrollView style={styles.cashierList} keyboardShouldPersistTaps="handled">
              <TouchableOpacity style={styles.cashierOption} onPress={() => {
                setCashierFilter('ALL'); setCashierPickerVisible(false); setCashierSearch('');
              }}>
                <Text style={styles.cashierOptionText}>Tất cả thu ngân</Text>
                {cashierFilter === 'ALL' && <Ionicons name="checkmark" size={19} color={Colors.primary} />}
              </TouchableOpacity>
              {visibleCashiers.map((cashier) => (
                <TouchableOpacity key={cashier.id} style={styles.cashierOption} onPress={() => {
                  setCashierFilter(cashier.id); setCashierPickerVisible(false); setCashierSearch('');
                }}>
                  <Text style={styles.cashierOptionText} numberOfLines={1}>{cashier.name}</Text>
                  {cashierFilter === cashier.id && <Ionicons name="checkmark" size={19} color={Colors.primary} />}
                </TouchableOpacity>
              ))}
              {visibleCashiers.length === 0 && <Text style={styles.noCashier}>Không tìm thấy thu ngân.</Text>}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <OrderDetailModal
        order={selectedOrder}
        onClose={() => setSelectedOrderId(null)}
        onCancelOrder={handleCancelOrder}
        cancelDisabled={!can('orders')}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: 20,
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  summaryDivider: {
    width: 1,
    height: 34,
    backgroundColor: Colors.border,
    marginHorizontal: 16,
  },
  summaryRight: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginTop: 4,
  },
  cashierSelect: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 20, marginBottom: 14, minHeight: 46,
    paddingHorizontal: 13, borderRadius: 12, backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.border,
  },
  cashierSelectLabel: { color: Colors.textSecondary, fontSize: 13, fontWeight: '600' },
  cashierSelectValue: { color: Colors.textPrimary, fontSize: 13, flex: 1, textAlign: 'right' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(17, 24, 39, 0.38)', justifyContent: 'center', padding: 24 },
  cashierModal: { maxHeight: '75%', borderRadius: 18, backgroundColor: Colors.surface, padding: 18 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  modalTitle: { color: Colors.textPrimary, fontSize: 17, fontWeight: '700' },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, paddingHorizontal: 11, backgroundColor: Colors.background, minHeight: 42, marginBottom: 8 },
  searchInput: { flex: 1, color: Colors.textPrimary, fontSize: 14, paddingVertical: 8 },
  cashierList: { flexGrow: 0, maxHeight: 360 },
  cashierOption: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4, borderBottomWidth: 1, borderBottomColor: Colors.borderLight },
  cashierOptionText: { color: Colors.textPrimary, fontSize: 14, flex: 1, marginRight: 10 },
  noCashier: { paddingVertical: 16, textAlign: 'center', color: Colors.textMuted, fontSize: 13 },
  bottomSpacer: {
    height: 16,
  },
});
