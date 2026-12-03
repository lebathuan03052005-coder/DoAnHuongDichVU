import { ImageSourcePropType } from 'react-native';

/**
 * Ảnh minh hoạ cho từng mã sản phẩm cửa hàng tiện lợi.
 * Ảnh nằm trong assets/images/products, đặt tên theo SKU (sp-001…sp-020).
 * Thêm sản phẩm mới: tải ảnh vào thư mục đó rồi thêm một dòng ở đây.
 */
const PRODUCT_IMAGES: Record<string, ImageSourcePropType> = {
  'SP-001': require('../../assets/images/products/sp-001.jpg'),
  'SP-002': require('../../assets/images/products/sp-002.jpg'),
  'SP-003': require('../../assets/images/products/sp-003.jpg'),
  'SP-004': require('../../assets/images/products/sp-004.jpg'),
  'SP-005': require('../../assets/images/products/sp-005.jpg'),
  'SP-006': require('../../assets/images/products/sp-006.jpg'),
  'SP-007': require('../../assets/images/products/sp-007.jpg'),
  'SP-008': require('../../assets/images/products/sp-008.jpg'),
  'SP-009': require('../../assets/images/products/sp-009.jpg'),
  'SP-010': require('../../assets/images/products/sp-010.jpg'),
  'SP-011': require('../../assets/images/products/sp-011.jpg'),
  'SP-012': require('../../assets/images/products/sp-012.jpg'),
  'SP-013': require('../../assets/images/products/sp-013.jpg'),
  'SP-014': require('../../assets/images/products/sp-014.jpg'),
  'SP-015': require('../../assets/images/products/sp-015.jpg'),
  'SP-016': require('../../assets/images/products/sp-016.jpg'),
  'SP-017': require('../../assets/images/products/sp-017.jpg'),
  'SP-018': require('../../assets/images/products/sp-018.jpg'),
  'SP-019': require('../../assets/images/products/sp-019.jpg'),
  'SP-020': require('../../assets/images/products/sp-020.jpg'),
};

export const productImage = (sku: string): ImageSourcePropType | undefined => PRODUCT_IMAGES[sku];
