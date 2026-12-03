/**
 * Cấp tài khoản đăng nhập cho TOÀN BỘ nhân viên và đặt mật khẩu mặc định 123456.
 *
 * Chạy: npm run db:accounts
 * - Nhân viên chưa có tài khoản → tạo tài khoản + bộ quyền theo chức danh.
 * - Tài khoản đã có → đặt lại mật khẩu về 123456 (gồm cả tài khoản quản trị).
 * - Nhân viên không phải Quản lý → tắt quyền quản lý nhân viên (staff = 0).
 */
import { closeDatabase, getDatabase, withTransaction } from '../src/db/connection.mjs';
import {
  accountRoleOf,
  DEFAULT_STAFF_PASSWORD,
  ROLE_PRESETS,
  roleKeyOf,
} from '../src/db/rows.mjs';
import {
  getStaffPermissions,
  insertAccount,
  setPermissions,
} from '../src/repositories/staff.repository.mjs';
import { hashPassword } from '../src/utils/password.mjs';

const db = getDatabase();
const passwordHash = hashPassword(DEFAULT_STAFF_PASSWORD);

// accounts.role có 3 vai trò: ADMIN (chủ hệ thống), MANAGER (Quản lý chi nhánh),
// STAFF (nhân viên). Cập nhật ràng buộc cho CSDL đã tạo trước đó.
await db.run(`
  IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = 'CK_accounts_role' AND parent_object_id = OBJECT_ID('dbo.accounts')
  )
    ALTER TABLE dbo.accounts DROP CONSTRAINT CK_accounts_role;
  ALTER TABLE dbo.accounts ADD CONSTRAINT CK_accounts_role
    CHECK (role IN (N'ADMIN', N'MANAGER', N'STAFF'));
`);
console.log('accounts.role: ADMIN | MANAGER | STAFF');

const staffRows = await db.all(
  'SELECT id, name, email, role, branch_id FROM staff WHERE deleted_at IS NULL ORDER BY id'
);

let createdAccounts = 0;
let resetPasswords = 0;

for (const staff of staffRows) {
  const account = await db.get(
    'SELECT user_id FROM accounts WHERE staff_id = ? OR user_id = ?',
    staff.id,
    staff.id
  );

  if (!account) {
    await withTransaction(async (tx) => {
      await insertAccount(tx, {
        userId: staff.id,
        staffId: staff.id,
        name: staff.name,
        email: staff.email,
        passwordHash,
        // Quyền thực tế vẫn theo bảng staff_permissions.
        role: accountRoleOf(staff.role),
        branchId: staff.branch_id,
      });
      const existing = await getStaffPermissions(tx, staff.id);
      await setPermissions(tx, staff.id, existing ?? ROLE_PRESETS[roleKeyOf(staff.role)]);
    });
    createdAccounts += 1;
    console.log(`+ ${staff.email} · tạo tài khoản (${staff.role})`);
  } else {
    await db.run(
      'UPDATE accounts SET password_hash = ?, role = ? WHERE user_id = ?',
      passwordHash,
      accountRoleOf(staff.role),
      account.user_id
    );
    resetPasswords += 1;
    console.log(`~ ${staff.email} · đặt lại mật khẩu`);
  }

  // Nhân viên không phải Quản lý không bao giờ thấy chức năng nhân viên.
  if (roleKeyOf(staff.role) !== 'MANAGER') {
    await db.run(
      'UPDATE staff_permissions SET enabled = 0 WHERE staff_id = ? AND permission = ?',
      staff.id,
      'staff'
    );
  }
}

// Tài khoản quản trị hệ thống (không gắn hồ sơ nhân viên) cũng dùng mật khẩu mặc định.
const adminAccounts = await db.all('SELECT user_id, email FROM accounts WHERE staff_id IS NULL');
for (const account of adminAccounts) {
  await db.run('UPDATE accounts SET password_hash = ? WHERE user_id = ?', passwordHash, account.user_id);
  resetPasswords += 1;
  console.log(`~ ${account.email} · đặt lại mật khẩu (quản trị)`);
}

console.log(
  `\nXong: tạo mới ${createdAccounts} tài khoản, đặt mật khẩu ${DEFAULT_STAFF_PASSWORD} cho ${resetPasswords} tài khoản.`
);

await closeDatabase();
