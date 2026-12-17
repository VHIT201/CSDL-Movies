import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { sendRefundEmail, sendTicketEmail } from '../lib/mailer.js';
import { authenticate, optionalAuth, requireAdmin } from '../middleware/auth.js';

export const bookingsRouter = Router();

const ACTIVE_STATUSES = ['Đã thanh toán', 'Chờ thanh toán', 'Chờ hoàn vé', 'Từ chối hoàn'];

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
        .array(z.object({ seatId: z.string(), tier: z.enum(['standard', 'vip', 'couple']), price: z.number().int() }))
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

    const showtime = await prisma.showtime.findUnique({ where: { id: showtimeId } });
    if (!showtime) {
        res.status(404).json({ error: 'Suất chiếu không tồn tại.' });
        return;
    }

    // Chặn đặt trùng ghế — check ghế đang được giữ bởi đơn hiệu lực
    const taken = await prisma.bookingSeat.findMany({
        where: {
            seatId: { in: seats.map((s) => s.seatId) },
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
            total: seats.reduce((sum, s) => sum + s.price, 0),
            seats: { create: seats },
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
