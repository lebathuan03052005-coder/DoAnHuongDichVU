import React, { useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { formatCurrency } from '../../utils/format';

const CATEGORIES = ['Đồ uống', 'Sữa & trứng', 'Thực phẩm', 'Bánh kẹo', 'Gia vị', 'Hóa phẩm'];
const UNITS = ['chai', 'lon', 'hộp', 'gói', 'bộ'];
const SUPPLIERS = [
  'Công ty TNHH Nước giải khát Sài Gòn',
  'Nhà phân phối Vinamilk TP.HCM',
  'Công ty TNHH Thực phẩm Á Châu',
  'Nhà phân phối Unilever Việt Nam',
];

/** Biên lợi nhuận gộp dự kiến trên giá bán (mock): 40% */
const GROSS_MARGIN = 0.4;

const onlyDigits = (value: string): string => value.replace(/[^0-9]/g, '').slice(0, 12);

const displayDigits = (digits: string): string =>
  digits ? Number(digits).toLocaleString('vi-VN') : '';

export interface NewProductDraft {
  name: string;
  sku: string;
  barcode: string;
  category: string;
  unit: string;
  supplier: string;
  importPrice: number;
  sellingPrice: number;
  quantity: number;
}

interface NewProductModalProps {
  initialName: string;
  nextSku: string;
  onClose: () => void;
  onSubmit: (product: NewProductDraft) => void;
}

type OpenSelect = 'category' | 'unit' | 'supplier' | null;

export const NewProductModal: React.FC<NewProductModalProps> = ({
  initialName,
  nextSku,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState(initialName);
  const [barcode, setBarcode] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [unit, setUnit] = useState(UNITS[0]);
  const [supplier, setSupplier] = useState(SUPPLIERS[0]);
  const [suppliers, setSuppliers] = useState(SUPPLIERS);
  const [supplierInput, setSupplierInput] = useState('');
  const [addingSupplier, setAddingSupplier] = useState(false);
  const [priceDigits, setPriceDigits] = useState('');
  const [quantityDigits, setQuantityDigits] = useState('1');
  const [openSelect, setOpenSelect] = useState<OpenSelect>(null);
  const [photoHint, setPhotoHint] = useState(false);

  const importPrice = Number(priceDigits) || 0;
  const quantity = Number(quantityDigits) || 0;
  const sellingPrice = importPrice
    ? Math.round(importPrice / (1 - GROSS_MARGIN) / 1000) * 1000
    : 0;
  const grossProfit = Math.max(0, sellingPrice - importPrice);
  const marginPercent = sellingPrice ? (grossProfit / sellingPrice) * 100 : 0;
  const lineTotal = importPrice * quantity;

  const canSubmit = name.trim().length > 0 && importPrice > 0 && quantity > 0;

  const selectLabel = useMemo(
    () => ({ category, unit, supplier }),
    [category, unit, supplier]
  );

  const saveSupplier = () => {
    const value = supplierInput.trim();
    if (!value) {
      setAddingSupplier(false);
      return;
    }
    setSuppliers((prev) => [...prev, value]);
    setSupplier(value);
    setSupplierInput('');
    setAddingSupplier(false);
  };

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit({
      name: name.trim(),
      sku: nextSku,
      barcode: barcode.trim(),
      category,
      unit,
      supplier,
      importPrice,
      sellingPrice,
      quantity,
    });
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
          <View style={styles.header}>
            <TouchableOpacity style={styles.backBtn} activeOpacity={0.7} onPress={onClose}>
              <Ionicons name="chevron-back" size={20} color={Colors.textPrimary} />
            </TouchableOpacity>
            <View style={styles.headerText}>
              <Text style={styles.headerTitle}>Thêm sản phẩm mới</Text>
              <Text style={styles.headerSubtitle}>Thêm vào danh mục và phiếu nhập</Text>
            </View>
            <View style={styles.codePill}>
              <Text style={styles.codeText}>{nextSku}</Text>
            </View>
          </View>

          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Ảnh sản phẩm */}
            <Text style={styles.sectionTitle}>Ảnh sản phẩm</Text>
            <View style={styles.photoBox}>
              <View style={styles.photoIcon}>
                <Ionicons name="camera-outline" size={24} color={Colors.primary} />
              </View>
              <Text style={styles.photoTitle}>Thêm ảnh sản phẩm</Text>
              <Text style={styles.photoDesc}>Chụp ảnh hoặc chọn ảnh từ thư viện</Text>
              <View style={styles.photoActions}>
                <TouchableOpacity
                  style={styles.photoPrimary}
                  activeOpacity={0.85}
                  onPress={() => setPhotoHint(true)}
                >
                  <Ionicons name="camera" size={15} color="#FFFFFF" />
                  <Text style={styles.photoPrimaryText}>Chụp ảnh</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.photoSecondary}
                  activeOpacity={0.85}
                  onPress={() => setPhotoHint(true)}
                >
                  <Ionicons name="image-outline" size={15} color={Colors.textPrimary} />
                  <Text style={styles.photoSecondaryText}>Thư viện</Text>
                </TouchableOpacity>
              </View>
              {photoHint && (
                <Text style={styles.photoHint}>
                  Chọn ảnh sẽ khả dụng khi nối thư viện ảnh của thiết bị.
                </Text>
              )}
            </View>

            {/* Thông tin sản phẩm */}
            <Text style={styles.sectionTitle}>Thông tin sản phẩm</Text>
            <View style={styles.card}>
              <Text style={styles.label}>Tên sản phẩm *</Text>
              <TextInput
                style={[styles.field, styles.fieldInput]}
                value={name}
                onChangeText={setName}
                placeholder="VD: Bánh su kem"
                placeholderTextColor={Colors.textMuted}
              />

              <View style={styles.fieldRow}>
                <View style={styles.fieldCol}>
                  <Text style={styles.label}>Mã vạch</Text>
                  <View style={styles.field}>
                    <TextInput
                      style={styles.flexInput}
                      value={barcode ? Number(barcode).toLocaleString('vi-VN') : ''}
                      onChangeText={(text) => setBarcode(onlyDigits(text))}
                      placeholder="893 600 123 4567"
                      placeholderTextColor={Colors.textMuted}
                      keyboardType="number-pad"
                    />
                    <Ionicons name="scan-outline" size={18} color={Colors.textSecondary} />
                  </View>
                </View>
                <View style={styles.fieldColSmall}>
                  <Text style={styles.label}>Mã sản phẩm</Text>
                  <View style={[styles.field, styles.fieldReadonly]}>
                    <Text style={styles.readonlyText}>{nextSku}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.fieldRow}>
                <View style={styles.fieldCol}>
                  <Text style={styles.label}>Danh mục *</Text>
                  <TouchableOpacity
                    style={styles.field}
                    activeOpacity={0.75}
                    onPress={() =>
                      setOpenSelect((current) => (current === 'category' ? null : 'category'))
                    }
                  >
                    <Text style={styles.fieldText}>{selectLabel.category}</Text>
                    <Ionicons
                      name={openSelect === 'category' ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color={Colors.textSecondary}
                    />
                  </TouchableOpacity>
                </View>
                <View style={styles.fieldCol}>
                  <Text style={styles.label}>Đơn vị *</Text>
                  <TouchableOpacity
                    style={styles.field}
                    activeOpacity={0.75}
                    onPress={() =>
                      setOpenSelect((current) => (current === 'unit' ? null : 'unit'))
                    }
                  >
                    <Text style={styles.fieldText}>{selectLabel.unit}</Text>
                    <Ionicons
                      name={openSelect === 'unit' ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color={Colors.textSecondary}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {openSelect === 'category' && (
                <OptionList
                  options={CATEGORIES}
                  selected={category}
                  onSelect={(value) => {
                    setCategory(value);
                    setOpenSelect(null);
                  }}
                />
              )}
              {openSelect === 'unit' && (
                <OptionList
                  options={UNITS}
                  selected={unit}
                  onSelect={(value) => {
                    setUnit(value);
                    setOpenSelect(null);
                  }}
                />
              )}
            </View>

            {/* Nhà cung cấp và giá */}
            <Text style={styles.sectionTitle}>Nhà cung cấp và giá</Text>
            <View style={styles.card}>
              <Text style={styles.label}>Nhà cung cấp *</Text>
              <TouchableOpacity
                style={styles.field}
                activeOpacity={0.75}
                onPress={() =>
                  setOpenSelect((current) => (current === 'supplier' ? null : 'supplier'))
                }
              >
                <Text style={styles.fieldText} numberOfLines={1}>
                  {supplier}
                </Text>
                <Ionicons
                  name={openSelect === 'supplier' ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={Colors.textSecondary}
                />
              </TouchableOpacity>

              {openSelect === 'supplier' && (
                <OptionList
                  options={suppliers}
                  selected={supplier}
                  onSelect={(value) => {
                    setSupplier(value);
                    setOpenSelect(null);
                  }}
                />
              )}

              {addingSupplier ? (
                <View style={styles.supplierInputRow}>
                  <TextInput
                    style={[styles.field, styles.flexInput, styles.fieldInput]}
                    value={supplierInput}
                    onChangeText={setSupplierInput}
                    placeholder="Tên nhà cung cấp mới"
                    placeholderTextColor={Colors.textMuted}
                  />
                  <TouchableOpacity
                    style={styles.supplierSaveBtn}
                    activeOpacity={0.85}
                    onPress={saveSupplier}
                  >
                    <Text style={styles.supplierSaveText}>Lưu</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setAddingSupplier(true)}
                  style={styles.addSupplierLink}
                >
                  <Ionicons name="add" size={14} color={Colors.primary} />
                  <Text style={styles.addSupplierText}>Thêm nhà cung cấp mới</Text>
                </TouchableOpacity>
              )}

              <Text style={[styles.label, styles.labelSpaced]}>Giá nhập kho (đ) *</Text>
              <TextInput
                style={[styles.field, styles.fieldInput]}
                value={displayDigits(priceDigits)}
                onChangeText={(text) => setPriceDigits(onlyDigits(text))}
                placeholder="0"
                placeholderTextColor={Colors.textMuted}
                keyboardType="number-pad"
              />

              <View style={styles.profitRow}>
                <Text style={styles.profitLabel}>Lãi gộp dự kiến</Text>
                <Text style={styles.profitValue}>
                  {formatCurrency(grossProfit)} ·{' '}
                  {marginPercent.toFixed(1).replace('.', ',')}%
                </Text>
              </View>
            </View>

            {/* Số lượng nhập lần này */}
            <Text style={styles.sectionTitle}>Số lượng nhập lần này</Text>
            <View style={styles.card}>
              <View style={styles.fieldRow}>
                <View style={styles.fieldCol}>
                  <Text style={styles.label}>Số lượng nhập *</Text>
                  <TextInput
                    style={[styles.field, styles.fieldInput]}
                    value={quantityDigits}
                    onChangeText={(text) => setQuantityDigits(onlyDigits(text).slice(0, 4))}
                    placeholder="0"
                    placeholderTextColor={Colors.textMuted}
                    keyboardType="number-pad"
                  />
                </View>
                <View style={styles.fieldCol}>
                  <Text style={styles.label}>Thành tiền</Text>
                  <View style={[styles.field, styles.fieldReadonly]}>
                    <Text style={styles.totalText}>{formatCurrency(lineTotal)}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.infoBox}>
                <Ionicons name="information-circle-outline" size={18} color={Colors.primary} />
                <Text style={styles.infoText}>
                  Sản phẩm mới sẽ được thêm vào danh mục và hiển thị ở tất cả chi nhánh.
                </Text>
              </View>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.cancelBtn}
              activeOpacity={0.7}
              onPress={onClose}
            >
              <Text style={styles.cancelText}>Hủy</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.submitBtn, !canSubmit && styles.submitBtnDisabled]}
              activeOpacity={0.85}
              disabled={!canSubmit}
              onPress={handleSubmit}
            >
              <Text style={styles.submitText}>Thêm vào phiếu nhập</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
};

const OptionList: React.FC<{
  options: string[];
  selected: string;
  onSelect: (value: string) => void;
}> = ({ options, selected, onSelect }) => (
  <View style={styles.optionList}>
    {options.map((option) => (
      <TouchableOpacity
        key={option}
        style={styles.optionRow}
        activeOpacity={0.75}
        onPress={() => onSelect(option)}
      >
        <Text style={[styles.optionText, option === selected && styles.optionTextActive]}>
          {option}
        </Text>
        {option === selected && <Ionicons name="checkmark" size={16} color={Colors.primary} />}
      </TouchableOpacity>
    ))}
  </View>
);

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
    fontSize: 22,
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
  },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginTop: 16,
    marginBottom: 10,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: Colors.borderLight,
    padding: 14,
  },
  photoBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.primaryBorder,
    borderRadius: 18,
    backgroundColor: Colors.primaryLight,
    paddingVertical: 18,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  photoIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginTop: 10,
  },
  photoDesc: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 3,
  },
  photoActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  photoPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    paddingHorizontal: 12,
  },
  photoPrimaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  photoSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
  },
  photoSecondaryText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  photoHint: {
    fontSize: 10,
    color: Colors.textMuted,
    marginTop: 8,
    textAlign: 'center',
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
  field: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: '#F3F5F3',
    paddingHorizontal: 12,
    paddingVertical: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  fieldInput: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  fieldReadonly: {
    justifyContent: 'flex-start',
  },
  readonlyText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  flexInput: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
    padding: 0,
  },
  fieldText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  fieldCol: {
    flex: 1,
  },
  fieldColSmall: {
    width: 104,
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
  supplierInputRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  supplierSaveBtn: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  supplierSaveText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  addSupplierLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
  },
  addSupplierText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  profitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.primaryLight,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 12,
  },
  profitLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  profitValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  totalText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.primaryLight,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 16,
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
  submitBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnDisabled: {
    opacity: 0.45,
  },
  submitText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
