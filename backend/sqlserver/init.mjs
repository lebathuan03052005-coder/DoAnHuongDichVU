/**
 * Khởi tạo CSDL SQL Server (database StoreApp):
 *   npm run db:init    → tạo schema + seed khi chưa có bảng products, rồi áp dụng migration
 *   npm run db:reset   → tạo lại toàn bộ từ sqlserver/schema.sql + seed.sql
 *
 * Có thể chạy trực tiếp bằng SSMS / sqlcmd với 2 file .sql tương ứng.
 */
import fs from 'node:fs';
import { config } from '../src/config.mjs';
import { closeDatabase, getPool } from '../src/db/connection.mjs';

const reset = process.argv.includes('--reset');
const pool = await getPool();

/** Chạy file .sql theo từng batch ngăn bởi GO (giống sqlcmd). */
const runScript = async (file) => {
  const batches = fs
    .readFileSync(file, 'utf8')
    .split(/^\s*GO\s*$/gim)
    .map((batch) => batch.trim())
    .filter(Boolean);

  for (const batch of batches) {
    await pool.request().batch(batch);
  }
};

const tableExists = async (name) => {
  const result = await pool
    .request()
    .input('name', name)
    .query('SELECT 1 AS ok FROM sys.tables WHERE name = @name');
  return result.recordset.length > 0;
};

const count = async (table) => {
  const result = await pool.request().query(`SELECT COUNT(*) AS total FROM dbo.${table}`);
  return result.recordset[0].total;
};

const ensureImportPriceColumn = async () => {
  const result = await pool
    .request()
    .query(
      `SELECT 1 AS exists_column
       FROM sys.columns
       WHERE object_id = OBJECT_ID(N'dbo.stock_transfer_items')
         AND name = N'import_price'`
    );
  if (result.recordset.length === 0) {
    await pool
      .request()
      .query('ALTER TABLE dbo.stock_transfer_items ADD import_price INT NULL');
  }
};

const ensureCostPriceColumn = async () => {
  const result = await pool
    .request()
    .query(
      `SELECT 1 AS exists_column
       FROM sys.columns
       WHERE object_id = OBJECT_ID(N'dbo.products')
         AND name = N'cost_price'`
    );
  if (result.recordset.length === 0) {
    await pool.request().query('ALTER TABLE dbo.products ADD cost_price INT NULL');
  }
  const costConstraint = await pool
    .request()
    .query(
      `SELECT 1 AS exists_constraint
       FROM sys.check_constraints
       WHERE parent_object_id = OBJECT_ID(N'dbo.products')
         AND name = N'CK_products_cost_price'`
    );
  if (costConstraint.recordset.length === 0) {
    await pool
      .request()
      .query(
        'ALTER TABLE dbo.products ADD CONSTRAINT CK_products_cost_price CHECK (cost_price IS NULL OR cost_price >= 0)'
      );
  }
  await pool.request().query(`
    UPDATE p
    SET cost_price = COALESCE(
      latest_import.import_price,
      CAST(ROUND(p.price * 0.65 / 1000.0, 0) * 1000 AS INT)
    )
    FROM dbo.products p
    OUTER APPLY (
      SELECT TOP 1 sti.import_price
      FROM dbo.stock_transfer_items sti
      JOIN dbo.stock_transfers st ON st.id = sti.transfer_id
      JOIN dbo.inventory i ON i.id = sti.item_id
      WHERE i.sku = p.sku
        AND sti.import_price IS NOT NULL
        AND st.type = N'IMPORT'
        AND st.status = N'RECEIVED'
      ORDER BY st.created_at DESC, sti.id DESC, st.id DESC
    ) latest_import
    WHERE p.cost_price IS NULL
  `);
};

const ensureCitizenIdColumn = async () => {
  const result = await pool.request().query(
    `SELECT 1 AS exists_column FROM sys.columns
     WHERE object_id = OBJECT_ID(N'dbo.staff') AND name = N'citizen_id'`
  );
  if (result.recordset.length === 0) {
    await pool.request().query('ALTER TABLE dbo.staff ADD citizen_id NVARCHAR(12) NULL');
  }
};

const ensureStaffBranchAssignments = async () => {
  await pool.request().query(`
    IF OBJECT_ID(N'dbo.staff_branch_assignments', N'U') IS NULL
    BEGIN
      CREATE TABLE dbo.staff_branch_assignments (
        staff_id NVARCHAR(20) NOT NULL,
        branch_id NVARCHAR(20) NOT NULL,
        CONSTRAINT PK_staff_branch_assignments PRIMARY KEY (staff_id, branch_id),
        CONSTRAINT FK_staff_branch_assignments_staff FOREIGN KEY (staff_id)
          REFERENCES dbo.staff(id) ON DELETE CASCADE,
        CONSTRAINT FK_staff_branch_assignments_branch FOREIGN KEY (branch_id)
          REFERENCES dbo.branches(id)
      );
      CREATE INDEX idx_staff_branch_assignments_branch
        ON dbo.staff_branch_assignments(branch_id, staff_id);
    END;

    INSERT INTO dbo.staff_branch_assignments (staff_id, branch_id)
    SELECT s.id, s.branch_id
    FROM dbo.staff s
    WHERE NOT EXISTS (
      SELECT 1 FROM dbo.staff_branch_assignments a WHERE a.staff_id = s.id
    );
  `);
};

/** Bổ sung bảng thông báo cho database đã tạo từ schema cũ, không reset dữ liệu. */
const ensureNotificationsTable = async () => {
  await pool.request().query(`
    IF OBJECT_ID(N'dbo.notifications', N'U') IS NULL
    BEGIN
      CREATE TABLE dbo.notifications (
        id NVARCHAR(40) NOT NULL CONSTRAINT PK_notifications PRIMARY KEY,
        recipient_user_id NVARCHAR(20) NOT NULL,
        type NVARCHAR(30) NOT NULL,
        title NVARCHAR(150) NOT NULL,
        message NVARCHAR(500) NOT NULL,
        target_path NVARCHAR(300) NULL,
        entity_type NVARCHAR(30) NULL,
        entity_id NVARCHAR(40) NULL,
        idempotency_key NVARCHAR(100) NULL,
        is_read BIT NOT NULL CONSTRAINT DF_notifications_is_read DEFAULT 0,
        read_at DATETIME2(0) NULL,
        created_at DATETIME2(0) NOT NULL CONSTRAINT DF_notifications_created DEFAULT SYSDATETIME(),
        CONSTRAINT FK_notifications_recipient FOREIGN KEY (recipient_user_id)
          REFERENCES dbo.accounts(user_id) ON DELETE CASCADE,
        CONSTRAINT CK_notifications_read CHECK (
          (is_read = 0 AND read_at IS NULL) OR (is_read = 1 AND read_at IS NOT NULL)
        )
      );
    END;

    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.notifications') AND name = N'idx_notifications_recipient_created')
      CREATE INDEX idx_notifications_recipient_created ON dbo.notifications(recipient_user_id, created_at DESC, id DESC);
    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.notifications') AND name = N'idx_notifications_recipient_unread')
      CREATE INDEX idx_notifications_recipient_unread ON dbo.notifications(recipient_user_id, is_read, created_at DESC);
    IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.notifications') AND name = N'ux_notifications_recipient_idempotency')
      CREATE UNIQUE INDEX ux_notifications_recipient_idempotency
        ON dbo.notifications(recipient_user_id, idempotency_key)
        WHERE idempotency_key IS NOT NULL;
  `);
};

const ensureManagerPricingIsAdminGranted = async () => {
  await pool.request().query(`
    IF OBJECT_ID(N'dbo.app_migrations', N'U') IS NULL
      CREATE TABLE dbo.app_migrations (
        id NVARCHAR(100) NOT NULL CONSTRAINT PK_app_migrations PRIMARY KEY,
        applied_at DATETIME2(0) NOT NULL
      );
  `);
  await pool.request().query(`
    IF NOT EXISTS (SELECT 1 FROM dbo.app_migrations WHERE id = N'20261202_manager_pricing_admin_only')
    BEGIN
      UPDATE permission_row
      SET enabled = 0
      FROM dbo.staff_permissions permission_row
      JOIN dbo.staff member ON member.id = permission_row.staff_id
      WHERE member.role = N'Quản lý' AND permission_row.permission = N'pricing';

      INSERT INTO dbo.app_migrations (id, applied_at)
      VALUES (N'20261202_manager_pricing_admin_only', SYSDATETIME());
    END;
  `);
};

const hasSchema = await tableExists('products');

if (reset || !hasSchema) {
  console.log(`  Đang tạo schema: ${config.schemaFile}`);
  await runScript(config.schemaFile);
  console.log(`  Đang nạp dữ liệu: ${config.seedFile}`);
  await runScript(config.seedFile);
}

await ensureImportPriceColumn();
await ensureCostPriceColumn();
await ensureCitizenIdColumn();
await ensureStaffBranchAssignments();
await ensureNotificationsTable();
await ensureManagerPricingIsAdminGranted();

console.log('');
console.log(`  CSDL: ${config.databaseLabel}`);
console.log(
  `  ${await count('products')} sản phẩm · ${await count('inventory')} dòng tồn kho · ` +
    `${await count('orders')} đơn hàng · ${await count('stock_transfers')} phiếu kho · ` +
  `${await count('staff')} nhân viên · ${await count('accounts')} tài khoản · ` +
    `${await count('notifications')} thông báo`
);
console.log(reset || !hasSchema ? '  Đã tạo lại từ seed gốc.' : '  Sẵn sàng dùng.');
console.log('');

await closeDatabase();
