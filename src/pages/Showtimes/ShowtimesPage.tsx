import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronRight, Clock3, MapPin, Search, Ticket } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useCinemaStore } from '@/store/cinemaStore';
import { useBookingStore } from '@/store/bookingStore';
import type { Cinema, Room, Showtime } from '@/store/cinemaStore';
import { cn } from '@/utils';

const SHOWTIME_STATUS_STYLE: Record<Showtime['status'], string> = {
    'Đang bán': 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400',
    'Gần đầy': 'border-amber-500/30 bg-amber-500/15 text-amber-400',
    'Hết vé': 'border-red-main/30 bg-red-main/15 text-red-main',
};

const FORMAT_STYLE: Record<Room['format'], string> = {
    IMAX: 'border-red-main/30 bg-red-main/15 text-red-main',
    '3D': 'border-violet-400/30 bg-violet-500/15 text-violet-300',
    '2D': 'border-white/15 bg-white/10 text-gray-300',
};

const toIsoDate = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const todayIso = toIsoDate(new Date());
const currentTime = new Date().toTimeString().slice(0, 5);

const DATE_OPTIONS = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return {
        iso: toIsoDate(d),
        label: i === 0 ? 'Hôm nay' : i === 1 ? 'Ngày mai' : d.toLocaleDateString('vi-VN', { weekday: 'short' }),
        day: d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' }),
    };
});

const ShowtimesPage: React.FC = () => {
    const navigate = useNavigate();
    const cinemas = useCinemaStore((state) => state.cinemas);
    const selectShowtime = useBookingStore((state) => state.selectShowtime);
    const [query, setQuery] = useState('');
    const [cinemaFilter, setCinemaFilter] = useState('all');
    const [movieFilter, setMovieFilter] = useState('all');
    const [dateFilter, setDateFilter] = useState(todayIso);

    const allMovies = useMemo(
        () =>
            Array.from(
                new Set(cinemas.flatMap((cinema) => cinema.rooms.flatMap((room) => room.showtimes.map((item) => item.movie)))),
            ).sort(),
        [cinemas],
    );

    const visibleCinemas = useMemo(() => {
        const keyword = query.trim().toLowerCase();

        return cinemas
            .map((cinema) => {
                if (cinemaFilter !== 'all' && cinema.id !== cinemaFilter) return null;

                const cinemaMatches =
                    !keyword ||
                    cinema.name.toLowerCase().includes(keyword) ||
                    cinema.address.toLowerCase().includes(keyword);

                const rooms = cinema.rooms
                    .map((room) => ({
                        ...room,
                        showtimes: room.showtimes.filter((showtime) => {
                            const showDate = showtime.date ?? todayIso;
                            const matchesDate = showDate === dateFilter;
                            const matchesMovie = movieFilter === 'all' || showtime.movie === movieFilter;
                            const matchesKeyword = !keyword || cinemaMatches || showtime.movie.toLowerCase().includes(keyword);
                            // Suất trong ngày hôm nay mà đã qua giờ chiếu thì ẩn
                            const notExpired = showDate > todayIso || showtime.time > currentTime;
                            return matchesDate && matchesMovie && matchesKeyword && notExpired;
                        }),
                    }))
                    .filter((room) => room.showtimes.length > 0);

                if (rooms.length === 0) return null;
                if (keyword && !cinemaMatches && rooms.length === 0) return null;

                return { ...cinema, rooms };
            })
            .filter((cinema): cinema is Cinema => cinema !== null);
    }, [cinemas, query, cinemaFilter, movieFilter, dateFilter]);

    const totalShowtimes = visibleCinemas.reduce(
        (sum, cinema) => sum + cinema.rooms.reduce((roomSum, room) => roomSum + room.showtimes.length, 0),
        0,
    );

    const handleSelectShowtime = (cinema: Cinema, room: Room, showtime: Showtime) => {
        selectShowtime({
            cinemaId: cinema.id,
            cinemaName: cinema.name,
            cinemaAddress: cinema.address,
            roomId: room.id,
            roomName: room.name,
            roomFormat: room.format,
            showtimeId: showtime.id,
            movie: showtime.movie,
            date: showtime.date,
            time: showtime.time,
        });
        navigate(`/booking/${cinema.id}/${room.id}/${showtime.id}/seats`);
    };

    return (
        <main className="min-h-dvh w-full bg-black-main px-4 pb-20 pt-28 md:px-8 xl:px-16">
            <div className="mx-auto max-w-screen-2xl">
                <div className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
                    <div className="max-w-2xl text-left">
                        <p className="mb-3 inline-flex items-center gap-2 rounded-lg border border-red-main/30 bg-red-main/10 px-3 py-1 text-sm font-semibold text-red-main">
                            <Ticket className="size-4" />
                            Đặt vé xem phim
                        </p>
                        <h1 className="text-balance text-3xl font-bold text-white md:text-5xl">Chọn rạp và suất chiếu</h1>
                        <p className="text-pretty mt-3 text-sm leading-6 text-gray-400 md:text-base">
                            Chọn suất chiếu phù hợp, sau đó chọn ghế và hoàn tất thanh toán trong vài bước.
                        </p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/[0.045] px-5 py-4 text-left">
                        <p className="text-sm text-gray-500">Suất chiếu khả dụng</p>
                        <p className="mt-1 text-3xl font-bold tabular-nums text-white">{totalShowtimes}</p>
                    </div>
                </div>

                <div className="mb-6 rounded-lg border border-white/10 bg-white/[0.045] p-4 shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                        <label className="relative min-w-0 flex-1">
                            <span className="sr-only">Tìm rạp, địa chỉ hoặc phim</span>
                            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-gray-500" />
                            <input
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder="Tìm theo rạp, địa chỉ hoặc tên phim..."
                                className="h-11 w-full rounded-lg border border-white/10 bg-black/40 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-gray-500 focus:border-red-main/50"
                            />
                        </label>
                        <Select value={cinemaFilter} onValueChange={setCinemaFilter}>
                            <SelectTrigger className="h-11 lg:w-64">
                                <SelectValue placeholder="Tất cả rạp" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Tất cả rạp</SelectItem>
                                {cinemas.map((cinema) => (
                                    <SelectItem key={cinema.id} value={cinema.id}>
                                        {cinema.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Select value={movieFilter} onValueChange={setMovieFilter}>
                            <SelectTrigger className="h-11 lg:w-56">
                                <SelectValue placeholder="Tất cả phim" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">Tất cả phim</SelectItem>
                                {allMovies.map((movie) => (
                                    <SelectItem key={movie} value={movie}>
                                        {movie}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                        {DATE_OPTIONS.map((d) => (
                            <button
                                key={d.iso}
                                type="button"
                                onClick={() => setDateFilter(d.iso)}
                                className={cn(
                                    'flex flex-col items-center rounded-lg border px-4 py-2 transition',
                                    dateFilter === d.iso
                                        ? 'border-red-main bg-red-main/15 text-white'
                                        : 'border-white/10 bg-black/40 text-gray-400 hover:border-white/30 hover:text-white',
                                )}
                            >
                                <span className="text-xs font-semibold">{d.label}</span>
                                <span className="mt-0.5 text-[11px] tabular-nums text-gray-500">{d.day}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="space-y-5">
                    {visibleCinemas.map((cinema) => (
                        <section
                            key={cinema.id}
                            className="overflow-hidden rounded-lg border border-white/10 bg-white/[0.045] shadow-[0_8px_30px_rgba(0,0,0,0.35)]"
                        >
                            <div className="flex flex-col gap-3 border-b border-white/10 px-5 py-5 md:flex-row md:items-center md:justify-between">
                                <div className="text-left">
                                    <h2 className="text-balance text-xl font-bold text-white">{cinema.name}</h2>
                                    <p className="mt-1 flex items-center gap-2 text-sm text-gray-500">
                                        <MapPin className="size-4 shrink-0" />
                                        {cinema.address}
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 text-xs text-gray-400">
                                    <span className="rounded-lg bg-white/10 px-3 py-1 tabular-nums">{cinema.rooms.length} phòng</span>
                                    <span className="rounded-lg bg-red-main/15 px-3 py-1 font-semibold text-red-main">
                                        {DATE_OPTIONS.find((d) => d.iso === dateFilter)?.label} ·{' '}
                                        {DATE_OPTIONS.find((d) => d.iso === dateFilter)?.day}
                                    </span>
                                </div>
                            </div>

                            <div className="divide-y divide-white/5">
                                {cinema.rooms.map((room) => {
                                    const groupedShowtimes = room.showtimes.reduce<Record<string, Showtime[]>>((acc, showtime) => {
                                        (acc[showtime.movie] ??= []).push(showtime);
                                        return acc;
                                    }, {});

                                    return (
                                        <div key={room.id} className="px-5 py-5">
                                            <div className="mb-4 flex flex-wrap items-center gap-2 text-left">
                                                <h3 className="text-base font-semibold text-white">{room.name}</h3>
                                                <span className={cn('rounded-lg border px-2.5 py-1 text-xs font-bold', FORMAT_STYLE[room.format])}>
                                                    {room.format}
                                                </span>
                                                <span className="text-xs tabular-nums text-gray-500">{room.seats} ghế</span>
                                                {(room.status ?? 'active') === 'maintenance' && (
                                                    <span className="rounded-lg border border-amber-500/30 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-400">
                                                        Đang bảo trì
                                                    </span>
                                                )}
                                            </div>

                                            <div className="space-y-4">
                                                {Object.entries(groupedShowtimes).map(([movie, showtimes]) => (
                                                    <div key={movie} className="grid gap-3 lg:grid-cols-[240px_1fr] lg:items-start">
                                                        <div className="text-left">
                                                            <p className="truncate text-sm font-semibold text-gray-200">{movie}</p>
                                                            <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-500">
                                                                <CalendarDays className="size-3.5" />
                                                                {DATE_OPTIONS.find((d) => d.iso === dateFilter)?.label},{' '}
                                                                {new Date(`${dateFilter}T00:00:00`).toLocaleDateString('vi-VN')}
                                                            </p>
                                                        </div>
                                                        <div className="flex flex-wrap gap-2.5">
                                                            {showtimes
                                                                .slice()
                                                                .sort((a, b) => a.time.localeCompare(b.time))
                                                                .map((showtime) => {
                                                                    const disabled =
                                                                        showtime.status === 'Hết vé' ||
                                                                        (room.status ?? 'active') === 'maintenance';

                                                                    return (
                                                                        <button
                                                                            key={showtime.id}
                                                                            type="button"
                                                                            disabled={disabled}
                                                                            onClick={() => handleSelectShowtime(cinema, room, showtime)}
                                                                            className={cn(
                                                                                'group flex min-w-28 items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition',
                                                                                disabled
                                                                                    ? 'cursor-not-allowed border-white/5 bg-white/[0.03] text-gray-600'
                                                                                    : 'border-white/10 bg-black/40 text-white hover:border-red-main/60 hover:bg-red-main/10',
                                                                            )}
                                                                        >
                                                                            <span>
                                                                                <span className="flex items-center gap-1.5 text-sm font-bold tabular-nums">
                                                                                    <Clock3 className="size-4" />
                                                                                    {showtime.time}
                                                                                </span>
                                                                                <span
                                                                                    className={cn(
                                                                                        'mt-1 inline-flex rounded-lg border px-2 py-0.5 text-[11px] font-semibold',
                                                                                        SHOWTIME_STATUS_STYLE[showtime.status],
                                                                                    )}
                                                                                >
                                                                                    {showtime.status}
                                                                                </span>
                                                                            </span>
                                                                            {!disabled && (
                                                                                <ChevronRight className="size-4 text-gray-500 transition group-hover:translate-x-0.5 group-hover:text-red-main" />
                                                                            )}
                                                                        </button>
                                                                    );
                                                                })}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    ))}

                    {visibleCinemas.length === 0 && (
                        <div className="rounded-lg border border-white/10 bg-white/[0.045] px-6 py-20 text-center">
                            <p className="text-xl font-semibold text-white">Không tìm thấy suất chiếu phù hợp</p>
                            <p className="mt-2 text-sm text-gray-500">Thử thay đổi từ khóa hoặc bộ lọc để xem thêm kết quả.</p>
                            <button
                                type="button"
                                onClick={() => {
                                    setQuery('');
                                    setCinemaFilter('all');
                                    setMovieFilter('all');
                                }}
                                className="mt-6 rounded-lg bg-red-main px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-main/90"
                            >
                                Xóa bộ lọc
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </main>
    );
};

export default ShowtimesPage;
