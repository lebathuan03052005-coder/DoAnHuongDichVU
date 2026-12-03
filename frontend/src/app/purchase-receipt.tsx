import React, { useMemo, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Colors } from '../constants/Colors';
import { productImage } from '../constants/productImages';
import { useApp } from '../context/AppContext';
import { InventoryItem } from '../types';
import { formatCurrency, formatDate } from '../utils/format';
import { getLastImportPrice, ItemPickerModal } from '../components/purchase/ItemPickerModal';
import { NewProductDraft, NewProductModal } from '../components/purchase/NewProductModal';
import {
  PurchaseSuccessView,
  ReceiptSummary,
} from '../components/purchase/PurchaseSuccessView';

const onlyDigits = (value: string): string => value.replace(/[^0-9]/g, '').slice(0, 12);

const displayDigits = (digits: string): string =>
  digits ? Number(digits).toLocaleString('vi-VN') : '';

/** Mốc thời gian để ngoài phạm vi render (rules of hooks: không gọi Date trong lúc render) */
const RECEIPT_DATE = formatDate(new Date());
const DEFAULT_QUANTITY = 10;
const MAX_QUANTITY = 999;

const SUPPLIERS = [
  'Công ty TNHH Nước giải khát Sài Gòn',
  'Nhà phân phối Vinamilk TP.HCM',
  'Công ty TNHH Thực phẩm Á Châu',
  'Nhà phân phối Unilever Việt Nam',
];

const SUPPLIER_BY_CATEGORY: Record<string, string> = {
  'Đồ uống': SUPPLIERS[0],
  'Sữa & trứng': SUPPLIERS[1],
  'Thực phẩm': SUPPLIERS[2],
  'Bánh kẹo': SUPPLIERS[2],
  'Gia vị': SUPPLIERS[2],
  'Hóa phẩm': SUPPLIERS[3],
};

let receiptSequence = 126;
const nextReceiptCode = (): string => `PN-0${receiptSequence++}`;

let lineSequence = 0;
const nextLineKey = (): string => `pl-${++lineSequence}`;

interface PurchaseLine {
  key: string;
  sku: string;
  name: string;
  unit: string;
  stock: number;
  quantity: number;
  priceDigits: string;
  supplier: string;
  isNew?: boolean;
  sellingPrice?: number;
  category?: string;
  barcode?: string;
}

const lineFromItem = (item: InventoryItem, quantity = DEFAULT_QUANTITY): PurchaseLine => ({
  key: nextLineKey(),
  sku: item.sku,
  name: item.name,
  unit: item.unit,
  stock: item.currentStock,
  quantity,
  priceDigits: String(getLastImportPrice(item) ?? ''),
  supplier: SUPPLIER_BY_CATEGORY[item.category] ?? SUPPLIERS[0],
  category: item.category,
});

export default function PurchaseScreen() {
  const {
    currentUser,
    allBranches,
    currentBranch,
    inventory,
    submitPurchase,
  } = useApp();

  /* Tham số do màn chọn mặt hàng truyền sang: mã sản phẩm vừa bấm, hoặc tên cần tạo mới */
  const params = useLocalSearchParams<{ sku?: string; newName?: string }>();
  const initialSku = typeof params.sku === 'string' ? params.sku : undefined;
  const initialNewName = typeof params.newName === 'string' ? params.newName : '';

  const [code, setCode] = useState<string>(() => nextReceiptCode());
  const [branchId, setBranchId] = useState(currentBranch.id);
  const [branchOpen, setBranchOpen] = useState(false);
  const [receiver, setReceiver] = useState(
    `${currentUser.name} · ${
      currentUser.staffRole ||
      (currentUser.role === 'ADMIN'
        ? 'Quản trị viên'
        : currentUser.role === 'MANAGER'
          ? 'Quản lý chi nhánh'
          : 'Nhân viên')
    }`
  );
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<PurchaseLine[]>(() => {
    const picked = initialSku
      ? inventory.find(
          (item) => item.sku === initialSku && item.branchId === currentBranch.id
        )
      : undefined;
    if (picked) return [lineFromItem(picked, 1)];
    /* Phiếu mới hoàn toàn: không tự điền sẵn mặt hàng nào */
    return [];
  });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(!!initialNewName);
  const [pendingName, setPendingName] = useState(initialNewName);
  const [supplierPickerKey, setSupplierPickerKey] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptSummary | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedBranch = allBranches.find((branch) => branch.id === branchId) ?? currentBranch;

  const nextSku = useMemo(() => {
    const max = inventory.reduce((acc, item) => {
      const match = /^SP-(\d+)$/.exec(item.sku);
      return match ? Math.max(acc, Number(match[1])) : acc;
    }, 0);
    return `SP-${String(max + 1).padStart(3, '0')}`;
  }, [inventory]);

  const totalQuantity = lines.reduce((sum, line) => sum + line.quantity, 0);
  const totalAmount = lines.reduce(
    (sum, line) => sum + line.quantity * (Number(line.priceDigits) || 0),
    0
  );
  const canSave =
    !submitting &&
    lines.length > 0 &&
    lines.every((line) => line.quantity > 0 && Number(line.priceDigits) > 0);

  const selectBranch = (id: string) => {
    setBranchId(id);
    /* Đổi chi nhánh nhận = phiếu mới cho chi nhánh đó, tồn kho hiển thị theo chi nhánh mới */
    setLines([]);
    setBranchOpen(false);
    setSupplierPickerKey(null);
  };

  const updateLine = (key: string, patch: Partial<PurchaseLine>) => {
    setLines((prev) =>
      prev.map((line) => (line.key === key ? { ...line, ...patch } : line))
    );
  };

  const changeQuantity = (line: PurchaseLine, delta: number) => {
    const next = Math.min(MAX_QUANTITY, Math.max(1, line.quantity + delta));
    updateLine(line.key, { quantity: next });
  };

  const removeLine = (key: string) => {
    setLines((prev) => prev.filter((line) => line.key !== key));
    if (supplierPickerKey === key) setSupplierPickerKey(null);
  };

  const handlePick = (item: InventoryItem) => {
    const existing = lines.find((line) => line.sku === item.sku);
    if (existing) {
      updateLine(existing.key, { quantity: Math.min(MAX_QUANTITY, existing.quantity + 1) });
    } else {
      setLines((prev) => [...prev, lineFromItem(item, 1)]);
    }
    setPickerOpen(false);
  };

  const handleCreateNew = (name: string) => {
    setPendingName(name);
    setPickerOpen(false);
    setFormOpen(true);
  };

  const handleFormClose = () => {
    setFormOpen(false);
    setPendingName('');
    // Form mở từ màn chọn mặt hàng thì quay lại màn đó, không mở lại bộ chọn
    if (initialNewName && router.canGoBack()) {
      router.back();
      return;
    }
    setPickerOpen(true);
  };

  const handleAddNewProduct = (draft: NewProductDraft) => {
    setLines((prev) => [
      ...prev,
      {
        key: nextLineKey(),
        sku: draft.sku,
        name: draft.name,
        unit: draft.unit,
        stock: 0,
        quantity: draft.quantity,
        priceDigits: String(draft.importPrice),
        supplier: draft.supplier,
        isNew: true,
        sellingPrice: draft.sellingPrice,
        category: draft.category,
        barcode: draft.barcode,
      },
    ]);
    setFormOpen(false);
    setPendingName('');
  };

  const handleSave = async () => {
    if (!canSave) return;
    setSubmitting(true);

    const newLines = lines.filter((line) => line.isNew);
    try {
      await submitPurchase({
        code,
        branchId,
        receiverName: receiver,
        note: note.trim() || undefined,
        newProducts: newLines.map((line) => ({
          sku: line.sku,
          name: line.name,
          category: line.category ?? 'Khác',
          unit: line.unit,
          price: line.sellingPrice ?? Math.round((Number(line.priceDigits) || 0) * 1.6),
          barcode: line.barcode,
        })),
        lines: lines.map((line) => ({
          sku: line.sku,
          branchId,
          quantity: line.quantity,
          importPrice: Number(line.priceDigits) || 0,
          supplier: line.supplier,
        })),
      });

      setReceipt({
        code,
        dateLabel: RECEIPT_DATE,
        branchName: selectedBranch.name,
        receiver,
        itemCount: lines.length,
        totalQty: totalQuantity,
        newCount: newLines.length,
        totalAmount,
        stocks: lines.map((line) => ({
          sku: line.sku,
          name: line.name,
          unit: line.unit,
          stockAfter: line.stock + line.quantity,
          delta: line.quantity,
          isNew: !!line.isNew,
        })),
      });
    } catch {
      // Lỗi đã được ToastContext hiển thị
    } finally {
      setSubmitting(false);
    }
  };

  /** Rời khỏi phiếu nhập: đóng modal nếu được, không thì quay về trang chủ */
  const leavePurchase = () => {
    if (router.canDismiss()) {
      router.dismissAll();
      return;
    }
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/');
  };

  /** Quay lại màn chọn mặt hàng nếu có, không thì rời khỏi luồng nhập hàng */
  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    leavePurchase();
  };

  const handleCreateAnother = () => {
    setCode(nextReceiptCode());
    setLines([]);
    setNote('');
    setReceipt(null);
  };

  if (receipt) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <PurchaseSuccessView
          receipt={receipt}
          onCreateAnother={handleCreateAnother}
          onGoHome={leavePurchase}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} activeOpacity={0.7} onPress={goBack}>
          <Ionicons name="chevron-back" size={20} color={Colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Nhập hàng</Text>
          <Text style={styles.headerSubtitle}>Ghi nhận hàng đã nhận vào kho</Text>
        </View>
        <View style={styles.codePill}>
          <Text style={styles.codeText}>{code}</Text>
        </View>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Thông tin phiếu nhập */}
        <Text style={styles.sectionTitle}>Thông tin phiếu nhập</Text>
        <View style={styles.card}>
          <View style={styles.fieldRow}>
            <View style={styles.fieldCol}>
              <Text style={styles.label}>Ngày nhập *</Text>
              <View style={styles.staticField}>
                <Text style={styles.fieldValue}>{RECEIPT_DATE}</Text>
                <Ionicons name="calendar-outline" size={18} color={Colors.primary} />
              </View>
            </View>

            <View style={styles.fieldCol}>
              <Text style={styles.label}>Chi nhánh nhận *</Text>
              <TouchableOpacity
                style={styles.staticField}
                activeOpacity={0.75}
                onPress={() => setBranchOpen((open) => !open)}
              >
                <Text style={styles.fieldValue} numberOfLines={1}>
                  {selectedBranch.name}
                </Text>
                <Ionicons
                  name={branchOpen ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={Colors.textSecondary}
                />
              </TouchableOpacity>
            </View>
          </View>

          {branchOpen && (
            <View style={styles.optionList}>
              {allBranches.map((branch) => (
                <TouchableOpacity
                  key={branch.id}
                  style={styles.optionRow}
                  activeOpacity={0.75}
                  onPress={() => selectBranch(branch.id)}
                >
                  <Text
                    style={[
                      styles.optionText,
                      branch.id === branchId && styles.optionTextActive,
                    ]}
                  >
                    {branch.name}
                  </Text>
                  {branch.id === branchId && (
                    <Ionicons name="checkmark" size={16} color={Colors.primary} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          )}

          <Text style={[styles.label, styles.labelSpaced]}>Người nhận hàng</Text>
          <TextInput
            style={[styles.staticField, styles.textInput, styles.receiverField]}
            value={receiver}
            onChangeText={setReceiver}
            placeholder="Tên người nhận hàng"
            placeholderTextColor={Colors.textMuted}
          />
        </View>

        {/* Mặt hàng nhập */}
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionTitle}>Mặt hàng nhập</Text>
          <Text style={styles.sectionMeta}>{lines.length} mặt hàng</Text>
        </View>

        <View style={styles.searchRow}>
          <TouchableOpacity
            style={styles.searchBox}
            activeOpacity={0.8}
            onPress={() => setPickerOpen(true)}
          >
            <Ionicons name="search-outline" size={18} color={Colors.textMuted} />
            <Text style={styles.searchPlaceholder}>Tìm hoặc chọn mặt hàng đã nhận</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.scanBtn}
            activeOpacity={0.85}
            onPress={() => setPickerOpen(true)}
          >
            <Ionicons name="scan-outline" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {lines.length === 0 && (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIcon}>
              <Ionicons name="cube-outline" size={26} color={Colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>Phiếu nhập đang trống</Text>
            <Text style={styles.emptyDesc}>
              Chọn mặt hàng đã có trong kho hoặc tạo sản phẩm mới để bắt đầu nhập hàng.
            </Text>
            <TouchableOpacity
              style={styles.emptyBtn}
              activeOpacity={0.85}
              onPress={() => setPickerOpen(true)}
            >
              <Ionicons name="add" size={16} color="#FFFFFF" />
              <Text style={styles.emptyBtnText}>Chọn mặt hàng</Text>
            </TouchableOpacity>
          </View>
        )}

        {lines.map((line) => {
          const importPrice = Number(line.priceDigits) || 0;
          return (
            <View key={line.key} style={styles.lineCard}>
              <View style={styles.lineHeader}>
                <ItemThumb sku={line.sku} size={52} />
                <View style={styles.lineInfo}>
                  <View style={styles.lineNameRow}>
                    <Text style={styles.lineName} numberOfLines={1}>
                      {line.name}
                    </Text>
                    {line.isNew && (
                      <View style={styles.newBadge}>
                        <Text style={styles.newBadgeText}>Mới</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.lineMeta}>
                    {line.sku} · {line.unit}
                  </Text>
                  <View style={styles.stockPill}>
                    <Text style={styles.stockText}>
                      Tồn kho: {line.stock} → {line.stock + line.quantity}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.trashBtn}
                  activeOpacity={0.75}
                  onPress={() => removeLine(line.key)}
                >
                  <Ionicons name="trash-outline" size={16} color="#DC2626" />
                </TouchableOpacity>
              </View>

              <View style={styles.divider} />

              <Text style={styles.label}>Nhà cung cấp *</Text>
              <TouchableOpacity
                style={styles.supplierField}
                activeOpacity={0.75}
                onPress={() =>
                  setSupplierPickerKey((current) => (current === line.key ? null : line.key))
                }
              >
                <Ionicons name="storefront-outline" size={16} color={Colors.primary} />
                <Text style={styles.supplierText} numberOfLines={1}>
                  {line.supplier}
                </Text>
                <Ionicons
                  name={supplierPickerKey === line.key ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={Colors.textSecondary}
                />
              </TouchableOpacity>

              {supplierPickerKey === line.key && (
                <View style={styles.optionList}>
                  {SUPPLIERS.map((supplier) => (
                    <TouchableOpacity
                      key={supplier}
                      style={styles.optionRow}
                      activeOpacity={0.75}
                      onPress={() => {
                        updateLine(line.key, { supplier });
                        setSupplierPickerKey(null);
                      }}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          line.supplier === supplier && styles.optionTextActive,
                        ]}
                        numberOfLines={1}
                      >
                        {supplier}
                      </Text>
                      {line.supplier === supplier && (
                        <Ionicons name="checkmark" size={16} color={Colors.primary} />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <View style={[styles.fieldRow, styles.lineFieldsRow]}>
                <View style={styles.fieldCol}>
                  <Text style={styles.label}>Số lượng nhập *</Text>
                  <View style={styles.stepper}>
                    <TouchableOpacity
                      style={styles.stepperBtn}
                      activeOpacity={0.7}
                      onPress={() => changeQuantity(line, -1)}
                    >
                      <Ionicons name="remove" size={18} color={Colors.primary} />
                    </TouchableOpacity>
                    <Text style={styles.stepperValue}>{line.quantity}</Text>
                    <TouchableOpacity
                      style={styles.stepperBtn}
                      activeOpacity={0.7}
                      onPress={() => changeQuantity(line, 1)}
                    >
                      <Ionicons name="add" size={18} color={Colors.primary} />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.fieldCol}>
                  <Text style={styles.label}>Giá nhập kho (đ) *</Text>
                  <View style={[styles.staticField, styles.priceField]}>
                    <TextInput
                      style={[styles.textInput, styles.priceInput]}
                      value={displayDigits(line.priceDigits)}
                      onChangeText={(text) =>
                        updateLine(line.key, { priceDigits: onlyDigits(text) })
                      }
                      keyboardType="number-pad"
                      placeholder="0"
                      placeholderTextColor={Colors.textMuted}
                    />
                    <Text style={styles.priceSuffix}>đ / {line.unit}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.lineTotalRow}>
                <Text style={styles.lineTotalLabel}>Thành tiền</Text>
                <Text style={styles.lineTotalValue}>
                  {formatCurrency(line.quantity * importPrice)}
                </Text>
              </View>
            </View>
          );
        })}

        {/* Tổng kết phiếu nhập */}
        <Text style={styles.sectionTitle}>Tổng kết phiếu nhập</Text>
        <View style={styles.card}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Số mặt hàng</Text>
            <Text style={styles.summaryValue}>{lines.length} mặt hàng</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Tổng số lượng nhập</Text>
            <Text style={styles.summaryValue}>{totalQuantity} đơn vị</Text>
          </View>
          <View style={styles.divider} />
          <View style={[styles.summaryRow, styles.summaryTotalRow]}>
            <Text style={styles.summaryTotalLabel}>Tổng hóa đơn nhập</Text>
            <Text style={styles.summaryTotalValue}>{formatCurrency(totalAmount)}</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Ghi chú</Text>
        <View style={styles.noteCard}>
          <TextInput
            style={[styles.textInput, styles.noteInput]}
            value={note}
            onChangeText={setNote}
            placeholder="Hàng giao sáng thứ Sáu, đã kiểm tra số lượng và hạn sử dụng khi nhận."
            placeholderTextColor={Colors.textMuted}
            multiline
            textAlignVertical="top"
          />
        </View>

        <View style={styles.infoBox}>
          <Ionicons name="information-circle-outline" size={20} color={Colors.primary} />
          <View style={styles.infoTextCol}>
            <Text style={styles.infoTitle}>Tồn kho được cập nhật ngay</Text>
            <Text style={styles.infoDesc}>
              Số lượng nhập sẽ được cộng vào kho của chi nhánh sau khi bạn lưu phiếu.
            </Text>
          </View>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity style={styles.cancelBtn} activeOpacity={0.7} onPress={leavePurchase}>
          <Text style={styles.cancelText}>Hủy</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.saveBtn, !canSave && styles.saveBtnDisabled]}
          activeOpacity={0.85}
          disabled={!canSave}
          onPress={handleSave}
        >
          <Text style={styles.saveText}>Lưu phiếu nhập kho</Text>
        </TouchableOpacity>
      </View>

      {pickerOpen && (
        <ItemPickerModal
          branchId={branchId}
          existingSkus={lines.map((line) => line.sku)}
          onClose={() => setPickerOpen(false)}
          onPick={handlePick}
          onCreateNew={handleCreateNew}
        />
      )}

      {formOpen && (
        <NewProductModal
          initialName={pendingName}
          nextSku={nextSku}
          onClose={handleFormClose}
          onSubmit={handleAddNewProduct}
        />
      )}
    </SafeAreaView>
  );
}

const ItemThumb: React.FC<{ sku: string; size?: number }> = ({ sku, size = 44 }) => {
  const source = productImage(sku);
  if (!source) {
    return (
      <View style={[styles.thumb, styles.thumbEmpty, { width: size, height: size }]}>
        <Ionicons name="cube-outline" size={20} color={Colors.textMuted} />
      </View>
    );
  }
  return (
    <Image
      source={source}
      style={[styles.thumb, { width: size, height: size }]}
      resizeMode="cover"
    />
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  headerText: {
    flex: 1,
    marginLeft: 12,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  codePill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: Colors.primaryLight,
  },
  codeText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    letterSpacing: 0.4,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginTop: 18,
    marginBottom: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  sectionMeta: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 12,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.borderLight,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 10,
  },
  fieldCol: {
    flex: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  labelSpaced: {
    marginTop: 12,
  },
  staticField: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F3F5F3',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fieldValue: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  textInput: {
    fontSize: 13,
    color: Colors.textPrimary,
    padding: 0,
  },
  receiverField: {
    fontWeight: '600',
    backgroundColor: Colors.primaryLight,
  },
  optionList: {
    marginTop: 8,
    borderRadius: 12,
    backgroundColor: Colors.background,
    paddingVertical: 4,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  optionText: {
    flex: 1,
    fontSize: 13,
    color: Colors.textPrimary,
  },
  optionTextActive: {
    fontWeight: '700',
    color: Colors.primary,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  searchBox: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchPlaceholder: {
    flex: 1,
    fontSize: 13,
    color: Colors.textMuted,
  },
  scanBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    paddingHorizontal: 16,
    paddingVertical: 20,
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: Colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
    textAlign: 'center',
    marginTop: 12,
  },
  emptyDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
    marginTop: 6,
  },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    paddingHorizontal: 18,
    marginTop: 14,
  },
  emptyBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  lineCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: 14,
    marginBottom: 12,
  },
  lineHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  thumb: {
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
  },
  thumbEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  lineInfo: {
    flex: 1,
  },
  lineNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  lineName: {
    flexShrink: 1,
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  newBadge: {
    backgroundColor: Colors.primaryLight,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  newBadgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: Colors.primary,
  },
  lineMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  stockPill: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.primaryLight,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
    marginTop: 8,
  },
  stockText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  trashBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginVertical: 12,
  },
  supplierField: {
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.background,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  supplierText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  lineFieldsRow: {
    marginTop: 12,
  },
  stepper: {
    height: 44,
    borderRadius: 12,
    backgroundColor: '#F3F5F3',
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepperBtn: {
    width: 38,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    flex: 1,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  priceField: {
    paddingRight: 10,
  },
  priceInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  priceSuffix: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  lineTotalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  lineTotalLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  lineTotalValue: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
  },
  summaryLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  summaryValue: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  summaryTotalRow: {
    paddingTop: 2,
  },
  summaryTotalLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  summaryTotalValue: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.primary,
  },
  noteCard: {
    backgroundColor: Colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: 12,
  },
  noteInput: {
    minHeight: 58,
    fontSize: 13,
    lineHeight: 19,
  },
  infoBox: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: Colors.primaryLight,
    borderRadius: 16,
    padding: 14,
    marginTop: 16,
  },
  infoTextCol: {
    flex: 1,
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  infoDesc: {
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 16,
    marginTop: 3,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
  },
  cancelBtn: {
    minWidth: 64,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  saveBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.45,
  },
  saveText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
