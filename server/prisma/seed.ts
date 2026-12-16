import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const dayOffset = (offset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    d.setHours(0, 0, 0, 0);
    return d;
};

async function main() {
    // ---------- Admin + user demo ----------
    const admin = await prisma.user.upsert({
        where: { email: 'admin@gmail.com' },
        update: {},
        create: {
            name: 'Admin',
            email: 'admin@gmail.com',
            password: await bcrypt.hash('admin', 10),
            role: 'ADMIN',
        },
    });
    console.log('admin:', admin.email);

    // ---------- SePay config placeholder ----------
    await prisma.sepayConfig.upsert({
        where: { id: 1 },
        update: {},
        create: { id: 1, bankBin: '970422', accountNo: '', accountName: '', enabled: true },
    });

    // ---------- Movies ----------
    const movieData = [
        { title: 'Gladiator II', genre: 'Hành động', duration: 148, year: 2024, rating: 7.2 },
        { title: 'Deadpool & Wolverine', genre: 'Hành động', duration: 128, year: 2024, rating: 7.8 },
        { title: 'Moana 2', genre: 'Hoạt hình', duration: 100, year: 2024, rating: 7.0 },
        { title: 'Wicked', genre: 'Nhạc kịch', duration: 160, year: 2024, rating: 8.1 },
        { title: 'Venom: The Last Dance', genre: 'Hành động', duration: 109, year: 2024, rating: 6.5 },
        { title: 'Red One', genre: 'Hành động', duration: 123, year: 2024, rating: 6.8 },
        { title: 'Dune: Part Two', genre: 'Khoa học viễn tưởng', duration: 166, year: 2024, rating: 8.5 },
        { title: 'Inside Out 2', genre: 'Hoạt hình', duration: 96, year: 2024, rating: 7.6 },
    ];
    const movies = new Map<string, string>();
    for (const m of movieData) {
        const movie = await prisma.movie.upsert({
            where: { id: `seed-${m.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` },
            update: {},
            create: { id: `seed-${m.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, ...m, status: 'Đang chiếu' },
        });
        movies.set(m.title, movie.id);
    }

    // ---------- Cinemas + rooms + showtimes ----------
    const cinemaSeeds = [
        {
            name: 'theMovies Nguyễn Du',
            address: '116 Nguyễn Du, Quận 1, TP.HCM',
            rooms: [
                {
                    name: 'Phòng 1', format: 'IMAX', seats: 220,
                    showtimes: [
                        ['Gladiator II', 0, '14:00', 'Đang bán'],
                        ['Gladiator II', 0, '17:30', 'Gần đầy'],
                        ['Deadpool & Wolverine', 1, '21:00', 'Hết vé'],
                    ],
                },
                {
                    name: 'Phòng 2', format: '2D', seats: 120,
                    showtimes: [
                        ['Moana 2', 0, '13:30', 'Đang bán'],
                        ['Moana 2', 1, '16:00', 'Đang bán'],
                        ['Wicked', 1, '19:00', 'Gần đầy'],
                    ],
                },
                {
                    name: 'Phòng 3', format: '3D', seats: 150,
                    showtimes: [
                        ['Venom: The Last Dance', 2, '15:15', 'Đang bán'],
                        ['Red One', 2, '18:45', 'Đang bán'],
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
                        ['Wicked', 0, '14:30', 'Gần đầy'],
                        ['Wicked', 0, '17:45', 'Đang bán'],
                        ['Moana 2', 1, '20:30', 'Đang bán'],
                    ],
                },
                {
                    name: 'Phòng 2', format: '3D', seats: 140,
                    showtimes: [
                        ['Gladiator II', 1, '16:15', 'Đang bán'],
                        ['Deadpool & Wolverine', 2, '19:30', 'Gần đầy'],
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
                        ['Deadpool & Wolverine', 0, '15:00', 'Gần đầy'],
                        ['Gladiator II', 0, '18:30', 'Đang bán'],
                        ['Gladiator II', 1, '21:45', 'Đang bán'],
                    ],
                },
                {
                    name: 'Phòng 2', format: '2D', seats: 90,
                    showtimes: [['Red One', 2, '19:15', 'Đang bán']],
                },
            ],
        },
    ] as const;

    for (const c of cinemaSeeds) {
        const cinema = await prisma.cinema.upsert({
            where: { id: `seed-${c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` },
            update: {},
            create: { id: `seed-${c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name: c.name, address: c.address },
        });

        for (const [i, r] of c.rooms.entries()) {
            const room = await prisma.room.create({
                data: { cinemaId: cinema.id, name: r.name, format: r.format, seats: r.seats },
            });
            for (const [movieTitle, offset, time, status] of r.showtimes) {
                await prisma.showtime.upsert({
                    where: {
                        roomId_movieId_date_time: {
                            roomId: room.id,
                            movieId: movies.get(movieTitle)!,
                            date: dayOffset(offset),
                            time,
                        },
                    },
                    update: {},
                    create: {
                        roomId: room.id,
                        movieId: movies.get(movieTitle)!,
                        date: dayOffset(offset),
                        time,
                        status,
                    },
                });
            }
            console.log(`room ${cinema.name}/${r.name} seeded (${i + 1})`);
        }
    }

    console.log('Seed done.');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());
