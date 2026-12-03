import { DailyOverview, TopProduct } from '../../types';
import {
  MOCK_ORDER_COUNT_DELTA,
  MOCK_ORDERS,
  MOCK_OVERVIEWS,
  MOCK_SEVEN_DAYS_REVENUE,
} from '../mockData';
import { requestJson } from './apiClient';
import { SERVICE_URLS, USE_MOCK } from './config';

export type DashboardPeriod = 'TODAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'THIS_YEAR';

export interface SevenDayPoint {
  day: string;
  value: number;
  heightPercent: number;
  isActive?: boolean;
}

export interface DashboardOverviewResponse {
  overview: DailyOverview;
  orderCountDelta: number;
}

export const dashboardService = {
  async getOverview(
    branchId: string,
    period: DashboardPeriod
  ): Promise<DashboardOverviewResponse> {
    if (USE_MOCK) {
      return {
        overview: MOCK_OVERVIEWS[period],
        orderCountDelta: MOCK_ORDER_COUNT_DELTA[period],
      };
    }

    const { data } = await requestJson<DashboardOverviewResponse>(
      SERVICE_URLS.DASHBOARD,
      '/api/dashboard/overview',
      {
        params: { branchId, period },
      }
    );
    return data;
  },

  async getSevenDaysRevenue(branchId: string): Promise<SevenDayPoint[]> {
    if (USE_MOCK) {
      return MOCK_SEVEN_DAYS_REVENUE;
    }

    const { data } = await requestJson<SevenDayPoint[]>(
      SERVICE_URLS.DASHBOARD,
      '/api/dashboard/revenue-chart',
      {
        params: { branchId, days: 7 },
      }
    );
    return data;
  },

  async getTopProducts(branchId: string): Promise<TopProduct[]> {
    if (USE_MOCK) {
      const totals = new Map<string, TopProduct>();
      MOCK_ORDERS.filter((order) => order.status === 'COMPLETED' && order.branchId === branchId)
        .forEach((order) => order.items.forEach((item) => {
          const row = totals.get(item.name) ?? { id: item.id, name: item.name, sku: '', soldQuantity: 0, totalRevenue: 0 };
          row.soldQuantity += item.quantity;
          row.totalRevenue += item.total;
          totals.set(item.name, row);
        }));
      return [...totals.values()].sort((a, b) => b.soldQuantity - a.soldQuantity).slice(0, 5);
    }
    const { data } = await requestJson<TopProduct[]>(SERVICE_URLS.DASHBOARD, '/api/dashboard/top-products', {
      params: { branchId },
    });
    return data;
  },
};
