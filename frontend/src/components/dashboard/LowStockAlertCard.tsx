import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../constants/Colors';

interface LowStockAlertCardProps {
  count: number;
  onPress?: () => void;
}

export const LowStockAlertCard: React.FC<LowStockAlertCardProps> = ({ count, onPress }) => {
  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <View style={styles.iconContainer}>
        <Ionicons name="cube-outline" size={22} color={Colors.warningOrange} />
      </View>

      <View style={styles.textContainer}>
        <Text style={styles.title}>{count} sản phẩm sắp hết hàng</Text>
        <Text style={styles.subTitle}>Kiểm tra để bổ sung kịp thời</Text>
      </View>

      <Ionicons name="chevron-forward" size={18} color={Colors.warningOrange} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF6EE', // Cam be nhạt chuẩn như ảnh
    borderRadius: 16,
    marginHorizontal: 20,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#FEDF89',
  },
  iconContainer: {
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    color: '#93370D', // Chữ cam nâu đậm
    marginBottom: 2,
  },
  subTitle: {
    fontSize: 12,
    color: '#B54708',
  },
});
