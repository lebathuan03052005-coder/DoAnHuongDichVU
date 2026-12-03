import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assertCanWrite,
  assertRequestPermission,
  canAccessBranch,
  effectiveBranchId,
  effectiveRevenueBranchId,
} from '../src/middleware/auth.mjs';

const multiBranchUser = {
  id: 'manager-1',
  role: 'MANAGER',
  staffId: 'staff-1',
  branchId: 'branch-1',
  branchIds: ['branch-1', 'branch-2'],
};

test('multi-branch staff can read only an assigned branch', () => {
  assert.equal(canAccessBranch(multiBranchUser, 'branch-2'), true);
  assert.equal(canAccessBranch(multiBranchUser, 'branch-3'), false);
  assert.equal(effectiveBranchId(multiBranchUser), 'branch-1');
  assert.equal(effectiveBranchId(multiBranchUser, 'branch-2'), 'branch-2');
  assert.throws(() => effectiveBranchId(multiBranchUser, 'branch-3'), {
    code: 'FORBIDDEN',
  });
  assert.throws(() => effectiveBranchId(multiBranchUser, 'ALL'), {
    code: 'FORBIDDEN',
  });
});

test('employee accounts pass the route guard only when the permission is granted', async () => {
  const granted = {
    async get() {
      return { enabled: 1 };
    },
  };
  await assert.doesNotReject(
    assertRequestPermission(granted, multiBranchUser, { permission: 'orders' })
  );

  const denied = {
    async get() {
      return null;
    },
  };
  await assert.rejects(assertRequestPermission(denied, multiBranchUser, { permission: 'orders' }), {
    code: 'FORBIDDEN',
  });
});

test('Staff cannot access the staff directory even with a stale permission row', async () => {
  const granted = {
    async get() {
      return { enabled: 1 };
    },
  };
  await assert.rejects(
    assertRequestPermission(
      granted,
      { ...multiBranchUser, role: 'STAFF', staffRole: 'Nhân viên' },
      { permission: 'staff' }
    ),
    { code: 'FORBIDDEN' }
  );
});

test('multi-branch staff can write and view revenue only in assigned branches', async () => {
  const db = {
    async get(_sql, branchId) {
      return { id: branchId };
    },
  };

  assert.equal((await assertCanWrite(db, multiBranchUser, 'branch-2')).id, 'branch-2');
  await assert.rejects(assertCanWrite(db, multiBranchUser, 'branch-3'), {
    code: 'FORBIDDEN',
  });
  assert.equal(
    await effectiveRevenueBranchId(db, multiBranchUser, 'branch-2'),
    'branch-2'
  );
  await assert.rejects(effectiveRevenueBranchId(db, multiBranchUser, 'branch-3'), {
    code: 'FORBIDDEN',
  });
});

test('system Admin retains access to all branches', async () => {
  const admin = { id: 'admin-1', role: 'ADMIN', staffId: null };
  const db = {
    async get(_sql, branchId) {
      return { id: branchId };
    },
  };

  assert.equal(effectiveBranchId(admin, 'ALL'), null);
  assert.equal(await effectiveRevenueBranchId(db, admin), null);
  assert.equal((await assertCanWrite(db, admin, 'branch-3')).id, 'branch-3');
});
