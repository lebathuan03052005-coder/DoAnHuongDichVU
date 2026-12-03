import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';

interface PagerFooterProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

const pad2 = (value: number): string => String(value).padStart(2, '0');

/** Thanh phân trang cố định ở đáy màn: phạm vi đang xem + chuyển trang */
export const PagerFooter: React.FC<PagerFooterProps> = ({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}) => {
  if (totalItems === 0) return null;

  const rangeStart = (currentPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(currentPage * pageSize, totalItems);

  return (
    <View style={styles.footer}>
      <Text style={styles.range}>
        {pad2(rangeStart)}–{pad2(rangeEnd)} / {pad2(totalItems)}
      </Text>

      <View style={styles.controls}>
        <TouchableOpacity
          style={[styles.arrow, currentPage <= 1 && styles.arrowDisabled]}
          activeOpacity={0.8}
          disabled={currentPage <= 1}
          onPress={() => onPageChange(currentPage - 1)}
        >
          <Ionicons
            name="chevron-back"
            size={16}
            color={currentPage <= 1 ? Colors.textMuted : Colors.textPrimary}
          />
        </TouchableOpacity>

        {Array.from({ length: totalPages }, (_, index) => index + 1).map((number) => {
          const isActive = number === currentPage;
          return (
            <TouchableOpacity
              key={number}
              style={[styles.number, isActive && styles.numberActive]}
              activeOpacity={0.8}
              onPress={() => onPageChange(number)}
            >
              <Text style={[styles.numberText, isActive && styles.numberTextActive]}>
                {number}
              </Text>
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity
          style={[styles.arrow, currentPage >= totalPages && styles.arrowDisabled]}
          activeOpacity={0.8}
          disabled={currentPage >= totalPages}
          onPress={() => onPageChange(currentPage + 1)}
        >
          <Ionicons
            name="chevron-forward"
            size={16}
            color={currentPage >= totalPages ? Colors.textMuted : Colors.textPrimary}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  range: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  arrow: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  arrowDisabled: {
    opacity: 0.45,
  },
  number: {
    minWidth: 30,
    height: 30,
    paddingHorizontal: 6,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  numberActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  numberText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  numberTextActive: {
    color: '#FFFFFF',
  },
});
