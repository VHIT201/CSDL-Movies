import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SeatPriceTier } from './cinemaStore';

export interface BookingShowtime {
    cinemaId: string;
    cinemaName: string;
    cinemaAddress: string;
    roomId: string;
    roomName: string;
    roomFormat: '2D' | '3D' | 'IMAX';
    showtimeId: string;
    movie: string;
    /** Ngày chiếu YYYY-MM-DD — vé cũ không có thì coi như hôm nay */
    date?: string;
    time: string;
}

export interface BookingSeat {
    id: string;
    tier: SeatPriceTier;
    price: number;
}

export interface CustomerInfo {
    name: string;
    email: string;
    phone: string;
}

export type PaymentMethod = 'card' | 'momo' | 'cash' | 'sepay';

export type BookingStatus =
    | 'Đã thanh toán'
    | 'Chờ thanh toán'
    | 'Đã hủy'
    | 'Chờ hoàn vé'
    | 'Đã hoàn tiền'
    | 'Từ chối hoàn';

export interface Booking {
    id: string;
    showtime: BookingShowtime;
    seats: BookingSeat[];
    customer: CustomerInfo;
    paymentMethod: PaymentMethod;
    total: number;
    status: BookingStatus;
    createdAt: string;
    /** Thời điểm admin soát vé xác nhận vào cửa */
    checkedInAt?: string;
}

interface BookingStore {
    selectedShowtime: BookingShowtime | null;
    selectedSeats: BookingSeat[];
    bookings: Booking[];
    selectShowtime: (showtime: BookingShowtime) => void;
    toggleSeat: (seat: BookingSeat) => void;
    clearSelection: () => void;
    createBooking: (customer: CustomerInfo, paymentMethod: PaymentMethod) => Booking;
    /** Đổi trạng thái vé — dùng cho admin xác nhận thanh toán / hủy vé */
    setBookingStatus: (bookingId: string, status: BookingStatus) => void;
    /** User gửi yêu cầu hoàn vé — chỉ áp dụng cho đơn đã thanh toán */
    requestRefund: (bookingId: string) => void;
    /** Admin duyệt hoặc từ chối yêu cầu hoàn vé */
    resolveRefund: (bookingId: string, approve: boolean) => void;
    /** Admin soát vé tại rạp — ghi nhận thời điểm vào cửa */
    checkInBooking: (bookingId: string) => void;
}

export const useBookingStore = create<BookingStore>()(
    persist(
        (set, get) => ({
            selectedShowtime: null,
            selectedSeats: [],
            bookings: [],

            selectShowtime: (showtime) =>
                set((state) => ({
                    selectedShowtime: showtime,
                    selectedSeats:
                        state.selectedShowtime?.showtimeId === showtime.showtimeId ? state.selectedSeats : [],
                })),

            toggleSeat: (seat) =>
                set((state) => {
                    const exists = state.selectedSeats.some((item) => item.id === seat.id);
                    return {
                        selectedSeats: exists
                            ? state.selectedSeats.filter((item) => item.id !== seat.id)
                            : [...state.selectedSeats, seat].sort((a, b) => a.id.localeCompare(b.id)),
                    };
                }),

            clearSelection: () => set({ selectedShowtime: null, selectedSeats: [] }),

            createBooking: (customer, paymentMethod) => {
                const { selectedShowtime, selectedSeats } = get();
                if (!selectedShowtime || selectedSeats.length === 0) {
                    throw new Error('Vui lòng chọn suất chiếu và ghế trước khi thanh toán.');
                }

                const booking: Booking = {
                    id: `BK-${Date.now().toString(36).toUpperCase()}`,
                    showtime: selectedShowtime,
                    seats: selectedSeats,
                    customer,
                    paymentMethod,
                    total: selectedSeats.reduce((sum, seat) => sum + seat.price, 0),
                    status:
                        paymentMethod === 'cash' || paymentMethod === 'sepay'
                            ? 'Chờ thanh toán'
                            : 'Đã thanh toán',
                    createdAt: new Date().toISOString(),
                };

                set((state) => ({
                    bookings: [booking, ...state.bookings],
                    selectedShowtime: null,
                    selectedSeats: [],
                }));

                return booking;
            },

            setBookingStatus: (bookingId, status) =>
                set((state) => ({
                    bookings: state.bookings.map((booking) =>
                        booking.id === bookingId ? { ...booking, status } : booking,
                    ),
                })),

            requestRefund: (bookingId) =>
                set((state) => ({
                    bookings: state.bookings.map((booking) =>
                        booking.id === bookingId && booking.status === 'Đã thanh toán'
                            ? { ...booking, status: 'Chờ hoàn vé' as const }
                            : booking,
                    ),
                })),

            resolveRefund: (bookingId, approve) =>
                set((state) => ({
                    bookings: state.bookings.map((booking) =>
                        booking.id === bookingId && booking.status === 'Chờ hoàn vé'
                            ? { ...booking, status: approve ? ('Đã hoàn tiền' as const) : ('Từ chối hoàn' as const) }
                            : booking,
                    ),
                })),

            checkInBooking: (bookingId) =>
                set((state) => ({
                    bookings: state.bookings.map((booking) =>
                        booking.id === bookingId
                            ? { ...booking, checkedInAt: new Date().toISOString() }
                            : booking,
                    ),
                })),
        }),
        { name: 'booking-storage' },
    ),
);
