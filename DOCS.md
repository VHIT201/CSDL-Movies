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
        string seatId "vd A1"
        string tier "standard|vip|couple"
        int price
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
| `seatId` | string | Nhãn ghế `"A1"` |
| `tier` | string | Hạng ghế — snapshot lúc đặt |
| `price` | int | Giá ghế — snapshot lúc đặt (đổi giá phòng không ảnh hưởng vé cũ) |
| | | **UNIQUE(bookingId, seatId)** — mỗi ghế xuất hiện 1 lần trong đơn |

> **Chống đặt trùng ghế** (bài toán kinh điển của hệ đặt vé): ghế "đã bán" = tồn tại `BookingSeat` có `booking.showtimeId = X` và `booking.status ∈ {Đã thanh toán, Chờ thanh toán, Chờ hoàn vé, Từ chối hoàn}`. Server check trước khi insert — race condition còn lại được chặn bởi unique index + giao dịch ngắn.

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

Các tập trạng thái quan trọng:

- **Giữ ghế**: `{Đã thanh toán, Chờ thanh toán, Chờ hoàn vé, Từ chối hoàn}` — ghế đang bị chiếm.
- **Cho phép soát**: chỉ `Đã thanh toán` và `checkedInAt IS NULL`.
- **Cho phép hoàn**: `Đã thanh toán`, chưa soát, suất chưa chiếu, trong hạn `cutoffHours`, policy `enabled`.

---

## 4. Nghiệp vụ ↔ truy vấn CSDL

| Luồng | Thao tác DB |
|---|---|
| Tra cứu lịch chiếu | `Showtime JOIN Room JOIN Cinema WHERE date = ?` — dùng `INDEX(date)` |
| Sơ đồ ghế đã bán | `BookingSeat JOIN Booking WHERE showtimeId = ? AND status IN (giữ-ghế)` |
| Đặt vé | Validate layout + tính giá server-side → check trùng ghế → `INSERT Booking + BookingSeat[]` (cascade) |
| SePay xác nhận | Parse `BK-` từ nội dung CK → `UPDATE status='Đã thanh toán'` + `INSERT Payment` + mail vé |
| Soát vé | `WHERE id=? AND status='Đã thanh toán' AND checkedInAt IS NULL` → set `checkedInAt` |
| Hoàn vé | Check policy + ownership + chưa soát + chưa quá giờ → `Chờ hoàn vé` → admin duyệt → `Đã hoàn tiền` (ghế tự mở vì status thoát khỏi tập giữ-ghế) |
| Xóa phòng/suất | `ON DELETE CASCADE` dọn Room→Showtime; chặn xóa suất còn đơn hiệu lực |

## 5. Bảo mật & toàn vẹn dữ liệu

- **Mật khẩu**: bcrypt hash, không lưu plaintext; API trả user không kèm hash.
- **JWT**: `Authorization: Bearer` 7 ngày, middleware `authenticate` + `requireAdmin`.
- **Server-side pricing**: giá vé tính từ `Room.prices` + phụ thu format — client gửi giá bao nhiêu cũng bị bỏ qua.
- **Validate ghế**: `seatId`/`tier` đối chiếu `Room.layout` (hoặc layout mặc định) trước khi ghi.
- **Webhook auth**: `Authorization: Apikey <SEPAY_WEBHOOK_KEY>` — chống request giả confirm đơn.
- **Zod validate** mọi input API; lỗi trả tiếng Việt cho UI.
- **Idempotency webhook**: đơn không còn `Chờ thanh toán` → webhook trả 200 "already …", không double-confirm.
- **Quyền sở hữu vé**: vé gắn `userId` chỉ chủ tài khoản được gửi yêu cầu hoàn.

## 6. Hạn chế & hướng mở rộng

| Hạn chế hiện tại | Hướng nâng cấp |
|---|---|
| Khóa ghế mềm (check-trước-insert, không lock DB) | `SELECT ... FOR UPDATE` hoặc bảng `SeatLock` + transaction nghiêm ngặt khi traffic lớn |
| Giá theo `Room`, chưa theo suất (cuối tuần/lễ) | Thêm `Showtime.prices` override |
| Guest refund dựa vào mã vé (bearer) | OTP qua email xác minh chủ vé |
| `status` là string tiếng Việt, chưa normalize enum | Tách bảng `Status`/enum DB khi cần i18n |
| Chưa có `Voucher`, `Combo bắp nước` | Bảng `Promotion`, `BookingItem` |

---

*Stack DB: PostgreSQL + Prisma migrations (`server/prisma/migrations/`) — schema source of truth tại `server/prisma/schema.prisma`.*
