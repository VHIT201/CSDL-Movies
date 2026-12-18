import express from 'express';
import cors from 'cors';
import { env } from './env.js';
import { authRouter } from './routes/auth.js';
import { cinemasRouter } from './routes/cinemas.js';
import { moviesRouter } from './routes/movies.js';
import { showtimesRouter } from './routes/showtimes.js';
import { bookingsRouter } from './routes/bookings.js';
import { paymentsRouter } from './routes/payments.js';
import { startExpireJob } from './lib/expirePending.js';

const app = express();

// CLIENT_ORIGIN="*" cho dev (mọi origin) — production set domain cụ thể, tách nhiều origin bằng dấu phẩy
app.use(
    cors({
        origin: env.clientOrigin === '*' ? true : env.clientOrigin.split(',').map((s) => s.trim()),
    }),
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));

app.use('/api/auth', authRouter);
app.use('/api/cinemas', cinemasRouter);
app.use('/api/movies', moviesRouter);
app.use('/api/showtimes', showtimesRouter);
app.use('/api/bookings', bookingsRouter);
app.use('/api/payments', paymentsRouter);

// 404 cho API
app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// Error handler cuối cùng — Express bắt buộc đủ 4 tham số để nhận dạng error middleware
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'Lỗi máy chủ nội bộ' });
});

app.listen(env.port, () => {
    console.log(`theMovies API listening on http://localhost:${env.port}`);
    startExpireJob();
});
