@echo off
REM theMovies - khoi dong full stack cho demo
REM Chay xong: copy URL trycloudflare o cua so [3] -> paste vao webhook trong my.sepay.vn

echo [1/3] API server (:4000)...
start "theMovies API" cmd /k "cd /d C:\code\movie\server && npm run dev"

timeout /t 3 /nobreak >nul

echo [2/3] Web (:5173)...
start "theMovies Web" cmd /k "cd /d C:\code\movie && npm run dev"

timeout /t 3 /nobreak >nul

echo [3/3] Cloudflare tunnel -> SePay webhook...
echo.
echo =======================================================
echo  COPY DONG "https://xxxx.trycloudflare.com" BEN DUOI
echo  roi paste vao my.sepay.vn - Webhook - URL nhan webhook:
echo  https://xxxx.trycloudflare.com/api/payments/sepay-webhook
echo =======================================================
echo.
"C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel --url http://localhost:4000
