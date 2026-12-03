import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Colors } from '../constants/Colors';
import { productImage } from '../constants/productImages';
import { useApp } from '../context/AppContext';

type EvidenceImage = { uri: string; name?: string; mimeType?: string };

export default function CancelExpiredProductScreen() {
  const { sku = '', branchId = '' } = useLocalSearchParams<{ sku: string; branchId: string }>();
  const { inventory, allBranches } = useApp();
  const item = useMemo(
    () => inventory.find((row) => row.sku === sku && row.branchId === branchId),
    [inventory, sku, branchId]
  );
  const branchName = allBranches.find((branch) => branch.id === branchId)?.name ?? 'Chi nhánh';
  const [quantity, setQuantity] = useState('1');
  const [note, setNote] = useState('');
  const [images, setImages] = useState<EvidenceImage[]>([]);
  const numericQuantity = Number(quantity);
  const validQuantity = Number.isInteger(numericQuantity) && numericQuantity > 0 && numericQuantity <= (item?.currentStock ?? 0);

  const addImages = (assets: ImagePicker.ImagePickerAsset[]) => {
    setImages((current) => [
      ...current,
      ...assets.slice(0, 5 - current.length).map((asset) => ({
        uri: asset.uri,
        name: asset.fileName ?? undefined,
        mimeType: asset.mimeType ?? undefined,
      })),
    ]);
  };

  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Cần quyền camera', 'Cho phép ứng dụng dùng camera để chụp ảnh chứng minh.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!result.canceled) addImages(result.assets);
  };

  const choosePhotos = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Cần quyền thư viện ảnh', 'Cho phép ứng dụng truy cập ảnh để đính kèm chứng minh.');
      return;
    }
    const remaining = 5 - images.length;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: remaining,
      quality: 0.8,
    });
    if (!result.canceled) addImages(result.assets);
  };

  const confirm = () => {
    if (!item) return Alert.alert('Không tìm thấy sản phẩm', 'Vui lòng quay lại danh sách và thử lại.');
    if (!validQuantity) return Alert.alert('Số lượng chưa hợp lệ', `Nhập số lượng từ 1 đến ${item.currentStock} ${item.unit}.`);
    if (!images.length) return Alert.alert('Thiếu ảnh chứng minh', 'Vui lòng thêm ít nhất 1 ảnh trước khi xác nhận.');
    Alert.alert('Chưa thể ghi nhận', 'Giao diện đã sẵn sàng, nhưng backend hiện chưa có API lưu phiếu hủy và ảnh chứng minh.');
  };

  const imageSource = item ? productImage(item.sku) : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => router.back()} accessibilityLabel="Quay lại">
            <Ionicons name="chevron-back" size={20} color={Colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Hủy hàng hết hạn</Text>
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.description}>Ghi nhận số lượng và ảnh minh chứng cho hàng hết hạn.</Text>

          <View style={styles.productCard}>
            <Text style={styles.eyebrow}>SẢN PHẨM CẦN HỦY</Text>
            <View style={styles.productRow}>
              <View style={styles.thumb}>
                {imageSource ? <Image source={imageSource} style={styles.productImage} /> : <Ionicons name="cube-outline" size={24} color={Colors.textMuted} />}
              </View>
              <View style={styles.productInfo}>
                <Text style={styles.productName}>{item?.name ?? 'Không tìm thấy sản phẩm'}</Text>
                <Text style={styles.meta}>{item?.sku ?? sku} · {branchName}</Text>
                <Text style={styles.reason}>Lý do hủy: Hết hạn sử dụng</Text>
              </View>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.label}>Số lượng hủy <Text style={styles.required}>*</Text></Text>
            <Text style={styles.stockHint}>Tồn {item?.currentStock ?? 0} {item?.unit ?? ''}</Text>
          </View>
          <View style={[styles.quantityBox, !!quantity && !validQuantity && styles.invalidBox]}>
            <TextInput
              value={quantity}
              onChangeText={(value) => setQuantity(value.replace(/[^0-9]/g, ''))}
              keyboardType="number-pad"
              style={styles.quantityInput}
              accessibilityLabel="Số lượng hủy"
            />
            <Text style={styles.unit}>{item?.unit ?? 'Đơn vị'}</Text>
          </View>
          <Text style={styles.helper}>Nhập số lượng thực tế cần hủy, tối đa {item?.currentStock ?? 0} {item?.unit ?? ''}.</Text>

          <View style={styles.sectionHeader}>
            <Text style={styles.label}>Ảnh minh chứng <Text style={styles.required}>*</Text></Text>
            <Text style={styles.stockHint}>{images.length}/5 ảnh</Text>
          </View>
          <View style={styles.evidenceBox}>
            {images.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.imageList}>
                {images.map((image, index) => (
                  <View key={`${image.uri}-${index}`} style={styles.imageWrap}>
                    <Image source={{ uri: image.uri }} style={styles.evidenceImage} />
                    <TouchableOpacity style={styles.removeImage} onPress={() => setImages((current) => current.filter((_, i) => i !== index))} accessibilityLabel="Xóa ảnh">
                      <Ionicons name="close" size={14} color="#FFFFFF" />
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}
            <Ionicons name="add" size={22} color={Colors.primary} />
            <Text style={styles.addTitle}>{images.length ? 'Thêm ảnh minh chứng' : 'Thêm ảnh minh chứng'}</Text>
            <View style={styles.photoActions}>
              <TouchableOpacity style={styles.photoButton} onPress={() => void takePhoto()} disabled={images.length >= 5}>
                <Ionicons name="camera-outline" size={16} color={Colors.primary} />
                <Text style={styles.photoButtonText}>Chụp ảnh</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.photoButton} onPress={() => void choosePhotos()} disabled={images.length >= 5}>
                <Ionicons name="image-outline" size={16} color={Colors.primary} />
                <Text style={styles.photoButtonText}>Chọn ảnh</Text>
              </TouchableOpacity>
            </View>
          </View>
          <Text style={styles.helper}>Chụp rõ sản phẩm và hạn sử dụng. JPG, PNG · Tối đa 5 ảnh, 10 MB/ảnh.</Text>

          <Text style={[styles.label, styles.noteLabel]}>Ghi chú (không bắt buộc)</Text>
          <TextInput value={note} onChangeText={setNote} placeholder="Nhập ghi chú về tình trạng sản phẩm..." placeholderTextColor={Colors.textMuted} multiline style={styles.noteInput} />
          <View style={styles.warning}>
            <Ionicons name="information-circle-outline" size={16} color="#B8322A" />
            <Text style={styles.warningText}>Chỉ hủy số lượng hết hạn, không xóa sản phẩm khỏi danh mục.</Text>
          </View>
        </ScrollView>
        <View style={styles.footer}>
          <Text style={styles.footerHint}>Cần ít nhất 1 ảnh minh chứng để xác nhận.</Text>
          <TouchableOpacity style={[styles.submitButton, (!validQuantity || !images.length) && styles.submitDisabled]} onPress={confirm}>
            <Text style={styles.submitText}>Xác nhận hủy hàng</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.cancelButton} onPress={() => router.back()}>
            <Text style={styles.cancelText}>Quay lại</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F7F4' },
  header: { height: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 12 },
  backButton: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#183D32' },
  content: { paddingHorizontal: 16, paddingBottom: 20 },
  description: { color: '#718078', fontSize: 12, marginBottom: 14 },
  productCard: { padding: 14, borderRadius: 14, backgroundColor: '#FFFFFF', marginBottom: 18 },
  eyebrow: { fontSize: 9, letterSpacing: 0.5, color: '#728078', fontWeight: '700', marginBottom: 10 },
  productRow: { flexDirection: 'row', alignItems: 'center' },
  thumb: { width: 48, height: 48, borderRadius: 10, backgroundColor: '#F1F4F1', alignItems: 'center', justifyContent: 'center', marginRight: 12, overflow: 'hidden' },
  productImage: { width: '100%', height: '100%' },
  productInfo: { flex: 1 },
  productName: { color: '#183D32', fontSize: 14, fontWeight: '700' },
  meta: { color: '#718078', fontSize: 11, marginTop: 3 },
  reason: { color: '#B8322A', fontSize: 10, marginTop: 4 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7 },
  label: { fontSize: 12, fontWeight: '700', color: '#183D32' },
  required: { color: '#B8322A' },
  stockHint: { color: '#839087', fontSize: 10 },
  quantityBox: { height: 48, backgroundColor: '#FFFFFF', borderColor: '#DCE5DD', borderWidth: 1, borderRadius: 11, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  invalidBox: { borderColor: '#D94841' },
  quantityInput: { flex: 1, color: '#183D32', fontSize: 16, fontWeight: '700', padding: 0 },
  unit: { fontSize: 11, color: '#839087' },
  helper: { color: '#87938A', fontSize: 10, marginTop: 6, marginBottom: 18 },
  evidenceBox: { minHeight: 122, borderRadius: 13, borderWidth: 1, borderStyle: 'dashed', borderColor: '#BCD0C1', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', padding: 10 },
  imageList: { gap: 8, paddingBottom: 10 },
  imageWrap: { position: 'relative' },
  evidenceImage: { width: 66, height: 62, borderRadius: 8 },
  removeImage: { position: 'absolute', top: -5, right: -5, width: 20, height: 20, borderRadius: 10, backgroundColor: '#B8322A', alignItems: 'center', justifyContent: 'center' },
  addTitle: { color: '#26704F', fontSize: 11, fontWeight: '700', marginTop: 3 },
  photoActions: { flexDirection: 'row', gap: 8, width: '100%', marginTop: 8 },
  photoButton: { flex: 1, height: 34, borderRadius: 9, backgroundColor: '#E8F0E8', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 5 },
  photoButtonText: { color: '#26704F', fontSize: 10, fontWeight: '700' },
  noteLabel: { marginBottom: 7 },
  noteInput: { minHeight: 66, backgroundColor: '#FFFFFF', borderColor: '#DCE5DD', borderWidth: 1, borderRadius: 11, padding: 11, textAlignVertical: 'top', fontSize: 11, color: '#183D32' },
  warning: { flexDirection: 'row', gap: 7, alignItems: 'center', backgroundColor: '#FFF0EE', borderRadius: 9, padding: 10, marginTop: 12 },
  warningText: { color: '#B8322A', fontSize: 10, flex: 1 },
  footer: { backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 },
  footerHint: { color: '#87938A', fontSize: 9, textAlign: 'center', marginBottom: 7 },
  submitButton: { height: 42, borderRadius: 10, backgroundColor: '#20724F', alignItems: 'center', justifyContent: 'center' },
  submitDisabled: { backgroundColor: '#AEBBB2' },
  submitText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  cancelButton: { height: 36, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: '#26704F', fontSize: 11, fontWeight: '700' },
});
