import { StaffPermissionKey, StaffPermissions, StaffRoleKey } from '../types';

export const STAFF_ROLE_OPTIONS: { key: StaffRoleKey; label: string }[] = [
  { key: 'MANAGER', label: 'Quản lý' },
  { key: 'STAFF', label: 'Nhân viên' },
];

export const STAFF_ROLE_LABEL: Record<StaffRoleKey, string> = {
  MANAGER: 'Quản lý',
  STAFF: 'Nhân viên',
};

/** Chuẩn hoá chức vụ để hiển thị gọn trong hồ sơ và danh sách nhân viên. */
export const staffRoleDisplayLabel = (role: string): string => {
  const normalized = role.trim().toLocaleLowerCase('vi');
  if (normalized === 'quản lý' || normalized === 'manager') return 'Quản lý';
  if (normalized === 'admin') return 'Admin';
  return 'Nhân viên';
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
    description: 'Xem tên, mã và tồn kho; không bao gồm giá bán',
    locked: true,
  },
  {
    key: 'pricing',
    title: 'Xem / chỉnh giá bán',
    description: 'Chỉ Quản lý được Admin cấp quyền mới xem và chỉnh giá bán',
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
    description: 'Xem và quản lý nhân viên trong chi nhánh',
  },
];

/**
 * Nhân viên dùng nghiệp vụ cửa hàng nhưng không xem giá hay hồ sơ đồng nghiệp.
 * Quản lý có quyền theo chi nhánh; Admin mới có thể cấp quyền chỉnh giá.
 */
export const STAFF_ROLE_PRESETS: Record<StaffRoleKey, StaffPermissions> = {
  MANAGER: {
    orders: true,
    products: true,
    pricing: false,
    import: true,
    inventory: true,
    revenue: true,
    staff: true,
  },
  STAFF: {
    orders: true,
    products: true,
    pricing: false,
    import: true,
    inventory: true,
    revenue: true,
    staff: false,
  },
};

/** Các tên vai trò cũ đều được hiểu là Nhân viên để tương thích khi khôi phục dữ liệu. */
export const roleKeyOf = (role: string): StaffRoleKey => {
  return role === STAFF_ROLE_LABEL.MANAGER || role === 'MANAGER' ? 'MANAGER' : 'STAFF';
};

export const countPermissions = (permissions: StaffPermissions): number =>
  Object.values(permissions).filter(Boolean).length;
