// E2E full-stack: frontend :5173 -> API :4000 -> Postgres
// Chạy: node e2e-full.cjs   (cần cả 2 server đang chạy)
const { chromium } = require('playwright-core');
const path = require('path');
const os = require('os');

const BASE = 'http://localhost:5173';
const API = 'http://localhost:4000/api';
const SHELL = path.join(
    os.homedir(),
    'AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe',
);
const USER = { name: 'E2E User', email: `e2e${Date.now()}@test.com`, password: 'test123456' };
const ADMIN = { email: 'admin@gmail.com', password: 'admin' };

let passed = 0, failed = 0;
const results = [];
function check(name, ok, extra = '') {
    results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
    ok ? passed++ : failed++;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function login(page, email, password) {
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
    await page.waitForSelector('input[placeholder="Email"]', { state: 'attached', timeout: 15000 });
    // DOM có 2 form: Sign Up (index 0) đứng trước Sign In (index 1)
    await page.locator('input[placeholder="Email"]').nth(1).fill(email);
    await page.locator('input[placeholder="Password"]').nth(1).fill(password);
    await page.click('button[type="submit"]:has-text("Sign In")');
    await sleep(3000);
}
async function logout(page) {
    await page.evaluate(() => localStorage.clear());
    await page.goto(BASE + '/', { waitUntil: 'networkidle' });
}

(async () => {
    const browser = await chromium.launch({ executablePath: SHELL });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('dialog', (d) => d.accept());

    // ---------- 1. App load ----------
    await page.goto(BASE + '/home', { waitUntil: 'networkidle' });
    check('1. App load /home', await page.locator('main, header').first().isVisible());

    // ---------- 2. Admin login + SePay config ----------
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });
    check('2. Admin login -> /admin', await page.locator('text=Dashboard').first().isVisible());

    await page.click('button:has-text("Cài đặt")');
    await page.waitForSelector('select, input', { timeout: 8000 });
    // Form: select ngân hàng + input STK + input tên chủ TK
    const formInputs = page.locator('form input');
    await formInputs.nth(0).fill('037123456789');
    await formInputs.nth(1).fill('NGUYEN VAN HOANG');
    await page.click('button[type="submit"], button:has-text("Lưu")');
    await sleep(800);
    // Xác nhận config qua API
    const cfg = await page.evaluate(async (api) => (await fetch(`${api}/payments/sepay-config`)).json(), API);
    check('3. Admin luu cau hinh SePay', cfg.enabled === true && !!cfg.accountNo, JSON.stringify(cfg).slice(0, 90));

    // ---------- 3. User register ----------
    await logout(page);
    await page.click('button:not([type="submit"]):has-text("Sign Up")');
    await sleep(600);
    await page.locator('input[placeholder="Name"]').nth(0).fill(USER.name);
    await page.locator('input[placeholder="Email"]').nth(0).fill(USER.email);
    await page.locator('input[placeholder="Password"]').nth(0).fill(USER.password);
    await page.click('button[type="submit"]:has-text("Sign Up")');
    let registered = null;
    for (let i = 0; i < 10 && !registered; i++) {
        await sleep(500);
        registered = await page.evaluate(() => localStorage.getItem('auth-storage-v2'));
    }
    check('4. Dang ky user moi qua API', !!registered && registered.includes(USER.email));

    // ---------- 4. Showtimes: tim suat dang ban qua API, chon dung ngay ----------
    const apiCinemas = await page.evaluate(async (api) => (await fetch(`${api}/cinemas`)).json(), API);
    // Dải ngày UI hiển thị: hôm nay -> +6 (local date YYYY-MM-DD)
    const toIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const windowDays = new Set(Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return toIso(d); }));
    const nowTime = new Date().toTimeString().slice(0, 5);
    const todayIso = toIso(new Date());
    let target = null;
    outer: for (const c of apiCinemas)
        for (const r of c.rooms)
            for (const s of r.showtimes) {
                const dateStr = String(s.date).slice(0, 10);
                // Suất hôm nay nhưng đã qua giờ thì bỏ qua (server/UI chặn suất đã qua)
                const notExpired = dateStr > todayIso || s.time > nowTime;
                if (s.status === 'Đang bán' && windowDays.has(dateStr) && notExpired) { target = s; break outer; }
            }
    check('5. API tra ve suat chieu dang ban', !!target, target ? `${target.date} ${target.time} — ${target.movie}` : '');

    await page.goto(BASE + '/showtimes', { waitUntil: 'networkidle' });
    await sleep(1000);
    const [, mm, dd] = target.date.slice(0, 10).split('-');
    const dayStr = `${dd}-${mm}`; // khớp định dạng dd-MM trên nút chọn ngày của UI (vi-VN)
    await page.locator(`main button:has-text("${dayStr}")`).first().click();
    await sleep(800);
    const timeBtns = page.locator('button:not([disabled])', { hasText: /\d{2}:\d{2}/ });
    check('6. /showtimes hien suat sau khi chon ngay', (await timeBtns.count()) > 0, dayStr);

    // ---------- 5. Chon suat -> ghe ----------
    await timeBtns.first().click({ force: true });
    await sleep(1200);
    check('7. Vao trang chon ghe', page.url().includes('/seats'), page.url());

    const seatBtns = page.locator('main button:not([disabled])').filter({ hasText: /^\d{1,2}$/ });
    await seatBtns.nth(0).click();
    await seatBtns.nth(1).click();
    await sleep(400);
    await page.click('button:has-text("Tiếp tục thanh toán")');
    await sleep(800);
    check('8. Chon 2 ghe -> checkout', page.url().includes('/checkout'));

    // ---------- 6. Checkout SePay ----------
    await page.fill('input[placeholder="Nguyễn Văn A"]', USER.name);
    const emailInput = page.locator('input[placeholder="email@example.com"]');
    if ((await emailInput.inputValue()) === '') await emailInput.fill(USER.email);
    await page.fill('input[placeholder="09xx xxx xxx"]', '0909123456');
    await page.click('text=Chuyển khoản QR (SePay)');
    await page.click('button[type="submit"]:has-text("Xác nhận đặt vé")');
    await sleep(2000);
    const onQr = page.url().includes('/payment/sepay/');
    check('9. Thanh toan SePay -> trang QR', onQr, page.url());
    if (onQr) {
        const qrImg = page.locator('img[alt*="QR"], img[src*="vietqr"]');
        await qrImg.first().waitFor({ timeout: 10000 }).catch(() => {});
        check('10. QR VietQR render', await qrImg.first().isVisible());
    }
    // Mã vé lấy từ URL QR — chính xác, không bị nuốt ký tự như regex trên text
    const bookingCode = page.url().match(/BK-[A-Z0-9]+/)?.[0] || null;

    // ---------- 7. My tickets ----------
    await page.goto(BASE + '/my-tickets', { waitUntil: 'networkidle' });
    await sleep(800);
    check('11. /my-tickets hien don vua dat', !!(await page.locator(`text=${bookingCode}`).count()), bookingCode);

    // ---------- 8. Admin xac nhan thanh toan ----------
    await logout(page);
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });
    await page.click('button:has-text("Đơn đặt vé")');
    await sleep(1200);
    const row = page.locator('tr', { hasText: bookingCode });
    check('12. Admin thay don trong Don dat ve', await row.isVisible(), bookingCode);
    const confirmBtn = row.locator('button:has-text("Xác nhận")');
    if (await confirmBtn.count()) { await confirmBtn.first().click(); await sleep(1200); }
    const apiBooking = await page.evaluate(async ([api, code]) => {
        const token = JSON.parse(localStorage.getItem('auth-storage-v2')).state.token;
        const res = await fetch(`${api}/bookings`, { headers: { Authorization: `Bearer ${token}` } });
        const all = await res.json();
        return all.find((b) => JSON.stringify(b).includes(code));
    }, [API, bookingCode]).catch(() => null);
    check('13. Don chuyen sang Da thanh toan', apiBooking ? apiBooking.status === 'Đã thanh toán' : !!(await row.locator('text=Đã thanh toán').count()));

    // ---------- 9. Soat ve (don thu 2 tao qua API — don UI de danh test hoan, ve da soat khong duoc hoan) ----------
    const checkinCode = await page.evaluate(async ([api, showtimeId]) => {
        const token = JSON.parse(localStorage.getItem('auth-storage-v2')).state.token;
        const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
        // Ghế unique theo suất ở DB — phải chọn ghế trống, không random
        const occupied = new Set(
            (await (await fetch(`${api}/showtimes/${showtimeId}/seats`)).json()).map((s) => s.seatId),
        );
        const pool = [];
        for (const row of ['B', 'C', 'D']) for (let c = 1; c <= 14; c++) pool.push(`${row}${c}`);
        const seatId = pool.find((s) => !occupied.has(s));
        const created = await (
            await fetch(`${api}/bookings`, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    showtimeId,
                    seats: [{ seatId, tier: 'standard', price: 90000 }],
                    customer: { name: 'E2E Checkin', email: 'e2e-checkin@test.com', phone: '0900000000' },
                    paymentMethod: 'cash',
                }),
            })
        ).json();
        await fetch(`${api}/bookings/${created.id}/status`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify({ status: 'Đã thanh toán' }),
        });
        return created.id;
    }, [API, target.id]);
    await page.click('button:has-text("Soát vé")');
    await sleep(800);
    await page.fill('input[placeholder*="Nhập mã vé"]', checkinCode);
    await page.locator('button:has-text("Tra cứu")').click();
    await sleep(1200);
    const checkinBtn = page.locator('button:has-text("cho vào"), button:has-text("Xác nhận")').last();
    if (await checkinBtn.count()) { await checkinBtn.click(); await sleep(1200); }
    const afterCheckin = await page.evaluate(async ([api, code]) => {
        const token = JSON.parse(localStorage.getItem('auth-storage-v2')).state.token;
        const res = await fetch(`${api}/bookings`, { headers: { Authorization: `Bearer ${token}` } });
        const all = await res.json();
        const b = all.find((x) => JSON.stringify(x).includes(code));
        return b?.checkedInAt || null;
    }, [API, checkinCode]).catch(() => null);
    check('14. Soat ve ghi checkedInAt', !!afterCheckin, afterCheckin || '');

    // ---------- 10. User yeu cau hoan ve ----------
    await logout(page);
    await login(page, USER.email, USER.password);
    await page.goto(BASE + '/my-tickets', { waitUntil: 'networkidle' });
    await sleep(800);
    await page.locator(`a[href^="/my-tickets/"]`).first().click();
    await sleep(1000);
    const refundBtn = page.locator('button:has-text("Yêu cầu hoàn vé")');
    check('15. Trang chi tiet ve mo duoc', await refundBtn.isVisible().catch(() => false), page.url());
    if (await refundBtn.count()) {
        await refundBtn.click();
        await sleep(500);
        await page.locator('button:has-text("Gửi yêu cầu")').click();
        await sleep(1500);
    }
    check('16. Gui yeu cau hoan ve', !!(await page.locator('text=Chờ hoàn vé').count()));

    // ---------- 11. Admin duyet hoan ----------
    await logout(page);
    await login(page, ADMIN.email, ADMIN.password);
    await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });
    await page.click('button:has-text("Đơn đặt vé")');
    await sleep(1200);
    const approveBtn = page.locator('tr', { hasText: bookingCode }).locator('button:has-text("Duyệt hoàn")');
    if (await approveBtn.count()) { await approveBtn.first().click(); await sleep(1500); }
    const refundedBooking = await page.evaluate(async ([api, code]) => {
        const token = JSON.parse(localStorage.getItem('auth-storage-v2')).state.token;
        const res = await fetch(`${api}/bookings`, { headers: { Authorization: `Bearer ${token}` } });
        const all = await res.json();
        const b = all.find((x) => JSON.stringify(x).includes(code));
        return b?.status;
    }, [API, bookingCode]).catch(() => null);
    check('17. Admin duyet hoan -> Da hoan tien', refundedBooking === 'Đã hoàn tiền', refundedBooking || '');

    // ---------- 12. Guard /admin ----------
    await logout(page);
    await login(page, USER.email, USER.password);
    await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });
    await sleep(1000);
    check('18. User thuong bi chan khoi /admin', !page.url().includes('/admin'));

    // ---------- 13. Gui lai ve (user da dang nhap) ----------
    await page.goto(BASE + '/my-tickets', { waitUntil: 'networkidle' });
    await sleep(600);
    check('19. My tickets van hien lich su sau hoan', !!(await page.locator(`text=${bookingCode}`).count()));

    // ---------- Console errors ----------
    check('20. Khong co console error nghiem trong', errors.length === 0, errors.slice(0, 2).join(' | '));

    console.log('\n===== KET QUA =====');
    results.forEach((r) => console.log(r));
    console.log(`\n${passed} passed, ${failed} failed`);
    await browser.close();
    process.exit(failed ? 1 : 0);
})().catch((e) => { console.log(results.join('\n')); console.error('FATAL:', String(e).slice(0, 300)); process.exit(1); });
