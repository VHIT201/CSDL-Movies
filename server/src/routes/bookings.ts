import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { sendRefundEmail, sendTicketEmail } from '../lib/mailer.js';
import { authenticate, optionalAuth, requireAdmin } from '../middleware/auth.js';

export const bookingsRouter = Router();

const ACTIVE_STATUSES = ['Đã thanh toán', 'Chờ thanh toán', 'Chờ hoàn vé', 'Từ chối hoàn'];

// Giá mặc định khi Room.prices null — giữ đồng bộ với frontend (cinemaStore)
const DEFAULT_PRICES: Record<string, number> = { standard: 80000, vip: 120000, couple: 180000 };
const FORMAT_SURCHARGE: Record<string, number> = { '2D': 0, '3D': 20000, IMAX: 50000 };

/** Giờ bắt đầu suất chiếu theo giờ VN (UTC+7) */
const showtimeStart = (date: Date, time: string) =>
    new Date(`${date.toISOString().slice(0, 10)}T${time}:00+07:00`).getTime();

/** Chuyển seatId "A1"/"B12" -> {row, col}; hỗ trợ chữ 2 ký tự (AA=26) */
const parseSeatId = (seatId: string) => {
    const m = /^([A-Z]{1,2})(\d{1,2})$/.exec(seatId);
    if (!m) return null;
    let row = 0;
    for (const ch of m[1]) row = row * 26 + (ch.charCodeAt(0) - 64);
    return { row: row - 1, col: Number(m[2]) - 1 };
};

// Layout mặc định khi Room.layout null — giữ đồng bộ với frontend (utils/cinema.ts)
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

const bookingInclude = {
    seats: true,
    showtime: {
        include: {
            movie: true,
            room: { include: { cinema: true } },
        },
    },
} as const;

const newBookingId = () =>
    `BK-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;

const createSchema = z.object({
    showtimeId: z.string().min(1),
    seats: z
        // price client gửi bị bỏ qua — server tự tính theo Room.prices + format
        .array(z.object({ seatId: z.string(), tier: z.enum(['standard', 'vip', 'couple']), price: z.number().int().optional() }))
        .min(1, 'Chọn ít nhất 1 ghế'),
    customer: z.object({
        name: z.string().min(1),
        email: z.string().email(),
        phone: z.string().min(6),
    }),
    paymentMethod: z.enum(['card', 'momo', 'cash', 'sepay']),
});

// POST /api/bookings — đặt vé (khách hoặc user đăng nhập)
bookingsRouter.post('/', optionalAuth, async (req, res) => {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' });
        return;
    }
    const { showtimeId, seats, customer, paymentMethod } = parsed.data;

    const showtime = await prisma.showtime.findUnique({ where: { id: showtimeId }, include: { room: true } });
    if (!showtime) {
        res.status(404).json({ error: 'Suất chiếu không tồn tại.' });
        return;
    }
    if (showtime.status !== 'Đang bán') {
        res.status(409).json({ error: 'Suất chiếu không còn mở bán.' });
        return;
    }
    if (Date.now() >= showtimeStart(showtime.date, showtime.time)) {
        res.status(409).json({ error: 'Suất chiếu đã bắt đầu — không thể đặt vé.' });
        return;
    }

    // Validate ghế theo layout phòng (nếu có) + tính giá phía server
    const layoutJson = showtime.room.layout as { rows: number; cols: number; seats: string[][] } | null;
    const layoutSeats = layoutJson?.seats ?? buildDefaultLayout(showtime.room.seats);
    const basePrices = (showtime.room.prices as typeof DEFAULT_PRICES | null) ?? DEFAULT_PRICES;
    const surcharge = FORMAT_SURCHARGE[showtime.room.format] ?? 0;
    const pricedSeats = [] as { seatId: string; tier: string; price: number }[];

    for (const s of seats) {
        const pos = parseSeatId(s.seatId);
        if (!pos) {
            res.status(400).json({ error: `Mã ghế "${s.seatId}" không hợp lệ.` });
            return;
        }
        if (layoutSeats) {
            const cell = layoutSeats[pos.row]?.[pos.col];
            if (cell === undefined || cell === 'empty') {
                res.status(400).json({ error: `Ghế ${s.seatId} không tồn tại trong sơ đồ phòng.` });
                return;
            }
            if (cell !== s.tier) {
                res.status(400).json({ error: `Ghế ${s.seatId} là hạng "${cell}", không phải "${s.tier}".` });
                return;
            }
        }
        pricedSeats.push({ seatId: s.seatId, tier: s.tier, price: (basePrices[s.tier] ?? basePrices.standard) + surcharge });
    }

    const status =
        paymentMethod === 'cash' || paymentMethod === 'sepay' ? 'Chờ thanh toán' : 'Đã thanh toán';

    try {
        // UNIQUE(showtimeId, seatId) WHERE NOT released ở DB level chặn race double-booking
        const booking = await prisma.booking.create({
            data: {
                id: newBookingId(),
                userId: req.user?.id,
                showtimeId,
                customerName: customer.name,
                customerEmail: customer.email,
                customerPhone: customer.phone,
                paymentMethod,
                status,
                total: pricedSeats.reduce((sum, s) => sum + s.price, 0),
                seats: { create: pricedSeats.map((s) => ({ ...s, showtimeId })) },
            },
            include: bookingInclude,
        });
        res.status(201).json(booking);
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
            res.status(409).json({ error: 'Ghế vừa có người đặt — vui lòng chọn ghế khác.' });
            return;
        }
        throw err;
    }
});

// GET /api/bookings/mine — vé của user đăng nhập
bookingsRouter.get('/mine', authenticate, async (req, res) => {
    const bookings = await prisma.booking.findMany({
        where: { OR: [{ userId: req.user!.id }, { customerEmail: req.user!.email }] },
        include: bookingInclude,
        orderBy: { createdAt: 'desc' },
    });
    res.json(bookings);
});

// GET /api/bookings — admin xem tất cả.
// Có ?page/?limit → trả { data, total, page, totalPages, stats } (server-side pagination + filter).
// Không param → trả array full như cũ (backward compat — không dùng cho UI admin nữa).
bookingsRouter.get('/', authenticate, requireAdmin, async (req, res) => {
    const { page, limit, status, q } = req.query as Record<string, string | undefined>;
    if (!page && !limit && !status && !q) {
        res.json(await prisma.booking.findMany({ include: bookingInclude, orderBy: { createdAt: 'desc' } }));
        return;
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const take = Math.min(100, Math.max(1, Number(limit) || 20));

    const where: Prisma.BookingWhereInput = {};
    if (status && status !== 'all') where.status = status;
    if (q?.trim()) {
        const term = q.trim();
        where.OR = [
            { id: { contains: term, mode: 'insensitive' } },
            { customerName: { contains: term, mode: 'insensitive' } },
            { customerEmail: { contains: term, mode: 'insensitive' } },
            { showtime: { movie: { title: { contains: term, mode: 'insensitive' } } } },
        ];
    }

    const [data, total, stats] = await Promise.all([
        prisma.booking.findMany({
            where,
            include: bookingInclude,
            orderBy: { createdAt: 'desc' },
            skip: (pageNum - 1) * take,
            take,
        }),
        prisma.booking.count({ where }),
        // Stats trên TOÀN BỘ hệ thống (không theo filter) cho thẻ tổng quan
        Promise.all([
            prisma.booking.aggregate({ _sum: { total: true }, where: { status: 'Đã thanh toán' } }),
            prisma.booking.count({ where: { status: 'Đã thanh toán' } }),
            prisma.booking.count({ where: { status: 'Chờ thanh toán' } }),
            prisma.booking.count({ where: { status: 'Chờ hoàn vé' } }),
        ]).then(async ([revenue, paid, pending, refundPending]) => ({
            revenue: revenue._sum.total ?? 0,
            paid,
            pending,
            refundPending,
            checkedInToday: await prisma.booking.count({
                where: { checkedInAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } },
            }),
        })),
    ]);

    res.json({ data, total, page: pageNum, totalPages: Math.max(1, Math.ceil(total / take)), stats });
});

// GET /api/bookings/dashboard-stats — admin dashboard: số liệu hôm nay + đơn gần nhất
bookingsRouter.get('/dashboard-stats', authenticate, requireAdmin, async (_req, res) => {
    const todayStart = new Date(new Date().setHours(0, 0, 0, 0));
    const [todayActive, todayRevenue, ticketsToday, recent] = await Promise.all([
        prisma.booking.count({ where: { createdAt: { gte: todayStart }, status: { not: 'Đã hủy' } } }),
        prisma.booking.aggregate({
            _sum: { total: true },
            where: { createdAt: { gte: todayStart }, status: 'Đã thanh toán' },
        }),
        prisma.bookingSeat.count({
            where: { released: false, booking: { createdAt: { gte: todayStart }, status: { not: 'Đã hủy' } } },
        }),
        prisma.booking.findMany({ include: bookingInclude, orderBy: { createdAt: 'desc' }, take: 5 }),
    ]);
    res.json({
        bookingsToday: todayActive,
        revenueToday: todayRevenue._sum.total ?? 0,
        ticketsToday,
        recent,
    });
});

// GET /api/bookings/customers — admin: khách hàng gộp theo email (phân trang)
bookingsRouter.get('/customers', authenticate, requireAdmin, async (req, res) => {
    const { page, q } = req.query as Record<string, string | undefined>;
    const pageNum = Math.max(1, Number(page) || 1);
    const take = 20;

    const where: Prisma.BookingWhereInput = q?.trim()
        ? {
              OR: [
                  { customerName: { contains: q.trim(), mode: 'insensitive' } },
                  { customerEmail: { contains: q.trim(), mode: 'insensitive' } },
                  { customerPhone: { contains: q.trim() } },
              ],
          }
        : {};

    // Gom nhóm theo email — groupBy của Prisma không hỗ trợ take/skip trên group nên query raw
    const rows = await prisma.$queryRaw<
        { email: string; name: string; phone: string; booking_count: bigint; total_spent: bigint; last_booking: Date; ticket_count: bigint }[]
    >`
        SELECT
            "customerEmail" AS email,
            (ARRAY_AGG("customerName" ORDER BY "createdAt" DESC))[1] AS name,
            (ARRAY_AGG("customerPhone" ORDER BY "createdAt" DESC))[1] AS phone,
            COUNT(*) AS booking_count,
            COALESCE(SUM(CASE WHEN status = 'Đã thanh toán' THEN total ELSE 0 END), 0) AS total_spent,
            MAX("createdAt") AS last_booking,
            (SELECT COUNT(*) FROM "BookingSeat" bs JOIN "Booking" b2 ON bs."bookingId" = b2.id
             WHERE b2."customerEmail" = "Booking"."customerEmail" AND b2.status NOT IN ('Đã hủy', 'Đã hoàn tiền')) AS ticket_count
        FROM "Booking"
        ${where.OR ? Prisma.sql`WHERE "customerName" ILIKE ${'%' + (q ?? '').trim() + '%'} OR "customerEmail" ILIKE ${'%' + (q ?? '').trim() + '%'} OR "customerPhone" LIKE ${'%' + (q ?? '').trim() + '%'}` : Prisma.empty}
        GROUP BY "customerEmail"
        ORDER BY last_booking DESC
        LIMIT ${take} OFFSET ${(pageNum - 1) * take}
    `;

    const countRows = await prisma.$queryRaw<{ n: bigint }[]>`
        SELECT COUNT(DISTINCT "customerEmail") AS n FROM "Booking"
        ${where.OR ? Prisma.sql`WHERE "customerName" ILIKE ${'%' + (q ?? '').trim() + '%'} OR "customerEmail" ILIKE ${'%' + (q ?? '').trim() + '%'} OR "customerPhone" LIKE ${'%' + (q ?? '').trim() + '%'}` : Prisma.empty}
    `;

    const total = Number(countRows[0]?.n ?? 0);
    res.json({
        data: rows.map((r) => ({
            email: r.email,
            name: r.name,
            phone: r.phone,
            bookingCount: Number(r.booking_count),
            ticketCount: Number(r.ticket_count),
            totalSpent: Number(r.total_spent),
            lastBooking: r.last_booking,
        })),
        total,
        page: pageNum,
        totalPages: Math.max(1, Math.ceil(total / take)),
    });
});

/**
 * Vé gắn tài khoản: chỉ chủ vé / admin xem đủ thông tin khách.
 * Vé guest (userId null): mã vé đóng vai trò bearer — giới hạn đã biết, ghi trong DOCS.
 */
const canSeeCustomer = (booking: { userId: string | null }, user?: { id: string; role: string }) =>
    !booking.userId || user?.role === 'ADMIN' || user?.id === booking.userId;

const maskEmail = (email: string) => email.replace(/^(.).*(@.*)$/, '$1***$2');
const maskPhone = (phone: string) => phone.slice(0, 3) + '*'.repeat(Math.max(0, phone.length - 5)) + phone.slice(-2);

// GET /api/bookings/:id — tra cứu vé (soát vé / vé của tôi)
bookingsRouter.get('/:id', optionalAuth, async (req, res) => {
    const booking = await prisma.booking.findUnique({
        where: { id: req.params.id.toUpperCase() },
        include: bookingInclude,
    });
    if (!booking) {
        res.status(404).json({ error: 'Không tìm thấy vé.' });
        return;
    }
    if (!canSeeCustomer(booking, req.user)) {
        res.json({
            ...booking,
            customerName: booking.customerName.charAt(0) + '***',
            customerEmail: maskEmail(booking.customerEmail),
            customerPhone: maskPhone(booking.customerPhone),
        });
        return;
    }
    res.json(booking);
});

// POST /api/bookings/:id/refund — user gửi yêu cầu hoàn vé
bookingsRouter.post('/:id/refund', optionalAuth, async (req, res) => {
    const booking = await prisma.booking.findUnique({
        where: { id: req.params.id },
        include: { showtime: true },
    });
    if (!booking) {
        res.status(404).json({ error: 'Không tìm thấy vé.' });
        return;
    }
    // Vé gắn tài khoản chỉ cho chính chủ yêu cầu hoàn — vé guest ai có mã cũng gửi được (giới hạn đã biết)
    if (booking.userId && booking.userId !== req.user?.id) {
        res.status(403).json({ error: 'Vé này thuộc tài khoản khác — đăng nhập để yêu cầu hoàn.' });
        return;
    }
    if (booking.status !== 'Đã thanh toán') {
        res.status(409).json({ error: `Vé đang ở trạng thái "${booking.status}", không thể yêu cầu hoàn.` });
        return;
    }
    if (booking.checkedInAt) {
        res.status(409).json({ error: 'Vé đã được soát vào cửa — không thể hoàn.' });
        return;
    }

    const policy = await prisma.refundPolicy.findUnique({ where: { id: 1 } });
    if (policy && !policy.enabled) {
        res.status(409).json({ error: 'Rạp hiện không nhận hoàn vé trực tuyến — vui lòng liên hệ quầy.' });
        return;
    }

    // Suất chiếu được hiểu theo giờ VN (UTC+7)
    const dateStr = booking.showtime.date.toISOString().slice(0, 10);
    const start = new Date(`${dateStr}T${booking.showtime.time}:00+07:00`);
    const cutoffMs = (policy?.cutoffHours ?? 0) * 3600_000;
    if (Date.now() >= start.getTime()) {
        res.status(409).json({ error: 'Suất chiếu đã bắt đầu — không thể yêu cầu hoàn.' });
        return;
    }
    if (cutoffMs > 0 && Date.now() + cutoffMs >= start.getTime()) {
        res.status(409).json({ error: `Chỉ được yêu cầu hoàn trước giờ chiếu tối thiểu ${policy!.cutoffHours} giờ.` });
        return;
    }

    const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: { status: 'Chờ hoàn vé' },
        include: bookingInclude,
    });
    const feePercent = policy?.feePercent ?? 0;
    res.json({ ...updated, refundQuote: { feePercent, refundAmount: Math.round((booking.total * (100 - feePercent)) / 100) } });
});

const resendAt = new Map<string, number>();

// POST /api/bookings/:id/resend — gửi lại mail vé cho khách
bookingsRouter.post('/:id/resend', optionalAuth, async (req, res) => {
    const booking = await prisma.booking.findUnique({
        where: { id: req.params.id.toUpperCase() },
        include: bookingInclude,
    });
    if (!booking) {
        res.status(404).json({ error: 'Không tìm thấy vé.' });
        return;
    }
    if (!canSeeCustomer(booking, req.user)) {
        res.status(403).json({ error: 'Vé thuộc tài khoản khác — đăng nhập để gửi lại vé.' });
        return;
    }
    if (booking.status !== 'Đã thanh toán') {
        res.status(409).json({ error: 'Chỉ gửi lại vé đã thanh toán.' });
        return;
    }
    // Chống spam hộp thư khách: 1 lần / 60s / vé
    const last = resendAt.get(booking.id) ?? 0;
    if (Date.now() - last < 60_000) {
        res.status(429).json({ error: 'Vừa gửi vé xong — thử lại sau ít phút.' });
        return;
    }
    resendAt.set(booking.id, Date.now());
    void sendTicketEmail(booking);
    res.json({ sent: true, email: booking.customerEmail });
});

// POST /api/bookings/:id/resolve-refund — admin duyệt/từ chối hoàn vé
bookingsRouter.post('/:id/resolve-refund', authenticate, requireAdmin, async (req, res) => {
    const approve = req.body?.approve === true;
    const booking = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!booking || booking.status !== 'Chờ hoàn vé') {
        res.status(409).json({ error: 'Vé không ở trạng thái chờ hoàn.' });
        return;
    }
    const [, updated] = await prisma.$transaction([
        // Duyệt hoàn -> giải phóng ghế để bán lại (từ chối giữ nguyên)
        prisma.bookingSeat.updateMany({
            where: { bookingId: booking.id, released: false },
            data: { released: approve },
        }),
        prisma.booking.update({
            where: { id: booking.id },
            data: { status: approve ? 'Đã hoàn tiền' : 'Từ chối hoàn' },
            include: bookingInclude,
        }),
    ]);
    const feePercent = approve ? (await prisma.refundPolicy.findUnique({ where: { id: 1 } }))?.feePercent ?? 0 : 0;
    void sendRefundEmail(updated, approve, Math.round((booking.total * (100 - feePercent)) / 100));
    res.json(updated);
});

// PATCH /api/bookings/:id/status — admin đổi trạng thái (xác nhận thanh toán / hủy)
const statusSchema = z.object({
    status: z.enum(['Đã thanh toán', 'Chờ thanh toán', 'Đã hủy']),
});

bookingsRouter.patch('/:id/status', authenticate, requireAdmin, async (req, res) => {
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Trạng thái không hợp lệ' });
        return;
    }
    const current = await prisma.booking.findUnique({ where: { id: req.params.id } });
    if (!current) {
        res.status(404).json({ error: 'Không tìm thấy vé.' });
        return;
    }
    // Đơn đã kết thúc (hủy/hoàn) đã nhả ghế — không cho sống lại, ghế có thể đã bán cho người khác
    if (current.status === 'Đã hủy' || current.status === 'Đã hoàn tiền') {
        res.status(409).json({ error: `Đơn đã "${current.status}" — không thể đổi trạng thái. Hãy tạo đơn mới.` });
        return;
    }
    // Đơn đang xử lý hoàn vé phải đi qua resolve-refund
    if (current.status === 'Chờ hoàn vé') {
        res.status(409).json({ error: 'Đơn đang chờ hoàn vé — dùng duyệt/từ chối hoàn.' });
        return;
    }

    let booking;
    try {
        // Hủy đơn -> nhả ghế; các trạng thái còn lại giữ ghế (released = false, đã false sẵn)
        [booking] = await prisma.$transaction([
            prisma.booking.update({
                where: { id: req.params.id },
                data: { status: parsed.data.status },
                include: bookingInclude,
            }),
            ...(parsed.data.status === 'Đã hủy'
                ? [prisma.bookingSeat.updateMany({ where: { bookingId: req.params.id, released: false }, data: { released: true } })]
                : []),
        ]);
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
            res.status(409).json({ error: 'Ghế của đơn này vừa có người khác đặt.' });
            return;
        }
        throw err;
    }
    // Admin xác nhận tay cũng phải ghi Payment để đối soát (webhook SePay tự ghi)
    if (parsed.data.status === 'Đã thanh toán') {
        await prisma.payment.upsert({
            where: { bookingId: booking.id },
            create: {
                bookingId: booking.id,
                amount: booking.total,
                method: booking.paymentMethod,
                transactionRef: 'manual-admin-confirm',
            },
            update: {},
        });
        void sendTicketEmail(booking);
    }
    res.json(booking);
});

// POST /api/bookings/:id/checkin — admin soát vé
bookingsRouter.post('/:id/checkin', authenticate, requireAdmin, async (req, res) => {
    const booking = await prisma.booking.findUnique({ where: { id: req.params.id.toUpperCase() } });
    if (!booking) {
        res.status(404).json({ error: 'Không tìm thấy vé.' });
        return;
    }
    if (booking.status !== 'Đã thanh toán') {
        res.status(409).json({ error: `Vé ở trạng thái "${booking.status}" — không thể soát.` });
        return;
    }
    if (booking.checkedInAt) {
        res.status(409).json({ error: 'Vé đã được soát trước đó.', checkedInAt: booking.checkedInAt });
        return;
    }
    res.json(
        await prisma.booking.update({
            where: { id: booking.id },
            data: { checkedInAt: new Date() },
            include: bookingInclude,
        }),
    );
});
