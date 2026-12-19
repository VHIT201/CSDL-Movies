/**
 * Seed lịch sử giao dịch ~30 ngày qua — tạo cảm giác hệ thống đã vận hành.
 * Chạy: npx tsx prisma/seed-history.ts
 * An toàn chạy lại: bỏ qua user đã tồn tại, không đụng booking/showtime hiện có.
 */
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DEFAULT_PRICES: Record<string, number> = { standard: 80000, vip: 120000, couple: 180000 };
const FORMAT_SURCHARGE: Record<string, number> = { '2D': 0, '3D': 20000, IMAX: 50000 };

const buildDefaultLayout = (seatCount: number): string[][] => {
    const safeSeatCount = Math.max(40, seatCount || 100);
    const cols = safeSeatCount >= 200 ? 14 : safeSeatCount >= 130 ? 12 : 10;
    const rows = Math.max(5, Math.ceil(safeSeatCount / cols));
    let remaining = rows * cols >= safeSeatCount ? safeSeatCount : rows * cols;
    return Array.from({ length: rows }, (_, rowIndex) =>
        Array.from({ length: cols }, () => {
            if (remaining <= 0) return 'empty';
            remaining -= 1;
            if (rowIndex === rows - 1) return 'couple';
            if (rowIndex >= rows - 3) return 'vip';
            return 'standard';
        }),
    );
};

const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
const chance = (pct: number) => Math.random() * 100 < pct;

const rowLetter = (i: number) => String.fromCharCode(65 + i);

const FIRST = ['An', 'Bình', 'Chi', 'Dũng', 'Hà', 'Hùng', 'Linh', 'Mai', 'Nam', 'Ngọc', 'Phúc', 'Quân', 'Thảo', 'Trang', 'Tuấn', 'Vy'];
const LAST = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ'];
const MID = ['Văn', 'Thị', 'Minh', 'Thu', 'Hữu', 'Ngọc', 'Thanh', ''];
const vnName = () => `${pick(LAST)} ${pick(MID)} ${pick(FIRST)}`.replace('  ', ' ');
const slug = (s: string) =>
    s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]/g, '');

const newBookingId = () =>
    `BK-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 6).toUpperCase()}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;

async function main() {
    const now = new Date();

    // ---------- 1. Khách hàng lịch sử ----------
    const password = await bcrypt.hash('123456', 10);
    const customers: { id: string; name: string; email: string }[] = [];
    for (let i = 0; i < 12; i++) {
        const name = vnName();
        const email = `${slug(name)}${rand(10, 99)}@gmail.com`;
        const createdAt = new Date(now.getTime() - rand(5, 40) * 24 * 3600 * 1000);
        const existing = await prisma.user.findUnique({ where: { email } });
        if (existing) {
            customers.push({ id: existing.id, name: existing.name, email });
            continue;
        }
        const u = await prisma.user.create({
            data: { name, email, password, role: 'USER', createdAt },
        });
        customers.push({ id: u.id, name, email });
    }
    console.log(`✓ ${customers.length} khách hàng`);

    // ---------- 2. Suất chiếu trong 30 ngày qua ----------
    const rooms = await prisma.room.findMany({ include: { cinema: true } });
    const movies = await prisma.movie.findMany();
    if (!rooms.length || !movies.length) throw new Error('Cần seed rooms/movies trước (npm run db:seed)');

    const TIMES = ['09:30', '11:45', '13:30', '15:45', '18:00', '19:30', '21:15'];
    const showtimesToSeed: { roomId: string; movieId: string; date: Date; time: string }[] = [];

    for (let daysAgo = 30; daysAgo >= 1; daysAgo--) {
        const date = new Date(now);
        date.setDate(date.getDate() - daysAgo);
        date.setHours(0, 0, 0, 0);
        for (const room of rooms) {
            // Mỗi phòng 2-4 suất/ngày, không phải ngày nào cũng đủ
            const count = rand(2, 4);
            const times = [...TIMES].sort(() => Math.random() - 0.5).slice(0, count);
            for (const time of times) {
                showtimesToSeed.push({ roomId: room.id, movieId: pick(movies).id, date: new Date(date), time });
            }
        }
    }

    // Lọc trùng unique (roomId, movieId, date, time) với showtime hiện có
    const existing = await prisma.showtime.findMany({
        where: { date: { lt: new Date(now.getFullYear(), now.getMonth(), now.getDate()) } },
        select: { roomId: true, movieId: true, date: true, time: true },
    });
    const existingKeys = new Set(existing.map((s) => `${s.roomId}|${s.movieId}|${s.date.toISOString().slice(0, 10)}|${s.time}`));
    const fresh = showtimesToSeed.filter((s) => !existingKeys.has(`${s.roomId}|${s.movieId}|${s.date.toISOString().slice(0, 10)}|${s.time}`));

    const createdShowtimes: { id: string; roomId: string; date: Date; time: string }[] = [];
    for (const s of fresh) {
        const st = await prisma.showtime.create({ data: { ...s, status: 'Đang bán' } });
        createdShowtimes.push({ id: st.id, roomId: s.roomId, date: s.date, time: s.time });
    }
    console.log(`✓ ${createdShowtimes.length} suất chiếu quá khứ mới`);

    // ---------- 3. Booking lịch sử ----------
    const roomMap = new Map(rooms.map((r) => [r.id, r]));
    let bookingCount = 0;
    let seatCount = 0;

    // Xử lý theo lô 15 showtime song song cho nhanh với DB remote
    for (let i = 0; i < createdShowtimes.length; i += 15) {
        await Promise.all(
            createdShowtimes.slice(i, i + 15).map(async (st) => {
                const room = roomMap.get(st.roomId)!;
                const layoutJson = room.layout as { seats: string[][] } | null;
                const layout = layoutJson?.seats ?? buildDefaultLayout(room.seats);
                const basePrices = (room.prices as typeof DEFAULT_PRICES | null) ?? DEFAULT_PRICES;
                const surcharge = FORMAT_SURCHARGE[room.format] ?? 0;

                // Giờ bắt đầu suất chiếu theo VN time
                const startMs = new Date(`${st.date.toISOString().slice(0, 10)}T${st.time}:00+07:00`).getTime();

                // Danh sách ghế hợp lệ (không empty)
                const allSeats: { seatId: string; tier: string }[] = [];
                layout.forEach((rowArr, r) =>
                    rowArr.forEach((cell, c) => {
                        if (cell !== 'empty') allSeats.push({ seatId: `${rowLetter(r)}${c + 1}`, tier: cell });
                    }),
                );

                const usedSeats = new Set<string>();
                // Suất đã qua: lấp đầy 10-45% phòng
                const bookingTotal = Math.max(2, Math.round((allSeats.length * rand(10, 45)) / 100 / 2.5));

                for (let b = 0; b < bookingTotal; b++) {
                    // Chọn ghế chưa dùng
                    const free = allSeats.filter((s) => !usedSeats.has(s.seatId));
                    if (!free.length) break;
                    const nSeats = Math.min(rand(1, 3) === 3 ? rand(3, 4) : rand(1, 2), free.length);
                    const seats: { seatId: string; tier: string; price: number }[] = [];
                    for (let k = 0; k < nSeats; k++) {
                        const s = free[rand(0, free.length - 1)];
                        if (seats.some((x) => x.seatId === s.seatId)) continue;
                        seats.push({ ...s, price: (basePrices[s.tier] ?? 80000) + surcharge });
                        usedSeats.add(s.seatId);
                    }
                    if (!seats.length) continue;

                    // Trạng thái: 84% đã thanh toán · 7% đã hủy · 6% đã hoàn · 3% từ chối hoàn
                    const roll = Math.random() * 100;
                    const status = roll < 84 ? 'Đã thanh toán' : roll < 91 ? 'Đã hủy' : roll < 97 ? 'Đã hoàn tiền' : 'Từ chối hoàn';
                    const released = status === 'Đã hủy' || status === 'Đã hoàn tiền';

                    // Đặt trước suất chiếu 1 giờ – 4 ngày
                    const createdAt = new Date(startMs - rand(1, 96) * 3600 * 1000 - rand(0, 59) * 60000);
                    const isRegistered = chance(60);
                    const customer = isRegistered ? pick(customers) : null;
                    const guestName = vnName();
                    const name = customer?.name ?? guestName;
                    const email = customer?.email ?? `${slug(guestName)}${rand(10, 99)}@gmail.com`;
                    const paymentMethod = pick(['sepay', 'sepay', 'momo', 'momo', 'card', 'cash']);
                    const total = seats.reduce((sum, s) => sum + s.price, 0);

                    // ~65% vé đã thanh toán của suất đã qua được soát vé
                    const checkedIn = status === 'Đã thanh toán' && chance(65);
                    const checkedInAt = checkedIn ? new Date(startMs - rand(5, 35) * 60000) : null;

                    await prisma.booking.create({
                        data: {
                            id: newBookingId(),
                            userId: customer?.id ?? null,
                            showtimeId: st.id,
                            customerName: name,
                            customerEmail: email,
                            customerPhone: `09${rand(10000000, 99999999)}`,
                            paymentMethod,
                            total,
                            status,
                            createdAt,
                            checkedInAt,
                            seats: {
                                create: seats.map((s) => ({
                                    showtimeId: st.id,
                                    seatId: s.seatId,
                                    tier: s.tier,
                                    price: s.price,
                                    released,
                                })),
                            },
                            // Đã hủy trước khi trả tiền thì không có payment
                            ...(status !== 'Đã hủy'
                                ? {
                                      payment: {
                                          create: {
                                              amount: total,
                                              method: paymentMethod,
                                              transactionRef: paymentMethod === 'sepay' ? `FT${rand(10000000000, 99999999999)}` : null,
                                              createdAt: new Date(createdAt.getTime() + rand(2, 20) * 60000),
                                          },
                                      },
                                  }
                                : {}),
                        },
                    });
                    bookingCount++;
                    seatCount += seats.length;
                }
            }),
        );
        process.stdout.write(`\r  ... ${Math.min(i + 15, createdShowtimes.length)}/${createdShowtimes.length} suất chiếu`);
    }

    console.log(`\n✓ ${bookingCount} booking lịch sử · ${seatCount} ghế`);

    const revenue = await prisma.payment.aggregate({ _sum: { amount: true } });
    console.log(`✓ Tổng doanh thu hệ thống: ${(revenue._sum.amount ?? 0).toLocaleString('vi-VN')}đ`);
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
