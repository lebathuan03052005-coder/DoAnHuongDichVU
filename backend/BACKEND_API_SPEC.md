# Đặc tả Tích hợp Backend (SOA API Contract)

Tài liệu này mô tả kiến trúc giao tiếp, cấu trúc JSON, quy tắc nghiệp vụ và danh sách API mà Backend (theo kiến trúc **SOA**) cần cung cấp để khớp với ứng dụng di động **Store Manager** (`my-mobile-app`).

> **Trạng thái hiện tại:** app đang chạy bằng mock data (`USE_MOCK = true` khi chưa cấu hình URL). Tài liệu này là hợp đồng để backend triển khai, sau đó chỉ cần điền biến môi trường là app chuyển sang gọi API thật, không phải sửa code màn hình.

---

## 1. Kiến trúc kết nối SOA

Frontend gọi qua **1 API Gateway chung** hoặc tách **từng Service URL riêng** thông qua biến môi trường `.env` của Expo:

| Biến môi trường | Service phụ trách |
| :--- | :--- |
| `EXPO_PUBLIC_API_URL` | API Gateway chung (dùng mặc định nếu không tách URL) |
| `EXPO_PUBLIC_AUTH_SERVICE_URL` | Auth & Branch Service |
| `EXPO_PUBLIC_REPORT_SERVICE_URL` | Dashboard / Report Service |
| `EXPO_PUBLIC_ORDER_SERVICE_URL` | Order Service |
| `EXPO_PUBLIC_INVENTORY_SERVICE_URL` | Inventory / Product / Purchase / Transfer Service |
| `EXPO_PUBLIC_STAFF_SERVICE_URL` | Staff & Permission Service |

Quy ước URL: biến môi trường là **origin** (VD `https://api.cuahang.vn`), app tự nối path `/api/...`. Dấu `/` ở cuối được app cắt bỏ.

---

## 2. Quy chuẩn chung

### 2.1. Headers

* Mọi request gửi kèm:
  ```http
  Accept: application/json
  Authorization: Bearer <accessToken>
  ```
* `Content-Type: application/json` **chỉ gửi khi request có body** (POST/PATCH/PUT có payload). Request `GET` và `PATCH` không body (VD `receive`, `cancel`, `unlock`) **không** có header này — backend không được bắt buộc `Content-Type` ở các endpoint đó.
* Token sai/hết hạn → HTTP **`401 Unauthorized`**. App lập tức xoá phiên và chuyển về `/login`; body lỗi chỉ dùng để log, không hiển thị.

### 2.2. CORS (bắt buộc khi chạy Expo Web)

Backend phải trả các header sau cho origin của app (dev: `http://localhost:8081`):

```http
Access-Control-Allow-Origin: <origin của app>
Vary: Origin
Access-Control-Allow-Methods: GET, POST, PATCH, PUT, DELETE, OPTIONS
Access-Control-Allow-Headers: Accept, Content-Type, Authorization
Access-Control-Max-Age: 600
```

`OPTIONS` (preflight) trả **204** không body. Thiếu CORS thì bản web không gọi được API dù bản mobile vẫn chạy.

### 2.3. Định dạng JSON Envelope

App chấp nhận **cả hai** kiểu: envelope hoặc trả thẳng dữ liệu. Khuyến nghị dùng envelope để có `message` hiển thị Toast.

**Thành công (`2xx`):**
```json
{
  "success": true,
  "message": "Thông báo thành công (tuỳ chọn, app hiển thị lên Toast)",
  "data": {}
}
```

**Thất bại (`4xx` / `5xx`):**
```json
{
  "success": false,
  "error": {
    "code": "EMAIL_ALREADY_EXISTS",
    "message": "Email này đã được sử dụng cho nhân viên khác",
    "fields": {
      "email": "Email đã tồn tại"
    }
  }
}
```

Quy tắc app áp dụng (backend cần biết để không trả về kiểu dữ liệu gây lỗi im lặng):

1. HTTP `2xx` **nhưng** `success: false` → app coi là **lỗi nghiệp vụ**, hiển thị `error.message` (hoặc `message`), không dùng `data`.
2. HTTP `4xx/5xx` → hiển thị `error.message`, fallback `message`, fallback `"Yêu cầu thất bại (mã <status>)"`. `error.code` và `error.fields` được giữ lại trong `ApiError` để xử lý riêng.
3. Chỉ hiển thị **một** dòng `message` cho người dùng; đừng nhồi nhiều lỗi vào một chuỗi.
4. `data` phải đúng kiểu đã mô tả: **mảng là mảng**, không bọc thành `{ items: [...] }` (xem 4.3).
5. Body rỗng ở response `2xx` được chấp nhận (app trả `data = null`), nhưng với các endpoint có ghi `Response data`, backend **nên** trả object đầy đủ.

### 2.4. Thời gian chờ & độ trễ

* App timeout sau **15 giây** mỗi request (lỗi `TIMEOUT`, mã 408 phía client).
* Endpoint nào có thể chạy lâu (tổng hợp báo cáo, nhập hàng nhiều dòng) phải trả về dưới 15s; việc nặng nên đẩy sang job nền và trả kết quả tóm tắt.

### 2.5. Ngày giờ & tiền tệ

* **Ngày giờ:** ISO 8601 UTC, VD `"2026-12-01T08:30:00.000Z"`. Trường không có giá trị trả `null` (không trả chuỗi rỗng).
* **Tiền tệ:** số nguyên VNĐ (`number`), không format dấu chấm/phẩy (VD `12580000`).
* **Số lượng:** số nguyên ≥ 0. Backend làm tròn xuống nếu nhận số lẻ.

---

## 3. Phiên đăng nhập

App **không lưu token xuống thiết bị** (không AsyncStorage, không SecureStore). Token chỉ nằm trong RAM của tiến trình app.

Hệ quả backend phải thiết kế theo:

| Quy tắc | Chi tiết |
| :--- | :--- |
| Không có refresh token | App **không** gọi endpoint refresh. Không cần trả `refreshToken`; nếu có, app bỏ qua. |
| TTL access token | Khuyến nghị **12 giờ** (đủ một ca làm việc). Tối thiểu 8 giờ để không cắt ca giữa chừng. |
| Hết hạn / mở lại app | App khởi động lại là mất token → người dùng đăng nhập lại. Đây là hành vi mong đợi, **không** phải lỗi. |
| Đăng xuất | App chỉ xoá token trong RAM, **không** gọi API logout. Nếu cần thu hồi phía server, phải dựa vào TTL (hoặc bổ sung `POST /api/auth/logout` và chấp nhận app chưa gọi). |
| Khoá nhân viên | Khi `status = LOCKED`, backend phải từ chối cả request đang có token hợp lệ bằng `401` (hoặc `403`), không chỉ chặn lúc login. |
| Token chứa gì | Tối thiểu `sub` (user id), `role`, `branchId`. Backend **luôn** đọc quyền từ token/DB, không tin `branchId` client gửi. |
| Nhiều thiết bị | Cho phép; không cần vô hiệu token cũ khi đăng nhập thiết bị khác. |

---

## 4. Quy tắc phân quyền & nghiệp vụ cốt lõi

### 4.1. Phân quyền chi nhánh — **không có giá trị `ALL`**

App **không bao giờ** gửi `branchId=ALL`. Ở màn Đơn hàng, lựa chọn "Tất cả chi nhánh" được app lọc **phía client** trên dữ liệu đã tải; khi gọi API, app **bỏ trống** tham số `branchId`.

| Trường hợp | `branchId` gửi lên | Backend trả |
| :--- | :--- | :--- |
| `ADMIN`, xem toàn hệ thống | **không có** tham số | Dữ liệu **tất cả chi nhánh** |
| `ADMIN`, xem 1 chi nhánh | `"b1"` | Chỉ chi nhánh đó |
| `MANAGER` | **không có** hoặc `branchId` khác chi nhánh của mình | **Luôn** chỉ dữ liệu `user.branchId` (bỏ qua tham số, không trả 403) |

Quy ước chung cho mọi endpoint có `branchId`: **bỏ trống = tất cả** (chỉ với `ADMIN`), có giá trị = đúng chi nhánh đó. Nếu client gửi chuỗi `"ALL"` (dữ liệu cũ), backend coi như **bỏ trống**.

`MANAGER` gọi endpoint ghi (tạo phiếu, nhận hàng, sửa nhân viên…) trên chi nhánh khác → `403 FORBIDDEN`.

### 4.2. Quy tắc tính thu ngân đang trong ca

Một nhân viên là thu ngân (`isCashier === true`) được tính **đang trong ca (`isActiveInShift === true`)** khi:

```
isLoggedInPOS === true
AND lastActivePOSAt != null
AND (now - lastActivePOSAt) <= 30 phút
```

`isActiveInShift` do **server tính** và trả về trong mọi response `Staff` (app không tự tính khi có backend). `lastActivePOSAt` cập nhật mỗi lần POS có thao tác của nhân viên đó.

### 4.3. Đồng bộ giá bán

`PATCH /api/products/:sku/price` cập nhật giá cho **toàn bộ chi nhánh** (mọi dòng tồn kho cùng `sku`) và chỉ áp dụng cho đơn tạo **sau** thời điểm lưu. Đơn cũ giữ giá tại thời điểm bán.

### 4.4. Phiếu kho & công thức tồn kho (quan trọng)

#### Trạng thái

```
PENDING ──► RECEIVED
   │
   ├──────► SHORTAGE
   └──────► CANCELLED
```

* `PENDING`: vừa tạo, **chưa** động vào tồn kho.
* `RECEIVED`: nhận đủ.
* `SHORTAGE`: nhận thiếu, có danh sách thiếu theo từng mặt hàng.
* `CANCELLED`: huỷ, **không** động vào tồn kho.
* `RECEIVED | SHORTAGE | CANCELLED` là **trạng thái cuối**. Mọi thao tác tiếp theo trên phiếu đó trả `409 CONFLICT` (mã `TRANSFER_ALREADY_PROCESSED`). Không có chuyển ngược, không có sửa phiếu sau khi xử lý.

#### Công thức cộng/trừ tồn kho

Chỉ chạy khi phiếu chuyển từ `PENDING` sang `RECEIVED` hoặc `SHORTAGE`, trong **một transaction** với việc đổi trạng thái.

| Loại phiếu | Trạng thái mới | Chi nhánh nhận (`toBranchId`) | Chi nhánh gửi (`fromBranchId`) |
| :--- | :--- | :--- | :--- |
| `IMPORT` | `RECEIVED` | `+ quantity` (từng dòng) | — (không có nguồn) |
| `TRANSFER` | `RECEIVED` | `+ quantity` | `− quantity` |
| `TRANSFER` | `SHORTAGE` | `+ receivedQuantity` = `quantity − missingQuantity` | `− quantity` (**số trên phiếu**) |
| Bất kỳ | `PENDING` / `CANCELLED` | không đổi | không đổi |

Giải thích nghiệp vụ:

* Chi nhánh gửi **đã xuất kho đủ số trên phiếu**, nên trừ đúng `quantity`, **không** trừ `receivedQuantity`. Hàng thiếu là hao hụt vận chuyển, không tự quay lại kho nguồn.
* Chi nhánh nhận chỉ cộng **số thực nhận**.
* `receivedQuantity` có thể bằng **0** (mất toàn bộ lô) — vẫn là `SHORTAGE` hợp lệ, chỉ cần tổng thiếu > 0.
* Tồn kho **không bao giờ âm**: nếu trừ vượt tồn, đặt về `0` và ghi log cảnh báo. (Chặn từ gốc: khi tạo phiếu `TRANSFER` phải kiểm tra tồn nguồn ≥ `quantity`.)

#### Cộng vào chi nhánh nhận khi chưa có dòng tồn kho

Nếu `toBranchId` chưa có dòng tồn kho cho mặt hàng đó, backend **tự tạo (upsert theo `branchId` + `sku`)** với `currentStock = 0` rồi mới cộng. Không được bỏ qua dòng đó.

#### Chống xử lý trùng (idempotency)

* App đã chặn double-tap phía client, nhưng backend **vẫn phải** chặn: dùng `UPDATE ... WHERE id = ? AND status = 'PENDING'` (hoặc `SELECT ... FOR UPDATE`).
* Nếu không còn `PENDING` → `409` + `error.code = "TRANSFER_ALREADY_PROCESSED"`, `error.message = "Phiếu kho này đã được xử lý."`
* Không được cộng/trừ tồn kho hai lần cho cùng một phiếu trong mọi tình huống (retry mạng, hai thiết bị bấm cùng lúc).

#### Chuẩn hoá payload báo thiếu

App gửi **đầy đủ mọi dòng** của phiếu, kể cả dòng thiếu `0`:

```json
{
  "shortageItems": [
    { "itemId": "i1", "itemName": "Áo thun...", "unit": "cái",
      "expectedQuantity": 24, "missingQuantity": 2, "receivedQuantity": 22 },
    { "itemId": "i2", "itemName": "Quần short...", "unit": "cái",
      "expectedQuantity": 12, "missingQuantity": 1, "receivedQuantity": 11 }
  ],
  "shortageNote": "Thùng hàng bị rách"
}
```

Backend **bắt buộc kiểm tra lại**, không tin số client:

1. `itemId` phải thuộc `note.items`; dòng lạ → `400 VALIDATION_ERROR`.
2. `0 ≤ missingQuantity ≤ expectedQuantity` và `expectedQuantity` = `quantity` trên phiếu.
3. `receivedQuantity` **tự tính** = `expectedQuantity − missingQuantity` (bỏ qua số client gửi nếu lệch).
4. Thiếu dòng nào thì coi `missingQuantity = 0` cho dòng đó.
5. Tổng `missingQuantity` = 0 → `400 VALIDATION_ERROR`, `message = "Chưa nhập số lượng thiếu cho mặt hàng nào."`
6. Lưu **đủ mọi dòng** vào `shortageItems` của phiếu (cả dòng thiếu 0) để chi nhánh gửi đối chiếu.

---

## 5. Chi tiết các API theo từng Service

### Service 1: Auth & Branch Service

#### `POST /api/auth/login`

**Request Body:**
```json
{ "email": "admin@storeops.vn", "password": "123456" }
```

**Response `data`:**
```json
{
  "accessToken": "eyJhbGciOi...",
  "user": {
    "id": "u1",
    "name": "Quản lý Nguyễn",
    "email": "admin@storeops.vn",
    "role": "ADMIN",
    "branchId": "b1"
  },
  "branches": [
    {
      "id": "b1",
      "name": "Chi nhánh Quận 1",
      "address": "123 Nguyễn Huệ, P. Bến Nghé, Q.1, TP.HCM",
      "isMainBranch": true
    }
  ]
}
```

* `user.role`: `"ADMIN"` (chủ hệ thống) | `"MANAGER"` (Quản lý chi nhánh) | `"STAFF"` (nhân viên). Mọi nhân viên đều có tài khoản đăng nhập (mật khẩu mặc định `123456`).
* `user.branchId`: **bắt buộc** với `MANAGER` và `STAFF`; với `ADMIN` có thể `null` (app tự chọn chi nhánh đầu tiên trong `branches`).
* `branches`: **danh mục chi nhánh** — trả **tất cả** chi nhánh cho mọi vai trò, vì `MANAGER` vẫn cần chọn "chi nhánh nhận" khi tạo phiếu chuyển kho. Giới hạn dữ liệu vẫn áp dụng ở từng endpoint theo mục 4.1 (không giới hạn danh mục).
* Sai mật khẩu → `401`, `error.code = "INVALID_CREDENTIALS"`, message tiếng Việt hiển thị thẳng cho người dùng (VD "Email hoặc mật khẩu không đúng.").
* Tài khoản `LOCKED` → `403`, `error.code = "ACCOUNT_LOCKED"`.

#### `GET /api/auth/me`

**Response `data`:** object `User` như trên (dùng khi cần làm mới thông tin phiên).

#### `GET /api/branches`

**Response `data`:** `Branch[]`. System Admin sees all branches; a staff account sees only branches assigned to its profile.
```json
[{ "id": "b1", "name": "Chi nhánh Quận 1", "address": "...", "isMainBranch": true }]
```

---

### Service 2: Dashboard / Report Service

#### `GET /api/dashboard/overview`

**Query Params:**

| Tên | Kiểu | Bắt buộc | Ghi chú |
| :--- | :--- | :--- | :--- |
| `branchId` | string | Có | App **luôn** gửi id chi nhánh thật (không gửi `ALL`) |
| `period` | `TODAY` \| `THIS_WEEK` \| `THIS_MONTH` | Có | |

**Response `data`:**
```json
{
  "overview": {
    "todayRevenue": 12580000,
    "yesterdayRevenue": 10607000,
    "revenueChangePercent": 18.6,
    "todayOrderCount": 48,
    "activeStaffCount": 4,
    "lowStockItemCount": 5,
    "profitAmount": 320000,
    "profitIsEstimated": true
  },
  "orderCountDelta": 8
}
```

* Các trường doanh thu, đơn hàng, tồn kho và nhân viên được tổng hợp trực tiếp từ `orders`, `inventory`, `products` và `staff`, có lọc theo `branchId` và mốc thời gian.
* `revenueChangePercent`: làm tròn 1 chữ số thập phân; kỳ trước không có doanh thu → trả `100` nếu kỳ này có doanh thu, `0` nếu không.
* `activeStaffCount`: đếm theo quy tắc 4.2 và lọc theo chi nhánh.
* Lợi nhuận gộp được tính từ các dòng đơn hoàn tất: `thành tiền dòng đơn - (giá nhập gần nhất trước thời điểm bán × số lượng)`.
* Nếu chưa có giá nhập lịch sử phù hợp, dùng `products.cost_price` làm giá vốn dự phòng và `profitIsEstimated` trả `true`. `profitAmount` trả `null` nếu cả giá nhập lịch sử lẫn giá dự phòng đều thiếu.

#### `GET /api/dashboard/revenue-chart`

**Query Params:** `branchId` (bắt buộc), `days` (number, mặc định `7`)

**Response `data`:**
```json
[
  { "day": "06", "value": 8, "heightPercent": 55 },
  { "day": "12", "value": 14, "heightPercent": 88, "isActive": true }
]
```

* `value`: doanh thu hoàn tất theo **triệu VNĐ** (đã chia 1.000.000, có thể lẻ), tổng hợp từ `orders` theo từng ngày và chi nhánh.
* `heightPercent`: 0–100, tính theo ngày có doanh thu cao nhất trong kết quả; `isActive` đánh dấu cột hôm nay (tuỳ chọn).

---

### Service 3: Order Service

#### `GET /api/orders`

**Query Params (tuỳ chọn):** `branchId`, `period` (`TODAY` | `THIS_WEEK` | `THIS_MONTH`), `status` (`COMPLETED` | `PENDING` | `CANCELLED`), `cashierId`, `page`, `limit`

* `branchId` **bỏ trống = tất cả chi nhánh** (chỉ `ADMIN`). App không gửi `ALL`.
* `status` bỏ trống = mọi trạng thái (app lọc "Tất cả" phía client, không gửi `ALL`).

**Response `data`:** **mảng** `Order[]` — không bọc object.

```json
[
  {
    "id": "o1",
    "code": "HD-20261128-001",
    "branchId": "b1",
    "cashierId": "st1",
    "cashierName": "Nguyễn Minh Anh",
    "customerName": "Khách lẻ",
    "customerPhone": "0903 111 222",
    "createdAt": "2026-11-28T03:42:00.000Z",
    "status": "COMPLETED",
    "totalAmount": 450000,
    "cancelReason": null,
    "items": [
      {
        "id": "p1",
        "name": "Áo thun thể thao nam Pro",
        "quantity": 1,
        "price": 300000,
        "total": 300000
      }
    ]
  }
]
```

* `items` **luôn là mảng** (đơn không có hàng trả `[]`, không trả `null`).
* Nếu backend phân trang, vẫn trả `data` là mảng của trang hiện tại; tổng số đặt trong `meta` của envelope (`meta` hiện app chưa dùng, không bắt buộc).
* `totalAmount` = tổng `items[].total` sau giảm giá (nếu có) — đơn vị VNĐ.

#### `GET /api/orders/:id`

**Response `data`:** object `Order`. Không tồn tại → `404 NOT_FOUND`.

#### `PATCH /api/orders/:id/cancel`

**Request Body:**
```json
{ "cancelReason": "Khách đổi ý, không lấy hàng" }
```

**Nghiệp vụ:**

* Cho phép huỷ khi `status = "COMPLETED"` **hoặc** `"PENDING"` (app hiển thị nút Huỷ cho mọi đơn chưa `CANCELLED`).
* Đơn `COMPLETED` khi huỷ phải **hoàn lại tồn kho** cho `branchId` của đơn (cộng lại `items[].quantity` theo `sku`), trong cùng transaction.
* Đơn đã `CANCELLED` → `409`, `error.code = "ORDER_ALREADY_CANCELLED"`.
* `cancelReason` rỗng → `400 VALIDATION_ERROR` (app luôn gửi lý do, nhưng chặn cho chắc).

**Response `data`:** object `Order` đã cập nhật (`status: "CANCELLED"`, `cancelReason`).

---

### Service 4: Inventory, Product, Purchase & Transfer Service

#### `GET /api/inventory`

**Query Params:** `branchId` (bỏ trống = tất cả chi nhánh, chỉ `ADMIN`)

**Response `data`:** mảng `InventoryItem[]`

```json
[
  {
    "id": "i1",
    "branchId": "b1",
    "sku": "SP-001",
    "name": "Áo thun thể thao nam Pro",
    "currentStock": 12,
    "minThreshold": 10,
    "unit": "cái",
    "price": 300000,
    "category": "Trang phục",
    "lastImportPrice": 150000,
    "barcode": "8936001234567",
    "isLowStock": false
  }
]
```

* `id`: **id của dòng tồn kho** (không phải id sản phẩm). Cùng một `sku` ở 3 chi nhánh là **3 `id` khác nhau**. Đây chính là giá trị app gửi làm `itemId` trong phiếu kho.
* `isLowStock` do server tính: `currentStock <= minThreshold`.
* `lastImportPrice` (nếu đã có phiếu nhập lưu giá) là giá nhập gần nhất tại chi nhánh.
* **Không cần** trả `imageUrl`: app map ảnh theo `sku` bằng bộ ảnh local (`src/constants/productImages.ts`). Trả thêm cũng không ảnh hưởng.
* `minThreshold` mặc định `10` khi tạo sản phẩm mới nếu không có cấu hình riêng.

#### `PATCH /api/products/:sku/price`

**Request Body:**
```json
{ "price": 320000 }
```

**Nghiệp vụ:** cập nhật `price` cho **mọi dòng tồn kho** cùng `sku` (toàn bộ chi nhánh). `price < 0` → `400`. SKU không tồn tại → `404`.

**Response:** envelope có `message` (app hiển thị Toast), `data` không bắt buộc.

#### `POST /api/purchase-receipts`

Phiếu nhập hàng từ nhà cung cấp. **Đây là nguồn tạo phiếu `IMPORT` trong màn "Phiếu kho"** — backend phải sinh một `StockTransferNote` để app hiển thị cùng các phiếu chuyển kho.

**Request Body:**
```json
{
  "code": "PN-0126",
  "branchId": "b1",
  "receiverName": "Quản lý Nguyễn · Quản lý",
  "note": "Hàng giao sáng thứ Sáu",
  "newProducts": [
    {
      "sku": "SP-011",
      "name": "Dây kháng lực",
      "category": "Dụng cụ tập",
      "unit": "bộ",
      "price": 250000,
      "barcode": "8936001239999"
    }
  ],
  "lines": [
    {
      "sku": "SP-011",
      "branchId": "b1",
      "quantity": 10,
      "importPrice": 150000,
      "supplier": "Nhà phân phối FitPro"
    }
  ]
}
```

**Nghiệp vụ (một transaction):**

1. **Sản phẩm mới:** với mỗi `newProducts`, tạo sản phẩm và tạo dòng tồn kho `currentStock = 0` cho **mọi chi nhánh** (để chuyển kho về sau không lỗi thiếu dòng).
2. **Cộng tồn kho:** cộng `quantity` vào dòng tồn kho (`branchId` + `sku`) của chi nhánh nhận; chưa có dòng thì tạo với `currentStock = 0` rồi cộng.
3. **Sinh phiếu kho `IMPORT`** tương ứng, **trạng thái `RECEIVED`** (hàng đã về kho ngay, không qua bước chờ nhận):

   | Trường | Giá trị |
   | :--- | :--- |
   | `code` | chính `code` của phiếu nhập (VD `PN-0126`) |
   | `type` | `"IMPORT"` |
   | `status` | `"RECEIVED"` |
   | `fromBranchId` | `null` |
   | `toBranchId` | `branchId` |
   | `createdByName` | `receiverName` |
   | `handledByName` | `receiverName` |
   | `receiverName` | `receiverName` |
   | `note` | `note` |
   | `items` | một dòng cho mỗi `lines`: `{ "itemId": <id dòng tồn kho đích>, "itemName": <tên sản phẩm>, "quantity": <quantity>, "unit": <unit>, "importPrice": <giá nhập mỗi đơn vị> }` |
   | `shortageItems` | `[]` |
   | `shortageNote` / `shortageReportedAt` | `null` |

4. **Không** cộng tồn kho lần thứ hai khi phiếu `IMPORT` ở trạng thái `RECEIVED` (công thức 4.4 chỉ chạy khi chuyển từ `PENDING`).

**Ràng buộc:**

* `code` **duy nhất toàn hệ thống**. Trùng → `409`, `error.code = "CODE_ALREADY_EXISTS"`, message "Mã phiếu này đã tồn tại." (App sinh mã dạng `PN-xxxx` phía client, có thể trùng khi nhiều máy nhập cùng lúc — nên chấp nhận retry với mã mới.)
* `lines` rỗng → `400 VALIDATION_ERROR`. `quantity <= 0` → `400`.
* `importPrice` là giá nhập thực tế theo đơn vị sản phẩm, bắt buộc lớn hơn `0`; backend lưu giá này cùng dòng phiếu để báo cáo lợi nhuận.
* `newProducts[].sku` đã tồn tại → `409` `SKU_ALREADY_EXISTS`, hoặc backend tự dùng sản phẩm cũ và chỉ cộng tồn (chọn một hành vi và ghi rõ trong tài liệu nội bộ; app hiện chặn trùng SKU phía client).
* Mọi `lines[].branchId` phải trùng `branchId` của phiếu; nếu khác → `400`.
* Phiếu nhập **phải xuất hiện** trong `GET /api/stock-transfers?branchId=...` ngay sau khi tạo.

**Response `data` (khuyến nghị):**
```json
{
  "receiptId": "pr1",
  "code": "PN-0126",
  "note": { "id": "t9", "code": "PN-0126", "type": "IMPORT", "status": "RECEIVED", "...": "..." }
}
```
App hiện chỉ dùng `message`; trả thêm `note` để màn Phiếu kho mở đúng phiếu vừa tạo.

#### `GET /api/stock-transfers`

**Query Params:**

| Tên | Ghi chú |
| :--- | :--- |
| `branchId` | Bỏ trống = tất cả (chỉ `ADMIN`). Có giá trị = phiếu có `toBranchId === branchId` **hoặc** `fromBranchId === branchId` |
| `type` | Tuỳ chọn: `IMPORT` \| `TRANSFER` |
| `status` | Tuỳ chọn: `PENDING` \| `RECEIVED` \| `SHORTAGE` \| `CANCELLED` |

**Response `data`:** mảng `StockTransferNote[]`, sắp xếp `createdAt` giảm dần.

```json
[
  {
    "id": "t1",
    "code": "PCK-102",
    "type": "TRANSFER",
    "status": "PENDING",
    "fromBranchId": "b2",
    "toBranchId": "b1",
    "createdAt": "2026-11-28T02:30:00.000Z",
    "createdByName": "Phạm Gia Hân",
    "handlerName": "Trần Hoàng Nam",
    "receiverName": "Nguyễn Minh Anh",
    "handledByName": null,
    "note": "Bổ sung hàng trước cuối tuần",
    "items": [
      {
        "itemId": "i1",
        "itemName": "Áo thun thể thao nam Pro",
        "quantity": 10,
        "unit": "cái"
      }
    ],
    "shortageItems": [],
    "shortageNote": null,
    "shortageReportedAt": null
  }
]
```

Bảng trường:

| Trường | Kiểu | Ghi chú |
| :--- | :--- | :--- |
| `id` | string | |
| `code` | string | `PNK-xxx` (nhập), `PCK-xxx` (chuyển), `PN-xxxx` (nhập từ NCC) |
| `type` | `IMPORT` \| `TRANSFER` | |
| `status` | `PENDING` \| `RECEIVED` \| `SHORTAGE` \| `CANCELLED` | Xem 4.4 |
| `fromBranchId` | string \| null | `null` với `IMPORT` |
| `toBranchId` | string | |
| `createdAt` | ISO string | |
| `createdByName` | string | |
| `handlerName` | string \| null | Người chuyển hàng |
| `receiverName` | string \| null | Người nhận tại chi nhánh đích |
| `handledByName` | string \| null | Người bấm nhận / báo thiếu / huỷ |
| `items[].itemId` | string | **id dòng tồn kho** (`InventoryItem.id`), không phải id sản phẩm |
| `items[].quantity` | number | Số trên phiếu, > 0 |
| `shortageItems` | array | `[]` nếu không thiếu; đủ mọi dòng khi `SHORTAGE` |
| `shortageNote` | string \| null | |
| `shortageReportedAt` | ISO string \| null | |

> App hiển thị tên chi nhánh từ danh sách `branches` đã tải, không cần backend trả `fromBranchName`/`toBranchName`. Nếu có, app bỏ qua.

#### `POST /api/stock-transfers`

Tạo phiếu chuyển kho giữa hai chi nhánh.

**Request Body** (app gửi nguyên object phiếu, không có `id`/`createdAt`):
```json
{
  "code": "PCK-103",
  "type": "TRANSFER",
  "status": "PENDING",
  "fromBranchId": "b1",
  "toBranchId": "b2",
  "createdByName": "Quản lý Nguyễn",
  "handlerName": "Nguyễn Minh Anh",
  "receiverName": "Trần Hoàng Nam",
  "items": [
    { "itemId": "i1", "itemName": "Áo thun thể thao nam Pro", "quantity": 5, "unit": "cái" }
  ],
  "note": "Bổ sung hàng trước cuối tuần"
}
```

**Ràng buộc:**

* **Luôn tạo với `status = "PENDING"`.** Backend **bỏ qua** `status` client gửi (kể cả `RECEIVED`) — không cho tạo phiếu đã xử lý.
* `type` chỉ nhận `TRANSFER` ở endpoint này (`IMPORT` do `purchase-receipts` sinh ra).
* `fromBranchId` và `toBranchId` bắt buộc, **khác nhau**; cả hai phải tồn tại → nếu không `400`.
* `items` không rỗng; mỗi `itemId` phải là dòng tồn kho **thuộc `fromBranchId`** → nếu không `400 INVALID_ITEM`.
* `quantity > 0` và `<= currentStock` của dòng nguồn → nếu vượt `400 INSUFFICIENT_STOCK` (`fields` chỉ rõ `itemId`).
* `code` duy nhất → trùng `409 CODE_ALREADY_EXISTS`.
* **Không** đụng tồn kho ở bước này (kể cả "giữ hàng"). Tồn kho chỉ đổi khi `RECEIVED`/`SHORTAGE`.
* `MANAGER` chỉ được tạo phiếu có `fromBranchId` = chi nhánh của mình.

**Response `data`:** object `StockTransferNote` đầy đủ do server lưu (`id`, `createdAt`, `status: "PENDING"`).

#### `PATCH /api/stock-transfers/:id/receive`

Không body.

**Nghiệp vụ:** `PENDING → RECEIVED`; ghi `handledByName` (lấy từ user trong token, **không** nhận từ body); áp dụng công thức 4.4 (cộng `toBranchId` đủ `quantity`, trừ `fromBranchId` đủ `quantity` nếu `TRANSFER`).

* Phiếu không tồn tại → `404`.
* Không còn `PENDING` → `409 TRANSFER_ALREADY_PROCESSED`.
* `MANAGER` không thuộc `toBranchId` → `403` (chỉ chi nhánh nhận được xác nhận).

**Response `data`:** `StockTransferNote` đã cập nhật.

#### `PATCH /api/stock-transfers/:id/report-shortage`

**Request Body:** xem 4.4 (chuẩn hoá payload báo thiếu).

**Nghiệp vụ:** `PENDING → SHORTAGE`; lưu `shortageItems` (đã chuẩn hoá), `shortageNote` (trim, tối đa 500 ký tự), `shortageReportedAt = now`, `handledByName` từ token; cộng `toBranchId` theo `receivedQuantity`, trừ `fromBranchId` đủ `quantity`.

* Không còn `PENDING` → `409 TRANSFER_ALREADY_PROCESSED`.
* Tổng thiếu = 0 → `400 VALIDATION_ERROR`.
* `missingQuantity` âm hoặc > `expectedQuantity` → `400` (app đã kẹp, backend vẫn phải chặn).

**Response `data`:** `StockTransferNote` đã cập nhật.

#### `PATCH /api/stock-transfers/:id/cancel`

Không body.

**Nghiệp vụ:** `PENDING → CANCELLED`, ghi `handledByName`. **Không** đổi tồn kho (vì chưa cộng/trừ gì ở `PENDING`).

* Không còn `PENDING` → `409 TRANSFER_ALREADY_PROCESSED` (phiếu đã nhận/đã báo thiếu không được huỷ).
* `MANAGER` chỉ huỷ phiếu thuộc chi nhánh mình.

**Response `data`:** `StockTransferNote` đã cập nhật.

---

### Service 5: Staff & Permission Service

#### `GET /api/staff`

**Query Params:** `branchId` (bỏ trống = chi nhánh chính với tài khoản nhân viên, tất cả chỉ `ADMIN`; nhân viên nhiều chi nhánh được chọn trong các chi nhánh đã phân công)

**Response `data`:** mảng `Staff[]`

```json
[
  {
    "id": "st1",
    "branchId": "b1",
    "branchIds": ["b1", "b2"],
    "code": "NV001",
    "name": "Nguyễn Minh Anh",
    "phone": "090 123 4567",
    "email": "minhanh@cuahang.vn",
    "role": "Quản lý",
    "status": "ACTIVE",
    "isCashier": true,
    "isLoggedInPOS": true,
    "lastActivePOSAt": "2026-12-01T08:00:00.000Z",
    "isActiveInShift": true,
    "joinedAt": "2026-01-17T02:00:00.000Z",
    "lastLoginAt": "2026-12-01T08:00:00.000Z",
    "lockReason": null,
    "permissions": {
      "orders": true,
      "products": true,
      "pricing": true,
      "import": true,
      "inventory": true,
      "revenue": true,
      "staff": true
    }
  }
]
```

* **Không trả `citizenId`** (CCCD) trong bất kỳ response danh sách hay chi tiết nào — chỉ nhận lúc tạo và lưu server-side.
* `isActiveInShift` server tính theo 4.2; `lastActivePOSAt`, `lastLoginAt`, `joinedAt`, `lockReason` trả `null` khi chưa có.
* `permissions` luôn đủ **7 khoá**: `orders`, `products`, `pricing`, `import`, `inventory`, `revenue`, `staff`. Thiếu khoá → app hiểu là `false`.

#### `POST /api/staff`

**Request Body:**
```json
{
  "branchId": "b1",
  "branchIds": ["b1", "b2"],
  "name": "Võ Thanh Hà",
  "phone": "090 123 4567",
  "citizenId": "079200012345",
  "email": "thanhha@cuahang.vn",
  "password": "******",
  "role": "Bán hàng",
  "isCashier": true,
  "permissions": {
    "orders": true,
    "products": true,
    "pricing": false,
    "import": false,
    "inventory": true,
    "revenue": true,
    "staff": false
  }
}
```

* `branchId` là chi nhánh chính; `branchIds` là danh sách chi nhánh làm việc, phải bao gồm chi nhánh chính. Chỉ Admin được gán nhiều chi nhánh.
* `password` **tuỳ chọn** (app cho phép bỏ trống): nếu trống, server sinh mật khẩu tạm và gửi email kích hoạt; **không** lưu mật khẩu rỗng.
* `citizenId` tuỳ chọn, chỉ dùng để lưu/đối soát, không trả lại.
* `email` duy nhất toàn hệ thống → trùng `409 EMAIL_ALREADY_EXISTS` + `fields.email`.
* `branchId` phải tồn tại → `400`.
* `role` là chuỗi hiển thị tự do (`"Quản lý"`, `"Bán hàng"`, `"Kho hàng"`).

**Response `data`:** object `Staff` mới tạo, **bắt buộc có** `id`, `code`, `joinedAt`, `status`, `isCashier`, `isLoggedInPOS`, `isActiveInShift`, `permissions` — app dùng ngay để render dòng mới mà không gọi lại danh sách.

#### `PATCH /api/staff/:id`

**Request Body:** `{ "phone"?: string, "email"?: string, "name"?: string, "branchId"?: string }`

**Response `data`:** object `Staff` đã cập nhật (app dùng để thay dòng trong danh sách). Email trùng → `409 EMAIL_ALREADY_EXISTS`.

#### `PATCH /api/staff/:id/permissions`

**Request Body:** `{ "role": string, "permissions": StaffPermissions }`

**Response `data`:** object `Staff` đã cập nhật.

#### `PATCH /api/staff/:id/lock`

**Request Body:** `{ "lockReason"?: string }`

**Nghiệp vụ:** `status = "LOCKED"`, lưu `lockReason`, thu hồi phiên POS (`isLoggedInPOS = false`, `isActiveInShift = false`). Token đang có của nhân viên đó phải bị từ chối ở request kế tiếp (`401`).

#### `PATCH /api/staff/:id/unlock`

Không body. **Nghiệp vụ:** `status = "ACTIVE"`, xoá `lockReason`.

#### `POST /api/staff/:id/reset-password`

Không body. **Nghiệp vụ:** gửi email đặt lại mật khẩu. **Response:** `message` để hiển thị Toast.

#### `DELETE /api/staff/:id`

**Nghiệp vụ:** soft-delete (đặt `status = "DELETED"`/`deletedAt`) để không mất `cashierName` trên đơn cũ; **không** xoá cứng bản ghi đơn hàng. Nhân viên đã xoá không xuất hiện trong `GET /api/staff`.

---

## 6. Bảng mã lỗi & HTTP status

| HTTP | `error.code` | Khi nào |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Thiếu/sai trường, số lượng âm, tổng thiếu = 0, `lines` rỗng |
| `400` | `INVALID_ITEM` | `itemId` không thuộc phiếu / không thuộc chi nhánh nguồn |
| `400` | `INSUFFICIENT_STOCK` | Chuyển kho vượt tồn nguồn |
| `401` | `UNAUTHORIZED` | Thiếu/sai/hết hạn token — app tự đăng xuất |
| `401` | `INVALID_CREDENTIALS` | Sai email/mật khẩu ở `/login` |
| `403` | `FORBIDDEN` | `MANAGER` thao tác ngoài chi nhánh mình |
| `403` | `ACCOUNT_LOCKED` | Tài khoản bị khoá |
| `404` | `NOT_FOUND` | Không tìm thấy đơn/phiếu/nhân viên/SKU |
| `409` | `TRANSFER_ALREADY_PROCESSED` | Phiếu không còn `PENDING` |
| `409` | `CODE_ALREADY_EXISTS` | Trùng `code` phiếu nhập/chuyển |
| `409` | `ORDER_ALREADY_CANCELLED` | Huỷ đơn đã huỷ |
| `409` | `EMAIL_ALREADY_EXISTS` | Trùng email nhân viên |
| `409` | `SKU_ALREADY_EXISTS` | Trùng SKU sản phẩm mới |
| `500` | `INTERNAL_ERROR` | Lỗi không lường trước (không trả stack trace) |

`error.message` phải là **tiếng Việt, câu hoàn chỉnh**, vì app hiển thị thẳng cho người dùng cuối.

---

## 7. Checklist nghiệm thu (backend tự kiểm trước khi bàn giao)

- [ ] `GET` request **không** bị từ chối vì thiếu `Content-Type`.
- [ ] Preflight `OPTIONS` trả 204 và CORS đúng origin → bản Expo Web gọi được.
- [ ] `branchId` bỏ trống trả toàn hệ thống cho `ADMIN`; `MANAGER` luôn bị giới hạn chi nhánh mình.
- [ ] Không endpoint nào yêu cầu giá trị `ALL`.
- [ ] `GET /api/orders`, `/api/inventory`, `/api/stock-transfers`, `/api/staff`, `/api/branches` trả **mảng** trong `data`.
- [ ] Tạo phiếu chuyển → tồn kho **không đổi**; nhận hàng → đích `+quantity`, nguồn `−quantity`.
- [ ] Báo thiếu 2/24 → đích `+22`, nguồn `−24`; gọi lại `receive`/`report-shortage` → `409`, tồn kho **không** đổi lần hai.
- [ ] Nhận hàng ở chi nhánh chưa có dòng tồn kho → dòng mới được tạo với tồn = số nhận.
- [ ] Nhập hàng từ NCC → có phiếu `IMPORT`/`RECEIVED` xuất hiện trong `GET /api/stock-transfers`, và tồn kho chỉ cộng **một lần**.
- [ ] `POST /api/stock-transfers` với `status: "RECEIVED"` vẫn lưu thành `PENDING`.
- [ ] Mọi response `Staff` có `id`, `code`, `joinedAt`, `permissions`, `status`, `isActiveInShift`; không lộ `citizenId`.
- [ ] Response lỗi có `error.message` tiếng Việt, không trả HTML/stack trace.
- [ ] Mọi endpoint trả dưới 15s.

---

## 8. Ghi chú thay đổi so với bản trước

Bản này sửa các điểm dễ gây lệch khi tích hợp:

1. **Trạng thái phiếu:** nêu rõ chỉ `PENDING` mới xử lý được, trạng thái cuối, `409 TRANSFER_ALREADY_PROCESSED`, chống cộng tồn hai lần.
2. **Công thức tồn kho:** bảng rõ đích/nguồn cho `IMPORT`/`TRANSFER`, `RECEIVED`/`SHORTAGE`/`CANCELLED`; nguồn trừ theo **số trên phiếu**, đích cộng theo **số thực nhận**, upsert dòng tồn kho đích.
3. **Bỏ `ALL`:** app không gửi `branchId=ALL`; bỏ trống = tất cả (chỉ `ADMIN`), gửi `"ALL"` được coi như bỏ trống.
4. **Phiên đăng nhập:** token chỉ trong RAM, không refresh, TTL khuyến nghị 12h, khoá nhân viên phải chặn cả token đang hiệu lực.
5. **Phiếu nhập trong Phiếu kho:** `POST /api/purchase-receipts` phải sinh `StockTransferNote` `type=IMPORT`, `status=RECEIVED`, `itemId` là id dòng tồn kho, không cộng tồn lần hai.
6. **`POST /api/stock-transfers`:** luôn ép `PENDING`, validate nguồn/đích, `itemId` thuộc chi nhánh nguồn, chặn vượt tồn, trùng `code`.
7. **Huỷ đơn:** cho phép huỷ cả đơn `COMPLETED` và phải hoàn tồn kho.
8. **Nhân viên:** `password` tuỳ chọn, không trả `citizenId`, response phải đủ trường app cần.
9. **Chuẩn chung:** `Content-Type` chỉ khi có body, bắt buộc CORS, timeout 15s, `success:false` trên `2xx` là lỗi, `data` mảng không bọc object, không cần `imageUrl` (ảnh map theo `sku`).
10. **Thêm bảng mã lỗi** và **checklist nghiệm thu** để backend tự kiểm.

## 9. Thông báo trong ứng dụng

Các endpoint yêu cầu đăng nhập; dữ liệu luôn được giới hạn theo `auth.id`, vì vậy tài khoản chỉ đọc và cập nhật thông báo của chính mình.

| Method | Path | Mô tả |
|---|---|---|
| GET | `/api/notifications?limit=50` | Trả danh sách mới nhất và số chưa đọc; `limit` từ 1 đến 100. |
| PATCH | `/api/notifications/:id/read` | Đánh dấu một thông báo đã đọc; gọi lặp lại vẫn thành công nếu thông báo thuộc tài khoản. |
| PATCH | `/api/notifications/read-all` | Đánh dấu tất cả thông báo của tài khoản đã đọc. |

Response `GET` có dạng `{ "data": { "items": [], "unreadCount": 0 } }`. Mỗi item có `id`, `type`, `title`, `message`, `isRead`, `createdAt` và các trường điều hướng tùy chọn `targetPath`, `entityType`, `entityId`. Bảng lưu trữ và API đã có; các luồng nghiệp vụ hiện chưa tự phát sinh thông báo.
