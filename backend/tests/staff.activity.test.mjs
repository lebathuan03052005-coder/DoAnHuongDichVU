import test from 'node:test';
import assert from 'node:assert/strict';
import { mapStaff } from '../src/db/rows.mjs';
import { recordActivity } from '../src/services/auth.service.mjs';

test('app activity counts non-cashier staff as active without POS login', () => {
  const member = mapStaff(
    {
      id: 'staff-1',
      branch_id: 'branch-1',
      code: 'NV001',
      name: 'Nhân viên',
      email: 'staff@example.com',
      role: 'Nhân viên',
      status: 'ACTIVE',
      is_cashier: 0,
      is_logged_in_pos: 0,
      last_active_at: new Date(),
    },
    {}
  );

  assert.equal(member.isActive, true);
});

test('app activity expires after the activity window', () => {
  const member = mapStaff(
    {
      id: 'staff-1',
      branch_id: 'branch-1',
      code: 'NV001',
      name: 'Nhân viên',
      email: 'staff@example.com',
      role: 'Nhân viên',
      status: 'ACTIVE',
      is_cashier: 0,
      is_logged_in_pos: 0,
      last_active_at: new Date(Date.now() - 31 * 60 * 1000),
    },
    {}
  );

  assert.equal(member.isActive, false);
});

test('activity heartbeat updates the employee last-active timestamp, not Admin', async () => {
  const calls = [];
  const db = {
    async run(sql, ...params) {
      calls.push({ sql, params });
    },
  };

  await recordActivity(db, { id: 'staff-1', staffId: 'staff-1' });
  await recordActivity(db, { id: 'admin-1', staffId: null });

  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /last_active_at/);
  assert.equal(calls[0].params[calls[0].params.length - 1], 'staff-1');
});
