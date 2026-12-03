import { readJsonBody } from '../http/respond.mjs';
import * as transfersService from '../services/transfers.service.mjs';

const INVENTORY = { permission: 'inventory' };

export const registerTransferRoutes = (router) => {
  router.get(
    '/api/stock-transfers',
    ({ db, auth, query }) => transfersService.list(db, auth, query),
    INVENTORY
  );

  router.post(
    '/api/stock-transfers',
    async ({ db, auth, req }) => transfersService.create(db, auth, await readJsonBody(req)),
    INVENTORY
  );

  router.patch(
    '/api/stock-transfers/:id/receive',
    ({ db, auth, params }) => transfersService.receive(db, auth, params.id),
    INVENTORY
  );

  router.patch(
    '/api/stock-transfers/:id/report-shortage',
    async ({ db, auth, params, req }) =>
      transfersService.reportShortage(db, auth, params.id, await readJsonBody(req)),
    INVENTORY
  );

  router.patch(
    '/api/stock-transfers/:id/cancel',
    ({ db, auth, params }) => transfersService.cancel(db, auth, params.id),
    INVENTORY
  );
};
