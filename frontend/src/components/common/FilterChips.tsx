import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Colors } from '../../constants/Colors';

export interface FilterChipOption<T extends string> {
  key: T;
  label: string;
}

interface FilterChipsProps<T extends string> {
  options: FilterChipOption<T>[];
  selected: T;
  onSelect: (key: T) => void;
  /** "solid": chip đang chọn có nền xanh đậm, chữ trắng */
  variant?: 'soft' | 'solid';
}

export function FilterChips<T extends string>({
  options,
  selected,
  onSelect,
  variant = 'soft',
}: FilterChipsProps<T>) {
  const isSolid = variant === 'solid';

  return (
    <View style={styles.container}>
      {options.map((option) => {
        const isActive = option.key === selected;
        return (
          <TouchableOpacity
            key={option.key}
            style={[styles.chip, isActive && (isSolid ? styles.chipActiveSolid : styles.chipActive)]}
            activeOpacity={0.8}
            onPress={() => onSelect(option.key)}
          >
            <Text
              style={[
                styles.chipText,
                isActive && (isSolid ? styles.chipTextSolidActive : styles.chipTextActive),
              ]}
              numberOfLines={1}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  chip: {
    flexGrow: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: {
    backgroundColor: Colors.primaryLight,
    borderColor: Colors.primaryBorder,
  },
  chipActiveSolid: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  chipTextActive: {
    color: Colors.primary,
    fontWeight: '700',
  },
  /** Solid: chữ phải trắng, nếu để Colors.primary sẽ trùng màu nền và biến mất */
  chipTextSolidActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
