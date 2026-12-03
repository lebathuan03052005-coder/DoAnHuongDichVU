import React, { useCallback, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../../constants/Colors';
import { useApp } from '../../../context/AppContext';
import { getStockLevel, StockLevel } from '../../../utils/inventory';
import { ScreenHeader } from '../../../components/common/ScreenHeader';
import { SegmentedTabs } from '../../../components/common/SegmentedTabs';
import { EmptyState } from '../../../components/common/EmptyState';
import { InlineBranchPicker } from '../../../components/common/InlineBranchPicker';
import { PagerFooter } from '../../../components/common/PagerFooter';
import { InventorySummaryCard } from '../../../components/inventory/InventorySummaryCard';
import { InventoryRow } from '../../../components/inventory/InventoryRow';
import { StockTransferCard } from '../../../components/inventory/StockTransferCard';
import { ShortageReportModal } from '../../../components/inventory/ShortageReportModal';
import { StockTransferNote } from '../../../types';

type InventoryTab = 'STOCK' | 'TRANSFERS';
type StockFilter = 'ALL' | StockLevel;

const TAB_OPTIONS: { key: InventoryTab; label: string }[] = [
  { key: 'STOCK', label: 'Tồn kho' },
  { key: 'TRANSFERS', label: 'Phiếu kho' },
];

const FILTER_OPTIONS: { key: StockFilter; label: string }[] = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'OUT', label: 'Hết hàng' },
  { key: 'LOW', label: 'Sắp hết' },
  { key: 'OK', label: 'Còn hàng' },
];

/** Số sản phẩm hiển thị trên mỗi trang của danh sách tồn kho */
const PAGE_SIZE = 8;

export default function InventoryScreen() {
  const { currentBranch, allBranches, switchBranch, transfers, updateTransferStatus, inventory, refreshAll, can } =
    useApp();
  const branchNameOf = useCallback((branchId?: string) =>
    allBranches.find((branch) => branch.id === branchId)?.name ?? 'Không xác định', [allBranches]);
  const [tab, setTab] = useState<InventoryTab>('STOCK');
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState<StockFilter>('ALL');
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  /** Phiếu đang mở form báo thiếu */
  const [shortageTarget, setShortageTarget] = useState<StockTransferNote | null>(null);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshAll();
    } finally {
      setRefreshing(false);
    }
  }, [refreshAll]);

  const branchItems = useMemo(
    () => inventory.filter((item) => item.branchId === currentBranch.id),
    [inventory, currentBranch.id]
  );

  const levelCounts = useMemo(() => {
    const counts: Record<StockLevel, number> = { OUT: 0, LOW: 0, OK: 0 };
    branchItems.forEach((item) => {
      counts[getStockLevel(item)] += 1;
    });
    return counts;
  }, [branchItems]);

  const filteredItems = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return branchItems.filter((item) => {
      if (level !== 'ALL' && getStockLevel(item) !== level) return false;
      if (!keyword) return true;
      return (
        item.name.toLowerCase().includes(keyword) || item.sku.toLowerCase().includes(keyword)
      );
    });
  }, [branchItems, level, query]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filteredItems.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const summary = useMemo(() => {
    const value = branchItems.reduce((sum, item) => sum + item.currentStock * item.price, 0);
    return { total: branchItems.length, low: levelCounts.LOW, out: levelCounts.OUT, value };
  }, [branchItems, levelCounts]);

  const branchTransfers = useMemo(
    () =>
      transfers
        .filter(
          (note) => note.toBranchId === currentBranch.id || note.fromBranchId === currentBranch.id
        )
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [transfers, currentBranch.id]
  );

  const selectLevel = (key: StockFilter) => {
    setLevel(key);
    setPage(1);
  };

  const changeQuery = (value: string) => {
    setQuery(value);
    setPage(1);
  };

  /** Nhận hàng / huỷ phiếu; lỗi đã được ToastContext hiển thị */
  const handleTransferAction = async (noteId: string, status: 'RECEIVED' | 'CANCELLED') => {
    try {
      await updateTransferStatus(noteId, status);
    } catch {
      // Bỏ qua, thông báo lỗi do context xử lý
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScreenHeader
        title="Sản phẩm"
        subtitleNode={
          <InlineBranchPicker
            value={currentBranch.id}
            onSelect={(branchId) => {
              switchBranch(branchId);
              setPage(1);
            }}
          />
        }
      />

      <SegmentedTabs options={TAB_OPTIONS} selected={tab} onSelect={setTab} />

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
      >
        {tab === 'STOCK' ? (
          <>
            <InventorySummaryCard
              totalItems={summary.total}
              lowStockCount={summary.low}
              outOfStockCount={summary.out}
              stockValue={summary.value}
            />

            <View style={styles.searchBox}>
              <Ionicons name="search-outline" size={18} color={Colors.textMuted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Tìm theo tên sản phẩm hoặc SKU"
                placeholderTextColor={Colors.textMuted}
                value={query}
                onChangeText={changeQuery}
                autoCorrect={false}
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipBar}
              contentContainerStyle={styles.chipBarContent}
              keyboardShouldPersistTaps="handled"
            >
              {FILTER_OPTIONS.map((option) => {
                const isActive = option.key === level;
                return (
                  <TouchableOpacity
                    key={option.key}
                    style={[styles.chip, isActive && styles.chipActive]}
                    activeOpacity={0.8}
                    onPress={() => selectLevel(option.key)}
                  >
                    <Text style={[styles.chipText, isActive && styles.chipTextActive]}>
                      {option.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {filteredItems.length === 0 ? (
              <EmptyState
                icon="cube-outline"
                title="Không tìm thấy sản phẩm"
                description="Thử bộ lọc khác hoặc chuyển sang chi nhánh khác."
              />
            ) : (
              pageItems.map((item) => <InventoryRow key={item.id} item={item} />)
            )}
          </>
        ) : branchTransfers.length === 0 ? (
          <EmptyState
            icon="swap-horizontal-outline"
            title="Chưa có phiếu kho"
            description="Các phiếu nhập và chuyển kho của chi nhánh sẽ hiển thị tại đây."
          />
        ) : (
          branchTransfers.map((note) => {
            const canRespond =
              can('inventory') && note.status === 'PENDING' && note.toBranchId === currentBranch.id;
            return (
              <StockTransferCard
                key={note.id}
                note={note}
                branchName={branchNameOf}
                onReceive={
                  canRespond ? () => handleTransferAction(note.id, 'RECEIVED') : undefined
                }
                onReportShortage={canRespond ? () => setShortageTarget(note) : undefined}
                onCancel={
                  canRespond ? () => handleTransferAction(note.id, 'CANCELLED') : undefined
                }
              />
            );
          })
        )}

        <View style={styles.bottomSpacer} />
      </ScrollView>

      <ShortageReportModal
        key={shortageTarget?.id ?? 'no-shortage'}
        note={shortageTarget}
        onClose={() => setShortageTarget(null)}
        onSubmit={async ({ shortageItems, shortageNote }) => {
          if (!shortageTarget) return;
          try {
            await updateTransferStatus(shortageTarget.id, 'SHORTAGE', {
              shortageItems,
              shortageNote,
            });
            setShortageTarget(null);
          } catch {
            // Lỗi đã được ToastContext hiển thị
          }
        }}
      />

      {tab === 'STOCK' && (
        <PagerFooter
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={filteredItems.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      )}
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
    paddingTop: 4,
    paddingBottom: 20,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    marginHorizontal: 20,
    marginBottom: 12,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.textPrimary,
    paddingVertical: 0,
  },
  chipBar: {
    flexGrow: 0,
    marginBottom: 12,
  },
  chipBarContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
  },
  chip: {
    minHeight: 32,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  bottomSpacer: {
    height: 12,
  },
});
