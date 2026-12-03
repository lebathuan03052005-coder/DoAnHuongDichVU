# Store Manager Backend

Backend quản lý cửa hàng tiện lợi cho app Expo ở `../frontend`.
Node.js + SQL Server (package `mssql`), database **`StoreApp`**.

## Chạy

```bash
cd backend
npm install           # cài mssql (chỉ lần đầu)
npm run db:init       # tạo schema + seed 20 sản phẩm (chỉ lần đầu)
npm start             # http://127.0.0.1:4000
npm run dev           # tự khởi động lại khi sửa code (--watch)
npm run db:reset      # tạo lại toàn bộ schema + seed
```

Cấu hình trong `backend/.env` (sao chép từ `.env.example`). App đọc địa chỉ
backend từ `frontend/.env.local`:

```
EXPO_PUBLIC_API_URL=http://localhost:4000
```

## CSDL

| | |
|---|---|
| Máy chủ | **SQL Server** `127.0.0.1:1433` (instance mặc định) |
| Database | **`StoreApp`** |
| Lược đồ | `backend/sqlserver/schema.sql` (T-SQL) |
| Seed | `backend/sqlserver/seed.sql` — 171 INSERT (20 sản phẩm, 3 chi nhánh, 44 dòng tồn) |
| **File kết nối** | **`backend/src/db/connection.mjs`** (pool `mssql`) |
| Script khởi tạo | `backend/sqlserver/init.mjs` |

Kết nối dùng **SQL Authentication** (driver Node không hỗ trợ Windows Authentication):

```ini
SQL_SERVER=127.0.0.1
SQL_PORT=1433
SQL_DATABASE=StoreApp
SQL_USER=storeapp_app
SQL_PASSWORD=…   # trong backend/.env
SQL_ENCRYPT=false
SQL_TRUST_CERT=true
```

Login `storeapp_app` là `db_owner` của `StoreApp` — tạo bằng `sqlcmd` với Windows
Authentication (một lần):

```sql
CREATE LOGIN [storeapp_app] WITH PASSWORD = N'…';
USE [StoreApp];
CREATE USER [storeapp_app] FOR LOGIN [storeapp_app];
ALTER ROLE db_owner ADD MEMBER [storeapp_app];
```

Mở xem bằng SSMS / Azure Data Studio / `sqlcmd`, hoặc:

```bash
sqlcmd -S 127.0.0.1,1433 -E -I -f 65001 -d StoreApp -Q "SELECT * FROM dbo.inventory_detail"

# Tạo CSDL bằng T-SQL thuần (không cần Node):
sqlcmd -S 127.0.0.1,1433 -E -I -f 65001 -d StoreApp -i backend/sqlserver/schema.sql
sqlcmd -S 127.0.0.1,1433 -E -I -f 65001 -d StoreApp -i backend/sqlserver/seed.sql
```

Toàn bộ CSDL (cấu trúc + dữ liệu) nằm trong 2 file `.sql`; `init.mjs` chỉ chạy
tuần tự `schema.sql` → `seed.sql` khi khởi tạo lần đầu. Chạy lại `npm run db:init`
sau khi cập nhật backend để áp dụng các migration không phá huỷ dữ liệu.

Bảng: `branches`, `products`, `inventory`, `orders`, `order_items`,
`stock_transfers`, `stock_transfer_items`, `stock_transfer_shortage_lines`,
`staff`, `staff_permissions`, `accounts`, `dashboard_overviews`, `revenue_points`.
`notifications` lưu thông báo theo tài khoản nhận; `recipient_user_id` liên kết
`accounts.user_id`, trạng thái đọc dùng `is_read`/`read_at`, còn `target_path` và
`entity_type`/`entity_id` dành cho điều hướng tới nghiệp vụ liên quan. Chỉ mục
phục vụ truy vấn thông báo mới nhất/chưa đọc; `idempotency_key` có thể dùng để
chặn tạo trùng cho cùng một tài khoản. Chạy `npm run db:init` để tạo bảng này
trên database đang dùng mà không reset dữ liệu.
View `inventory_detail` gộp tồn kho + sản phẩm + cờ `is_low_stock`.

Hiện tại mới có cấu trúc lưu trữ; backend chưa có API đọc/đánh dấu đã đọc và
chưa phát sinh thông báo tự động từ các nghiệp vụ.

Mật khẩu tài khoản lưu dạng hash scrypt (`accounts.password_hash`), không lưu chữ thô.

## Kiến trúc

```
backend/
├── sqlserver/
│   ├── schema.sql          # DDL T-SQL (bảng, view, index)
│   ├── seed.sql            # dữ liệu mẫu — INSERT thuần SQL
│   └── init.mjs            # npm run db:init / db:reset
└── src/
    ├── server.mjs          # entrypoint: http server, log, shutdown
    ├── app.mjs             # ghép router + auth + envelope JSON
    ├── config.mjs          # đọc .env / biến môi trường
    ├── db/
    │   ├── connection.mjs  # FILE KẾT NỐI + transaction
    │   └── rows.mjs        # SQL row → DTO app
    ├── http/
    │   ├── router.mjs      # router :param, phát hiện sai method
    │   └── respond.mjs     # CORS, envelope, đọc body
    ├── middleware/auth.mjs # Bearer token + phân quyền chi nhánh
    ├── repositories/       # chỉ SQL: catalog, orders, transfers, staff, dashboard
    ├── services/           # nghiệp vụ + transaction
    └── routes/             # khai báo endpoint
```

Luồng một request: `server → app (auth, router) → route → service → repository → SQL Server`.

Quy tắc nghiệp vụ quan trọng nằm ở `services/`:

- Nhận phiếu: đích + số thực nhận, nguồn − số trên phiếu (một lần, kẹp ≥ 0).
- Báo thiếu: đích + (số trên phiếu − số thiếu), nguồn vẫn trừ đủ.
- Chỉ phiếu `PENDING` mới xử lý; xử lý lại → `409 TRANSFER_ALREADY_PROCESSED`.
- Huỷ đơn `COMPLETED` → hoàn tồn theo từng dòng.
- Mọi thao tác đổi tồn chạy trong một transaction (`withTransaction`).

## Tài khoản seed

Mật khẩu chung: `123456` — `accounts.role` có 3 giá trị: `ADMIN` (chủ hệ thống),
`MANAGER` (Quản lý chi nhánh), `STAFF` (nhân viên); mọi nhân viên đều có tài khoản.

| Email | Vai trò | Phạm vi |
|---|---|---|
| `admin@storeops.vn` | ADMIN | tất cả chi nhánh |
| `minhanh@cuahang.vn` | MANAGER | Quận 1 |
| `hoangnam@cuahang.vn` | STAFF | chỉ Quận 1 |
| `ngocmai@cuahang.vn` | STAFF | chỉ Quận 1 |
| `giahan@cuahang.vn` | MANAGER | chỉ Quận 3 |
| `nhatminh@cuahang.vn` | STAFF | chỉ Quận 3 |
| `tuananh@cuahang.vn` | STAFF (LOCKED) | test lỗi 403/401 |

## Endpoint

Xem `GET /api` hoặc `src/routes/index.mjs`; hợp đồng đầy đủ ở
`BACKEND_API_SPEC.md`. Tất cả trả envelope:

```json
{ "success": true, "message": "…", "data": { } }
```

Lỗi: `{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "fields": {} } }`.

Health check công khai: `GET /api/health`.

## Ảnh sản phẩm

Backend **không trả `imageUrl`** — app map ảnh theo SKU ở
`frontend/src/constants/productImages.ts`, ảnh nằm trong
`frontend/assets/images/products/`.
Thêm sản phẩm mới: thả ảnh `sp-0xx.jpg` vào thư mục đó, thêm dòng `require(...)`
vào file map, rồi tạo sản phẩm qua API/app (bảng `products` có cột `image_file`).
