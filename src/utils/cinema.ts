import type { Cinema, Room, Showtime, TicketPrices } from '@/store/cinemaStore';
import type { SeatLayout, SeatTier } from '@/utils/seatLayout';

export const ROW_LABELS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export interface ShowtimeContext {
    cinema: Cinema;
    room: Room;
    showtime: Showtime;
}

export type PricedSeatTier = Exclude<SeatTier, 'empty'>;

export const getSeatLabel = (rowIndex: number, colIndex: number) =>
    `${ROW_LABELS[rowIndex] ?? rowIndex + 1}${colIndex + 1}`;

export const buildDefaultLayout = (seatCount: number): SeatLayout => {
    const safeSeatCount = Math.max(40, seatCount || 100);
    const cols = safeSeatCount >= 200 ? 14 : safeSeatCount >= 130 ? 12 : 10;
    const rows = Math.max(5, Math.ceil(safeSeatCount / cols));
    let remaining = rows * cols >= safeSeatCount ? safeSeatCount : rows * cols;

    const seats = Array.from({ length: rows }, (_, rowIndex) =>
        Array.from({ length: cols }, () => {
            if (remaining <= 0) return 'empty' as SeatTier;
            remaining -= 1;
            if (rowIndex === rows - 1) return 'couple' as SeatTier;
            if (rowIndex >= rows - 3) return 'vip' as SeatTier;
            return 'standard' as SeatTier;
        }),
    );

    return { rows, cols, seats };
};

export const getRoomTicketPrices = (
    room: Room,
    defaultPrices: TicketPrices,
    formatSurcharge: Record<Room['format'], number>,
): TicketPrices => {
    const base = room.prices ?? defaultPrices;
    const surcharge = formatSurcharge[room.format] ?? 0;

    return {
        standard: base.standard + surcharge,
        vip: base.vip + surcharge,
        couple: base.couple + surcharge,
    };
};

export const findShowtimeContext = (
    cinemas: Cinema[],
    cinemaId?: string,
    roomId?: string,
    showtimeId?: string,
): ShowtimeContext | null => {
    const cinema = cinemas.find((item) => item.id === cinemaId);
    const room = cinema?.rooms.find((item) => item.id === roomId);
    const showtime = room?.showtimes.find((item) => item.id === showtimeId);

    if (!cinema || !room || !showtime) return null;
    return { cinema, room, showtime };
};

export const formatCurrency = (value: number) =>
    new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND',
        maximumFractionDigits: 0,
    }).format(value);

const hashString = (value: string) => {
    let hash = 0;
    for (let index = 0; index < value.length; index += 1) {
        hash = (hash << 5) - hash + value.charCodeAt(index);
        hash |= 0;
    }
    return Math.abs(hash);
};

export const getSeededOccupiedSeatIds = (seed: string, layout: SeatLayout, desiredCount = 8) => {
    const availableSeats: string[] = [];

    layout.seats.forEach((row, rowIndex) => {
        row.forEach((tier, colIndex) => {
            if (tier !== 'empty') availableSeats.push(getSeatLabel(rowIndex, colIndex));
        });
    });

    const occupied = new Set<string>();
    if (availableSeats.length === 0) return occupied;

    const initialHash = hashString(seed);
    let attempts = 0;
    while (occupied.size < Math.min(desiredCount, availableSeats.length) && attempts < availableSeats.length * 2) {
        const index = (initialHash + attempts * 7) % availableSeats.length;
        occupied.add(availableSeats[index]);
        attempts += 1;
    }

    return occupied;
};
