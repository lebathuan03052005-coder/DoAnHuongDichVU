/**
 * Nháp phiếu nhập hàng: lưu theo tài khoản đăng nhập, còn sau khi đăng xuất.
 * Nháp chỉ mất khi người dùng xoá (Hủy) hoặc lưu phiếu nhập thành công.
 */
import { assertCanWrite } from '../middleware/auth.mjs';
import { badRequest, notFound } from '../utils/errors.mjs';
import {
  deleteDraft,
  listDrafts,
  saveDraft,
} from '../repositories/purchaseDrafts.repository.mjs';

const asText = (value) => (typeof value === 'string' ? value.trim() : '');
const MAX_LINES = 200;

export const list = async (db, auth) => ({ data: await listDrafts(db, auth.id) });

export const save = async (db, auth, draftId, body) => {
  const id = asText(draftId);
  if (!id) throw badRequest('Thiếu mã nháp phiếu nhập.', { id: 'Bắt buộc' });

  const code = asText(body.code);
  if (!code) throw badRequest('Nháp phiếu nhập cần có mã phiếu.', { code: 'Bắt buộc' });

  const branchId = asText(body.branchId);
  if (!branchId) {
    throw badRequest('Thiếu chi nhánh nhận hàng.', { branchId: 'Bắt buộc' });
  }
  await assertCanWrite(db, auth, branchId);

  const lines = Array.isArray(body.lines) ? body.lines : [];
  if (lines.length === 0) {
    throw badRequest('Nháp phiếu nhập cần ít nhất một mặt hàng.', {
      lines: 'Không được rỗng',
    });
  }
  if (lines.length > MAX_LINES) {
    throw badRequest(`Nháp phiếu nhập tối đa ${MAX_LINES} mặt hàng.`);
  }

  const data = await saveDraft(db, {
    id,
    code,
    branchId,
    createdByUserId: auth.id,
    createdByName: auth.name,
    payload: {
      receiverName: asText(body.receiverName) || auth.name,
      note: asText(body.note),
      lines,
    },
  });

  return { data, message: `Đã lưu nháp phiếu ${code}` };
};

export const remove = async (db, auth, draftId) => {
  const changes = await deleteDraft(db, asText(draftId), auth.id);
  if (changes === 0) throw notFound('Không tìm thấy nháp phiếu nhập.');
  return { data: null, message: 'Đã xoá nháp phiếu nhập' };
};
