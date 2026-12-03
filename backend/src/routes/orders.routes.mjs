import { readJsonBody } from '../http/respond.mjs';
import * as ordersService from '../services/orders.service.mjs';

const ORDERS = { permission: 'orders' };

export const registerOrderRoutes = (router) => {
  router.get(
    '/api/orders',
    ({ db, auth, query }) => ordersService.list(db, auth, query),
    ORDERS
  );

  router.get(
    '/api/orders/:id',
    ({ db, auth, params }) => ordersService.detail(db, auth, params.id),
    ORDERS
  );

  router.patch(
    '/api/orders/:id/cancel',
    async ({ db, auth, params, req }) =>
      ordersService.cancel(db, auth, params.id, await readJsonBody(req)),
    ORDERS
  );
};
