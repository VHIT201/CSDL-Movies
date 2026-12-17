import { Router } from 'express';
import { z } from 'zod';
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

    // Chặn đặt trùng ghế — check ghế đang được giữ bởi đơn hiệu lực
    const taken = await prisma.bookingSeat.findMany({
        where: {
            seatId: { in: pricedSeats.map((s) => s.seatId) },
            booking: { showtimeId, status: { in: ACTIVE_STATUSES } },
        },
        select: { seatId: true },
    });
    if (taken.length > 0) {
        res.status(409).json({ error: `Ghế ${taken.map((s) => s.seatId).join(', ')} vừa có người đặt.` });
        return;
    }

    const status =
        paymentMethod === 'cash' || paymentMethod === 'sepay' ? 'Chờ thanh toán' : 'Đã thanh toán';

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
            seats: { create: pricedSeats },
        },
        include: bookingInclude,
    });
    res.status(201).json(booking);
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

// GET /api/bookings — admin xem tất cả
bookingsRouter.get('/', authenticate, requireAdmin, async (_req, res) => {
    res.json(await prisma.booking.findMany({ include: bookingInclude, orderBy: { createdAt: 'desc' } }));
});

// GET /api/bookings/:id — tra cứu vé (soát vé / vé của tôi)
bookingsRouter.get('/:id', async (req, res) => {
    const booking = await prisma.booking.findUnique({
        where: { id: req.params.id.toUpperCase() },
        include: bookingInclude,
    });
    if (!booking) {
        res.status(404).json({ error: 'Không tìm thấy vé.' });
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
    const updated = await prisma.booking.update({
        where: { id: booking.id },
        data: { status: approve ? 'Đã hoàn tiền' : 'Từ chối hoàn' },
        include: bookingInclude,
    });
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
    const booking = await prisma.booking.update({
        where: { id: req.params.id },
        data: { status: parsed.data.status },
        include: bookingInclude,
    });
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
