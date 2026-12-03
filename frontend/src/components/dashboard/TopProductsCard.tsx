import React from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { Colors } from '../../constants/Colors';
import { formatCurrency } from '../../utils/format';
import { TopProduct } from '../../types';

export const TopProductsCard: React.FC<{ products: TopProduct[] }> = ({ products }) => (
  <View style={styles.card}>
    <Text style={styles.title}>Sản phẩm bán chạy</Text>
    <Text style={styles.subtitle}>Theo số lượng đã bán</Text>
    {products.length === 0 ? <Text style={styles.empty}>Chưa có dữ liệu bán hàng.</Text> :
      products.map((item, index) => (
        <View key={item.name} style={styles.row}>
          <View style={styles.rank}><Text style={styles.rankText}>{index + 1}</Text></View>
          <View style={styles.product}>
            <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
            <Text style={styles.quantity}>{item.soldQuantity.toLocaleString('vi-VN')} sản phẩm</Text>
          </View>
          <Text style={styles.revenue}>{formatCurrency(item.totalRevenue)}</Text>
        </View>
      ))}
  </View>
);

const styles = StyleSheet.create({
  card: { backgroundColor: Colors.surface, borderRadius: 20, marginHorizontal: 20, padding: 18, marginBottom: 16, borderWidth: 1, borderColor: Colors.border },
  title: { fontSize: 16, fontWeight: '700', color: Colors.textPrimary },
  subtitle: { fontSize: 12, color: Colors.textSecondary, marginTop: 3, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: Colors.borderLight },
  rank: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryLight, marginRight: 10 },
  rankText: { color: Colors.primary, fontSize: 12, fontWeight: '800' },
  product: { flex: 1 },
  name: { color: Colors.textPrimary, fontSize: 13, fontWeight: '600' },
  quantity: { color: Colors.textMuted, fontSize: 11, marginTop: 3 },
  revenue: { color: Colors.textSecondary, fontSize: 12, fontWeight: '600', marginLeft: 8 },
  empty: { color: Colors.textMuted, fontSize: 13, paddingVertical: 10 },
});
