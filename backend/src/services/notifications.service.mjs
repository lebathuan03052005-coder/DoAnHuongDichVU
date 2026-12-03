import { badRequest, notFound } from '../utils/errors.mjs';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../repositories/notifications.repository.mjs';

export const list = async (db, auth, query) => {
  const requestedLimit = Number(query.limit ?? 50);
  if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) {
    throw badRequest('Số lượng thông báo mỗi lần tải phải từ 1 đến 100.', {
      limit: 'Giá trị không hợp lệ',
    });
  }
  return { data: await listNotifications(db, auth.id, requestedLimit) };
};

export const markRead = async (db, auth, notificationId) => {
  const row = await markNotificationRead(db, auth.id, notificationId);
  if (!row) throw notFound('Không tìm thấy thông báo.');
  return { data: { id: row.id, isRead: true }, message: 'Đã đánh dấu đã đọc.' };
};

export const markAllRead = async (db, auth) => {
  const result = await markAllNotificationsRead(db, auth.id);
  return { data: { updated: result.changes }, message: 'Đã đánh dấu tất cả là đã đọc.' };
};
