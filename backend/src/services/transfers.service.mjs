/**
 * Service phiếu kho:
 * TRANSFER: nguồn −quantity (một lần), đích + số thực nhận.
 * Chỉ phiếu PENDING mới xử lý được; xử lý lại → 409.
 */
import { withTransaction } from '../db/connection.mjs';
import { assertCanWrite, effectiveBranchId, isSystemAdmin } from '../middleware/auth.mjs';
import { AppError, badRequest, forbidden, notFound } from '../utils/errors.mjs';
import {
  addStock,
  findBranch,
  findInventoryAnyById,
  findInventoryById,
  findInventoryBySku,
  findProductByName,
  subtractStock,
} from '../repositories/catalog.repository.mjs';
import {
  getTransfer,
  insertTransfer,
  listTransfers,
  replaceShortageLines,
  transferCodeExists,
  updateTransfer,
} from '../repositories/transfers.repository.mjs';
import { newId } from '../utils/ids.mjs';

const asText = (value) => (typeof value === 'string' ? value.trim() : '');
const asInt = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.floor(number) : Number.NaN;
};

export const list = async (db, auth, query) => ({
  data: await listTransfers(db, {
    branchId: effectiveBranchId(auth, query.branchId),
    type: asText(query.type) || null,
    status: asText(query.status) || null,
  }),
});

export const create = async (db, auth, body) => {
  const type = asText(body.type).toUpperCase();
  if (type && type !== 'TRANSFER') {
    throw badRequest(
      'Chỉ tạo được phiếu chuyển kho (TRANSFER) tại endpoint này. Phiếu nhập dùng /api/purchase-receipts.',
      { type: 'Chỉ nhận TRANSFER' }
    );
  }

  const code = asText(body.code);
  if (!code) throw badRequest('Thiếu mã phiếu chuyển.', { code: 'Bắt buộc' });
  if (await transferCodeExists(db, code)) {
    throw new AppError(409, 'CODE_ALREADY_EXISTS', 'Mã phiếu này đã tồn tại, vui lòng tạo mã khác.');
  }

  const fromBranchId = asText(body.fromBranchId);
  const toBranchId = asText(body.toBranchId);
  if (!fromBranchId || !toBranchId) {
    throw badRequest('Thiếu chi nhánh gửi hoặc chi nhánh nhận.');
  }
  if (fromBranchId === toBranchId) {
    throw badRequest('Chi nhánh gửi và chi nhánh nhận phải khác nhau.');
  }
  await assertCanWrite(db, auth, fromBranchId);
  if (!(await findBranch(db, toBranchId))) {
    throw badRequest('Chi nhánh nhận không tồn tại.', { toBranchId: 'Không hợp lệ' });
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) {
    throw badRequest('Phiếu chuyển phải có ít nhất một mặt hàng.', { items: 'Không được rỗng' });
  }

  const items = [];
  for (const [index, raw] of rawItems.entries()) {
    const itemId = asText(raw?.itemId);
    const row = await findInventoryById(db, fromBranchId, itemId);
    if (!row) {
      throw new AppError(
        400,
        'INVALID_ITEM',
        `Mặt hàng ở dòng ${index + 1} không thuộc kho chi nhánh gửi.`,
        { [`items.${index}.itemId`]: 'Không thuộc chi nhánh gửi' }
      );
    }
    const quantity = asInt(raw?.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw badRequest('Số lượng chuyển phải lớn hơn 0.', {
        [`items.${index}.quantity`]: 'Phải > 0',
      });
    }
    if (quantity > row.currentStock) {
      throw new AppError(
        400,
        'INSUFFICIENT_STOCK',
        `"${row.name}" chỉ còn ${row.currentStock} ${row.unit} trong kho.`,
        { [`items.${index}.quantity`]: `Tối đa ${row.currentStock}` }
      );
    }
    items.push({ itemId: row.id, itemName: row.name, quantity, unit: row.unit });
  }

  return withTransaction(async (tx) => {
    const note = await insertTransfer(tx, {
      id: newId('t'),
      code,
      type: 'TRANSFER',
      // Server luôn ép PENDING, bỏ qua status client gửi.
      status: 'PENDING',
      fromBranchId,
      toBranchId,
      createdAt: new Date(),
      createdByName: auth.name,
      handlerName: asText(body.handlerName) || null,
      receiverName: asText(body.receiverName) || null,
      handledByName: null,
      items,
      note: asText(body.note) || null,
      shortageItems: [],
    });

    console.log(`   ↳ tạo phiếu ${code}: ${fromBranchId} → ${toBranchId} (PENDING)`);
    return { data: note, message: `Đã tạo phiếu chuyển ${code}` };
  });
};

/** Tìm thông tin sản phẩm của một dòng phiếu, chịu được id dòng đã đổi. */
const productOfLine = async (tx, line) => {
  const row = await findInventoryAnyById(tx, line.itemId);
  if (row) return { sku: row.sku, name: row.name, unit: row.unit };
  const product = await findProductByName(tx, line.itemName);
  if (product) return { sku: product.sku, name: product.name, unit: product.unit };
  throw new AppError(400, 'INVALID_ITEM', `Mặt hàng "${line.itemName}" không còn trong danh mục.`);
};

/**
 * Cộng hàng vào chi nhánh nhận, trừ hàng nguồn (chỉ TRANSFER). `receivedOf`
 * cho biết số thực nhận từng dòng (mặc định = số trên phiếu).
 */
const applyStock = async (tx, note, receivedOf = () => null, moves = []) => {
  for (const line of note.items) {
    const product = await productOfLine(tx, line);
    const received = receivedOf(line) ?? line.quantity;

    const destination = await addStock(tx, {
      branchId: note.toBranchId,
      sku: product.sku,
      quantity: received,
    });
    moves.push(`${destination.branchId}/${destination.sku} +${received}`);

    if (note.type === 'TRANSFER' && note.fromBranchId && note.fromBranchId !== note.toBranchId) {
      const source =
        (await findInventoryAnyById(tx, line.itemId)) ??
        (await findInventoryBySku(tx, note.fromBranchId, product.sku));
      if (source) {
        const result = await subtractStock(tx, source.id, line.quantity);
        if (result.changes !== 1) {
          throw new AppError(409, 'INSUFFICIENT_STOCK', `Tồn kho ${source.name} đã thay đổi; không đủ hàng để xử lý phiếu.`);
        }
        moves.push(`${source.branchId}/${source.sku} -${line.quantity}`);
      }
    }
  }
  return moves;
};

const ensurePending = (note) => {
  if (!note) throw notFound('Không tìm thấy phiếu kho.');
  if (note.status !== 'PENDING') {
    throw new AppError(409, 'TRANSFER_ALREADY_PROCESSED', 'Phiếu kho này đã được xử lý.');
  }
};

export const receive = async (db, auth, transferId) =>
  withTransaction(async (tx) => {
    const note = await getTransfer(tx, transferId);
    ensurePending(note);
    if (!isSystemAdmin(auth) && note.toBranchId !== auth.branchId) {
      throw forbidden('Chỉ chi nhánh nhận hàng được xác nhận phiếu này.');
    }

    const moves = await applyStock(tx, note);
    await updateTransfer(tx, note.id, { status: 'RECEIVED', handledByName: auth.name });

    console.log(`   ↳ nhận ${note.code}: ${moves.join(', ')}`);
    return {
      data: await getTransfer(tx, note.id),
      message: 'Đã xác nhận nhận hàng và cập nhật tồn kho',
    };
  });

/**
 * Chuẩn hoá báo thiếu: chỉ nhận mặt hàng thuộc phiếu, số thiếu 0…quantity,
 * và phải có ít nhất một dòng thiếu > 0.
 */
const normalizeShortage = (note, input) => {
  if (!Array.isArray(input)) {
    throw badRequest('Danh sách hàng thiếu không hợp lệ.', { shortageItems: 'Phải là mảng.' });
  }

  for (const entry of input) {
    const item = note.items.find((line) => line.itemId === entry?.itemId);
    if (!item) {
      throw new AppError(400, 'INVALID_ITEM', 'Có mặt hàng không thuộc phiếu kho này.');
    }
    const missing = Number(entry?.missingQuantity ?? 0);
    if (!Number.isFinite(missing) || missing < 0) {
      throw badRequest('Số lượng thiếu không hợp lệ.');
    }
    if (Math.floor(missing) > item.quantity) {
      throw badRequest(`Số lượng thiếu vượt quá số trên phiếu (${item.quantity}).`);
    }
  }

  const lines = note.items.map((item) => {
    const raw = input.find((entry) => entry?.itemId === item.itemId)?.missingQuantity ?? 0;
    const missing = Math.min(Math.max(Math.floor(Number(raw) || 0), 0), item.quantity);
    return {
      itemId: item.itemId,
      itemName: item.itemName,
      unit: item.unit,
      expectedQuantity: item.quantity,
      missingQuantity: missing,
      receivedQuantity: item.quantity - missing,
    };
  });

  if (lines.every((line) => line.missingQuantity === 0)) {
    throw badRequest('Chưa nhập số lượng thiếu cho mặt hàng nào.');
  }
  return lines;
};

export const reportShortage = async (db, auth, transferId, body) =>
  withTransaction(async (tx) => {
    const note = await getTransfer(tx, transferId);
    ensurePending(note);
    if (!isSystemAdmin(auth) && note.toBranchId !== auth.branchId) {
      throw forbidden('Chỉ chi nhánh nhận hàng được báo thiếu phiếu này.');
    }

    const lines = normalizeShortage(note, body.shortageItems);
    const receivedByItem = new Map(lines.map((line) => [line.itemId, line.receivedQuantity]));
    const moves = await applyStock(tx, note, (line) => receivedByItem.get(line.itemId));

    await replaceShortageLines(tx, note.id, lines);
    await updateTransfer(tx, note.id, {
      status: 'SHORTAGE',
      handledByName: auth.name,
      shortageNote: asText(body.shortageNote).slice(0, 500) || null,
      shortageReportedAt: new Date(),
    });

    console.log(`   ↳ báo thiếu ${note.code}: ${moves.join(', ')}`);
    return { data: await getTransfer(tx, note.id), message: 'Đã gửi báo thiếu hàng tới chi nhánh gửi' };
  });

export const cancel = async (db, auth, transferId) =>
  withTransaction(async (tx) => {
    const note = await getTransfer(tx, transferId);
    ensurePending(note);
    if (
      !isSystemAdmin(auth) &&
      note.fromBranchId !== auth.branchId &&
      note.toBranchId !== auth.branchId
    ) {
      throw forbidden('Bạn không có quyền huỷ phiếu của chi nhánh khác.');
    }

    await updateTransfer(tx, note.id, { status: 'CANCELLED', handledByName: auth.name });
    return { data: await getTransfer(tx, note.id), message: 'Đã huỷ phiếu kho' };
  });
