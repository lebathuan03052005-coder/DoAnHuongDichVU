import { createRouter } from '../http/router.mjs';
import { registerAuthRoutes } from './auth.routes.mjs';
import { registerDashboardRoutes } from './dashboard.routes.mjs';
import { registerInventoryRoutes } from './inventory.routes.mjs';
import { registerOrderRoutes } from './orders.routes.mjs';
import { registerStaffRoutes } from './staff.routes.mjs';
import { registerTransferRoutes } from './transfers.routes.mjs';
import { registerNotificationRoutes } from './notifications.routes.mjs';
import { registerPurchaseDraftRoutes } from './purchaseDrafts.routes.mjs';
import { registerCleanupRoutes } from './cleanup.routes.mjs';

export const buildRouter = () => {
  const router = createRouter();
  registerAuthRoutes(router);
  registerDashboardRoutes(router);
  registerOrderRoutes(router);
  registerInventoryRoutes(router);
  registerTransferRoutes(router);
  registerStaffRoutes(router);
  registerNotificationRoutes(router);
  registerPurchaseDraftRoutes(router);
  registerCleanupRoutes(router);
  return router;
};

/** Danh sách endpoint công bố ở GET /api và README. */
export const ENDPOINTS = [
  'POST   /api/auth/login',
  'GET    /api/auth/me',
  'POST   /api/auth/activity',
  'GET    /api/auth/profile',
  'PATCH  /api/auth/profile',
  'POST   /api/auth/change-password',
  'GET    /api/branches',
  'GET    /api/dashboard/overview',
  'GET    /api/dashboard/revenue-chart',
  'GET    /api/dashboard/top-products',
  'GET    /api/orders',
  'GET    /api/orders/:id',
  'PATCH  /api/orders/:id/cancel',
  'GET    /api/inventory',
  'GET    /api/inventory/expiry-lots',
  'POST   /api/inventory/expired-disposals',
  'GET    /api/inventory/expired-disposals',
  'GET    /api/inventory/expired-disposals/:id/evidence',
  'PATCH  /api/products/:sku/price',
  'POST   /api/purchase-receipts',
  'PATCH  /api/purchase-receipts/:id',
  'GET    /api/purchase-drafts',
  'PUT    /api/purchase-drafts/:id',
  'DELETE /api/purchase-drafts/:id',
  'GET    /api/stock-transfers',
  'POST   /api/stock-transfers',
  'PATCH  /api/stock-transfers/:id/receive',
  'PATCH  /api/stock-transfers/:id/report-shortage',
  'PATCH  /api/stock-transfers/:id/cancel',
  'GET    /api/staff',
  'POST   /api/staff',
  'PATCH  /api/staff/:id',
  'PATCH  /api/staff/:id/permissions',
  'PATCH  /api/staff/:id/lock',
  'PATCH  /api/staff/:id/unlock',
  'POST   /api/staff/:id/reset-password',
  'DELETE /api/staff/:id',
  'GET    /api/notifications',
  'PATCH  /api/notifications/:id/read',
  'PATCH  /api/notifications/read-all',
  'GET    /api/cleanup-requests/pending',
  'PATCH  /api/cleanup-requests/:id/decline',
];
