import {
  Branch,
  DailyOverview,
  InventoryItem,
  Order,
  Staff,
  StockTransferNote,
} from '../types';
import { isActiveInShift } from '../utils/format';
import { roleKeyOf, STAFF_ROLE_PRESETS } from '../constants/staffPermissions';

/* ------------------------------------------------------------------ */
/* Chi nhánh                                                           */
/* ------------------------------------------------------------------ */

export const MOCK_BRANCHES: Branch[] = [
  { id: 'b1', name: 'Chi nhánh Quận 1', address: '123 Nguyễn Huệ, P. Bến Nghé, Q.1, TP.HCM', isMainBranch: true },
  { id: 'b2', name: 'Chi nhánh Quận 3', address: '45 Võ Văn Tần, P.6, Q.3, TP.HCM' },
  { id: 'b3', name: 'Chi nhánh Thủ Đức', address: '78 Võ Văn Ngân, TP. Thủ Đức, TP.HCM' },
];

/* ------------------------------------------------------------------ */
/* Helper tạo mốc thời gian tương đối so với hôm nay                    */
/* ------------------------------------------------------------------ */

const daysAgo = (days: number, hour = 10, minute = 0): string => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
};

const minutesAgo = (minutes: number): string =>
  new Date(Date.now() - minutes * 60 * 1000).toISOString();

/* ------------------------------------------------------------------ */
/* Tổng quan theo mốc thời gian                                        */
/* ------------------------------------------------------------------ */

export const MOCK_OVERVIEWS = {
  TODAY: {
    todayRevenue: 12580000,
    yesterdayRevenue: 10607000,
    revenueChangePercent: 18.6,
    todayOrderCount: 48,
    activeStaffCount: 4,
    lowStockItemCount: 5,
    profitAmount: 3240000,
  },
  THIS_WEEK: {
    todayRevenue: 78450000,
    yesterdayRevenue: 71200000,
    revenueChangePercent: 10.2,
    todayOrderCount: 312,
    activeStaffCount: 4,
    lowStockItemCount: 5,
    profitAmount: 19860000,
  },
  THIS_MONTH: {
    todayRevenue: 342900000,
    yesterdayRevenue: 318400000,
    revenueChangePercent: 7.7,
    todayOrderCount: 1286,
    activeStaffCount: 4,
    lowStockItemCount: 5,
    profitAmount: 88420000,
  },
  THIS_YEAR: {
    todayRevenue: 2964000000,
    yesterdayRevenue: 2748000000,
    revenueChangePercent: 7.9,
    todayOrderCount: 10842,
    activeStaffCount: 4,
    lowStockItemCount: 5,
    profitAmount: 764500000,
  },
} satisfies Record<string, DailyOverview>;

/** Giữ tên cũ để các component đang dùng không bị ảnh hưởng */
export const MOCK_DAILY_OVERVIEW: DailyOverview = MOCK_OVERVIEWS.TODAY;

export const MOCK_ORDER_COUNT_DELTA = {
  TODAY: 8,
  THIS_WEEK: 26,
  THIS_MONTH: 64,
  THIS_YEAR: 512,
} satisfies Record<string, number>;

/* ------------------------------------------------------------------ */
/* Biểu đồ 7 ngày                                                      */
/* ------------------------------------------------------------------ */

export const MOCK_SEVEN_DAYS_REVENUE = [
  { day: '06', value: 8, heightPercent: 55 },
  { day: '07', value: 11, heightPercent: 70 },
  { day: '08', value: 7, heightPercent: 45 },
  { day: '09', value: 13, heightPercent: 80 },
  { day: '10', value: 10, heightPercent: 62 },
  { day: '11', value: 16, heightPercent: 95 },
  { day: '12', value: 14, heightPercent: 88, isActive: true },
];

/* ------------------------------------------------------------------ */
/* Đơn hàng                                                            */
/* ------------------------------------------------------------------ */

export const MOCK_ORDERS: Order[] = [
  {
    id: 'o1',
    code: 'HD-20261128-001',
    branchId: 'b1',
    cashierId: 'st1',
    cashierName: 'Nguyễn Minh Anh',
    customerName: 'Khách lẻ',
    customerPhone: '0903 111 222',
    createdAt: daysAgo(0, 10, 42),
    status: 'COMPLETED',
    totalAmount: 450000,
    items: [
      { id: 'p1', name: 'Áo thun thể thao nam Pro', quantity: 1, price: 300000, total: 300000 },
      { id: 'p2', name: 'Tất dệt kim cao cấp', quantity: 3, price: 50000, total: 150000 },
    ],
  },
  {
    id: 'o2',
    code: 'HD-20261128-002',
    branchId: 'b1',
    cashierId: 'st2',
    cashierName: 'Trần Hoàng Nam',
    customerName: 'Chị Thu Hà',
    customerPhone: '0912 888 777',
    createdAt: daysAgo(0, 10, 35),
    status: 'PENDING',
    totalAmount: 280000,
    items: [
      { id: 'p3', name: 'Bình nước thể thao Lock&Lock', quantity: 1, price: 280000, total: 280000 },
    ],
  },
  {
    id: 'o3',
    code: 'HD-20261128-003',
    branchId: 'b1',
    cashierId: 'st1',
    cashierName: 'Nguyễn Minh Anh',
    customerName: 'Anh Quốc Bảo',
    createdAt: daysAgo(0, 9, 50),
    status: 'COMPLETED',
    totalAmount: 1250000,
    items: [
      { id: 'p4', name: 'Giày chạy bộ Runner Speed', quantity: 1, price: 1250000, total: 1250000 },
    ],
  },
  {
    id: 'o4',
    code: 'HD-20261128-004',
    branchId: 'b1',
    cashierId: 'st2',
    cashierName: 'Trần Hoàng Nam',
    customerName: 'Khách lẻ',
    createdAt: daysAgo(0, 9, 12),
    status: 'CANCELLED',
    totalAmount: 620000,
    cancelReason: 'Khách đổi ý, không lấy hàng',
    items: [
      { id: 'p5', name: 'Thảm yoga TPE', quantity: 1, price: 620000, total: 620000 },
    ],
  },
  {
    id: 'o5',
    code: 'HD-20261127-018',
    branchId: 'b1',
    cashierId: 'st1',
    cashierName: 'Nguyễn Minh Anh',
    customerName: 'Anh Duy Khánh',
    createdAt: daysAgo(1, 18, 20),
    status: 'COMPLETED',
    totalAmount: 890000,
    items: [
      { id: 'p6', name: 'Găng tay tập gym', quantity: 2, price: 195000, total: 390000 },
      { id: 'p7', name: 'Dây nhảy thể thao', quantity: 1, price: 150000, total: 150000 },
      { id: 'p8', name: 'Túi đeo chéo thể thao', quantity: 1, price: 350000, total: 350000 },
    ],
  },
  {
    id: 'o6',
    code: 'HD-20261125-011',
    branchId: 'b1',
    cashierId: 'st2',
    cashierName: 'Trần Hoàng Nam',
    customerName: 'Chị Mai Linh',
    customerPhone: '0938 444 555',
    createdAt: daysAgo(3, 15, 5),
    status: 'COMPLETED',
    totalAmount: 2150000,
    items: [
      { id: 'p9', name: 'Máy chạy bộ mini HomeFit', quantity: 1, price: 2150000, total: 2150000 },
    ],
  },
  {
    id: 'o7',
    code: 'HD-20261122-007',
    branchId: 'b1',
    cashierId: 'st1',
    cashierName: 'Nguyễn Minh Anh',
    customerName: 'Khách lẻ',
    createdAt: daysAgo(6, 11, 30),
    status: 'COMPLETED',
    totalAmount: 340000,
    items: [
      { id: 'p10', name: 'Bóng đá size 5', quantity: 1, price: 340000, total: 340000 },
    ],
  },
  {
    id: 'o8',
    code: 'HD-20261116-004',
    branchId: 'b1',
    cashierId: 'st1',
    cashierName: 'Nguyễn Minh Anh',
    customerName: 'Anh Tấn Phát',
    createdAt: daysAgo(12, 16, 45),
    status: 'COMPLETED',
    totalAmount: 780000,
    items: [
      { id: 'p11', name: 'Quần short running', quantity: 2, price: 240000, total: 480000 },
      { id: 'p12', name: 'Tất dệt kim cao cấp', quantity: 6, price: 50000, total: 300000 },
    ],
  },
  {
    id: 'o9',
    code: 'HD-20261128-021',
    branchId: 'b2',
    cashierId: 'st5',
    cashierName: 'Phạm Gia Hân',
    customerName: 'Khách lẻ',
    createdAt: daysAgo(0, 10, 15),
    status: 'COMPLETED',
    totalAmount: 560000,
    items: [
      { id: 'p13', name: 'Áo thun thể thao nam Pro', quantity: 1, price: 300000, total: 300000 },
      { id: 'p14', name: 'Bình nước thể thao Lock&Lock', quantity: 1, price: 260000, total: 260000 },
    ],
  },
  {
    id: 'o10',
    code: 'HD-20261128-022',
    branchId: 'b2',
    cashierId: 'st5',
    cashierName: 'Phạm Gia Hân',
    customerName: 'Anh Hoài An',
    createdAt: daysAgo(0, 9, 5),
    status: 'PENDING',
    totalAmount: 1050000,
    items: [
      { id: 'p15', name: 'Giày chạy bộ Runner Speed', quantity: 1, price: 1050000, total: 1050000 },
    ],
  },
  {
    id: 'o11',
    code: 'HD-20261128-031',
    branchId: 'b3',
    cashierId: 'st6',
    cashierName: 'Đỗ Nhật Minh',
    customerName: 'Khách lẻ',
    createdAt: daysAgo(0, 8, 55),
    status: 'COMPLETED',
    totalAmount: 420000,
    items: [
      { id: 'p16', name: 'Dây nhảy thể thao', quantity: 2, price: 150000, total: 300000 },
      { id: 'p17', name: 'Tất dệt kim cao cấp', quantity: 2, price: 60000, total: 120000 },
    ],
  },
];

/** 3 đơn gần nhất của chi nhánh chính (dùng cho Dashboard) */
export const MOCK_RECENT_ORDERS: Order[] = MOCK_ORDERS.filter(
  (order) => order.branchId === 'b1'
).slice(0, 3);

/* ------------------------------------------------------------------ */
/* Tồn kho                                                             */
/* ------------------------------------------------------------------ */

const inventoryItem = (
  id: string,
  branchId: string,
  sku: string,
  name: string,
  currentStock: number,
  minThreshold: number,
  price: number,
  unit = 'cái',
  category = 'Khác'
): InventoryItem => ({
  id,
  branchId,
  sku,
  name,
  currentStock,
  minThreshold,
  unit,
  price,
  category,
  isLowStock: currentStock <= minThreshold,
});

export const MOCK_INVENTORY: InventoryItem[] = [
  inventoryItem('i1', 'b1', 'SP-001', 'Áo thun thể thao nam Pro', 12, 10, 300000, 'cái', 'Trang phục'),
  inventoryItem('i2', 'b1', 'SP-002', 'Quần short running', 4, 10, 240000, 'cái', 'Trang phục'),
  inventoryItem('i3', 'b1', 'SP-003', 'Giày chạy bộ Runner Speed', 7, 5, 1250000, 'đôi', 'Giày dép'),
  inventoryItem('i4', 'b1', 'SP-004', 'Bình nước thể thao Lock&Lock', 3, 8, 280000, 'cái', 'Phụ kiện'),
  inventoryItem('i5', 'b1', 'SP-005', 'Tất dệt kim cao cấp', 45, 20, 50000, 'đôi', 'Trang phục'),
  inventoryItem('i6', 'b1', 'SP-006', 'Bóng đá size 5', 0, 6, 340000, 'quả', 'Dụng cụ tập'),
  inventoryItem('i7', 'b1', 'SP-007', 'Dây nhảy thể thao', 18, 10, 150000, 'cái', 'Dụng cụ tập'),
  inventoryItem('i8', 'b1', 'SP-008', 'Găng tay tập gym', 6, 10, 195000, 'đôi', 'Dụng cụ tập'),
  inventoryItem('i9', 'b1', 'SP-009', 'Thảm yoga TPE', 22, 8, 620000, 'cái', 'Dụng cụ tập'),
  inventoryItem('i10', 'b1', 'SP-010', 'Túi đeo chéo thể thao', 9, 12, 350000, 'cái', 'Phụ kiện'),
  inventoryItem('i11', 'b2', 'SP-001', 'Áo thun thể thao nam Pro', 26, 10, 300000, 'cái', 'Trang phục'),
  inventoryItem('i12', 'b2', 'SP-004', 'Bình nước thể thao Lock&Lock', 5, 8, 260000, 'cái', 'Phụ kiện'),
  inventoryItem('i13', 'b2', 'SP-003', 'Giày chạy bộ Runner Speed', 14, 5, 1050000, 'đôi', 'Giày dép'),
  inventoryItem('i14', 'b3', 'SP-007', 'Dây nhảy thể thao', 31, 10, 150000, 'cái', 'Dụng cụ tập'),
  inventoryItem('i15', 'b3', 'SP-005', 'Tất dệt kim cao cấp', 8, 20, 60000, 'đôi', 'Trang phục'),
];

/* ------------------------------------------------------------------ */
/* Phiếu nhập / chuyển kho                                             */
/* ------------------------------------------------------------------ */

export const MOCK_STOCK_TRANSFERS: StockTransferNote[] = [
  {
    id: 't1',
    code: 'PCK-102',
    type: 'TRANSFER',
    status: 'PENDING',
    fromBranchId: 'b2',
    toBranchId: 'b1',
    createdAt: daysAgo(0, 9, 30),
    createdByName: 'Phạm Gia Hân',
    items: [
      { itemId: 'p1', itemName: 'Áo thun thể thao nam Pro', quantity: 10, unit: 'cái' },
      { itemId: 'p4', itemName: 'Bình nước thể thao Lock&Lock', quantity: 5, unit: 'cái' },
    ],
    note: 'Bổ sung hàng cho chi nhánh Quận 1 trước cuối tuần.',
  },
  {
    id: 't2',
    code: 'PNK-012',
    type: 'IMPORT',
    status: 'PENDING',
    toBranchId: 'b1',
    createdAt: daysAgo(0, 8, 10),
    createdByName: 'Lê Bảo Trâm',
    items: [
      { itemId: 'p2', itemName: 'Quần short running', quantity: 24, unit: 'cái' },
      { itemId: 'p6', itemName: 'Bóng đá size 5', quantity: 12, unit: 'quả' },
    ],
    note: 'Nhập từ nhà cung cấp Sport Việt.',
  },
  {
    id: 't3',
    code: 'PCK-101',
    type: 'TRANSFER',
    status: 'CANCELLED',
    fromBranchId: 'b1',
    toBranchId: 'b3',
    createdAt: daysAgo(2, 14, 20),
    createdByName: 'Đỗ Nhật Minh',
    handledByName: 'Quản lý Nguyễn',
    items: [
      { itemId: 'p3', itemName: 'Giày chạy bộ Runner Speed', quantity: 5, unit: 'đôi' },
    ],
    note: 'Số lượng tồn chi nhánh Quận 1 không đủ để chuyển.',
  },
  {
    id: 't4',
    code: 'PNK-011',
    type: 'IMPORT',
    status: 'RECEIVED',
    toBranchId: 'b1',
    createdAt: daysAgo(4, 10, 0),
    createdByName: 'Lê Bảo Trâm',
    handledByName: 'Quản lý Nguyễn',
    items: [
      { itemId: 'p9', itemName: 'Thảm yoga TPE', quantity: 15, unit: 'cái' },
      { itemId: 'p10', itemName: 'Túi đeo chéo thể thao', quantity: 20, unit: 'cái' },
    ],
  },
  {
    id: 't5',
    code: 'PNK-010',
    type: 'IMPORT',
    status: 'RECEIVED',
    toBranchId: 'b1',
    createdAt: daysAgo(9, 9, 15),
    createdByName: 'Lê Bảo Trâm',
    handledByName: 'Quản lý Nguyễn',
    items: [{ itemId: 'p5', itemName: 'Tất dệt kim cao cấp', quantity: 60, unit: 'đôi' }],
  },
];

/* ------------------------------------------------------------------ */
/* Nhân viên                                                           */
/* ------------------------------------------------------------------ */

type StaffSeed = Omit<Staff, 'isLoggedInPOS' | 'isActiveInShift'>;

const staffMember = (seed: StaffSeed): Staff => ({
  ...seed,
  joinedAt: seed.joinedAt ?? daysAgo(126, 9, 0),
  lastLoginAt: seed.lastLoginAt ?? seed.lastActivePOSAt,
  permissions: seed.permissions ?? STAFF_ROLE_PRESETS[roleKeyOf(seed.role)],
  isLoggedInPOS: !!seed.lastActivePOSAt,
  isActiveInShift: seed.isCashier && isActiveInShift(seed.lastActivePOSAt),
});

export const MOCK_STAFF: Staff[] = [
  staffMember({
    id: 'st1',
    branchId: 'b1',
    code: 'NV001',
    name: 'Nguyễn Minh Anh',
    phone: '090 123 4567',
    email: 'minhanh@cuahang.vn',
    role: 'Quản lý',
    status: 'ACTIVE',
    isCashier: true,
    lastActivePOSAt: minutesAgo(2),
    joinedAt: daysAgo(318, 9, 0),
  }),
  staffMember({
    id: 'st2',
    branchId: 'b1',
    code: 'NV002',
    name: 'Trần Hoàng Nam',
    phone: '091 234 5678',
    email: 'hoangnam@cuahang.vn',
    role: 'Nhân viên',
    status: 'ACTIVE',
    isCashier: true,
    lastActivePOSAt: minutesAgo(10),
  }),
  staffMember({
    id: 'st3',
    branchId: 'b1',
    code: 'NV003',
    name: 'Lê Ngọc Mai',
    phone: '093 345 6789',
    email: 'ngocmai@cuahang.vn',
    role: 'Nhân viên',
    status: 'ACTIVE',
    isCashier: false,
  }),
  staffMember({
    id: 'st4',
    branchId: 'b1',
    code: 'NV004',
    name: 'Phạm Tuấn Anh',
    phone: '094 456 7890',
    email: 'tuananh@cuahang.vn',
    role: 'Nhân viên',
    status: 'LOCKED',
    isCashier: true,
    joinedAt: daysAgo(126, 9, 0),
    lastLoginAt: daysAgo(9, 17, 45),
    lockReason: 'Nghỉ phép dài ngày, tạm khoá tài khoản',
  }),
  staffMember({
    id: 'st5',
    branchId: 'b2',
    code: 'NV101',
    name: 'Phạm Gia Hân',
    phone: '090 911 1222',
    email: 'giahan@cuahang.vn',
    role: 'Nhân viên',
    status: 'ACTIVE',
    isCashier: true,
    lastActivePOSAt: minutesAgo(5),
  }),
  staffMember({
    id: 'st6',
    branchId: 'b3',
    code: 'NV201',
    name: 'Đỗ Nhật Minh',
    phone: '091 833 3444',
    email: 'nhatminh@cuahang.vn',
    role: 'Nhân viên',
    status: 'ACTIVE',
    isCashier: true,
    lastActivePOSAt: minutesAgo(65),
  }),
];
