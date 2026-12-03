import { withTransaction } from '../db/connection.mjs';
import { assertCanWrite, canAccessBranch, effectiveBranchId } from '../middleware/auth.mjs';
import { AppError, badRequest, notFound } from '../utils/errors.mjs';
import { findInventoryBySku, subtractStock } from '../repositories/catalog.repository.mjs';
import { notifyBranchMembersAndAdmins } from '../repositories/notifications.repository.mjs';
import { newId } from '../utils/ids.mjs';
import {
  decrementInventoryLot,
  findExpiredDisposal,
  findExpiryLot,
  insertDisposalEvidence,
  insertExpiredDisposal,
  isExpiryDatePastToday,
  listDisposalEvidence,
  listExpiredDisposals,
  listExpiryLots,
} from '../repositories/expiredDisposals.repository.mjs';

const asText = (value) => (typeof value === 'string' ? value.trim() : '');
const asInt = (value) => {
  const number = Number(value);
  return Number.isSafeInteger(number) ? number : Number.NaN;
};
const MAX_EVIDENCE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const validateEvidence = (input) => {
  if (!Array.isArray(input) || input.length < 1 || input.length > 5) {
    throw badRequest('Cáº§n tá»« 1 Ä‘áº¿n 5 áº£nh minh chá»©ng.', { evidence: 'Tá»« 1 Ä‘áº¿n 5 áº£nh' });
  }
  return input.map((file, index) => {
    const mimeType = asText(file?.mimeType).toLowerCase();
    const dataBase64 = asText(file?.dataBase64).replace(/^data:image\/(?:jpeg|png|webp);base64,/i, '');
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw badRequest('Ảnh chỉ được ở định dạng JPG, PNG hoặc WebP.', {
        [`evidence.${index}.mimeType`]: 'Định dạng không hỗ trợ',
      });
    }
    if (!dataBase64 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(dataBase64)) {
      throw badRequest('Dữ liệu ảnh minh chứng không hợp lệ.', {
        [`evidence.${index}.dataBase64`]: 'Base64 không hợp lệ',
      });
    }
    const bytes = Buffer.from(dataBase64, 'base64').byteLength;
    if (bytes < 1 || bytes > MAX_EVIDENCE_BYTES) {
      throw badRequest('Mỗi ảnh minh chứng tối đa 10 MB.', {
        [`evidence.${index}`]: 'Kích thước ảnh không hợp lệ',
      });
    }
    const header = Buffer.from(dataBase64, 'base64').subarray(0, 12);
    const validImageSignature = mimeType === 'image/jpeg'
      ? header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff
      : mimeType === 'image/png'
        ? header.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
        : header.toString('ascii', 0, 4) === 'RIFF' && header.toString('ascii', 8, 12) === 'WEBP';
    if (!validImageSignature) {
      throw badRequest('Nội dung ảnh không khớp định dạng đã khai báo.', {
        [`evidence.${index}.mimeType`]: 'Sai định dạng ảnh',
      });
    }
    const fileName = asText(file?.fileName || file?.name).replace(/[\\/\u0000-\u001f]/g, '_').slice(0, 200) || `evidence-${index + 1}`;
    return { fileName, mimeType, dataBase64 };
  });
};

export const expiryLots = async (db, auth, query) => {
  const branchId = effectiveBranchId(auth, query.branchId);
  const status = asText(query.status).toUpperCase() || 'ALL';
  if (!['ALL', 'EXPIRED', 'UPCOMING'].includes(status)) {
    throw badRequest('status phải là ALL, EXPIRED hoặc UPCOMING.');
  }
  return { data: await listExpiryLots(db, { branchId, sku: asText(query.sku) || null, status }) };
};

export const create = async (db, auth, body) => {
  const branchId = asText(body.branchId);
  const lotId = asText(body.lotId);
  const quantity = asInt(body.quantity);
  if (!branchId || !lotId) throw badRequest('Cần chọn chi nhánh và lô hàng hết hạn.');
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw badRequest('Số lượng hủy phải là số nguyên lớn hơn 0.', { quantity: 'Phải lớn hơn 0' });
  }
  const evidence = validateEvidence(body.evidence);
  const note = asText(body.note).slice(0, 500) || null;

  return withTransaction(async (tx) => {
    await assertCanWrite(tx, auth, branchId);
    const lot = await findExpiryLot(tx, lotId);
    if (!lot || lot.branchId !== branchId) throw notFound('Không tìm thấy lô hàng ở chi nhánh đã chọn.');
    if (!lot.expiryDate) throw new AppError(409, 'LOT_EXPIRY_UNKNOWN', 'Lô hàng này chưa có ngày hết hạn được lưu.');
    if (!(await isExpiryDatePastToday(tx, lot.expiryDate))) {
      throw new AppError(409, 'LOT_NOT_EXPIRED', 'Chỉ ghi nhận hủy lô đã hết hạn sử dụng.');
    }
    if (quantity > lot.remainingQuantity) {
      throw new AppError(409, 'INSUFFICIENT_LOT_STOCK', `Lô này chỉ còn ${lot.remainingQuantity} ${lot.unit}.`);
    }
    const inventory = await findInventoryBySku(tx, branchId, lot.sku);
    if (!inventory || quantity > inventory.currentStock) {
      throw new AppError(409, 'INSUFFICIENT_STOCK', 'Tồn kho tổng đã thay đổi; vui lòng tải lại danh sách.');
    }

    const lotUpdate = await decrementInventoryLot(tx, lot.id, quantity);
    if (lotUpdate.changes !== 1) {
      throw new AppError(409, 'LOT_STOCK_CHANGED', 'Số lượng lô vừa thay đổi; vui lòng tải lại và thử lại.');
    }
    const stockUpdate = await subtractStock(tx, inventory.id, quantity);
    if (stockUpdate.changes !== 1) {
      throw new AppError(409, 'INSUFFICIENT_STOCK', 'Tồn kho tổng vừa thay đổi; không thể ghi nhận phiếu hủy.');
    }

    const id = newId('ed');
    const code = `HHH-${id.toUpperCase()}`;
    await insertExpiredDisposal(tx, {
      id, code, branchId, lotId: lot.id, sku: lot.sku, productName: lot.productName,
      quantity, unit: lot.unit, expiryDate: lot.expiryDate, note,
      createdByUserId: auth.id, createdByName: auth.name,
    });
    await insertDisposalEvidence(tx, id, evidence);
    await notifyBranchMembersAndAdmins(tx, branchId, {
      type: 'EXPIRED_DISPOSAL',
      title: 'Đã ghi nhận hủy hàng hết hạn',
      message: `${auth.name} đã hủy ${quantity} ${lot.unit} ${lot.productName} (hạn ${lot.expiryDate}) tại ${lot.branchName}. Phiếu ${code}.`,
      targetPath: '/(tabs)/inventory',
      entityType: 'EXPIRED_DISPOSAL',
      entityId: id,
      idempotencyKey: `expired-disposal:${id}:CREATED`,
    });
    return {
      data: {
        id, code, branchId, branchName: lot.branchName, lotId: lot.id, sku: lot.sku,
        productName: lot.productName, quantity, unit: lot.unit, expiryDate: lot.expiryDate,
        reason: 'EXPIRED', ...(note ? { note } : {}), createdByUserId: auth.id,
        createdByName: auth.name, evidenceCount: evidence.length,
      },
      message: `Đã ghi nhận phiếu ${code}, trừ ${quantity} ${lot.unit} khỏi tồn kho.`,
    };
  });
};

export const list = async (db, auth, query) => {
  const branchId = effectiveBranchId(auth, query.branchId);
  const requestedLimit = Number(query.limit ?? 50);
  const requestedOffset = Number(query.offset ?? 0);
  if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100 ||
      !Number.isInteger(requestedOffset) || requestedOffset < 0) {
    throw badRequest('limit phải từ 1 đến 100 và offset phải từ 0 trở lên.');
  }
  return { data: await listExpiredDisposals(db, { branchId, limit: requestedLimit, offset: requestedOffset }) };
};

export const evidence = async (db, auth, disposalId) => {
  const disposal = await findExpiredDisposal(db, disposalId);
  if (!disposal) throw notFound('Không tìm thấy phiếu hủy hàng hết hạn.');
  if (!canAccessBranch(auth, disposal.branchId)) throw notFound('Không tìm thấy phiếu hủy hàng hết hạn.');
  return {
    data: (await listDisposalEvidence(db, disposalId)).map((file) => ({
      id: file.id,
      fileName: file.file_name,
      mimeType: file.mime_type,
      dataBase64: file.data_base64,
      createdAt: file.created_at,
    })),
  };
};
