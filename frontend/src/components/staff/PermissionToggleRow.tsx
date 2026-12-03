import React from 'react';
import { View, Text, StyleSheet, Switch, TouchableOpacity } from 'react-native';
import { Colors } from '../../constants/Colors';

interface PermissionToggleRowProps {
  title: string;
  description: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  /** Quyền mặc định của hệ thống — không cho thay đổi */
  disabled?: boolean;
  /** Bấm vào quyền bị khoá → giải thích lý do thay vì im lặng */
  onDisabledPress?: () => void;
}

export const PermissionToggleRow: React.FC<PermissionToggleRowProps> = ({
  title,
  description,
  value,
  onValueChange,
  disabled = false,
  onDisabledPress,
}) => {
  return (
    <TouchableOpacity
      style={[styles.row, disabled && styles.rowDisabled]}
      activeOpacity={0.8}
      accessibilityState={{ disabled }}
      onPress={() => {
        if (disabled) {
          onDisabledPress?.();
          return;
        }
        onValueChange(!value);
      }}
    >
      <View style={styles.textCol}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
      </View>

      <Switch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: '#E5E7EB', true: Colors.primary }}
        thumbColor="#FFFFFF"
        ios_backgroundColor="#E5E7EB"
      />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  rowDisabled: {
    opacity: 0.55,
  },
  textCol: {
    flex: 1,
    paddingRight: 12,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  description: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 3,
  },
});
