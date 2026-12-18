# Hướng dẫn deploy — theMovies (Linux)

Stack: **React/Vite** (static) + **Express 5 + Prisma** (Node 20+) + **PostgreSQL**.

Repo: `https://gitlab.meu-solutions.com/vanhoangit/movie.git` — branch `main`.

Kiến trúc sau deploy:

```
https://movie.example.com        → static frontend (dist/)
https://api.movie.example.com    → Express API (node dist/index.js, port 4000)
PostgreSQL                       → managed hoặc cùng VPS
```

---

## 1. Chuẩn bị server

```bash
# Node 20+ (khuyên dùng nvm hoặc NodeSource)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -
sudo apt install -y nodejs git

# PM2 chạy API như service
sudo npm i -g pm2
```

## 2. Clone + env backend

```bash
git clone https://gitlab.meu-solutions.com/vanhoangit/movie.git /opt/themovies
cd /opt/themovies/server
npm ci
cp .env.example .env
nano .env
```

Điền `server/.env` (xem bảng bên dưới). Sau đó:

```bash
npx prisma generate
npx prisma migrate deploy        # apply schema lên DB
npm run build                    # -> dist/
```

### Biến môi trường backend

| Biến | Bắt buộc | Ghi chú |
|---|---|---|
| `DATABASE_URL` | ✅ | `postgresql://user:pass@host:5432/db?schema=public` |
| `JWT_SECRET` | ✅ | Chuỗi ngẫu nhiên dài — `openssl rand -hex 32` |
| `PORT` | — | Mặc định `4000` |
| `CLIENT_ORIGIN` | ✅ | Domain frontend, ví dụ `https://movie.example.com` (nhiều domain tách dấu phẩy) |
| `SEPAY_WEBHOOK_KEY` | ✅ production | Key đặt trùng với webhook trên my.sepay.vn. **Trống + `NODE_ENV=production` = server từ chối mọi webhook (503)**; trống ở dev = không xác thực. Nhớ set `NODE_ENV=production` khi chạy thật |
| `MAIL_HOST` / `MAIL_PORT` | — | SMTP gửi mail vé. Bỏ trống = hệ thống vẫn chạy, không gửi mail |
| `MAIL_USERNAME` / `MAIL_PASSWORD` | — | |
| `MAIL_FROM_ADDRESS` / `MAIL_FROM_NAME` | — | Ví dụ `noreply@example.com` / `theMovies` |
| `TMDB_API_KEY` | — | Để mail vé có backdrop phim (không có vẫn gửi được, mail không ảnh) |

## 3. Chạy API bằng PM2

```bash
cd /opt/themovies/server
pm2 start dist/index.js --name themovies-api
pm2 save
pm2 startup          # tự khởi động cùng máy
```

Verify: `curl http://localhost:4000/api/health` → `{"ok":true,...}`

## 4. Build frontend

```bash
cd /opt/themovies
echo 'VITE_API_URL=https://api.movie.example.com/api' > .env.production
npm ci
npm run build        # -> dist/
```

`VITE_API_URL` phải trỏ **domain public của API** (không phải localhost) — đây là URL browser của khách gọi.

## 5. Nginx (reverse proxy + static)

```nginx
# /etc/nginx/sites-available/themovies

# Frontend
server {
    listen 80;
    server_name movie.example.com;
    root /opt/themovies/dist;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;   # SPA fallback — bắt buộc
    }
}

# API
server {
    listen 80;
    server_name api.movie.example.com;

    location / {
        proxy_pass http://127.0.0.1:4000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/themovies /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# HTTPS miễn phí
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d movie.example.com -d api.movie.example.com
```

## 6. Kết nối SePay webhook

1. my.sepay.vn → Webhook → sửa URL nhận:
   `https://api.movie.example.com/api/payments/sepay-webhook`
2. Bước Bảo mật: chọn xác thực **Apikey**, đặt key → điền giá trị đó vào `SEPAY_WEBHOOK_KEY` trong `server/.env` → `pm2 restart themovies-api`
3. Trong app: `/admin` → Cài đặt → SePay → điền BIN + STK + tên chủ TK thật (trùng tài khoản kết nối SePay)

## 7. Seed dữ liệu (lần đầu hoặc DB trống)

```bash
cd /opt/themovies/server
npm run db:seed      # tạo admin, rạp, phòng, phim, suất chiếu
```

Tài khoản admin mặc định từ seed: `admin@gmail.com` / `admin` — **đổi ngay sau lần đăng nhập đầu**.

## 8. Update code sau này

```bash
cd /opt/themovies
git pull
cd server && npm ci && npx prisma migrate deploy && npm run build && pm2 restart themovies-api
cd .. && npm ci && npm run build          # build lại frontend
```

---

## Checklist go-live

- [ ] `curl https://api.movie.example.com/api/health` → ok
- [ ] Frontend mở được, đăng nhập `admin@gmail.com` vào `/admin`
- [ ] `SEPAY_WEBHOOK_KEY` đã set + trùng key trên my.sepay.vn
- [ ] STK trong Cài đặt SePay = tài khoản kết nối SePay thật
- [ ] Đổi password admin
- [ ] Đặt thử 1 vé SePay → CK nhỏ thật → đơn tự `Đã thanh toán` + mail vé về
- [ ] Đặt chính sách hoàn vé ở Cài đặt (cutoff giờ + phí %)

## Troubleshooting nhanh

| Triệu chứng | Check |
|---|---|
| 502 qua nginx | `pm2 logs themovies-api` — API có sống không, DATABASE_URL đúng không |
| CORS error trên web | `CLIENT_ORIGIN` khớp đúng domain frontend (kể cả https) |
| Webhook không chạy | URL public đúng + `SEPAY_WEBHOOK_KEY` khớp + log `pm2 logs` xem request có về không |
| Mail không gửi | `MAIL_*` điền đủ; log có `[mail]` error — mail fail không chặn luồng đặt vé |
| Đặt vé báo "suất đã bắt đầu" | Giờ server (TZ) — suất chiếu hiểu theo giờ VN (UTC+7) |
