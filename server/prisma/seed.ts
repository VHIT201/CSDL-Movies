import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// TMDB key — cùng key frontend đang dùng (src/network/axios.ts)
const TMDB_KEY = '2f30a285847bcb6a4f1befca239cfc20';
const TMDB_IMG = 'https://image.tmdb.org/t/p/w500';

const tmdb = async <T>(path: string): Promise<T> => {
    const sep = path.includes('?') ? '&' : '?';
    const res = await fetch(`https://api.themoviedb.org/3${path}${sep}api_key=${TMDB_KEY}&language=vi-VN&region=VN`);
    if (!res.ok) throw new Error(`TMDB ${path} -> ${res.status}`);
    return res.json() as Promise<T>;
};

interface TmdbMovie {
    id: number;
    title: string;
    vote_average: number;
    release_date: string;
    poster_path: string | null;
}
interface TmdbList {
    results: TmdbMovie[];
}
interface TmdbDetail {
    title: string;
    runtime: number | null;
    overview: string;
    genres: { name: string }[];
    vote_average: number;
    release_date: string;
    poster_path: string | null;
}

const dayOffset = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    d.setHours(0, 0, 0, 0);
    return d;
};

async function main() {
    // ---------- Dọn rác test + reset catalog (seed idempotent) ----------
    await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e' } } });
    await prisma.booking.deleteMany(); // cascade BookingSeat + Payment
    await prisma.showtime.deleteMany();
    await prisma.room.deleteMany();
    await prisma.cinema.deleteMany();
    await prisma.movie.deleteMany();
    console.log('cleaned: test users, bookings, catalog');

    // ---------- Admin ----------
    await prisma.user.upsert({
        where: { email: 'admin@gmail.com' },
        update: {},
        create: {
            name: 'Admin',
            email: 'admin@gmail.com',
            password: await bcrypt.hash('admin', 10),
            role: 'ADMIN',
        },
    });

    // ---------- SePay config — để trống, admin điền tài khoản thật ----------
    await prisma.sepayConfig.upsert({
        where: { id: 1 },
        update: { accountNo: '', accountName: '' },
        create: { id: 1, bankBin: '970422', accountNo: '', accountName: '', enabled: true },
    });

    // ---------- Movies từ TMDB: đang chiếu + sắp chiếu ----------
    const nowPlaying = await tmdb<TmdbList>('/movie/now_playing?page=1');
    const upcoming = await tmdb<TmdbList>('/movie/upcoming?page=1');

    const picked = nowPlaying.results.slice(0, 10);
    const pickedUpcoming = upcoming.results
        .filter((m) => !picked.some((p) => p.id === m.id))
        .slice(0, 4);

    const movieIds: string[] = [];
    const upsertMovie = async (tmdbId: number, status: string) => {
        const det = await tmdb<TmdbDetail>(`/movie/${tmdbId}`);
        const id = `tmdb-${tmdbId}`;
        await prisma.movie.upsert({
            where: { id },
            update: {},
            create: {
                id,
                title: det.title,
                genre: det.genres.map((g) => g.name).join(', ') || 'Khác',
                duration: det.runtime ?? 100,
                year: Number(det.release_date?.slice(0, 4)) || new Date().getFullYear(),
                rating: Math.round(det.vote_average * 10) / 10,
                status,
                description: det.overview || null,
                poster: det.poster_path ? `${TMDB_IMG}${det.poster_path}` : null,
            },
        });
        return id;
    };

    for (const m of picked) movieIds.push(await upsertMovie(m.id, 'Đang chiếu'));
    for (const m of pickedUpcoming) await upsertMovie(m.id, 'Sắp chiếu');
    console.log(`movies: ${movieIds.length} đang chiếu + ${pickedUpcoming.length} sắp chiếu (TMDB)`);

    // ---------- Cinemas + rooms + showtimes ----------
    // Mỗi dòng: [index phim trong movieIds, ngày offset, giờ, trạng thái]
    type Slot = readonly [number, number, string, string];
    const cinemaSeeds: {
        name: string;
        address: string;
        rooms: { name: string; format: 'IMAX' | '3D' | '2D'; seats: number; showtimes: Slot[] }[];
    }[] = [
        {
            name: 'theMovies Nguyễn Du',
            address: '116 Nguyễn Du, Quận 1, TP.HCM',
            rooms: [
                {
                    name: 'Phòng 1', format: 'IMAX', seats: 220,
                    showtimes: [
                        [0, 0, '14:00', 'Đang bán'],
                        [0, 0, '17:30', 'Gần đầy'],
                        [1, 1, '21:00', 'Hết vé'],
                    ],
                },
                {
                    name: 'Phòng 2', format: '2D', seats: 120,
                    showtimes: [
                        [2, 0, '13:30', 'Đang bán'],
                        [2, 1, '16:00', 'Đang bán'],
                        [3, 1, '19:00', 'Gần đầy'],
                    ],
                },
                {
                    name: 'Phòng 3', format: '3D', seats: 150,
                    showtimes: [
                        [4, 2, '15:15', 'Đang bán'],
                        [5, 2, '18:45', 'Đang bán'],
                    ],
                },
            ],
        },
        {
            name: 'theMovies Quang Trung',
            address: '304 Quang Trung, Gò Vấp, TP.HCM',
            rooms: [
                {
                    name: 'Phòng 1', format: '2D', seats: 100,
                    showtimes: [
                        [3, 0, '14:30', 'Gần đầy'],
                        [3, 0, '17:45', 'Đang bán'],
                        [2, 1, '20:30', 'Đang bán'],
                    ],
                },
                {
                    name: 'Phòng 2', format: '3D', seats: 140,
                    showtimes: [
                        [0, 1, '16:15', 'Đang bán'],
                        [1, 2, '19:30', 'Gần đầy'],
                    ],
                },
            ],
        },
        {
            name: 'theMovies Hà Nội Center',
            address: '25 Bà Triệu, Hoàn Kiếm, Hà Nội',
            rooms: [
                {
                    name: 'Phòng 1', format: 'IMAX', seats: 250,
                    showtimes: [
                        [1, 0, '15:00', 'Gần đầy'],
                        [0, 0, '18:30', 'Đang bán'],
                        [0, 1, '21:45', 'Đang bán'],
                    ],
                },
                {
                    name: 'Phòng 2', format: '2D', seats: 90,
                    showtimes: [[5, 2, '19:15', 'Đang bán']],
                },
            ],
        },
    ];

    for (const c of cinemaSeeds) {
        const cinemaId = `seed-${c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
        const cinema = await prisma.cinema.upsert({
            where: { id: cinemaId },
            update: {},
            create: { id: cinemaId, name: c.name, address: c.address },
        });

        for (const [i, r] of c.rooms.entries()) {
            const room = await prisma.room.upsert({
                where: { id: `${cinema.id}-r${i + 1}` },
                update: {},
                create: {
                    id: `${cinema.id}-r${i + 1}`,
                    cinemaId: cinema.id,
                    name: r.name,
                    format: r.format,
                    seats: r.seats,
                },
            });
            for (const [movieIdx, offset, time, status] of r.showtimes) {
                const movieId = movieIds[movieIdx % movieIds.length];
                await prisma.showtime.upsert({
                    where: {
                        roomId_movieId_date_time: { roomId: room.id, movieId, date: dayOffset(offset), time },
                    },
                    update: {},
                    create: { roomId: room.id, movieId, date: dayOffset(offset), time, status },
                });
            }
        }
        console.log(`cinema ${c.name}: ${c.rooms.length} phòng`);
    }

    console.log('Seed done.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
