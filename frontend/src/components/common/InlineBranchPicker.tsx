import React, { useRef, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';
import { useApp } from '../../context/AppContext';

export const ALL_BRANCHES = 'ALL';

interface InlineBranchPickerProps {
  /** branchId hoặc 'ALL'. Mặc định: chi nhánh đang chọn trong app */
  value?: string;
  /** Xử lý khi chọn chi nhánh. Mặc định: đổi chi nhánh toàn cục */
  onSelect?: (branchId: string) => void;
  includeAll?: boolean;
  allLabel?: string;
  allowNonAdmin?: boolean;
}

/**
 * Bộ chọn chi nhánh dạng chữ nhỏ dưới tiêu đề màn ("Chi nhánh Quận 1 ⌄").
 * Dùng chung cho Tổng quan, Đơn hàng, Sản phẩm, Nhân viên, Chỉnh giá.
 */
export const InlineBranchPicker: React.FC<InlineBranchPickerProps> = ({
  value,
  onSelect,
  includeAll = false,
  allLabel = 'Tất cả chi nhánh',
  allowNonAdmin = false,
}) => {
  const { currentBranch, allBranches, switchBranch, isAdmin } = useApp();
  const [visible, setVisible] = useState(false);
  /** Chặn cú chạm mở bảng bị chính lớp nền của bảng bắt lại (tap-through trên web) */
  const openedAt = useRef(0);
  const canSelect = isAdmin || allowNonAdmin || allBranches.length > 1;

  const open = () => {
    if (!canSelect) return;
    openedAt.current = Date.now();
    setVisible(true);
  };

  const closeFromBackdrop = () => {
    if (Date.now() - openedAt.current < 300) return;
    setVisible(false);
  };

  const selected = value ?? currentBranch.id;
  const currentLabel =
    selected === ALL_BRANCHES
      ? allLabel
      : allBranches.find((branch) => branch.id === selected)?.name ?? currentBranch.name;

  const select = (next: string) => {
    if (onSelect) {
      onSelect(next);
    } else if (next !== ALL_BRANCHES) {
      switchBranch(next);
    }
    setVisible(false);
  };

  return (
    <>
      <TouchableOpacity
        style={styles.trigger}
        activeOpacity={canSelect ? 0.7 : 1}
        onPress={open}
      >
        <Text style={styles.triggerText} numberOfLines={1}>
          {currentLabel}
        </Text>
        {canSelect && <Ionicons name="chevron-down" size={16} color={Colors.textSecondary} />}
      </TouchableOpacity>

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={() => setVisible(false)}
      >
        <TouchableOpacity
          style={styles.overlay}
          activeOpacity={1}
          onPress={closeFromBackdrop}
        >
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Chọn chi nhánh</Text>

            {includeAll && isAdmin && (
              <TouchableOpacity
                style={[styles.option, selected === ALL_BRANCHES && styles.optionActive]}
                activeOpacity={0.85}
                onPress={() => select(ALL_BRANCHES)}
              >
                <Text
                  style={[
                    styles.optionText,
                    selected === ALL_BRANCHES && styles.optionTextActive,
                  ]}
                >
                  {allLabel}
                </Text>
                {selected === ALL_BRANCHES && (
                  <Ionicons name="checkmark" size={18} color={Colors.primary} />
                )}
              </TouchableOpacity>
            )}

            {allBranches.map((branch) => {
              const isSelected = branch.id === selected;
              return (
                <TouchableOpacity
                  key={branch.id}
                  style={[styles.option, isSelected && styles.optionActive]}
                  activeOpacity={0.85}
                  onPress={() => select(branch.id)}
                >
                  <View style={styles.optionTextCol}>
                    <Text style={[styles.optionText, isSelected && styles.optionTextActive]}>
                      {branch.name}
                    </Text>
                    <Text style={styles.optionMeta} numberOfLines={1}>
                      {branch.address}
                    </Text>
                  </View>
                  {isSelected && <Ionicons name="checkmark" size={18} color={Colors.primary} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    marginTop: 4,
    paddingVertical: 2,
  },
  triggerText: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  sheet: {
    width: '100%',
    backgroundColor: Colors.surface,
    borderRadius: 16,
    padding: 16,
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 12,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginBottom: 4,
  },
  optionActive: {
    backgroundColor: Colors.primaryLight,
  },
  optionTextCol: {
    flex: 1,
  },
  optionText: {
    fontSize: 14,
    fontWeight: '500',
    color: Colors.textPrimary,
  },
  optionTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  optionMeta: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
});
