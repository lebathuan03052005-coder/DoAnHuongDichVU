import { readJsonBody } from '../http/respond.mjs';
import * as purchaseDraftsService from '../services/purchaseDrafts.service.mjs';

const IMPORT = { permission: 'import' };

export const registerPurchaseDraftRoutes = (router) => {
  router.get(
    '/api/purchase-drafts',
    ({ db, auth }) => purchaseDraftsService.list(db, auth),
    IMPORT
  );

  router.put(
    '/api/purchase-drafts/:id',
    async ({ db, auth, params, req }) =>
      purchaseDraftsService.save(db, auth, params.id, await readJsonBody(req)),
    IMPORT
  );

  router.delete(
    '/api/purchase-drafts/:id',
    ({ db, auth, params }) => purchaseDraftsService.remove(db, auth, params.id),
    IMPORT
  );
};
