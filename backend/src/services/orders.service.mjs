/** Service đơn hàng: lọc/phân trang, xem chi tiết, huỷ đơn (hoàn tồn). */
import { withTransaction } from '../db/connection.mjs';
import { effectiveBranchId, isSystemAdmin } from '../middleware/auth.mjs';
import { AppError, badRequest, forbidden, notFound } from '../utils/errors.mjs';
import { getOrder, listOrders, markOrderCancelled, restockOrder } from '../repositories/orders.repository.mjs';

const PERIODS = new Set(['TODAY', 'THIS_WEEK', 'THIS_MONTH', 'THIS_YEAR']);
const asText = (value) => (typeof value === 'string' ? value.trim() : '');
const asInt = (value, fallback) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.floor(number) : fallback;
};

/** Mốc bắt đầu của kỳ báo cáo, trả ISO string. */
const periodStart = (period) => {
  const date = new Date();
  if (period === 'TODAY') {
    date.setHours(0, 0, 0, 0);
    return date.toISOString();
  }
  if (period === 'THIS_WEEK') {
    const offset = (date.getDay() + 6) % 7; // thứ 2 = 0
    date.setDate(date.getDate() - offset);
    date.setHours(0, 0, 0, 0);
    return date.toISOString();
  }
  if (period === 'THIS_MONTH') {
    date.setDate(1);
    date.setHours(0, 0, 0, 0);
    return date.toISOString();
  }
  if (period === 'THIS_YEAR') {
    date.setMonth(0, 1);
    date.setHours(0, 0, 0, 0);
    return date.toISOString();
  }
  return null;
};

export const list = async (db, auth, query) => {
  const branchId = effectiveBranchId(auth, query.branchId);
  const status = query.status && query.status !== 'ALL' ? query.status : null;
  const cashierId = asText(query.cashierId) || null;

  let since = null;
  if (query.period && query.period !== 'ALL') {
    if (!PERIODS.has(query.period)) {
      throw badRequest('Mốc thời gian không hợp lệ.', {
        period: 'Chỉ nhận TODAY | THIS_WEEK | THIS_MONTH | THIS_YEAR',
      });
    }
    since = periodStart(query.period);
  }

  const page = Math.max(asInt(query.page, 1), 1);
  const limit = Math.max(asInt(query.limit, 0), 0);

  return { data: await listOrders(db, { branchId, status, cashierId, since, page, limit }) };
};

export const detail = async (db, auth, orderId) => {
  const order = await getOrder(db, orderId);
  if (!order) throw notFound('Không tìm thấy đơn hàng.');
  if (!isSystemAdmin(auth) && order.branchId !== auth.branchId) {
    throw forbidden('Bạn không có quyền xem đơn của chi nhánh khác.');
  }
  return { data: order };
};

export const cancel = async (db, auth, orderId, body) =>
  withTransaction(async (tx) => {
    const order = await getOrder(tx, orderId);
    if (!order) throw notFound('Không tìm thấy đơn hàng.');
    if (!isSystemAdmin(auth) && order.branchId !== auth.branchId) {
      throw forbidden('Bạn không có quyền huỷ đơn của chi nhánh khác.');
    }
    if (order.status === 'CANCELLED') {
      throw new AppError(409, 'ORDER_ALREADY_CANCELLED', 'Đơn hàng này đã được huỷ trước đó.');
    }

    const reason = asText(body.cancelReason);
    if (!reason) {
      throw badRequest('Vui lòng nhập lý do huỷ đơn.', { cancelReason: 'Bắt buộc' });
    }

    if (order.status === 'COMPLETED') {
      const restored = await restockOrder(tx, order.id, order.branchId);
      if (restored.length > 0) console.log(`   ↳ hoàn tồn: ${restored.join(', ')}`);
    }

    await markOrderCancelled(tx, order.id, reason, new Date());

    return {
      data: await getOrder(tx, order.id),
      message: `Đã huỷ đơn ${order.code}`,
    };
  });
