export type SeatTier = 'standard' | 'vip' | 'couple' | 'empty';

export interface SeatLayout {
    rows: number;
    cols: number;
    seats: SeatTier[][];
}

export const countSeats = (layout: SeatLayout): number =>
    layout.seats.flat().filter((seat) => seat !== 'empty').length;
