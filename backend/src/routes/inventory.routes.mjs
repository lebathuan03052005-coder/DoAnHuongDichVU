import { readJsonBody } from '../http/respond.mjs';
import * as inventoryService from '../services/inventory.service.mjs';

export const registerInventoryRoutes = (router) => {
  router.get(
    '/api/inventory',
    ({ db, auth, query }) => inventoryService.list(db, auth, query),
    { permission: 'inventory' }
  );

  // Chỉ Admin hệ thống được đổi giá bán — service kiểm tra lại (isSystemAdmin),
  // quyền `pricing` nay là "xem giá" chứ không cho phép sửa giá.
  router.patch(
    '/api/products/:sku/price',
    async ({ db, auth, params, req }) =>
      inventoryService.setPrice(db, auth, params.sku, await readJsonBody(req)),
    { permission: null }
  );

  router.post(
    '/api/purchase-receipts',
    async ({ db, auth, req }) => inventoryService.purchaseReceipt(db, auth, await readJsonBody(req)),
    { permission: 'import' }
  );
};
