/** Service nhân viên: CRUD, phân quyền, khoá/mở khoá, xoá mềm + tài khoản. */
import { withTransaction } from '../db/connection.mjs';
import { assertCanWrite, effectiveBranchId, isSystemAdmin } from '../middleware/auth.mjs';
import { AppError, badRequest, hasFields, notFound } from '../utils/errors.mjs';
import { hashPassword } from '../utils/password.mjs';
import { newId } from '../utils/ids.mjs';
import {
  accountRoleOf,
  DEFAULT_STAFF_PASSWORD,
  PERMISSION_KEYS,
  ROLE_PRESETS,
  roleKeyOf,
} from '../db/rows.mjs';
import {
  deleteAccountByStaffId,
  emailTaken,
  findAccountByStaffId,
  findStaff,
  getStaffBranchIds,
  findStaffRow,
  getStaffPermissions,
  insertAccount,
  insertStaff,
  listStaff,
  nextStaffCode,
  setPermissions,
  replaceStaffBranchIds,
  softDeleteStaff,
  updateAccountByStaffId,
  updateStaffRow,
} from '../repositories/staff.repository.mjs';

const asText = (value) => (typeof value === 'string' ? value.trim() : '');
const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;


const normalizePermissions = (input, fallback) =>
  Object.fromEntries(
    PERMISSION_KEYS.map((key) => [
      key,
      typeof input?.[key] === 'boolean' ? input[key] : !!fallback?.[key],
    ])
  );

const assertManagerMayManageMember = (auth, row, branchIds = [row.branch_id]) => {
  if (isSystemAdmin(auth)) return;
  const assigned = auth.branchIds?.length ? auth.branchIds : [auth.branchId];
  if (!branchIds.some((branchId) => assigned.includes(branchId))) {
    throw new AppError(403, 'FORBIDDEN', 'Bạn chỉ thao tác được trên nhân viên chi nhánh mình.');
  }
  if (auth.staffId === row.id || roleKeyOf(row.role) === 'MANAGER') {
    throw new AppError(403, 'FORBIDDEN', 'Chỉ Admin mới được quản lý tài khoản Quản lý.');
  }
};

export const list = async (db, auth, query) => ({
  data: await listStaff(db, effectiveBranchId(auth, query.branchId)),
});

export const create = async (db, auth, body) => {
  const name = asText(body.name);
  const email = asText(body.email).toLowerCase();
  const phone = asText(body.phone);
  const citizenId = asText(body.citizenId);
  const branchId = asText(body.branchId);
  const branchIds = [...new Set(
    Array.isArray(body.branchIds) && body.branchIds.length > 0
      ? body.branchIds.map(asText).filter(Boolean)
      : branchId ? [branchId] : []
  )];
  const role = asText(body.role) || 'Bán hàng';

  const fields = {};
  if (!isSystemAdmin(auth) && roleKeyOf(role) === 'MANAGER') {
    throw new AppError(403, 'FORBIDDEN', 'Chỉ Admin mới được cấp chức danh Quản lý và tài khoản đăng nhập.');
  }
  if (!isSystemAdmin(auth) && body.permissions?.pricing === true) {
    throw new AppError(403, 'FORBIDDEN', 'Chỉ Admin mới được cấp quyền điều chỉnh giá bán.');
  }
  if (!name) fields.name = 'Bắt buộc';
  if (!email) fields.email = 'Bắt buộc';
  else if (!EMAIL_PATTERN.test(email)) fields.email = 'Email không hợp lệ';
  if (!phone) fields.phone = 'Bắt buộc';
  if (citizenId && !/^\d{12}$/.test(citizenId)) fields.citizenId = 'CCCD phải gồm đúng 12 chữ số';
  if (!branchId) fields.branchId = 'Bắt buộc';
  if (branchIds.length === 0 || !branchIds.includes(branchId)) {
    fields.branchIds = 'Phải chọn ít nhất một chi nhánh, bao gồm chi nhánh chính';
  }
  if (hasFields(fields)) {
    throw badRequest('Vui lòng kiểm tra lại thông tin nhân viên.', fields);
  }

  for (const assignedBranchId of branchIds) {
    await assertCanWrite(db, auth, assignedBranchId);
  }
  if (!isSystemAdmin(auth) && branchIds.length > 1) {
    throw new AppError(403, 'FORBIDDEN', 'Chỉ Admin mới được phân công nhân viên sang nhiều chi nhánh.');
  }
  if (await emailTaken(db, email)) {
    throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'Email này đã được sử dụng cho nhân viên khác.', {
      email: 'Email đã tồn tại',
    });
  }

  const rawPassword = typeof body.password === 'string' ? body.password.trim() : '';
  if (rawPassword && rawPassword.length < 6) {
    throw badRequest('Mật khẩu đăng nhập cần ít nhất 6 ký tự.', { password: 'Tối thiểu 6 ký tự' });
  }

  const roleKey = roleKeyOf(role);
  const permissions = normalizePermissions(body.permissions, ROLE_PRESETS[roleKey]);
  // Nhân viên không bao giờ thấy chức năng quản lý nhân viên — chỉ Quản lý mới có.
  if (roleKey !== 'MANAGER') permissions.staff = false;
  // Quyền xem giá do Admin cấp; Quản lý chi nhánh không tự cấp được.
  if (!isSystemAdmin(auth)) permissions.pricing = ROLE_PRESETS[roleKey].pricing;

  return withTransaction(async (tx) => {
    const id = newId('st');
    await insertStaff(tx, {
      id,
      branchId,
      code: await nextStaffCode(tx, branchId),
      name,
      phone,
      citizenId,
      email,
      role,
      status: 'ACTIVE',
      isCashier: !!body.isCashier,
      isLoggedInPOS: false,
      lastActivePOSAt: null,
      joinedAt: new Date(),
      lastLoginAt: null,
      lockReason: null,
      permissions,
    });
    await replaceStaffBranchIds(tx, id, branchIds);
    const member = await findStaff(tx, id);

    // Mọi nhân viên đều có tài khoản đăng nhập ứng dụng.
    await insertAccount(tx, {
      userId: member.id,
      staffId: member.id,
      name: member.name,
      email: member.email,
      passwordHash: hashPassword(rawPassword || DEFAULT_STAFF_PASSWORD),
      role: accountRoleOf(role),
      branchId: member.branchId,
    });

    return {
      data: member,
      message: rawPassword
        ? `Đã tạo tài khoản đăng nhập cho ${member.name}`
        : `Đã tạo tài khoản đăng nhập cho ${member.name} (mật khẩu mặc định ${DEFAULT_STAFF_PASSWORD})`,
    };
  });
};

export const update = async (db, auth, staffId, body) => {
  const row = await findStaffRow(db, staffId);
  if (!row || row.deleted_at) throw notFound('Không tìm thấy nhân viên.');
  const currentBranchIds = await getStaffBranchIds(db, staffId);
  assertManagerMayManageMember(auth, row, currentBranchIds);
  const targetAccount = await findAccountByStaffId(db, staffId);
  if (targetAccount?.role === 'ADMIN') {
    throw new AppError(403, 'FORBIDDEN', 'Không thể thay đổi tài khoản Admin.');
  }

  const patch = {};

  if ('email' in body) {
    const email = asText(body.email).toLowerCase();
    if (!email || !EMAIL_PATTERN.test(email)) {
      throw badRequest('Email không hợp lệ.', { email: 'Email không hợp lệ' });
    }
    if (await emailTaken(db, email, staffId)) {
      throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'Email này đã được sử dụng.', {
        email: 'Email đã tồn tại',
      });
    }
    patch.email = email;
  }

  if ('name' in body) {
    const name = asText(body.name);
    if (!name) throw badRequest('Tên nhân viên không được để trống.', { name: 'Bắt buộc' });
    patch.name = name;
  }

  if ('phone' in body) {
    const phone = asText(body.phone);
    if (!phone) {
      throw badRequest('Số điện thoại không được để trống.', { phone: 'Bắt buộc' });
    }
    patch.phone = phone;
  }

  if ('branchId' in body) {
    const branchId = asText(body.branchId);
    patch.branchId = branchId;
  }
  if ('branchIds' in body || 'branchId' in body) {
    const branchIds = [...new Set(
      Array.isArray(body.branchIds)
        ? body.branchIds.map(asText).filter(Boolean)
        : [patch.branchId ?? row.branch_id]
    )];
    const primaryBranchId = patch.branchId ?? row.branch_id;
    if (branchIds.length === 0 || !branchIds.includes(primaryBranchId)) {
      throw badRequest('Chi nhánh chính phải nằm trong các chi nhánh được phân công.', {
        branchIds: 'Chọn ít nhất một chi nhánh và bao gồm chi nhánh chính',
      });
    }
    if (
      !isSystemAdmin(auth) &&
      branchIds.length > 1 &&
      (branchIds.length !== currentBranchIds.length ||
        branchIds.some((branchId) => !currentBranchIds.includes(branchId)))
    ) {
      throw new AppError(403, 'FORBIDDEN', 'Chỉ Admin mới được phân công nhân viên sang nhiều chi nhánh.');
    }
    for (const branchId of branchIds) await assertCanWrite(db, auth, branchId);
    if (primaryBranchId !== row.branch_id) patch.code = await nextStaffCode(db, primaryBranchId);
    patch.branchId = primaryBranchId;
    patch.branchIds = branchIds;
  }

  if (Object.keys(patch).length === 0) {
    return { data: await findStaff(db, staffId), message: 'Không có thay đổi nào.' };
  }

  return withTransaction(async (tx) => {
    const { branchIds, ...staffPatch } = patch;
    await updateStaffRow(tx, staffId, staffPatch);
    if (branchIds) await replaceStaffBranchIds(tx, staffId, branchIds);
    await updateAccountByStaffId(tx, staffId, {
      ...(patch.email ? { email: patch.email } : {}),
      ...(patch.name ? { name: patch.name } : {}),
      ...(patch.branchId ? { branchId: patch.branchId } : {}),
    });
    return { data: await findStaff(tx, staffId), message: 'Đã cập nhật thông tin nhân viên' };
  });
};

export const updatePermissions = async (db, auth, staffId, body) => {
  const row = await findStaffRow(db, staffId);
  if (!row || row.deleted_at) throw notFound('Không tìm thấy nhân viên.');
  assertManagerMayManageMember(auth, row, await getStaffBranchIds(db, staffId));

  const role = asText(body.role);
  if (!role) throw badRequest('Thiếu vai trò nhân viên.', { role: 'Bắt buộc' });

  if (!isSystemAdmin(auth) && roleKeyOf(role) === 'MANAGER') {
    throw new AppError(403, 'FORBIDDEN', 'Chỉ Admin mới được cấp chức danh Quản lý.');
  }
  if (!isSystemAdmin(auth) && roleKeyOf(row.role) === 'MANAGER') {
    throw new AppError(403, 'FORBIDDEN', 'Chỉ Admin mới được phân quyền cho tài khoản Quản lý.');
  }
  const existingPermissions = await getStaffPermissions(db, staffId);

  const permissions = normalizePermissions(body.permissions, ROLE_PRESETS[roleKeyOf(role)]);
  if (!isSystemAdmin(auth)) {
    // Chỉ Admin được cấp hoặc thu hồi quyền xem giá và quyền quản lý nhân viên.
    permissions.pricing = !!existingPermissions?.pricing;
    permissions.staff = !!existingPermissions?.staff;
  }
  // Nhân viên không bao giờ thấy chức năng quản lý nhân viên.
  if (roleKeyOf(role) !== 'MANAGER') permissions.staff = false;

  const targetAccount = await findAccountByStaffId(db, staffId);
  if (targetAccount?.role === 'ADMIN') {
    throw new AppError(403, 'FORBIDDEN', 'Không thể thay đổi tài khoản Admin.');
  }
  return withTransaction(async (tx) => {
    await updateStaffRow(tx, staffId, { role });
    await setPermissions(tx, staffId, permissions);
    if (targetAccount) {
      await updateAccountByStaffId(tx, staffId, { role: accountRoleOf(role) });
    } else {
      // Hồ sơ cũ thiếu tài khoản: tạo bổ sung để mọi nhân viên đăng nhập được.
      await insertAccount(tx, {
        userId: staffId,
        staffId,
        name: row.name,
        email: row.email,
        passwordHash: hashPassword(DEFAULT_STAFF_PASSWORD),
        role: accountRoleOf(role),
        branchId: row.branch_id,
      });
    }
    return { data: await findStaff(tx, staffId), message: 'Đã lưu phân quyền nhân viên' };
  });
};

export const lock = async (db, auth, staffId, body) => {
  const row = await findStaffRow(db, staffId);
  if (!row || row.deleted_at) throw notFound('Không tìm thấy nhân viên.');
  assertManagerMayManageMember(auth, row, await getStaffBranchIds(db, staffId));

  await updateStaffRow(db, staffId, {
    status: 'LOCKED',
    lockReason: asText(body.lockReason) || null,
    isLoggedInPOS: false,
    lastActivePOSAt: null,
  });
  return { data: await findStaff(db, staffId), message: 'Đã khoá tài khoản nhân viên' };
};

export const unlock = async (db, auth, staffId) => {
  const row = await findStaffRow(db, staffId);
  if (!row || row.deleted_at) throw notFound('Không tìm thấy nhân viên.');
  assertManagerMayManageMember(auth, row, await getStaffBranchIds(db, staffId));

  await updateStaffRow(db, staffId, { status: 'ACTIVE', lockReason: null });
  return { data: await findStaff(db, staffId), message: 'Đã mở khoá tài khoản nhân viên' };
};

export const resetPassword = async (db, auth, staffId) => {
  const row = await findStaffRow(db, staffId);
  if (!row || row.deleted_at) throw notFound('Không tìm thấy nhân viên.');
  assertManagerMayManageMember(auth, row, await getStaffBranchIds(db, staffId));
  // No email delivery is configured. Do not silently reset to a known password.
  const account = await findAccountByStaffId(db, staffId);
  if (!account) throw notFound('Không tìm thấy tài khoản đăng nhập.');
  throw new AppError(501, 'PASSWORD_RESET_UNAVAILABLE', 'Chức năng gửi email đặt lại mật khẩu chưa được cấu hình.');
};

export const remove = async (db, auth, staffId) =>
  withTransaction(async (tx) => {
    const row = await findStaffRow(tx, staffId);
    if (!row || row.deleted_at) throw notFound('Không tìm thấy nhân viên.');
    if (auth.staffId === staffId) {
      throw badRequest('Không thể xoá chính tài khoản đang đăng nhập.');
    }
    assertManagerMayManageMember(auth, row, await getStaffBranchIds(tx, staffId));

    const account = await findAccountByStaffId(tx, staffId);
    if (account?.role === 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'Không thể xoá tài khoản Admin.');
    }

    // Xoá mềm: giữ tên trên đơn cũ, chặn đăng nhập bằng cách xoá tài khoản.
    await softDeleteStaff(tx, staffId, new Date());
    await deleteAccountByStaffId(tx, staffId);

    return { data: null, message: 'Đã xoá nhân viên khỏi hệ thống' };
  });
