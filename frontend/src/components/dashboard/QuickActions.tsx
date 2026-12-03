import React from "react";
import { View, Text, StyleSheet, TouchableOpacity } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Colors } from "../../constants/Colors";

export type QuickActionKey =
  | "create_transfer"
  | "import_stock"
  | "adjust_price"
  | "customers";

interface ActionItem {
  id: QuickActionKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  isFilled?: boolean;
  onPress: () => void;
}

interface QuickActionsProps {
  onCreateTransfer?: () => void;
  onImportStock?: () => void;
  onAdjustPrice?: () => void;
  onViewCustomers?: () => void;
  /**
   * Hành động vẫn hiển thị nhưng bị làm mờ vì thiếu quyền. Nút vẫn nhận bấm —
   * handler do nơi gọi truyền vào sẽ báo ngắn gọn lý do không có quyền.
   */
  disabledActions?: QuickActionKey[];
}

export const QuickActions: React.FC<QuickActionsProps> = ({
  onCreateTransfer,
  onImportStock,
  onAdjustPrice,
  onViewCustomers,
  disabledActions = [],
}) => {
  // Không có handler = không có quyền → không hiển thị;
  // có handler nhưng bị tắt = thiếu quyền → vẫn hiện nhưng không tương tác.
  const candidates: (ActionItem | null)[] = [
    onCreateTransfer
      ? {
          id: "create_transfer",
          label: "Chuyển hàng",
          icon: "swap-horizontal",
          isFilled: true,
          onPress: onCreateTransfer,
        }
      : null,
    onImportStock
      ? { id: "import_stock", label: "Nhập hàng", icon: "cube-outline", onPress: onImportStock }
      : null,
    onAdjustPrice
      ? { id: "adjust_price", label: "Chỉnh giá", icon: "pricetag-outline", onPress: onAdjustPrice }
      : null,
    onViewCustomers
      ? { id: "customers", label: "Nhân Viên", icon: "people-outline", onPress: onViewCustomers }
      : null,
  ];
  const actions = candidates.filter((action): action is ActionItem => action !== null);

  if (actions.length === 0) return null;

  return (
    <View style={styles.container}>
      {actions.map((act) => {
        const disabled = disabledActions.includes(act.id);
        return (
          <TouchableOpacity
            key={act.id}
            style={[styles.actionBtn, disabled && styles.actionBtnDisabled]}
            activeOpacity={0.7}
            accessibilityState={{ disabled }}
            onPress={act.onPress}
          >
            <View
              style={[
                styles.iconCircle,
                act.isFilled && styles.iconCircleFilled,
                disabled && styles.iconCircleDisabled,
              ]}
            >
              <Ionicons
                name={act.icon}
                size={24}
                color={act.isFilled && !disabled ? "#FFFFFF" : Colors.primary}
              />
            </View>
            <Text style={[styles.actionLabel, disabled && styles.actionLabelDisabled]}>
              {act.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginHorizontal: 20,
    marginBottom: 20,
  },
  actionBtn: {
    alignItems: "center",
    width: "22%",
  },
  actionBtnDisabled: {
    opacity: 0.45,
  },
  iconCircle: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: "#EBF4F0",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  iconCircleFilled: {
    backgroundColor: Colors.primary,
  },
  iconCircleDisabled: {
    backgroundColor: "#F1F2F0",
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: Colors.textPrimary,
    textAlign: "center",
  },
  actionLabelDisabled: {
    color: Colors.textMuted,
  },
});
