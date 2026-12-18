# theMovies — Web đặt vé xem phim

> Tài liệu mô tả hệ thống & thiết kế cơ sở dữ liệu — dùng cho môn **Cơ sở dữ liệu**.

---

## 1. Giới thiệu đề tài

**theMovies** là website đặt vé xem phim trực tuyến, mô phỏng quy trình nghiệp vụ thật của một chuỗi rạp chiếu phim:

- Khách duyệt phim → chọn rạp/suất chiếu → chọn ghế trên sơ đồ phòng → thanh toán chuyển khoản QR (SePay/VietQR) → hệ thống tự xác nhận tiền vào qua webhook ngân hàng → gửi e-ticket kèm QR check-in qua email.
- Nhân viên rạp soát vé tại cửa bằng mã vé.
- Quản trị viên quản lý rạp, phòng chiếu, phim, suất chiếu, đơn đặt vé, chính sách hoàn vé và cấu hình thanh toán.

## 2. Kiến trúc hệ thống

```
┌─────────────────────┐     HTTPS/JSON      ┌──────────────────────┐     SQL      ┌──────────────┐
│  React 18 + Vite    │ ──────────────────▶ │  Express 5 (REST)    │ ───────────▶ │  PostgreSQL  │
│  Tailwind, Zustand  │                     │  Prisma ORM, JWT     │   (Prisma)   │              │
└─────────────────────┘                     └─────────┬────────────┘              └──────────────┘
                                                      │
                                ┌─────────────────────┼──────────────────────────┐
                                ▼                     ▼                          ▼
                        ┌───────────────┐    ┌─────────────────┐        ┌───────────────┐
                        │ SMTP (Lark)   │    │ SePay webhook    │        │ TMDB + VietQR │
                        │ gửi e-ticket  │    │ xác nhận CK vào  │        │ ảnh phim/QR   │
                        └───────────────┘    └─────────────────┘        └───────────────┘
```

| Tầng | Công nghệ |
|---|---|
| Frontend | React 18, TypeScript, Vite, TailwindCSS, Zustand, three.js (sơ đồ ghế 3D) |
| Backend | Node.js, Express 5, TypeScript, Zod (validate), JWT + bcrypt (auth) |
| ORM / DB | Prisma 6 + PostgreSQL |
| Tích hợp | SePay (webhook chuyển khoản), VietQR (ảnh QR), SMTP Lark (email), TMDB (metadata phim) |

### Cấu trúc thư mục

```
movie/
├── src/                        # Frontend React
│   ├── network/api.ts          # HTTP client + JWT header
│   ├── store/                  # Zustand stores (auth, cinema, booking, payment)
│   ├── pages/
│   │   ├── Showtimes/          # Chọn rạp + ngày + giờ
│   │   ├── Booking/            # Chọn ghế → Checkout → QR SePay
│   │   ├── Account/            # Vé của tôi, chi tiết vé, hoàn vé
│   │   └── Admin/              # Dashboard, soát vé, CRUD, cài đặt
│   └── utils/                  # seatLayout, giá vé, helpers
│
├── server/                     # Backend Express
│   ├── prisma/schema.prisma    # ★ Định nghĩa CSDL (mục 3)
│   ├── prisma/seed.ts          # Dữ liệu mẫu
│   └── src/
│       ├── index.ts            # App entry + CORS
│       ├── env.ts              # Đọc biến môi trường
│       ├── middleware/auth.ts  # JWT verify + requireAdmin
│       ├── lib/mailer.ts       # Nodemailer — e-ticket / hoàn vé / chào mừng
│       ├── lib/expirePending.ts # Job 60s: hủy đơn SePay quá hạn thanh toán, nhả ghế
│       └── routes/             # auth, cinemas, movies, showtimes, bookings, payments
│
└── e2e-full.cjs                # Test end-to-end (Playwright) 20 kịch bản
```

---

## 3. Thiết kế cơ sở dữ liệu

### 3.1 Sơ đồ quan hệ (ER)

```mermaid
erDiagram
    User ||--o{ Booking : "đặt"
    Cinema ||--o{ Room : "có"
    Room ||--o{ Showtime : "mở"
    Movie ||--o{ Showtime : "chiếu tại"
    Showtime ||--o{ Booking : "được đặt trong"
    Showtime ||--o{ BookingSeat : "ghế bán của suất"
    Booking ||--o{ BookingSeat : "gồm"
    Booking ||--o| Payment : "có"

    User {
        string id PK
        string name
        string email UK
        string password "bcrypt"
        enum role "USER|ADMIN"
        datetime createdAt
    }
    Cinema {
        string id PK
        string name
        string address
    }
    Room {
        string id PK
        string cinemaId FK
        string name
        string format "2D|3D|IMAX"
        int seats "sức chứa"
        json layout "sơ đồ ghế"
        json prices "giá 3 hạng"
        string status "active|maintenance"
    }
    Movie {
        string id PK "tmdb-xxx"
        string title
        string genre
        int duration
        int year
        float rating
        string status
        string poster
    }
    Showtime {
        string id PK
        string roomId FK
        string movieId FK
        date date
        string time "HH:mm"
        string status "Đang bán|Gần đầy|Hết vé"
    }
    Booking {
        string id PK "BK-XXXX"
        string userId FK "nullable"
        string showtimeId FK
        string customerName
        string customerEmail
        string customerPhone
        string paymentMethod "card|momo|cash|sepay"
        int total
        string status
        datetime checkedInAt
        datetime createdAt
    }
    BookingSeat {
        string id PK
        string bookingId FK
        string showtimeId FK "denormalize để chống trùng ghế"
        string seatId "vd A1"
        string tier "standard|vip|couple"
        int price
        boolean released "true khi đơn hủy/hoàn"
    }
    Payment {
        string id PK
        string bookingId FK UK
        int amount
        string method
        string transactionRef
        json rawPayload "log SePay"
    }
    SepayConfig {
        int id PK "singleton id=1"
        string bankBin
        string accountNo
        string accountName
        boolean enabled
    }
    RefundPolicy {
        int id PK "singleton id=1"
        boolean enabled
        int cutoffHours
        int feePercent
    }
```

### 3.2 Chi tiết các bảng

#### `User` — tài khoản hệ thống

| Cột | Kiểu | Ràng buộc | Ý nghĩa |
|---|---|---|---|
| `id` | cuid | **PK** | Khóa chính |
| `email` | string | **UNIQUE**, NOT NULL | Định danh đăng nhập |
| `password` | string | NOT NULL | Hash bcrypt — không lưu plaintext |
| `role` | enum | `USER`/`ADMIN` | Phân quyền API |
| `name`, `createdAt` | | | Hồ sơ |

#### `Cinema` — rạp chiếu phim

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `id`, `name`, `address` | | Một rạp có nhiều phòng (`1-n` với `Room`) |

#### `Room` — phòng chiếu

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| `cinemaId` | string | **FK → Cinema**, `ON DELETE CASCADE` |
| `format` | string | `'2D' \| '3D' \| 'IMAX'` — quyết định phụ thu giá |
| `seats` | int | Sức chứa — dùng sinh layout mặc định |
| `layout` | **JSONB**, nullable | Sơ đồ ghế `{rows, cols, seats[][]}` — mỗi ô là `'standard'/'vip'/'couple'/'empty'`. Null → app sinh layout mặc định từ `seats` |
| `prices` | **JSONB**, nullable | `{standard, vip, couple}` override giá mặc định |
| `status` | string | `'active' \| 'maintenance'` — bảo trì thì khóa bán |

> **Quyết định thiết kế:** `layout`/`prices` dùng JSONB vì sơ đồ ghế là cấu trúc lưới bất đối xứng (lối đi, ghế đôi, ô trống) — mô hình quan hệ thuần sẽ phải tách thêm bảng `Seat` với hàng trăm dòng/phòng, truy vấn nặng mà không lợi gì (ghế không cần query độc lập). Tính toàn vẹn vẫn được đảm bảo ở tầng ứng dụng: server validate `seatId + tier` khớp layout trước khi ghi `BookingSeat`.

#### `Movie` — phim

Dữ liệu seed đồng bộ từ **TMDB API** (poster, rating, thể loại tiếng Việt). `id` dạng `tmdb-<tmdbId>`.

#### `Showtime` — suất chiếu

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `roomId`, `movieId` | string | **FK → Room / Movie** |
| `date` | date | `@db.Date` — ngày chiếu |
| `time` | string | `"HH:mm"` — giữ string vì giờ chiếu là nhãn lịch, không phải timestamp |
| `status` | string | `'Đang bán' \| 'Gần đầy' \| 'Hết vé'` |
| | | **UNIQUE(roomId, movieId, date, time)** — chặn trùng suất |
| | | **INDEX(date)** — query "suất theo ngày" là truy vấn chính |

#### `Booking` — đơn đặt vé

| Cột | Kiểu | Ràng buộc / ghi chú |
|---|---|---|
| `id` | string | **PK** — mã vé `BK-XXXXXXXX` (sinh ứng dụng, in trên QR check-in) |
| `userId` | string | **FK → User**, nullable — **khách vãng lai đặt được**; `ON DELETE SET NULL` giữ lịch sử vé khi user bị xóa |
| `customerName/Email/Phone` | string | Snapshot thông tin người đặt — độc lập với `User` vì guest vẫn phải có thông tin nhận vé |
| `total` | int | Tổng tiền (VNĐ) — **server tự tính**, không tin client |
| `status` | string | State machine — xem 3.3 |
| `checkedInAt` | datetime | **Cờ đã soát vé** — null = chưa vào cửa; khóa đường hoàn vé |
| | | **INDEX(showtimeId, userId, customerEmail)** — tra vé nhanh |

#### `BookingSeat` — ghế trong đơn (bảng chi tiết, `n-1` với Booking)

| Cột | Kiểu | Ràng buộc |
|---|---|---|
| `bookingId` | string | **FK → Booking**, `ON DELETE CASCADE` |
| `showtimeId` | string | **FK → Showtime**, `ON DELETE RESTRICT` — denormalize từ `Booking.showtimeId` để index/unique không cần JOIN |
| `seatId` | string | Nhãn ghế `"A1"` |
| `tier` | string | Hạng ghế — snapshot lúc đặt |
| `price` | int | Giá ghế — snapshot lúc đặt (đổi giá phòng không ảnh hưởng vé cũ) |
| `released` | boolean | `false` mặc định; `true` khi đơn bị hủy / duyệt hoàn → ghế được bán lại |
| | | **UNIQUE(bookingId, seatId)** — mỗi ghế xuất hiện 1 lần trong đơn |
| | | **UNIQUE(showtimeId, seatId) WHERE released = false** — *partial unique index*, tạo tay trong migration `20261218190000_seat_per_showtime_unique` (Prisma chưa khai báo được trong schema) |
| | | **INDEX(bookingId)**, **INDEX(showtimeId)** |

> **Chống đặt trùng ghế** (bài toán kinh điển của hệ đặt vé) được đảm bảo ở **tầng DB**: partial unique index `UNIQUE(showtimeId, seatId) WHERE released = false` đảm bảo 1 ghế chỉ thuộc 1 đơn đang giữ chỗ trên 1 suất. Hai request đặt cùng ghế đồng thời → request sau vi phạm unique (Prisma `P2002`) → server trả `409 "Ghế vừa có người đặt"`. Không cần khóa hàng hay check-trước-insert.
>
> Khi đơn kết thúc (`Đã hủy`, `Đã hoàn tiền`), server set `released = true` trong cùng transaction với đổi status → ghế thoát khỏi index, bán lại được. Đơn `Từ chối hoàn` giữ `released = false` (vé vẫn hiệu lực).
>
> Sơ đồ ghế đã bán (`GET /api/showtimes/:id/seats`) = `BookingSeat WHERE showtimeId = X AND released = false AND booking.status ∈ {Đã thanh toán, Chờ thanh toán, Chờ hoàn vé, Từ chối hoàn}`.
>
> Migration backfill dữ liệu cũ: copy `showtimeId` từ `Booking`, đánh `released = true` cho đơn đã hủy/hoàn, và với ghế trùng từ race condition cũ thì giữ đơn tạo sớm nhất, release phần còn lại — để index tạo được.

#### `Payment` — giao dịch thanh toán

| Cột | Kiểu | Ghi chú |
|---|---|---|
| `bookingId` | string | **FK + UNIQUE** — quan hệ **1-1** với Booking |
| `transactionRef` | string | Mã giao dịch SePay — đối soát ngân hàng |
| `rawPayload` | **JSONB** | Nguyên body webhook — audit trail khi cần kiểm chứng |

#### `SepayConfig` & `RefundPolicy` — cấu hình hệ thống

Hai bảng **singleton** (`id = 1`, upsert) lưu config thay vì file/env:

- `SepayConfig`: BIN ngân hàng, STK, tên chủ TK, bật/tắt → admin sửa trong app, QR VietQR render live từ đây.
- `RefundPolicy`: `enabled` (bật/tắt hoàn vé online), `cutoffHours` (hoàn trước giờ chiếu tối thiểu N giờ), `feePercent` (phí hoàn %).

> **Quyết định thiết kế:** chính sách nghiệp vụ để trong DB (không hardcode) — admin đổi không cần deploy lại.

### 3.3 State machine của Booking

```
                ┌──────────────────┐  admin xác nhận / webhook SePay   ┌───────────────┐
   Đặt vé ────▶ │ Chờ thanh toán   │ ────────────────────────────────▶ │ Đã thanh toán │
 (cash/sepay)   └──────────────────┘                                   └───────┬───────┘
                                                                               │
   (card/momo: Đã thanh toán ngay)                            user yêu cầu hoàn │ (chặn nếu: đã
                                                                               ▼  soát / quá suất /
                                                                      ┌─────────────────┐  hết hạn)
                                                                      │  Chờ hoàn vé    │
                                                                      └───┬─────────┬───┘
                                              admin duyệt (+ ghế mở lại)   │         │ admin từ chối
                                                                          ▼         ▼
                                                                  ┌────────────┐  ┌──────────────┐
                                                                  │Đã hoàn tiền│  │ Từ chối hoàn │
                                                                  └────────────┘  └──────────────┘

   Mọi trạng thái ──admin hủy──▶ Đã hủy          Đã thanh toán ──soát vé──▶ checkedInAt ≠ NULL
```

**Hết hạn thanh toán:** job nền (`server/src/lib/expirePending.ts`, chạy mỗi 60s) tự chuyển đơn `sepay` + `Chờ thanh toán` quá `PENDING_HOLD_MINUTES` (mặc định 15) sang `Đã hủy` và set `released = true`. Điều kiện `status = 'Chờ thanh toán'` nằm trong `UPDATE` nên webhook vừa xác nhận thì không bị hủy nhầm.

**Admin đổi trạng thái** (`PATCH /:id/status`): không cho đổi đơn đã `Đã hủy` / `Đã hoàn tiền` (ghế đã nhả, có thể đã bán lại) hay `Chờ hoàn vé` (phải qua duyệt/từ chối hoàn).

Các tập trạng thái quan trọng:

- **Giữ ghế**: `{Đã thanh toán, Chờ thanh toán, Chờ hoàn vé, Từ chối hoàn}` — ghế đang bị chiếm (`BookingSeat.released = false`). Vào `Đã hủy` / `Đã hoàn tiền` thì `released = true`.
- **Cho phép soát**: chỉ `Đã thanh toán` và `checkedInAt IS NULL`.
- **Cho phép hoàn**: `Đã thanh toán`, chưa soát, suất chưa chiếu, trong hạn `cutoffHours`, policy `enabled`.

---

## 4. Nghiệp vụ ↔ truy vấn CSDL

| Luồng | Thao tác DB |
|---|---|
| Tra cứu lịch chiếu | `Showtime JOIN Room JOIN Cinema WHERE date = ?` — dùng `INDEX(date)` |
| Sơ đồ ghế đã bán | `BookingSeat WHERE showtimeId = ? AND released = false` (lọc thêm `booking.status IN (giữ-ghế)`) — dùng `INDEX(showtimeId)` |
| Đặt vé | Validate layout + tính giá server-side → `INSERT Booking + BookingSeat[]` (nested create); trùng ghế bị partial unique index từ chối → 409 |
| Hủy đơn / duyệt hoàn | Transaction: `UPDATE Booking.status` + `UPDATE BookingSeat SET released = true` |
| SePay xác nhận | Parse `BK-` từ nội dung CK → `UPDATE status='Đã thanh toán'` + `INSERT Payment` + mail vé |
| Soát vé | `WHERE id=? AND status='Đã thanh toán' AND checkedInAt IS NULL` → set `checkedInAt` |
| Hoàn vé | Check policy + ownership + chưa soát + chưa quá giờ → `Chờ hoàn vé` → admin duyệt → `Đã hoàn tiền` + `released = true` (ghế mở lại); admin từ chối → `Từ chối hoàn`, ghế giữ nguyên |
| Xóa phòng/suất | `ON DELETE CASCADE` dọn Room→Showtime; chặn xóa suất còn đơn hiệu lực. Phòng/suất đã từng có đơn (kể cả đã hủy) thì FK `Booking → Showtime` (không cascade) khiến xóa thất bại — chưa xử lý |
| Đơn quá hạn | Job nền: `UPDATE Booking SET status='Đã hủy' WHERE status='Chờ thanh toán' AND paymentMethod='sepay' AND createdAt < now() - N phút` + `released = true` |

## 5. Bảo mật & toàn vẹn dữ liệu

- **Mật khẩu**: bcrypt hash, không lưu plaintext; API trả user không kèm hash.
- **JWT**: `Authorization: Bearer` 7 ngày, middleware `authenticate` + `requireAdmin`.
- **Server-side pricing**: giá vé tính từ `Room.prices` + phụ thu format — client gửi giá bao nhiêu cũng bị bỏ qua.
- **Validate ghế**: `seatId`/`tier` đối chiếu `Room.layout` (hoặc layout mặc định) trước khi ghi.
- **Webhook auth**: `Authorization: Apikey <SEPAY_WEBHOOK_KEY>` — chống request giả confirm đơn. Khi `NODE_ENV=production` mà chưa set key, webhook bị từ chối (503) thay vì nhận không xác thực; chỉ môi trường dev mới cho qua kèm cảnh báo.
- **Tra cứu vé** (`GET /bookings/:id`): vé gắn tài khoản chỉ chủ vé/admin thấy đủ tên-email-SĐT, người khác nhận bản che (`n***`, `a***@mail.com`). Vé guest vẫn dùng mã vé như bearer (giới hạn đã biết). `POST /:id/resend` chỉ chủ vé/admin (vé có tài khoản), chỉ vé đã thanh toán, tối đa 1 lần/60s/vé.
- **Zod validate** mọi input API; lỗi trả tiếng Việt cho UI.
- **Idempotency webhook**: đơn không còn `Chờ thanh toán` → webhook trả 200 "already …", không double-confirm.
- **Quyền sở hữu vé**: vé gắn `userId` chỉ chủ tài khoản được gửi yêu cầu hoàn.

## 6. Hạn chế & hướng mở rộng

| Hạn chế hiện tại | Hướng nâng cấp |
|---|---|
| Ghế chỉ bị chặn khi đã tạo đơn; chưa có giữ chỗ tạm lúc đang chọn ghế | Bảng `SeatLock` có TTL |
| Đơn cash `Chờ thanh toán` giữ ghế đến khi admin xử lý | Hạn thanh toán riêng cho cash |
| Giá theo `Room`, chưa theo suất (cuối tuần/lễ) | Thêm `Showtime.prices` override |
| Guest refund dựa vào mã vé (bearer) | OTP qua email xác minh chủ vé |
| `status` là string tiếng Việt, chưa normalize enum | Tách bảng `Status`/enum DB khi cần i18n |
| Chưa có `Voucher`, `Combo bắp nước` | Bảng `Promotion`, `BookingItem` |

---

*Stack DB: PostgreSQL + Prisma migrations (`server/prisma/migrations/`) — schema source of truth tại `server/prisma/schema.prisma`.*
