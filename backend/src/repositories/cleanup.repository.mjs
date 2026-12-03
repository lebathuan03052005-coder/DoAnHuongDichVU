/**
 * Dọn dẹp thông báo cũ: mỗi tuần tạo một phiếu dọn dẹp cho tài khoản có thông
 * báo **đã đọc** cũ, chờ người dùng từ chối trong 7 ngày; không từ chối thì tự
 * xoá đúng các thông báo đã chụp trong phiếu.
 *
 * - Thông báo **chưa đọc** không bao giờ bị xoá.
 * - Khi người dùng từ chối, các dòng `cleanup_request_items` được giữ lại làm
 *   "danh sách miễn dọn dẹp" của tài khoản: các thông báo đó không bị chụp lại
 *   ở các tuần sau và các bảng dọn dẹp không phình ra theo thông báo mới.
 * - `cleanup_request_items` chỉ có khoá ngoại tới `cleanup_requests` (ON DELETE
 *   CASCADE), không có khoá ngoại tới `notifications` vì SQL Server cấm 2 đường
 *   cascade cùng từ `accounts` xuống một bảng.
 */
import { newId } from '../utils/ids.mjs';

const mapRequest = (row) => row ? {
  id: row.id,
  notificationCode: row.notification_code,
  itemCount: Number(row.item_count),
  status: row.status,
  createdAt: row.created_at,
  expiresAt: row.expires_at,
  ...(row.resolved_at ? { resolvedAt: row.resolved_at } : {}),
} : null;

const SELECT_REQUEST = `
  SELECT id, notification_code, item_count, status, created_at, expires_at, resolved_at
  FROM dbo.cleanup_requests`;

export const listPendingCleanupRequest = async (db, userId) =>
  mapRequest(await db.get(
    `${SELECT_REQUEST}
     WHERE recipient_user_id = ? AND status = N'PENDING'
     ORDER BY created_at DESC, id DESC`,
    userId
  ));

export const findCleanupRequest = async (db, userId, requestId) =>
  mapRequest(await db.get(
    `${SELECT_REQUEST} WHERE id = ? AND recipient_user_id = ?`,
    requestId,
    userId
  ));

/** Trả số dòng đã đổi (0 = không có phiếu đang chờ của tài khoản). */
export const declineCleanupRequest = async (db, userId, requestId) =>
  (
    await db.run(
      `UPDATE dbo.cleanup_requests
       SET status = N'DECLINED', resolved_at = SYSDATETIME()
       WHERE id = ? AND recipient_user_id = ? AND status = N'PENDING'`,
      requestId,
      userId
    )
  ).changes;

/** Kết quả từ chối / hoàn tất: cập nhật thông báo CLEANUP của phiếu và đọc luôn. */
export const updateCleanupNotification = async (db, userId, requestId, notification) =>
  (
    await db.run(
      `UPDATE dbo.notifications
       SET title = ?, message = ?, is_read = 1, read_at = COALESCE(read_at, SYSDATETIME())
       WHERE recipient_user_id = ? AND entity_type = N'CLEANUP_REQUEST' AND entity_id = ?`,
      notification.title,
      notification.message,
      userId,
      requestId
    )
  ).changes;

/** Tài khoản có thông báo đã đọc đủ cũ và chưa có phiếu dọn dẹp trong tuần này. */
export const listCleanupCandidateUsers = (db, retentionDays, weeklyDays) =>
  db.all(
    `SELECT DISTINCT n.recipient_user_id AS user_id
     FROM dbo.notifications n
     WHERE n.is_read = 1
       AND n.created_at <= DATEADD(DAY, -?, SYSDATETIME())
       AND NOT EXISTS (
         SELECT 1 FROM dbo.cleanup_request_items i WHERE i.notification_id = n.id
       )
       AND NOT EXISTS (
         SELECT 1 FROM dbo.cleanup_requests r
         WHERE r.recipient_user_id = n.recipient_user_id
           AND (r.status = N'PENDING' OR r.created_at > DATEADD(DAY, -?, SYSDATETIME()))
       )`,
    retentionDays,
    weeklyDays
  );

export const listCleanupCandidates = (db, userId, retentionDays, limit) =>
  db.all(
    `SELECT TOP (?) n.id
     FROM dbo.notifications n
     WHERE n.recipient_user_id = ?
       AND n.is_read = 1
       AND n.created_at <= DATEADD(DAY, -?, SYSDATETIME())
       AND NOT EXISTS (
         SELECT 1 FROM dbo.cleanup_request_items i WHERE i.notification_id = n.id
       )
     ORDER BY n.created_at, n.id`,
    limit,
    userId,
    retentionDays
  );

export const listDueCleanupRequests = (db) =>
  db.all(
    `SELECT TOP (200) id, recipient_user_id, notification_code
     FROM dbo.cleanup_requests
     WHERE status = N'PENDING' AND expires_at <= SYSDATETIME()
     ORDER BY expires_at, id`
  );

export const createCleanupRequest = async (db, request) => {
  const id = newId('cd');
  await db.run(
    `INSERT INTO dbo.cleanup_requests
       (id, recipient_user_id, notification_code, item_count, status,
        created_at, expires_at, resolved_at)
     VALUES (?, ?, ?, ?, N'PENDING', SYSDATETIME(), DATEADD(DAY, ?, SYSDATETIME()), NULL)`,
    id,
    request.userId,
    request.notificationCode,
    request.itemCount,
    request.graceDays
  );
  return mapRequest(await db.get(`${SELECT_REQUEST} WHERE id = ?`, id));
};

export const addCleanupRequestItems = async (db, requestId, notificationIds) => {
  for (const notificationId of notificationIds) {
    await db.run(
      `INSERT INTO dbo.cleanup_request_items (request_id, notification_id) VALUES (?, ?)`,
      requestId,
      notificationId
    );
  }
};

/** Xoá các thông báo đã chụp trong phiếu (chỉ thông báo vẫn thuộc tài khoản nhận). */
export const deleteCleanupNotifications = async (db, requestId, userId) => {
  const rows = await db.all(
    `SELECT notification_id FROM dbo.cleanup_request_items WHERE request_id = ?`,
    requestId
  );
  if (rows.length === 0) return 0;

  const ids = rows.map((row) => row.notification_id);
  const placeholders = ids.map(() => '?').join(', ');
  const result = await db.run(
    `DELETE FROM dbo.notifications
     WHERE recipient_user_id = ? AND id IN (${placeholders})`,
    userId,
    ...ids
  );
  await db.run(`DELETE FROM dbo.cleanup_request_items WHERE request_id = ?`, requestId);
  return result.changes;
};

export const completeCleanupRequest = async (db, requestId) =>
  (
    await db.run(
      `UPDATE dbo.cleanup_requests
       SET status = N'COMPLETED', resolved_at = SYSDATETIME()
       WHERE id = ? AND status = N'PENDING'`,
      requestId
    )
  ).changes;
