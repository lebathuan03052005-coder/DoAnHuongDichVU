# Store Manager

Ứng dụng quản lý cửa hàng tiện lợi, tách thành hai phần độc lập:

```
frontend/     App Expo / React Native (Expo Router, TypeScript)
backend/      API Node.js + SQL Server (database StoreApp)
mota/         Tài liệu đề bài gốc
```

## Chạy dự án

Mở 2 terminal.

**1. Backend** (cổng 4000, CSDL SQL Server `StoreApp`):

```bash
cd backend
npm install           # cài mssql (chỉ lần đầu)
npm run db:init       # tạo schema + seed 20 sản phẩm (chỉ lần đầu)
npm start             # http://127.0.0.1:4000
```

Cần SQL Server đang chạy ở `127.0.0.1:1433`, database **`StoreApp`**, và một
login SQL trong `backend/.env` (xem `backend/README.md`).

**2. Frontend** (Expo):

```bash
cd frontend
npm install          # chỉ lần đầu
npm start            # mở Expo Dev Tools
```

App đọc địa chỉ API từ `frontend/.env.local`:

```
EXPO_PUBLIC_API_URL=http://localhost:4000
```

Nếu chạy trên máy thật, đổi `localhost` thành IP LAN của máy tính và chạy
backend với `HOST=0.0.0.0` (trong `backend/.env`).

## Tài khoản

Mật khẩu chung: `123456` — mọi nhân viên đều có tài khoản đăng nhập (ADMIN / MANAGER / STAFF)

| Email | Vai trò |
|---|---|
| `admin@storeops.vn` | ADMIN — chủ hệ thống, tất cả chi nhánh |
| `minhanh@cuahang.vn` | MANAGER — Quận 1 |
| `hoangnam@cuahang.vn` | STAFF — Quận 1 |
| `ngocmai@cuahang.vn` | STAFF — Quận 1 |
| `giahan@cuahang.vn` | MANAGER — Quận 3 |
| `nhatminh@cuahang.vn` | STAFF — Quận 3 |
| `tuananh@cuahang.vn` | STAFF — tài khoản bị khoá (test lỗi) |

## CSDL

- SQL Server: `127.0.0.1:1433`, database **`StoreApp`**
- Lược đồ: `backend/sqlserver/schema.sql` (T-SQL)
- Dữ liệu mẫu: `backend/sqlserver/seed.sql` (171 INSERT)
- Kết nối: `backend/src/db/connection.mjs` (pool `mssql`)
- Tạo mới / reset dữ liệu gốc: `cd backend && npm run db:init` / `npm run db:reset`

## Ảnh sản phẩm

Ảnh nằm ở `frontend/assets/images/products/sp-001.jpg … sp-020.jpg` và được map
theo SKU trong `frontend/src/constants/productImages.ts`. Backend không trả URL
ảnh. Thêm sản phẩm: thả ảnh `sp-0xx.jpg` vào thư mục trên → thêm dòng `require(...)`
→ tạo sản phẩm qua app/API → khởi động lại Metro.

Chi tiết API và kiến trúc backend: `backend/README.md`,
hợp đồng API: `backend/BACKEND_API_SPEC.md`.
