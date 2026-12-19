import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

export const cinemasRouter = Router();

const cinemaInclude = {
    rooms: {
        include: { showtimes: { include: { movie: true } } },
    },
} as const;

// GET /api/cinemas — toàn bộ rạp + phòng + suất chiếu TỪ HÔM NAY trở đi (public, trang user cần).
// Suất quá khứ không ai đặt được nên không trả về — tránh payload phình theo thời gian vận hành.
cinemasRouter.get('/', async (_req, res) => {
    const today = new Date(new Date().setHours(0, 0, 0, 0));
    const cinemas = await prisma.cinema.findMany({
        include: {
            rooms: {
                include: { showtimes: { where: { date: { gte: today } }, include: { movie: true } } },
            },
        },
    });
    res.json(cinemas);
});

// ==================== ADMIN ====================

const cinemaSchema = z.object({
    name: z.string().min(1),
    address: z.string().min(1),
});

const roomSchema = z.object({
    name: z.string().min(1),
    format: z.enum(['2D', '3D', 'IMAX']),
});

cinemasRouter.post('/', authenticate, requireAdmin, async (req, res) => {
    const parsed = cinemaSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Thiếu tên hoặc địa chỉ rạp' });
        return;
    }
    res.status(201).json(await prisma.cinema.create({ data: parsed.data }));
});

cinemasRouter.put('/:id', authenticate, requireAdmin, async (req, res) => {
    const parsed = cinemaSchema.partial().safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Dữ liệu không hợp lệ' });
        return;
    }
    res.json(await prisma.cinema.update({ where: { id: req.params.id }, data: parsed.data }));
});

cinemasRouter.post('/:cinemaId/rooms', authenticate, requireAdmin, async (req, res) => {
    const parsed = roomSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Thiếu tên hoặc format phòng' });
        return;
    }
    res.status(201).json(
        await prisma.room.create({
            data: { ...parsed.data, cinemaId: req.params.cinemaId, seats: 0 },
        }),
    );
});

const roomUpdateSchema = z.object({
    name: z.string().min(1).optional(),
    format: z.enum(['2D', '3D', 'IMAX']).optional(),
    status: z.enum(['active', 'maintenance']).optional(),
    prices: z
        .object({ standard: z.number(), vip: z.number(), couple: z.number() })
        .nullable()
        .optional(),
    layout: z.any().optional(),
    seats: z.number().int().optional(),
});

cinemasRouter.put('/:cinemaId/rooms/:roomId', authenticate, requireAdmin, async (req, res) => {
    const parsed = roomUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Dữ liệu không hợp lệ' });
        return;
    }
    const { prices, ...rest } = parsed.data;
    res.json(
        await prisma.room.update({
            where: { id: req.params.roomId },
            data: { ...rest, ...(prices !== undefined ? { prices: prices ?? Prisma.DbNull } : {}) },
        }),
    );
});

cinemasRouter.delete('/:cinemaId/rooms/:roomId', authenticate, requireAdmin, async (req, res) => {
    await prisma.room.delete({ where: { id: req.params.roomId } });
    res.status(204).end();
});
