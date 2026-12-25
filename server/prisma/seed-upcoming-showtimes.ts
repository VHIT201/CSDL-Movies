/**
 * Thêm suất chiếu cho 7 ngày tới — KHÔNG đụng data hiện có.
 * Chạy: npx tsx prisma/seed-upcoming-showtimes.ts
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const pick = <T>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

async function main() {
    const rooms = await prisma.room.findMany();
    const movies = await prisma.movie.findMany({ where: { status: 'Đang chiếu' } });
    if (!rooms.length || !movies.length) throw new Error('Thiếu rooms/movies');

    const TIMES = ['09:30', '13:30', '16:00', '19:00', '21:15'];
    let created = 0;

    for (let offset = 0; offset < 7; offset++) {
        const date = new Date();
        date.setDate(date.getDate() + offset);
        date.setHours(0, 0, 0, 0);

        for (const room of rooms) {
            const times = [...TIMES].sort(() => Math.random() - 0.5).slice(0, 3);
            for (const time of times) {
                const movie = pick(movies);
                const key = { roomId: room.id, movieId: movie.id, date, time };
                const exists = await prisma.showtime.findFirst({
                    where: { roomId: room.id, date, time },
                });
                if (exists) continue;
                await prisma.showtime.create({ data: { ...key, status: 'Đang bán' } });
                created++;
            }
        }
    }
    console.log(`✓ ${created} suất chiếu mới cho 7 ngày tới`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
