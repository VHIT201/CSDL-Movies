import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

export const moviesRouter = Router();

const movieSchema = z.object({
    title: z.string().min(1),
    genre: z.string().min(1),
    duration: z.number().int().positive(),
    year: z.number().int(),
    rating: z.number().min(0).max(10).default(0),
    status: z.enum(['Đang chiếu', 'Sắp chiếu', 'Ngừng chiếu']).default('Đang chiếu'),
    description: z.string().optional(),
    poster: z.string().optional(),
});

// GET /api/movies — public
moviesRouter.get('/', async (_req, res) => {
    res.json(await prisma.movie.findMany({ orderBy: { title: 'asc' } }));
});

moviesRouter.post('/', authenticate, requireAdmin, async (req, res) => {
    const parsed = movieSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' });
        return;
    }
    res.status(201).json(await prisma.movie.create({ data: parsed.data }));
});

moviesRouter.put('/:id', authenticate, requireAdmin, async (req, res) => {
    const parsed = movieSchema.partial().safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: 'Dữ liệu không hợp lệ' });
        return;
    }
    res.json(await prisma.movie.update({ where: { id: req.params.id }, data: parsed.data }));
});

moviesRouter.delete('/:id', authenticate, requireAdmin, async (req, res) => {
    const showtimeCount = await prisma.showtime.count({ where: { movieId: req.params.id } });
    if (showtimeCount > 0) {
        res.status(409).json({ error: `Phim còn ${showtimeCount} suất chiếu, không thể xóa.` });
        return;
    }
    await prisma.movie.delete({ where: { id: req.params.id } });
    res.status(204).end();
});
