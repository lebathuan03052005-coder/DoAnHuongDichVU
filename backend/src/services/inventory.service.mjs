/** Service tồn kho: danh sách, đổi giá bán, lập phiếu nhập từ nhà cung cấp. */
import { withTransaction } from '../db/connection.mjs';
import { effectiveBranchId, assertCanWrite, isSystemAdmin } from '../middleware/auth.mjs';
import { AppError, badRequest, notFound } from '../utils/errors.mjs';
import {
  addStock,
  createInventoryRow,
  findProduct,
  insertProduct,
  listBranches,
  listInventory,
  updateProductCostPrice,
  updateProductPrice,
} from '../repositories/catalog.repository.mjs';
import { insertTransfer, transferCodeExists } from '../repositories/transfers.repository.mjs';
import { newId } from '../utils/ids.mjs';

const asText = (value) => (typeof value === 'string' ? value.trim() : '');
const asInt = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.floor(number) : Number.NaN;
};

export const list = async (db, auth, query) => ({
  data: await listInventory(db, effectiveBranchId(auth, query.branchId)),
});

/**
 * Đổi giá bán ở danh mục sản phẩm — mọi chi nhánh dùng chung giá này.
 * Chỉ chủ cửa hàng (Admin hệ thống) được điều chỉnh giá bán.
 */
export const setPrice = async (db, auth, sku, body) => {
  if (!isSystemAdmin(auth)) {
    throw new AppError(403, 'FORBIDDEN', 'Chỉ Admin mới được điều chỉnh giá bán.');
  }
  effectiveBranchId(auth, null);
  const price = Number(body.price);
  if (!Number.isFinite(price) || price < 0) {
    throw badRequest('Giá bán không hợp lệ.', { price: 'Phải là số >= 0' });
  }
  if (!(await findProduct(db, sku))) throw notFound(`Không tìm thấy sản phẩm có mã ${sku}.`);

  const rounded = Math.round(price);
  await updateProductPrice(db, sku, rounded);
  return {
    data: { sku, price: rounded },
    message: `Đã đồng bộ giá bán mới cho ${sku}`,
  };
};

/**
 * Phiếu nhập từ nhà cung cấp: tạo sản phẩm mới (nếu có), cộng tồn kho và lưu
 * phiếu IMPORT ở trạng thái RECEIVED — tất cả trong một transaction.
 */
export const purchaseReceipt = async (db, auth, body) =>
  withTransaction(async (tx) => {
    const code = asText(body.code);
    if (!code) throw badRequest('Thiếu mã phiếu nhập.', { code: 'Bắt buộc' });
    if (await transferCodeExists(tx, code)) {
      throw new AppError(
        409,
        'CODE_ALREADY_EXISTS',
        'Mã phiếu này đã tồn tại, vui lòng tạo mã khác.'
      );
    }

    const branchId = asText(body.branchId);
    if (!branchId) throw badRequest('Thiếu chi nhánh nhận hàng.', { branchId: 'Bắt buộc' });
    await assertCanWrite(tx, auth, branchId);

    const rawLines = Array.isArray(body.lines) ? body.lines : [];
    if (rawLines.length === 0) {
      throw badRequest('Phiếu nhập phải có ít nhất một mặt hàng.', { lines: 'Không được rỗng' });
    }

    const branches = await listBranches(tx);
    const rawProducts = Array.isArray(body.newProducts) ? body.newProducts : [];

    const newProducts = [];
    for (const [index, raw] of rawProducts.entries()) {
      const sku = asText(raw?.sku);
      const name = asText(raw?.name);
      if (!sku || !name) {
        throw badRequest('Sản phẩm mới cần có mã SKU và tên.', {
          [`newProducts.${index}`]: 'Thiếu SKU hoặc tên',
        });
      }
      if (await findProduct(tx, sku)) {
        throw new AppError(409, 'SKU_ALREADY_EXISTS', `Mã SKU ${sku} đã tồn tại.`, {
          [`newProducts.${index}.sku`]: 'SKU đã tồn tại',
        });
      }
      const price = Number(raw?.price ?? 0);
      if (!Number.isFinite(price) || price < 0) {
        throw badRequest('Giá bán của sản phẩm mới không hợp lệ.', {
          [`newProducts.${index}.price`]: 'Phải là số >= 0',
        });
      }
      const barcode = asText(raw?.barcode);
      if (barcode) {
        const duplicated = await tx.get('SELECT sku FROM products WHERE barcode = ?', barcode);
        if (duplicated) {
          throw new AppError(409, 'BARCODE_ALREADY_EXISTS', 'Mã vạch này đã được dùng.', {
            [`newProducts.${index}.barcode`]: 'Mã vạch đã tồn tại',
          });
        }
      }
      newProducts.push({
        sku,
        name,
        category: asText(raw?.category) || 'Khác',
        unit: asText(raw?.unit) || 'cái',
        price: Math.round(price),
        ...(barcode ? { barcode } : {}),
        minThreshold: 10,
      });
    }

    const newSkus = new Set(newProducts.map((product) => product.sku));
    if (newSkus.size !== newProducts.length) {
      throw new AppError(409, 'SKU_ALREADY_EXISTS', 'Danh sách sản phẩm mới bị trùng SKU.');
    }

    const lines = [];
    for (const [index, raw] of rawLines.entries()) {
      const sku = asText(raw?.sku);
      if (!sku) {
        throw badRequest('Dòng nhập hàng thiếu mã SKU.', { [`lines.${index}.sku`]: 'Bắt buộc' });
      }
      if (!newSkus.has(sku) && !(await findProduct(tx, sku))) {
        throw badRequest(`Mã SKU ${sku} chưa tồn tại trong hệ thống.`, {
          [`lines.${index}.sku`]: 'SKU không tồn tại',
        });
      }
      const quantity = asInt(raw?.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        throw badRequest('Số lượng nhập phải lớn hơn 0.', {
          [`lines.${index}.quantity`]: 'Phải > 0',
        });
      }
      const rawImportPrice = Number(raw?.importPrice);
      if (!Number.isFinite(rawImportPrice) || rawImportPrice < 1) {
        throw badRequest('Giá nhập phải lớn hơn 0.', {
          [`lines.${index}.importPrice`]: 'Phải > 0',
        });
      }
      const lineBranchId = asText(raw?.branchId);
      if (lineBranchId && lineBranchId !== branchId) {
        throw badRequest('Chi nhánh của dòng hàng khác chi nhánh phiếu.', {
          [`lines.${index}.branchId`]: 'Phải trùng branchId của phiếu',
        });
      }
      lines.push({
        sku,
        quantity,
        importPrice: Math.round(rawImportPrice),
      });
    }

    // ---- Ghi dữ liệu (đã validate xong) ----
    for (const product of newProducts) {
      const purchaseLine = lines.find((line) => line.sku === product.sku);
      if (!purchaseLine) {
        throw badRequest(`Sản phẩm mới ${product.sku} cần có dòng giá nhập.`, {
          [`newProducts.${product.sku}`]: 'Cần có trong lines',
        });
      }
      await insertProduct(tx, { ...product, costPrice: purchaseLine.importPrice });
      // Tạo sẵn dòng tồn 0 ở mọi chi nhánh để chuyển kho về sau không lỗi.
      for (const branch of branches) {
        await createInventoryRow(tx, { branchId: branch.id, sku: product.sku, quantity: 0 });
      }
    }

    const items = [];
    for (const line of lines) {
      const row = await addStock(tx, { branchId, sku: line.sku, quantity: line.quantity });
      await updateProductCostPrice(tx, line.sku, line.importPrice);
      items.push({
        itemId: row.id,
        itemName: row.name,
        quantity: line.quantity,
        unit: row.unit,
        importPrice: line.importPrice,
      });
    }

    const receiverName = asText(body.receiverName) || auth.name;
    const note = await insertTransfer(tx, {
      id: newId('t'),
      code,
      type: 'IMPORT',
      status: 'RECEIVED',
      fromBranchId: null,
      toBranchId: branchId,
      createdAt: new Date(),
      createdByName: receiverName,
      handlerName: null,
      receiverName,
      handledByName: receiverName,
      items,
      note: asText(body.note) || null,
      shortageItems: [],
    });

    console.log(
      `   ↳ phiếu nhập ${code}: ${items.map((item) => `${item.itemName} +${item.quantity}`).join(', ')}`
    );

    return {
      data: { receiptId: newId('pr'), code, note },
      message: `Đã lưu phiếu nhập ${code} và cập nhật tồn kho`,
    };
  });
