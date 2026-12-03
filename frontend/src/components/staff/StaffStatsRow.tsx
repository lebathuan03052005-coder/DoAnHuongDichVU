import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Colors } from "../../constants/Colors";

interface StaffStatsRowProps {
  total: number;
  active: number;
  locked: number;
  onShift: number;
}

const pad = (value: number): string => (value < 10 ? `0${value}` : `${value}`);

export const StaffStatsRow: React.FC<StaffStatsRowProps> = ({
  total,
  active,
  locked,
  onShift,
}) => {
  const stats = [
    { key: "total", value: total, label: "Nhân viên" },
    { key: "onShift", value: onShift, label: "Trong ca" },
    { key: "locked", value: locked, label: "Đã khoá" },
  ];

  return (
    <View style={styles.container}>
      {stats.map((stat) => (
        <View key={stat.key} style={styles.box}>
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
        </View>
      ))}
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
});
