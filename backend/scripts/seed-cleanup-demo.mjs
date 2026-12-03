/**
 * Tạo dữ liệu thử cho thẻ "Dọn dẹp thông báo cũ" trên app mà không phải chờ 7 ngày.
 *
 *   node scripts/seed-cleanup-demo.mjs           tạo thẻ cho mọi tài khoản
 *   node scripts/seed-cleanup-demo.mjs --clear   xoá dữ liệu thử đã tạo
 *
 * Mỗi tài khoản được thêm 2 thông báo đã đọc "cũ" (8–9 ngày trước), rồi chạy
 * đúng chu kỳ dọn dẹp của backend. Sau khi bấm "Từ chối dọn dẹp" mà muốn thử
 * lại, chạy `--clear` rồi chạy lại không có cờ.
 */
import { getDatabase, closeDatabase } from '../src/db/connection.mjs';
import { runCleanupCycle } from '../src/services/cleanup.service.mjs';

const DEMO_PREFIX = 'demo-';
const DEMO_KEY_PREFIX = 'demo-cleanup:';
const db = getDatabase();

const clearDemoData = async () => {
  const requests = await db.all(
    `SELECT DISTINCT i.request_id AS id
     FROM dbo.cleanup_request_items i
     JOIN dbo.notifications n ON n.id = i.notification_id
     WHERE n.id LIKE N'${DEMO_PREFIX}%'`
  );

  if (requests.length > 0) {
    const keys = requests.map((request) => `cleanup:${request.id}`);
    const placeholders = keys.map(() => '?').join(', ');
    await db.run(
      `DELETE FROM dbo.notifications WHERE idempotency_key IN (${placeholders})`,
      ...keys
    );
    for (const request of requests) {
      await db.run('DELETE FROM dbo.cleanup_request_items WHERE request_id = ?', request.id);
      await db.run('DELETE FROM dbo.cleanup_requests WHERE id = ?', request.id);
    }
  }

  const result = await db.run(
    `DELETE FROM dbo.notifications WHERE id LIKE N'${DEMO_PREFIX}%'`
  );
  return { requests: requests.length, notifications: result.changes };
};

const seed = async () => {
  const accounts = await db.all(
    'SELECT user_id, email, name FROM dbo.accounts ORDER BY email'
  );
  let seededAccounts = 0;

  for (const account of accounts) {
    const existing = await db.get(
      `SELECT TOP (1) id FROM dbo.notifications
       WHERE recipient_user_id = ? AND idempotency_key LIKE ?`,
      account.user_id,
      `${DEMO_KEY_PREFIX}%`
    );
    if (existing) continue;

    for (let index = 1; index <= 2; index += 1) {
      await db.run(
        `INSERT INTO dbo.notifications
           (id, recipient_user_id, type, title, message, target_path,
            idempotency_key, is_read, read_at, created_at)
         VALUES (?, ?, N'STOCK_TRANSFER', N'Phiếu kho đã nhận',
           ?, N'/(tabs)/inventory', ?, 1, SYSDATETIME(),
           DATEADD(DAY, ?, SYSDATETIME()))`,
        `${DEMO_PREFIX}${account.user_id}-${index}`,
        account.user_id,
        `Phiếu PN-DEMO-${index}: ${account.name} đã nhận hàng (dữ liệu thử dọn dẹp).`,
        `${DEMO_KEY_PREFIX}${account.user_id}:${index}`,
        -7 - index
      );
    }
    seededAccounts += 1;
  }

  const cycle = await runCleanupCycle(db);
  return { seededAccounts, ...cycle };
};

const mode = process.argv.includes('--clear') ? 'clear' : 'seed';
console.log(`Chế độ: ${mode}`);
if (mode === 'clear') {
  console.log('Đã xoá dữ liệu thử:', JSON.stringify(await clearDemoData()));
} else {
  console.log('Đã tạo dữ liệu thử:', JSON.stringify(await seed()));
  const pending = await db.all(
    `SELECT a.email, r.notification_code, r.item_count, r.expires_at
     FROM dbo.cleanup_requests r
     JOIN dbo.accounts a ON a.user_id = r.recipient_user_id
     WHERE r.status = N'PENDING'
     ORDER BY a.email`
  );
  console.log('Phiếu dọn dẹp đang chờ:');
  for (const row of pending) {
    console.log(
      `  • ${row.email.padEnd(26)} ${row.notification_code} · ${row.item_count} thông báo · hết hạn ${row.expires_at.toISOString()}`
    );
  }
  console.log('Mở app bằng một trong các tài khoản trên → tab Thông báo sẽ thấy thẻ "Dọn dẹp thông báo cũ".');
  console.log('Muốn thử lại sau khi Từ chối: node scripts/seed-cleanup-demo.mjs --clear rồi chạy lại.');
}

await closeDatabase();
