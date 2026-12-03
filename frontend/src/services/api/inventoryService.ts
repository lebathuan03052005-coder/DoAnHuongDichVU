import {
  InventoryItem,
  StockTransferNote,
  StockTransferShortageLine,
} from '../../types';
import { MOCK_INVENTORY, MOCK_STOCK_TRANSFERS } from '../mockData';
import { requestJson } from './apiClient';
import { SERVICE_URLS, USE_MOCK } from './config';

export interface CreateProductInput {
  sku: string;
  name: string;
  category: string;
  unit: string;
  price: number;
  barcode?: string;
}

export interface PurchaseReceiptLineInput {
  sku: string;
  branchId: string;
  quantity: number;
  importPrice: number;
  expiryDate?: string;
  supplier: string;
}

export interface SubmitPurchaseInput {
  code: string;
  branchId: string;
  receiverName: string;
  note?: string;
  lines: PurchaseReceiptLineInput[];
  newProducts: CreateProductInput[];
}

export type CreateTransferInput = Omit<StockTransferNote, 'id' | 'createdAt'>;

/** Sửa phiếu nhập đã lưu: chỉ đổi số lượng/giá của đúng các mặt hàng đã có. */
export interface UpdatePurchaseReceiptInput {
  receiverName?: string;
  note?: string;
  lines: { itemId: string; quantity: number; importPrice?: number }[];
}

export const inventoryService = {
  async getInventory(branchId?: string): Promise<InventoryItem[]> {
    if (USE_MOCK) {
      return branchId
        ? MOCK_INVENTORY.filter((item) => item.branchId === branchId)
        : MOCK_INVENTORY;
    }

    const { data } = await requestJson<InventoryItem[]>(SERVICE_URLS.INVENTORY, '/api/inventory', {
      params: { branchId },
    });
    return data;
  },

  async updateProductPrice(sku: string, price: number): Promise<{ message?: string }> {
    if (USE_MOCK) {
      return { message: `Đã đồng bộ giá bán mới cho ${sku}` };
    }

    const { message } = await requestJson<unknown>(
      SERVICE_URLS.INVENTORY,
      `/api/products/${encodeURIComponent(sku)}/price`,
      {
        method: 'PATCH',
        body: { price },
      }
    );
    return { message };
  },

  async submitPurchase(
    input: SubmitPurchaseInput
  ): Promise<{ note?: StockTransferNote; message?: string }> {
    if (USE_MOCK) {
      return { message: `Đã lưu phiếu nhập ${input.code} và cập nhật tồn kho` };
    }

    const { data, message } = await requestJson<{
      receiptId?: string;
      code: string;
      note: StockTransferNote;
    }>(SERVICE_URLS.INVENTORY, '/api/purchase-receipts', {
      method: 'POST',
      body: input,
    });
    return { note: data?.note, message };
  },

  async updatePurchaseReceipt(
    noteId: string,
    input: UpdatePurchaseReceiptInput
  ): Promise<{ note?: StockTransferNote; message?: string }> {
    if (USE_MOCK) {
      return { message: 'Đã cập nhật phiếu nhập và điều chỉnh tồn kho' };
    }

    const { data, message } = await requestJson<StockTransferNote>(
      SERVICE_URLS.INVENTORY,
      `/api/purchase-receipts/${encodeURIComponent(noteId)}`,
      { method: 'PATCH', body: input }
    );
    return { note: data, message };
  },

  async getTransfers(branchId?: string): Promise<StockTransferNote[]> {
    if (USE_MOCK) {
      return branchId
        ? MOCK_STOCK_TRANSFERS.filter(
            (note) => note.toBranchId === branchId || note.fromBranchId === branchId
          )
        : MOCK_STOCK_TRANSFERS;
    }

    const { data } = await requestJson<StockTransferNote[]>(
      SERVICE_URLS.INVENTORY,
      '/api/stock-transfers',
      {
        params: { branchId },
      }
    );
    return data;
  },

  async createTransfer(
    input: CreateTransferInput
  ): Promise<{ note: StockTransferNote; message?: string }> {
    if (USE_MOCK) {
      const created: StockTransferNote = {
        ...input,
        id: `t-mock-${Date.now()}`,
        createdAt: new Date().toISOString(),
      };
      return { note: created, message: `Đã tạo phiếu chuyển ${created.code}` };
    }

    const { data, message } = await requestJson<StockTransferNote>(
      SERVICE_URLS.INVENTORY,
      '/api/stock-transfers',
      {
        method: 'POST',
        body: input,
      }
    );
    return { note: data, message };
  },

  async receiveTransfer(noteId: string): Promise<{ note?: StockTransferNote; message?: string }> {
    if (USE_MOCK) {
      return { message: 'Đã xác nhận nhận hàng và cập nhật tồn kho' };
    }

    const { data, message } = await requestJson<StockTransferNote>(
      SERVICE_URLS.INVENTORY,
      `/api/stock-transfers/${noteId}/receive`,
      { method: 'PATCH' }
    );
    return { note: data, message };
  },

  async reportTransferShortage(
    noteId: string,
    payload: { shortageItems: StockTransferShortageLine[]; shortageNote?: string }
  ): Promise<{ note?: StockTransferNote; message?: string }> {
    if (USE_MOCK) {
      return { message: 'Đã gửi báo thiếu hàng tới chi nhánh gửi' };
    }

    const { data, message } = await requestJson<StockTransferNote>(
      SERVICE_URLS.INVENTORY,
      `/api/stock-transfers/${noteId}/report-shortage`,
      {
        method: 'PATCH',
        body: payload,
      }
    );
    return { note: data, message };
  },

  async cancelTransfer(noteId: string): Promise<{ note?: StockTransferNote; message?: string }> {
    if (USE_MOCK) {
      return { message: 'Đã huỷ phiếu kho' };
    }

    const { data, message } = await requestJson<StockTransferNote>(
      SERVICE_URLS.INVENTORY,
      `/api/stock-transfers/${noteId}/cancel`,
      { method: 'PATCH' }
    );
    return { note: data, message };
  },
};
