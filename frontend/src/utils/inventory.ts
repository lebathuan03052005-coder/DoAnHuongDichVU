import { InventoryItem } from '../types';

export type StockLevel = 'OUT' | 'LOW' | 'OK';

export const getStockLevel = (item: Pick<InventoryItem, 'currentStock' | 'minThreshold'>): StockLevel => {
  if (item.currentStock <= 0) return 'OUT';
  if (item.currentStock <= item.minThreshold) return 'LOW';
  return 'OK';
};

export const STOCK_LEVEL_LABEL: Record<StockLevel, string> = {
  OUT: 'Hết hàng',
  LOW: 'Sắp hết',
  OK: 'Còn hàng',
};

export const STOCK_LEVEL_COLOR: Record<StockLevel, { bg: string; text: string }> = {
  OUT: { bg: '#FEE2E2', text: '#991B1B' },
  LOW: { bg: '#FEF3C7', text: '#92400E' },
  OK: { bg: '#DCFCE7', text: '#166534' },
};

/** Tỉ lệ thanh tồn kho: đầy khi tồn >= 3 lần ngưỡng tối thiểu */
export const getStockRatio = (item: Pick<InventoryItem, 'currentStock' | 'minThreshold'>): number => {
  const full = Math.max(item.minThreshold * 3, 1);
  return Math.min(1, Math.max(0, item.currentStock / full));
};
