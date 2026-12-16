import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

export const showtimesRouter = Router();

const ACTIVE_BOOKING_STATUSES = ['Đã thanh toán', 'Chờ thanh toán', 'Chờ hoàn vé', 'Từ chối hoàn'];

// GET /api/showtimes/:id/seats — danh sách ghế đã bán của suất chiếu (public)
showtimesRouter.get('/:id/seats', async (req, res) => {
    const seats = await prisma.bookingSeat.findMany({
        where: {
            booking: {
                showtimeId: req.params.id,
                status: { in: ACTIVE_BOOKING_STATUSES },
            },
        },
        select: { seatId: true, tier: true, price: true },
    });
    res.json(seats);
});

// POST /api/showtimes/batch — tạo theo lô: 1 phim × nhiều phòng × nhiều giờ (admin)
const batchSchema = z.object({
    roomIds: z.array(z.string()).min(1),
    movieId: z.string().min(1),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày chiếu dạng YYYY-MM-DD'),
    times: z.array(z.string().regex(/^\d{2}:\d{2}$/)).min(1),
});

showtimesRouter.post('/batch', authenticate, requireAdmin, async (req, res) => {
    const parsed = batchSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' });
        return;
    }
    const { roomIds, movieId, date, times } = parsed.data;

    const created = await prisma.showtime.createMany({
        data: roomIds.flatMap((roomId) =>
            times.map((time) => ({
                roomId,
                movieId,
                date: new Date(`${date}T00:00:00.000Z`),
                time,
                status: 'Đang bán',
            })),
        ),
        skipDuplicates: true,
    });
    res.status(201).json({ created: created.count });
});

const updateSchema = z.object({
    movieId: z.string().optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
    status: z.enum(['Đang bán', 'Gần đầy', 'Hết vé']).optional(),
});

showtimesRouter.put('/:id', authenticate, requireAdmin, async (req, res) => {
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Dữ liệu không hợp lệ' });
        return;
    }
    const { date, ...rest } = parsed.data;
    res.json(
        await prisma.showtime.update({
            where: { id: req.params.id },
            data: { ...rest, ...(date ? { date: new Date(`${date}T00:00:00.000Z`) } : {}) },
        }),
    );
});

showtimesRouter.delete('/:id', authenticate, requireAdmin, async (req, res) => {
    const bookingCount = await prisma.booking.count({
        where: { showtimeId: req.params.id, status: { in: ACTIVE_BOOKING_STATUSES } },
    });
    if (bookingCount > 0) {
        res.status(409).json({ error: `Suất chiếu còn ${bookingCount} đơn hiệu lực, không thể xóa.` });
        return;
    }
    await prisma.showtime.delete({ where: { id: req.params.id } });
    res.status(204).end();
});
