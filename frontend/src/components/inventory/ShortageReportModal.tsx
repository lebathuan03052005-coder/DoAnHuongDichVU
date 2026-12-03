import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import { StockTransferNote, StockTransferShortageLine } from '../../types';

/** Đọc số từ ô nhập, ký tự không phải số coi như 0 */
const digitValue = (value: string): number => {
  const parsed = Number.parseInt(value.replace(/[^0-9]/g, ''), 10);
  return Number.isNaN(parsed) ? 0 : parsed;
};

interface ShortageReportModalProps {
  note: StockTransferNote | null;
  onClose: () => void;
  onSubmit: (payload: {
    shortageItems: StockTransferShortageLine[];
    shortageNote?: string;
  }) => void;
}

/** Modal báo thiếu: mỗi mặt hàng nhập số thiếu, hệ thống tự tính số thực nhận */
export const ShortageReportModal: React.FC<ShortageReportModalProps> = ({
  note,
  onClose,
  onSubmit,
}) => {
  const [missing, setMissing] = useState<Record<string, string>>({});
  const [noteText, setNoteText] = useState('');

  if (!note) return null;

  const missingOf = (itemId: string, expected: number): number =>
    Math.min(digitValue(missing[itemId] ?? ''), expected);

  const lines: StockTransferShortageLine[] = note.items.map((item) => {
    const missingQuantity = missingOf(item.itemId, item.quantity);
    return {
      itemId: item.itemId,
      itemName: item.itemName,
      unit: item.unit,
      expectedQuantity: item.quantity,
      missingQuantity,
      receivedQuantity: item.quantity - missingQuantity,
    };
  });

  const totalExpected = lines.reduce((sum, line) => sum + line.expectedQuantity, 0);
  const totalMissing = lines.reduce((sum, line) => sum + line.missingQuantity, 0);
  const totalReceived = totalExpected - totalMissing;
  const canSubmit = totalMissing > 0;

  /** Chặn ngay tại ô nhập để số hiển thị luôn khớp số thực nhận */
  const changeMissing = (itemId: string, value: string, expected: number) => {
    const digits = value.replace(/[^0-9]/g, '');
    const next = digits ? String(Math.min(digitValue(digits), expected)) : '';
    setMissing((prev) => ({ ...prev, [itemId]: next }));
  };

  const submit = () => {
    if (!canSubmit) return;
    onSubmit({ shortageItems: lines, shortageNote: noteText.trim() || undefined });
  };

  return (
    <Modal visible transparent={false} animationType="slide" onRequestClose={onClose}>
      {/* Modal là cửa sổ native riêng nên cần SafeAreaProvider riêng */}
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={styles.header}>
              <TouchableOpacity
                style={styles.backBtn}
                hitSlop={8}
                activeOpacity={0.7}
                onPress={onClose}
              >
                <Ionicons name="chevron-back" size={22} color={Colors.textPrimary} />
              </TouchableOpacity>
              <View style={styles.headerText}>
                <Text style={styles.headerTitle}>Báo thiếu hàng</Text>
                <Text style={styles.headerSubtitle}>
                  {note.code} · {note.createdByName}
                </Text>
              </View>
            </View>

            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.content}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.hintCard}>
                <Ionicons name="information-circle-outline" size={16} color={Colors.primary} />
                <Text style={styles.hintText}>
                  Nhập số lượng thiếu của từng mặt hàng. Số thực nhận được tính tự động để chi
                  nhánh gửi đối chiếu.
                </Text>
              </View>

              {lines.map((line) => {
                const isShort = line.receivedQuantity < line.expectedQuantity;
                return (
                  <View key={line.itemId} style={styles.itemCard}>
                    <View style={styles.itemHeader}>
                      <Text style={styles.itemName} numberOfLines={2}>
                        {line.itemName}
                      </Text>
                      <Text style={styles.itemExpected}>
                        Phiếu: {line.expectedQuantity} {line.unit}
                      </Text>
                    </View>

                    <View style={styles.itemRow}>
                      <View style={styles.inputBox}>
                        <TextInput
                          style={styles.input}
                          value={missing[line.itemId] ?? ''}
                          onChangeText={(text) =>
                            changeMissing(line.itemId, text, line.expectedQuantity)
                          }
                          keyboardType="number-pad"
                          placeholder="0"
                          placeholderTextColor={Colors.textMuted}
                          maxLength={5}
                          selectTextOnFocus
                        />
                        <Text style={styles.inputUnit}>{line.unit}</Text>
                      </View>

                      <View style={styles.receivedBox}>
                        <Text style={styles.receivedLabel}>Thực nhận</Text>
                        <Text style={[styles.receivedValue, isShort && styles.receivedValueShort]}>
                          {line.receivedQuantity}/{line.expectedQuantity} {line.unit}
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}

              <Text style={styles.fieldLabel}>Ghi chú (không bắt buộc)</Text>
              <View style={styles.noteBox}>
                <TextInput
                  style={styles.noteInput}
                  value={noteText}
                  onChangeText={setNoteText}
                  placeholder="VD: Hộp bị móp, thiếu 2 cái so với phiếu"
                  placeholderTextColor={Colors.textMuted}
                  multiline
                  maxLength={200}
                />
              </View>

              <View style={styles.summaryCard}>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Tổng theo phiếu</Text>
                  <Text style={styles.summaryValue}>{totalExpected}</Text>
                </View>
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Tổng thiếu</Text>
                  <Text style={[styles.summaryValue, styles.summaryMissing]}>{totalMissing}</Text>
                </View>
                <View style={styles.summaryDivider} />
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryStrong}>Tổng thực nhận</Text>
                  <Text style={styles.summaryStrong}>
                    {totalReceived}/{totalExpected}
                  </Text>
                </View>
              </View>
            </ScrollView>

            <View style={styles.footer}>
              <TouchableOpacity style={styles.cancelBtn} activeOpacity={0.7} onPress={onClose}>
                <Text style={styles.cancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitBtn, !canSubmit && styles.submitBtnDisabled]}
                activeOpacity={0.85}
                disabled={!canSubmit}
                onPress={submit}
              >
                <Text style={styles.submitText}>Gửi báo thiếu</Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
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
    gap: 10,
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  hintCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#F1F7F3',
    borderWidth: 1,
    borderColor: '#DDEBE1',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  hintText: {
    flex: 1,
    fontSize: 11,
    color: Colors.textSecondary,
    lineHeight: 16,
  },
  itemCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
    marginBottom: 10,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  itemName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  itemExpected: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: '#FAFBFA',
    paddingHorizontal: 12,
  },
  input: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
    paddingVertical: 0,
  },
  inputUnit: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
    marginLeft: 6,
  },
  receivedBox: {
    flex: 1,
    alignItems: 'flex-end',
  },
  receivedLabel: {
    fontSize: 10,
    color: Colors.textSecondary,
  },
  receivedValue: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.primary,
    marginTop: 2,
  },
  receivedValueShort: {
    color: Colors.warningOrange,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginTop: 6,
    marginBottom: 8,
  },
  noteBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 72,
  },
  noteInput: {
    fontSize: 13,
    color: Colors.textPrimary,
    minHeight: 56,
    textAlignVertical: 'top',
  },
  summaryCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    marginTop: 14,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  summaryLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  summaryMissing: {
    color: Colors.warningOrange,
  },
  summaryDivider: {
    height: 1,
    backgroundColor: Colors.borderLight,
    marginVertical: 6,
  },
  summaryStrong: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.borderLight,
    backgroundColor: Colors.surface,
  },
  cancelBtn: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  submitBtn: {
    flex: 2,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: Colors.primary,
  },
  submitBtnDisabled: {
    opacity: 0.45,
  },
  submitText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
