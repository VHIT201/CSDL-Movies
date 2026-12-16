# theMovies API Server

Backend Express + Prisma + PostgreSQL cho ứng dụng đặt vé theMovies.

## Setup

```bash
cd server
npm install
cp .env.example .env        # điền DATABASE_URL + JWT_SECRET
npx prisma migrate dev      # tạo bảng trong Postgres
npm run db:seed             # seed dữ liệu mẫu + tài khoản admin
npm run dev                 # http://localhost:4000
```

Tài khoản admin seed: `admin@gmail.com` / `admin`

## Endpoints

| Method | Route | Quyền | Mô tả |
|---|---|---|---|
| POST | `/api/auth/register` | public | Đăng ký (trả user + JWT) |
| POST | `/api/auth/login` | public | Đăng nhập |
| GET | `/api/auth/me` | user | Thông tin tài khoản hiện tại |
| GET | `/api/cinemas` | public | Rạp + phòng + suất chiếu |
| POST/PUT/DELETE | `/api/cinemas/...` | admin | CRUD rạp & phòng |
| GET | `/api/movies` | public | Danh sách phim |
| POST/PUT/DELETE | `/api/movies/...` | admin | CRUD phim |
| GET | `/api/showtimes/:id/seats` | public | Ghế đã bán của suất chiếu |
| POST | `/api/showtimes/batch` | admin | Tạo theo lô phim × phòng × giờ |
| PUT/DELETE | `/api/showtimes/:id` | admin | Sửa/xóa suất chiếu |
| POST | `/api/bookings` | public | Đặt vé (chặn trùng ghế) |
| GET | `/api/bookings/mine` | user | Vé của tôi |
| GET | `/api/bookings` | admin | Tất cả đơn |
| GET | `/api/bookings/:id` | public | Tra cứu vé theo mã |
| POST | `/api/bookings/:id/refund` | public | User yêu cầu hoàn vé |
| POST | `/api/bookings/:id/resolve-refund` | admin | Duyệt/từ chối hoàn |
| PATCH | `/api/bookings/:id/status` | admin | Xác nhận thanh toán / hủy |
| POST | `/api/bookings/:id/checkin` | admin | Soát vé vào cửa |
| GET/PUT | `/api/payments/sepay-config` | public/admin | Cấu hình tài khoản SePay |
| POST | `/api/payments/sepay-webhook` | SePay | Webhook ghi nhận giao dịch → tự xác nhận vé |

## SePay webhook

Trên `my.sepay.vn` cấu hình webhook URL `https://<domain>/api/payments/sepay-webhook`
và API key → set vào `SEPAY_WEBHOOK_KEY` trong `.env`. Nội dung chuyển khoản của
khách phải chứa `THEMOVIES BK-XXXXXX` để đối soát đơn.

## Việc còn lại khi có DB thật

1. Điền `DATABASE_URL` vào `.env` → `npx prisma migrate dev` → `npm run db:seed`
2. Frontend: thay các store localStorage (`authStore`, `cinemaStore`, `movieStore`,
   `bookingStore`, `paymentStore`) bằng call API + giữ JWT trong axios interceptor
   (`src/network/axios.ts`), trỏ baseURL sang `http://localhost:4000/api`
