/**
 * Entrypoint backend:
 *   npm start            (trong backend/)
 *   npm run dev          (tự khởi động lại)
 */
import http from 'node:http';
import { config } from './config.mjs';
import { createApp } from './app.mjs';
import { closeDatabase, getDatabase, getPool } from './db/connection.mjs';
import { scanExpiringInventory } from './services/expiryNotifications.service.mjs';
import { runCleanupCycle } from './services/cleanup.service.mjs';

const app = createApp();
const db = getDatabase();

// Kết nối sớm để báo lỗi cấu hình ngay khi khởi động, thay vì ở request đầu.
try {
  await getPool();
} catch (error) {
  console.error('');
  console.error(`  Không kết nối được CSDL: ${config.databaseLabel}`);
  console.error(`  ${error.message}`);
  console.error('');
  console.error('  Kiểm tra SQL_SERVER / SQL_DATABASE / SQL_USER / SQL_PASSWORD trong backend/.env');
  console.error('  rồi chạy lại. Tạo schema + dữ liệu: npm run db:init');
  console.error('');
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const startedAt = Date.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.url} → ${res.statusCode} (${Date.now() - startedAt}ms)`);
  });
  app(req, res);
});

const runExpiryScan = async () => {
  try {
    const result = await scanExpiringInventory(db);
    if (result.recipientNotifications > 0) {
      console.log(`   ↳ cảnh báo hạn dùng: ${result.recipientNotifications} thông báo cho ${result.checkedLines} lô hàng`);
    }
  } catch (error) {
    console.error('[backend] Không quét được hàng sắp hết hạn:', error.message);
  }
};

const runCleanup = async () => {
  try {
    const result = await runCleanupCycle(db);
    if (result.removedNotifications > 0 || result.createdRequests > 0) {
      console.log(
        `   ↳ dọn dẹp thông báo: xoá ${result.removedNotifications} thông báo cũ, ` +
          `tạo ${result.createdRequests} phiếu dọn dẹp`
      );
    }
  } catch (error) {
    console.error('[backend] Không chạy được dọn dẹp thông báo:', error.message);
  }
};

void runExpiryScan();
const expiryScanTimer = setInterval(() => void runExpiryScan(), 24 * 60 * 60 * 1000);
expiryScanTimer.unref();

// Quét mỗi giờ: phiếu dọn dẹp quá hạn được xoá ngay, phiếu mới chỉ tạo khi
// đã qua 1 tuần kể từ phiếu trước của tài khoản.
void runCleanup();
const cleanupTimer = setInterval(() => void runCleanup(), 60 * 60 * 1000);
cleanupTimer.unref();

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`\n  Cổng ${config.port} đang bị tiến trình khác giữ.`);
    console.error('  Tắt tiến trình đó hoặc đổi PORT trong backend/.env rồi chạy lại.\n');
  } else {
    console.error('[backend] Lỗi server:', error);
  }
  process.exit(1);
});

server.listen(config.port, config.host, async () => {
  const shownHost = config.host === '0.0.0.0' ? 'localhost' : config.host;

  let accountLines = [];
  try {
    const accounts = await db.all('SELECT email, role FROM accounts ORDER BY user_id');
    accountLines = accounts.map((account) => `   • ${account.email.padEnd(24)} ${account.role}`);
  } catch (error) {
    accountLines = [`   (chưa đọc được accounts: ${error.message})`];
  }

  console.log('');
  console.log('  Store Manager Backend đang chạy');
  console.log(`  → http://${shownHost}:${config.port}`);
  console.log(`  → CSDL: ${config.databaseLabel}`);
  console.log('');
  console.log('  Trỏ app vào backend (.env.local):');
  console.log(`  EXPO_PUBLIC_API_URL=http://${shownHost}:${config.port}`);
  console.log('');
  console.log('  Tài khoản (mật khẩu chung: 123456):');
  console.log(accountLines.join('\n'));
  console.log('');
  console.log('  Health check: GET /api/health');
  console.log('');
});

const shutdown = (signal) => {
  console.log(`\n  Nhận ${signal}, đang dừng backend...`);
  clearInterval(expiryScanTimer);
  clearInterval(cleanupTimer);
  const forceExit = setTimeout(() => process.exit(1), 5000);
  forceExit.unref();
  server.close(() => {
    closeDatabase()
      .catch(() => {})
      .finally(() => process.exit(0));
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
