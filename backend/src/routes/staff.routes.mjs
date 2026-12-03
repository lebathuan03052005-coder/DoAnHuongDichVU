import { readJsonBody } from '../http/respond.mjs';
import * as staffService from '../services/staff.service.mjs';

const STAFF = { permission: 'staff' };

export const registerStaffRoutes = (router) => {
  router.get(
    '/api/staff',
    ({ db, auth, query }) => staffService.list(db, auth, query),
    STAFF
  );

  router.post(
    '/api/staff',
    async ({ db, auth, req }) => staffService.create(db, auth, await readJsonBody(req)),
    STAFF
  );

  router.patch(
    '/api/staff/:id',
    async ({ db, auth, params, req }) =>
      staffService.update(db, auth, params.id, await readJsonBody(req)),
    STAFF
  );

  router.delete(
    '/api/staff/:id',
    ({ db, auth, params }) => staffService.remove(db, auth, params.id),
    STAFF
  );

  router.patch(
    '/api/staff/:id/permissions',
    async ({ db, auth, params, req }) =>
      staffService.updatePermissions(db, auth, params.id, await readJsonBody(req)),
    STAFF
  );

  router.patch(
    '/api/staff/:id/lock',
    async ({ db, auth, params, req }) =>
      staffService.lock(db, auth, params.id, await readJsonBody(req)),
    STAFF
  );

  router.patch(
    '/api/staff/:id/unlock',
    ({ db, auth, params }) => staffService.unlock(db, auth, params.id),
    STAFF
  );

  router.post(
    '/api/staff/:id/reset-password',
    ({ db, auth, params }) => staffService.resetPassword(db, auth, params.id),
    STAFF
  );
};
