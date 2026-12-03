import test from 'node:test';
import assert from 'node:assert/strict';
import {
  notifyAccount,
  notifyBranchMembers,
} from '../src/repositories/notifications.repository.mjs';

test('notifications sent to an employee are also copied to system Admins', async () => {
  const inserts = [];
  const db = {
    async get() {
      return { staff_id: 'staff-1' };
    },
    async all() {
      return [{ user_id: 'admin-1' }, { user_id: 'admin-2' }];
    },
    async run(_sql, ...args) {
      inserts.push(args);
      return { changes: 1 };
    },
  };

  await notifyAccount(db, 'employee-1', {
    type: 'STAFF_PERMISSION',
    title: 'Quyền của bạn đã thay đổi',
    message: 'Thông báo cho nhân viên.',
    entityType: 'STAFF',
    entityId: 'staff-1',
    idempotencyKey: 'permission-change-1',
    adminCopy: {
      title: 'Quyền nhân viên đã thay đổi',
      message: 'Quyền của nhân viên đã thay đổi.',
    },
  });

  assert.deepEqual(inserts.map((args) => args[3]), [
    'employee-1',
    'admin-1',
    'admin-2',
  ]);
  assert.equal(inserts[0][5], 'Quyền của bạn đã thay đổi');
  assert.equal(inserts[1][5], 'Quyền nhân viên đã thay đổi');
});

test('branch notifications include system Admins as recipients', async () => {
  const inserts = [];
  const db = {
    async all(sql) {
      assert.match(sql, /UNION\s+SELECT user_id FROM accounts WHERE role = N'ADMIN'/);
      return [{ user_id: 'employee-1' }, { user_id: 'admin-1' }];
    },
    async run(_sql, ...args) {
      inserts.push(args);
      return { changes: 1 };
    },
  };

  const recipientCount = await notifyBranchMembers(db, ['branch-1'], {
    type: 'STOCK_TRANSFER',
    title: 'Phiếu chuyển kho mới',
    message: 'Một phiếu chuyển kho cần xử lý.',
    targetPath: '/(tabs)/inventory?tab=transfers',
    entityType: 'STOCK_TRANSFER',
    entityId: 'transfer-1',
    eventKey: 'CREATED',
  });

  assert.equal(recipientCount, 2);
  assert.deepEqual(inserts.map((args) => args[3]), ['employee-1', 'admin-1']);
});
