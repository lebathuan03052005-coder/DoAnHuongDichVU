import React from "react";
import { View, Text, StyleSheet, Pressable } from "react-native";
import { Colors } from "../../constants/Colors";

interface StaffStatsRowProps {
  total: number;
  locked: number;
  activeCount: number;
  onActivePress?: () => void;
  activeSelected?: boolean;
}

const pad = (value: number): string => (value < 10 ? `0${value}` : `${value}`);

export const StaffStatsRow: React.FC<StaffStatsRowProps> = ({
  total,
  locked,
  activeCount,
  onActivePress,
  activeSelected = false,
}) => {
  const stats = [
    { key: "total", value: total, label: "Nhân viên", onPress: undefined },
    {
      key: "active",
      value: activeCount,
      label: "Đang hoạt động",
      onPress: activeCount > 0 ? onActivePress : undefined,
    },
    { key: "locked", value: locked, label: "Đã khoá", onPress: undefined },
  ];

  return (
    <View style={styles.container}>
      {stats.map((stat) => {
        const Component = stat.onPress ? Pressable : View;
        const selected = stat.key === "active" && activeSelected;
        return (
        <Component
          key={stat.key}
          style={[styles.box, selected && styles.boxSelected]}
          {...(stat.onPress
            ? {
                onPress: stat.onPress,
                accessibilityRole: "button" as const,
                accessibilityLabel: `${stat.value} nhân viên đang hoạt động. Nhấn để xem danh sách.`,
                accessibilityState: { selected },
              }
            : {})}
        >
          <Text
            style={styles.value}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            {pad(stat.value)}
          </Text>
          <Text
            style={styles.label}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
          >
            {stat.label}
          </Text>
          {stat.onPress && (
            <Text style={styles.tapHint}>Nhấn để xem</Text>
          )}
        </Component>
      )})}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    gap: 10,
    marginHorizontal: 20,
    marginBottom: 16,
  },
  box: {
    flex: 1,
    minWidth: 0,
    backgroundColor: Colors.surface,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 9,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
  },
  boxSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryLight,
  },
  value: {
    fontSize: 22,
    fontWeight: "800",
    color: Colors.textPrimary,
    letterSpacing: -0.5,
  },
  label: {
    fontSize: 11,
    lineHeight: 15,
    minHeight: 15,
    color: Colors.textSecondary,
    marginTop: 6,
  },
  tapHint: {
    fontSize: 10,
    fontWeight: "600",
    color: Colors.primary,
    marginTop: 4,
  },
});
