import { StaffPermissionKey, StaffPermissions, StaffRoleKey } from '../types';

export const STAFF_ROLE_OPTIONS: { key: StaffRoleKey; label: string }[] = [
  { key: 'MANAGER', label: 'Quản lý' },
  { key: 'SALES', label: 'Bán hàng' },
  { key: 'WAREHOUSE', label: 'Kho hàng' },
];

export const STAFF_ROLE_LABEL: Record<StaffRoleKey, string> = {
  MANAGER: 'Quản lý',
  SALES: 'Bán hàng',
  WAREHOUSE: 'Kho hàng',
};

export interface StaffPermissionDef {
  key: StaffPermissionKey;
  title: string;
  description: string;
  /** Quyền mặc định của hệ thống, không thể tắt */
  locked?: boolean;
}

export const STAFF_PERMISSIONS: StaffPermissionDef[] = [
  {
    key: 'orders',
    title: 'Đơn hàng & thanh toán',
    description: 'Thao tác thu tiền và xử lý đơn hàng',
  },
  {
    key: 'products',
    title: 'Thông tin sản phẩm',
    description: 'Chỉ xem thông tin sản phẩm (mặc định)',
    locked: true,
  },
  {
    // Quyền xem giá: chỉ Admin được cấp cho nhân viên; sửa giá vẫn chỉ Admin làm.
    key: 'pricing',
    title: 'Xem giá bán',
    description: 'Xem giá bán và giá nhập sản phẩm',
  },
  {
    key: 'import',
    title: 'Nhập kho',
    description: 'Tạo phiếu nhập và cập nhật tồn kho',
  },
  {
    key: 'inventory',
    title: 'Quản lý kho hàng',
    description: 'Xem và điều chỉnh tồn kho của chi nhánh',
  },
  {
    key: 'revenue',
    title: 'Doanh thu & lợi nhuận',
    description: 'Xem báo cáo doanh thu và lợi nhuận',
  },
  {
    key: 'staff',
    title: 'Quản lý nhân viên',
    description: 'Tạo, khoá và phân quyền nhân viên',
  },
];

/**
 * Quyền mặc định theo từng vai trò. `staff` chỉ có ở Quản lý; `pricing` (xem
 * giá) của nhân viên do Admin cấp thêm.
 */
export const STAFF_ROLE_PRESETS: Record<StaffRoleKey, StaffPermissions> = {
  MANAGER: {
    orders: true,
    products: true,
    pricing: true,
    import: true,
    inventory: true,
    revenue: true,
    staff: true,
  },
  SALES: {
    orders: true,
    products: true,
    pricing: false,
    import: false,
    inventory: true,
    revenue: true,
    staff: false,
  },
  WAREHOUSE: {
    orders: false,
    products: true,
    pricing: false,
    import: true,
    inventory: true,
    revenue: false,
    staff: false,
  },
};

/** staff.role là chuỗi hiển thị ("Bán hàng") — đổi ngược về khoá vai trò */
export const roleKeyOf = (role: string): StaffRoleKey => {
  if (role === STAFF_ROLE_LABEL.MANAGER) return 'MANAGER';
  if (role === STAFF_ROLE_LABEL.WAREHOUSE) return 'WAREHOUSE';
  return 'SALES';
};

export const countPermissions = (permissions: StaffPermissions): number =>
  Object.values(permissions).filter(Boolean).length;
