import * as cleanupService from '../services/cleanup.service.mjs';

export const registerCleanupRoutes = (router) => {
  router.get('/api/cleanup-requests/pending', ({ db, auth }) =>
    cleanupService.getPending(db, auth), { permission: null });
  router.patch('/api/cleanup-requests/:id/decline', ({ db, auth, params }) =>
    cleanupService.decline(db, auth, params.id), { permission: null });
};
