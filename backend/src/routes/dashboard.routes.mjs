import * as dashboardService from '../services/dashboard.service.mjs';

const REVENUE = { permission: 'revenue' };

export const registerDashboardRoutes = (router) => {
  router.get(
    '/api/dashboard/overview',
    ({ db, auth, query }) => dashboardService.overview(db, auth, query),
    REVENUE
  );

  router.get(
    '/api/dashboard/revenue-chart',
    ({ db, auth, query }) => dashboardService.revenueChart(db, auth, query),
    REVENUE
  );
  router.get(
    '/api/dashboard/top-products',
    ({ db, auth, query }) => dashboardService.topProducts(db, auth, query),
    REVENUE
  );
};
