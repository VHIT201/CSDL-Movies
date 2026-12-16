import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SeatLayout } from '@/utils/seatLayout';
import { countSeats } from '@/utils/seatLayout';
import { api } from '@/network/api';
import { useMovieStore } from './movieStore';

// Types
export interface Showtime {
    id: string;
    movie: string;
    /** Ngày chiếu dạng YYYY-MM-DD — suất cũ không có date được coi là chiếu hôm nay */
    date?: string;
    time: string;
    status: 'Đang bán' | 'Gần đầy' | 'Hết vé';
}

export type SeatPriceTier = 'standard' | 'vip' | 'couple';
export type TicketPrices = Record<SeatPriceTier, number>;

export interface Room {
    id: string;
    name: string;
    format: '2D' | '3D' | 'IMAX';
    seats: number;
    layout?: SeatLayout;
    prices?: TicketPrices;
    /** Mặc định coi là 'active' khi chưa set */
    status?: 'active' | 'maintenance';
    showtimes: Showtime[];
}

export interface Cinema {
    id: string;
    name: string;
    address: string;
    rooms: Room[];
}

// Shape trả về từ GET /api/cinemas
interface ApiShowtime {
    id: string;
    movieId: string;
    movie: { title: string };
    date: string;
    time: string;
    status: Showtime['status'];
}

interface ApiRoom {
    id: string;
    name: string;
    format: Room['format'];
    seats: number;
    layout?: SeatLayout | null;
    prices?: TicketPrices | null;
    status?: Room['status'];
    showtimes: ApiShowtime[];
}

interface ApiCinema {
    id: string;
    name: string;
    address: string;
    rooms: ApiRoom[];
}

const mapCinema = (cinema: ApiCinema): Cinema => ({
    id: cinema.id,
    name: cinema.name,
    address: cinema.address,
    rooms: cinema.rooms.map((room) => ({
        id: room.id,
        name: room.name,
        format: room.format,
        seats: room.seats,
        layout: room.layout ?? undefined,
        prices: room.prices ?? undefined,
        status: room.status ?? 'active',
        showtimes: room.showtimes.map((showtime) => ({
            id: showtime.id,
            movie: showtime.movie.title,
            date: showtime.date?.slice(0, 10),
            time: showtime.time,
            status: showtime.status,
        })),
    })),
});

const DEFAULT_PRICES: TicketPrices = { standard: 80000, vip: 120000, couple: 180000 };
const DEFAULT_FORMAT_SURCHARGE: Record<Room['format'], number> = {
    '2D': 0,
    '3D': 20000,
    IMAX: 50000,
};

interface CinemaStore {
    cinemas: Cinema[];
    loaded: boolean;
    /** Giá mặc định theo hạng ghế (áp cho phòng không override) — config local */
    defaultPrices: TicketPrices;
    /** Phụ thu theo format phòng — cộng vào giá hạng ghế — config local */
    formatSurcharge: Record<Room['format'], number>;
    /** Tải danh sách rạp/phòng/suất chiếu từ API */
    fetchCinemas: () => Promise<void>;
    setDefaultPrices: (prices: TicketPrices) => void;
    setFormatSurcharge: (surcharge: Record<Room['format'], number>) => void;
    setRoomPrices: (cinemaId: string, roomId: string, prices: TicketPrices | undefined) => void;
    /** Tạo theo lô: phim × nhiều phòng × nhiều giờ */
    addShowtimes: (cinemaId: string, roomIds: string[], movie: string, times: string[], date?: string) => void;
    updateShowtime: (
        cinemaId: string,
        roomId: string,
        showtimeId: string,
        updates: Partial<Pick<Showtime, 'movie' | 'date' | 'time' | 'status'>>,
    ) => void;
    removeShowtime: (cinemaId: string, roomId: string, showtimeId: string) => void;
    saveSeatMap: (cinemaId: string, roomId: string, layout: SeatLayout) => void;
    addRoom: (cinemaId: string, name: string, format: Room['format']) => void;
    updateRoom: (cinemaId: string, roomId: string, updates: { name?: string; format?: Room['format'] }) => void;
    toggleRoomStatus: (cinemaId: string, roomId: string) => void;
    removeRoom: (cinemaId: string, roomId: string) => void;
}

export const useCinemaStore = create<CinemaStore>()(
    persist(
        (set, get) => {
            /** Gọi API rồi refetch cinemas — lỗi chỉ log, UI giữ state cũ */
            const run = (fn: () => Promise<unknown>) => {
                void fn()
                    .then(() => get().fetchCinemas())
                    .catch((err) => console.error('Cinema mutation failed:', err));
            };

            return {
                cinemas: [],
                loaded: false,
                defaultPrices: DEFAULT_PRICES,
                formatSurcharge: DEFAULT_FORMAT_SURCHARGE,

                fetchCinemas: async () => {
                    const data = await api<ApiCinema[]>('/cinemas');
                    set({ cinemas: data.map(mapCinema), loaded: true });
                },

                setDefaultPrices: (prices) => set({ defaultPrices: prices }),
                setFormatSurcharge: (surcharge) => set({ formatSurcharge: surcharge }),

                setRoomPrices: (cinemaId, roomId, prices) =>
                    run(() =>
                        api(`/cinemas/${cinemaId}/rooms/${roomId}`, {
                            method: 'PUT',
                            body: { prices: prices ?? null },
                        }),
                    ),

                addShowtimes: (_cinemaId, roomIds, movie, times, date) => {
                    const movieId = useMovieStore
                        .getState()
                        .movies.find((m) => m.title === movie)?.id;
                    if (!movieId) {
                        console.error(`Không tìm thấy phim "${movie}" trong catalog`);
                        return;
                    }
                    run(() =>
                        api('/showtimes/batch', {
                            method: 'POST',
                            body: { roomIds, movieId, date: date ?? new Date().toISOString().slice(0, 10), times },
                        }),
                    );
                },

                updateShowtime: (_cinemaId, _roomId, showtimeId, updates) => {
                    const { movie, date, ...rest } = updates;
                    const movieId = movie
                        ? useMovieStore.getState().movies.find((m) => m.title === movie)?.id
                        : undefined;
                    run(() =>
                        api(`/showtimes/${showtimeId}`, {
                            method: 'PUT',
                            body: { ...rest, date, ...(movieId ? { movieId } : {}) },
                        }),
                    );
                },

                removeShowtime: (_cinemaId, _roomId, showtimeId) =>
                    run(() => api(`/showtimes/${showtimeId}`, { method: 'DELETE' })),

                saveSeatMap: (cinemaId, roomId, layout) =>
                    run(() =>
                        api(`/cinemas/${cinemaId}/rooms/${roomId}`, {
                            method: 'PUT',
                            body: { layout, seats: countSeats(layout) },
                        }),
                    ),

                addRoom: (cinemaId, name, format) =>
                    run(() =>
                        api(`/cinemas/${cinemaId}/rooms`, {
                            method: 'POST',
                            body: { name, format },
                        }),
                    ),

                updateRoom: (cinemaId, roomId, updates) =>
                    run(() =>
                        api(`/cinemas/${cinemaId}/rooms/${roomId}`, {
                            method: 'PUT',
                            body: updates,
                        }),
                    ),

                toggleRoomStatus: (cinemaId, roomId) => {
                    const room = get()
                        .cinemas.find((c) => c.id === cinemaId)
                        ?.rooms.find((r) => r.id === roomId);
                    if (!room) return;
                    const status = (room.status ?? 'active') === 'maintenance' ? 'active' : 'maintenance';
                    run(() =>
                        api(`/cinemas/${cinemaId}/rooms/${roomId}`, {
                            method: 'PUT',
                            body: { status },
                        }),
                    );
                },

                removeRoom: (cinemaId, roomId) =>
                    run(() => api(`/cinemas/${cinemaId}/rooms/${roomId}`, { method: 'DELETE' })),
            };
        },
        {
            name: 'cinema-storage-v2',
            // Chỉ persist config giá — danh sách rạp luôn lấy từ API
            partialize: (state) => ({
                defaultPrices: state.defaultPrices,
                formatSurcharge: state.formatSurcharge,
            }),
        },
    ),
);
