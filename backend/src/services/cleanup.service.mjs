/**
 * Dọn dẹp định kỳ thông báo cũ: mỗi tuần backend tạo một phiếu dọn dẹp cho
 * tài khoản có thông báo **đã đọc** cũ hơn `CLEANUP_RETENTION_DAYS` (mặc định 7
 * ngày), gửi thông báo loại `CLEANUP` và chờ `CLEANUP_GRACE_DAYS` (mặc định 7
 * ngày). Người dùng từ chối → giữ nguyên thông báo; không từ chối → tự xoá đúng
 * các thông báo đã chụp trong phiếu, rồi cập nhật lại thông báo theo kết quả.
 */
import { config } from '../config.mjs';
import { withTransaction } from '../db/connection.mjs';
import { badRequest, notFound } from '../utils/errors.mjs';
import { newDocumentCode } from '../utils/ids.mjs';
import {
  addCleanupRequestItems,
  completeCleanupRequest,
  createCleanupRequest,
  declineCleanupRequest,
  deleteCleanupNotifications,
  findCleanupRequest,
  listCleanupCandidateUsers,
  listCleanupCandidates,
  listDueCleanupRequests,
  listPendingCleanupRequest,
  updateCleanupNotification,
} from '../repositories/cleanup.repository.mjs';
import { insertNotification } from '../repositories/notifications.repository.mjs';

const MAX_ITEMS_PER_REQUEST = 500;

const dateOnly = (value) => value instanceof Date
  ? `${value.getDate()}/${value.getMonth() + 1}/${value.getFullYear()}`
  : '--/--/----';

export const getPending = async (db, auth) => ({
  data: await listPendingCleanupRequest(db, auth.id),
});

export const decline = async (db, auth, requestId) => {
  const id = typeof requestId === 'string' ? requestId.trim() : '';
  if (!id) throw badRequest('Thiếu mã phiếu dọn dẹp.', { id: 'Bắt buộc' });

  await withTransaction(async (tx) => {
    const request = await findCleanupRequest(tx, auth.id, id);
    if (!request || request.status !== 'PENDING') {
      throw notFound('Không tìm thấy phiếu dọn dẹp đang chờ của bạn.');
    }
    if ((await declineCleanupRequest(tx, auth.id, id)) === 0) {
      throw notFound('Không tìm thấy phiếu dọn dẹp đang chờ của bạn.');
    }
    await updateCleanupNotification(tx, auth.id, id, {
      title: 'Đã từ chối dọn dẹp thông báo cũ',
      message: `Phiếu ${request.notificationCode}: ${request.itemCount} thông báo đã đọc được giữ lại, không bị xoá.`,
    });
  });

  return {
    data: null,
    message: 'Đã từ chối dọn dẹp, các thông báo cũ được giữ lại.',
  };
};

const purgeDueRequest = async (db, request) =>
  withTransaction(async (tx) => {
    const removed = await deleteCleanupNotifications(
      tx,
      request.id,
      request.recipient_user_id
    );
    await completeCleanupRequest(tx, request.id);
    await updateCleanupNotification(tx, request.recipient_user_id, request.id, {
      title: 'Đã dọn dẹp thông báo cũ',
      message: removed > 0
        ? `Đã tự động xoá ${removed} thông báo cũ theo phiếu ${request.notification_code}.`
        : `Phiếu ${request.notification_code} đã hoàn tất; không còn thông báo nào để xoá.`,
    });
    return removed;
  });

const purgeDueRequests = async (db) => {
  const due = await listDueCleanupRequests(db);
  let removedNotifications = 0;

  for (const request of due) {
    removedNotifications += await purgeDueRequest(db, request);
  }

  return { purgedRequests: due.length, removedNotifications };
};

const createWeeklyRequests = async (db) => {
  const users = await listCleanupCandidateUsers(
    db,
    config.cleanupRetentionDays,
    config.cleanupWeeklyDays
  );

  let createdRequests = 0;
  for (const user of users) {
    const candidates = await listCleanupCandidates(
      db,
      user.user_id,
      config.cleanupRetentionDays,
      MAX_ITEMS_PER_REQUEST
    );
    if (candidates.length === 0) continue;

    const request = await createCleanupRequest(db, {
      userId: user.user_id,
      notificationCode: newDocumentCode('DD'),
      itemCount: candidates.length,
      graceDays: config.cleanupGraceDays,
    });
    await addCleanupRequestItems(
      db,
      request.id,
      candidates.map((row) => row.id)
    );
    await insertNotification(db, user.user_id, {
      type: 'CLEANUP',
      title: 'Dọn dẹp thông báo cũ',
      message: `Phiếu ${request.notificationCode}: ${candidates.length} thông báo đã đọc sẽ bị xoá vĩnh viễn sau ${config.cleanupGraceDays} ngày (${dateOnly(request.expiresAt)}). Từ chối dọn dẹp nếu bạn muốn giữ lại.`,
      targetPath: '/notifications',
      entityType: 'CLEANUP_REQUEST',
      entityId: request.id,
      idempotencyKey: `cleanup:${request.id}`,
    });
    createdRequests += 1;
  }

  return { createdRequests };
};

/** Chạy mỗi giờ: xoá phiếu quá hạn, tạo phiếu tuần mới khi đã qua 1 tuần. */
export const runCleanupCycle = async (db) => ({
  ...(await purgeDueRequests(db)),
  ...(await createWeeklyRequests(db)),
});
