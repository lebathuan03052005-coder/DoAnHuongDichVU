const mapNotification = (row) => ({
  id: row.id,
  type: row.type,
  title: row.title,
  message: row.message,
  ...(row.target_path ? { targetPath: row.target_path } : {}),
  ...(row.entity_type ? { entityType: row.entity_type } : {}),
  ...(row.entity_id ? { entityId: row.entity_id } : {}),
  isRead: !!row.is_read,
  ...(row.read_at ? { readAt: row.read_at } : {}),
  createdAt: row.created_at,
});

export const listNotifications = async (db, userId, limit) => {
  const rows = await db.all(
    `SELECT TOP (?) id, type, title, message, target_path, entity_type, entity_id,
       is_read, read_at, created_at
     FROM dbo.notifications
     WHERE recipient_user_id = ?
     ORDER BY created_at DESC, id DESC`,
    limit,
    userId
  );
  const count = await db.get(
    'SELECT COUNT(*) AS total FROM dbo.notifications WHERE recipient_user_id = ? AND is_read = 0',
    userId
  );
  return { items: rows.map(mapNotification), unreadCount: Number(count?.total ?? 0) };
};

export const markNotificationRead = async (db, userId, notificationId) => {
  await db.run(
    `UPDATE dbo.notifications
     SET is_read = 1, read_at = COALESCE(read_at, SYSDATETIME())
     WHERE id = ? AND recipient_user_id = ?`,
    notificationId,
    userId
  );
  return db.get(
    'SELECT id FROM dbo.notifications WHERE id = ? AND recipient_user_id = ?',
    notificationId,
    userId
  );
};

export const markAllNotificationsRead = async (db, userId) =>
  db.run(
    `UPDATE dbo.notifications SET is_read = 1, read_at = SYSDATETIME()
     WHERE recipient_user_id = ? AND is_read = 0`,
    userId
  );
