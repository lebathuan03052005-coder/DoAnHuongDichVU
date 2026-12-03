/** Service dashboard: số liệu tổng quan theo mốc + biểu đồ doanh thu. */
import { badRequest } from '../utils/errors.mjs';
import { effectiveRevenueBranchId } from '../middleware/auth.mjs';
import { getOverview, getRevenueChart, getTopSellingProducts } from '../repositories/dashboard.repository.mjs';

const PERIODS = new Set(['TODAY', 'THIS_WEEK', 'THIS_MONTH', 'THIS_YEAR']);

const parsePeriod = (period) => {
  const value = period ?? 'TODAY';
  if (!PERIODS.has(value)) {
    throw badRequest('Mốc thời gian không hợp lệ.', {
      period: 'Chỉ nhận TODAY | THIS_WEEK | THIS_MONTH',
    });
  }
  return value;
};

export const overview = async (db, auth, query) => {
  const period = parsePeriod(query.period);
  const branchId = await effectiveRevenueBranchId(db, auth, query.branchId);
  const result = await getOverview(db, period, branchId);
  return { data: result };
};

export const revenueChart = async (db, auth, query) => {
  const branchId = await effectiveRevenueBranchId(db, auth, query.branchId);
  const requested = Number(query.days ?? 7);
  const days = Number.isFinite(requested) ? Math.min(Math.max(Math.floor(requested), 1), 7) : 7;
  return { data: await getRevenueChart(db, days, branchId) };
};

export const topProducts = async (db, auth, query) => {
  const branchId = await effectiveRevenueBranchId(db, auth, query.branchId);
  return { data: await getTopSellingProducts(db, branchId) };
};
