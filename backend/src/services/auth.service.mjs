/** Service xác thực: đăng nhập, hồ sơ cá nhân, đổi mật khẩu. */
import { signToken, effectiveBranchId, isSystemAdmin } from '../middleware/auth.mjs';
import { hashPassword, verifyPassword } from '../utils/password.mjs';
import { AppError, badRequest, hasFields, unauthorized } from '../utils/errors.mjs';
import { withTransaction } from '../db/connection.mjs';
import { listBranches, listBranchesByIds } from '../repositories/catalog.repository.mjs';
import {
  accountRoleOf,
  DEFAULT_STAFF_PASSWORD,
  ROLE_PRESETS,
  roleKeyOf,
} from '../db/rows.mjs';
import {
  emailTaken,
  findAccountByEmail,
  findAccountByUserId,
  getStaffBranchIds,
  findStaffRow,
  findStaffRowByEmail,
  getStaffPermissions,
  insertAccount,
  setPermissions,
  updateAccountByUserId,
  updateStaffRow,
} from '../repositories/staff.repository.mjs';

const asText = (value) => (typeof value === 'string' ? value.trim() : '');
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MIN_PASSWORD_LENGTH = 6;

/** Thông tin hồ sơ của chính tài khoản đang đăng nhập. */
const profileOf = (account, staff) => ({
  id: account.user_id,
  name: staff?.name ?? account.name,
  email: staff?.email ?? account.email,
  phone: staff?.phone ?? account.phone ?? '',
  role: account.role,
  staffRole: staff?.role ?? null,
  branchId: staff?.branch_id ?? account.branch_id ?? null,
  ...(staff?.code ? { code: staff.code } : {}),
  ...(staff?.joined_at ? { joinedAt: staff.joined_at } : {}),
  ...(staff?.last_login_at ? { lastLoginAt: staff.last_login_at } : {}),
});

/**
 * Nhân viên có hồ sơ nhưng chưa có tài khoản (dữ liệu tạo ngoài app) — tạo tài
 * khoản với mật khẩu mặc định `123456` để toàn bộ nhân viên đều đăng nhập được.
 */
const provisionStaffAccount = async (db, email) => {
  const staff = await findStaffRowByEmail(db, email);
  if (!staff) return null;
  if (staff.status === 'LOCKED') {
    throw new AppError(
      403,
      'ACCOUNT_LOCKED',
      'Tài khoản đã bị khoá. Vui lòng liên hệ quản lý chi nhánh.'
    );
  }

  return withTransaction(async (tx) => {
    await insertAccount(tx, {
      userId: staff.id,
      staffId: staff.id,
      name: staff.name,
      email: staff.email,
      passwordHash: hashPassword(DEFAULT_STAFF_PASSWORD),
      // ADMIN = chủ hệ thống; MANAGER = Quản lý chi nhánh; STAFF = nhân viên.
      role: accountRoleOf(staff.role),
      branchId: staff.branch_id,
    });
    await setPermissions(tx, staff.id, ROLE_PRESETS[roleKeyOf(staff.role)]);
    return findAccountByUserId(tx, staff.id);
  });
};

const loadProfile = async (db, auth) => {
  const account = await findAccountByUserId(db, auth.id);
  if (!account) throw unauthorized('Phiên đăng nhập không còn hiệu lực.');
  const staff = account.staff_id ? await findStaffRow(db, account.staff_id) : null;
  if (account.staff_id && (!staff || staff.deleted_at)) {
    throw unauthorized('Tài khoản không còn tồn tại.');
  }
  return { account, staff };
};

export const login = async (db, body) => {
  const email = asText(body.email).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';

  const fields = {};
  if (!email) fields.email = 'Bắt buộc';
  if (!password) fields.password = 'Bắt buộc';
  if (hasFields(fields)) throw badRequest('Vui lòng nhập email và mật khẩu.', fields);

  let account = await findAccountByEmail(db, email);
  if (!account) {
    // Nhân viên chưa có tài khoản (dữ liệu cũ / tạo ngoài app) → tự tạo tài khoản
    // với mật khẩu mặc định để mọi người trong hệ thống đều đăng nhập được.
    account = await provisionStaffAccount(db, email);
  }
  if (!account || !verifyPassword(account.password_hash, password)) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng.');
  }

  const staff = account.staff_id ? await findStaffRow(db, account.staff_id) : null;
  if (account.staff_id && (!staff || staff.deleted_at)) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Tài khoản không còn tồn tại.');
  }
  if (staff?.status === 'LOCKED') {
    throw new AppError(
      403,
      'ACCOUNT_LOCKED',
      'Tài khoản đã bị khoá. Vui lòng liên hệ quản lý chi nhánh.'
    );
  }
  if (staff) {
    const now = new Date();
    await updateStaffRow(db, staff.id, { lastLoginAt: now, lastActiveAt: now });
  }

  const branchIds = staff ? await getStaffBranchIds(db, staff.id) : [];
  const branches = staff
    ? await listBranchesByIds(db, branchIds.length > 0 ? branchIds : [staff.branch_id])
    : await listBranches(db);

  return {
    data: {
      accessToken: signToken(account.user_id),
      user: {
        id: account.user_id,
        name: staff?.name ?? account.name,
        email: staff?.email ?? account.email,
        role: account.role,
        staffRole: staff?.role ?? null,
        branchId: staff?.branch_id ?? account.branch_id ?? null,
        ...(staff ? { branchIds: branchIds.length > 0 ? branchIds : [staff.branch_id] } : {}),
        ...(staff ? { permissions: await getStaffPermissions(db, staff.id) } : {}),
      },
      branches,
    },
  };
};

export const recordActivity = async (db, auth) => {
  if (auth.staffId) {
    await updateStaffRow(db, auth.staffId, { lastActiveAt: new Date() });
  }
  return { data: { recorded: !!auth.staffId } };
};

export const me = async (db, auth) => ({
  data: {
    id: auth.id,
    name: auth.name,
    email: auth.email,
    role: auth.role,
    staffRole: auth.staffRole,
    branchId: auth.branchId,
    branchIds: auth.branchIds,
    ...(auth.staffId ? { permissions: await getStaffPermissions(db, auth.staffId) } : {}),
  },
});

export const profile = async (db, auth) => {
  const { account, staff } = await loadProfile(db, auth);
  return { data: profileOf(account, staff) };
};

export const updateProfile = async (db, auth, body) => {
  const { account, staff } = await loadProfile(db, auth);

  const staffPatch = {};
  const accountPatch = {};

  if ('name' in body) {
    const name = asText(body.name);
    if (!name) throw badRequest('Tên không được để trống.', { name: 'Bắt buộc' });
    staffPatch.name = name;
    accountPatch.name = name;
  }

  if ('phone' in body) {
    const phone = asText(body.phone);
    if (!phone) throw badRequest('Số điện thoại không được để trống.', { phone: 'Bắt buộc' });
    if (staff) staffPatch.phone = phone;
    accountPatch.phone = phone;
  }

  if ('email' in body) {
    const email = asText(body.email).toLowerCase();
    if (!EMAIL_PATTERN.test(email)) {
      throw badRequest('Email không hợp lệ.', { email: 'Email không hợp lệ' });
    }
    if (email !== account.email) {
      if (staff && (await emailTaken(db, email, staff.id))) {
        throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'Email này đã được sử dụng.', {
          email: 'Email đã tồn tại',
        });
      }
      const existing = await findAccountByEmail(db, email);
      if (existing && existing.user_id !== account.user_id) {
        throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'Email này đã được sử dụng.', {
          email: 'Email đã tồn tại',
        });
      }
      accountPatch.email = email;
      if (staff) staffPatch.email = email;
    }
  }

  if (Object.keys(staffPatch).length === 0 && Object.keys(accountPatch).length === 0) {
    return { data: profileOf(account, staff), message: 'Không có thay đổi nào.' };
  }

  const updated = await withTransaction(async (tx) => {
    if (staff && Object.keys(staffPatch).length > 0) {
      await updateStaffRow(tx, staff.id, staffPatch);
    }
    if (Object.keys(accountPatch).length > 0) {
      await updateAccountByUserId(tx, account.user_id, accountPatch);
    }
    return loadProfile(tx, auth);
  });

  return {
    data: profileOf(updated.account, updated.staff),
    message: 'Đã cập nhật thông tin cá nhân',
  };
};

export const changePassword = async (db, auth, body) => {
  const { account } = await loadProfile(db, auth);

  const currentPassword =
    typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  const fields = {};
  if (!currentPassword) fields.currentPassword = 'Bắt buộc';
  if (!newPassword) fields.newPassword = 'Bắt buộc';
  else if (newPassword.length < MIN_PASSWORD_LENGTH) {
    fields.newPassword = `Ít nhất ${MIN_PASSWORD_LENGTH} ký tự`;
  }
  if (hasFields(fields)) throw badRequest('Vui lòng kiểm tra lại mật khẩu.', fields);

  if (!verifyPassword(account.password_hash, currentPassword)) {
    throw badRequest('Mật khẩu hiện tại không đúng.', {
      currentPassword: 'Mật khẩu không đúng',
    });
  }
  if (currentPassword === newPassword) {
    throw badRequest('Mật khẩu mới phải khác mật khẩu hiện tại.', {
      newPassword: 'Chọn mật khẩu khác',
    });
  }

  await updateAccountByUserId(db, account.user_id, {
    passwordHash: hashPassword(newPassword),
  });

  return { data: null, message: 'Đã đổi mật khẩu đăng nhập' };
};

/**
 * Danh mục chi nhánh. `options.all` trả toàn bộ chi nhánh (chỉ tên/địa chỉ) để
 * màn Chuyển hàng chọn được chi nhánh nhận bất kỳ — không cấp quyền xem dữ liệu
 * của chi nhánh khác.
 */
export const branches = async (db, auth, requested, options = {}) => {
  if (isSystemAdmin(auth) || options.all) return { data: await listBranches(db) };
  const branchId = effectiveBranchId(auth, requested);
  return {
    data: await listBranchesByIds(db, auth.branchIds?.length ? auth.branchIds : [branchId]),
  };
};
