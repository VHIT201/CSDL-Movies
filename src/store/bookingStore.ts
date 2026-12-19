import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SeatPriceTier } from './cinemaStore';
import { api } from '@/network/api';
import { useAuthStore } from './authStore';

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

// Shape trả về từ API bookings
export interface ApiBooking {
    id: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    paymentMethod: PaymentMethod;
    total: number;
    status: BookingStatus;
    createdAt: string;
    checkedInAt?: string | null;
    seats: { seatId: string; tier: SeatPriceTier; price: number }[];
    showtime: {
        id: string;
        date: string;
        time: string;
        movie: { title: string };
        room: {
            id: string;
            name: string;
            format: BookingShowtime['roomFormat'];
            cinema: { id: string; name: string; address: string };
        };
    };
}

export const mapBooking = (b: ApiBooking): Booking => ({
    id: b.id,
    showtime: {
        cinemaId: b.showtime.room.cinema.id,
        cinemaName: b.showtime.room.cinema.name,
        cinemaAddress: b.showtime.room.cinema.address,
        roomId: b.showtime.room.id,
        roomName: b.showtime.room.name,
        roomFormat: b.showtime.room.format,
        showtimeId: b.showtime.id,
        movie: b.showtime.movie.title,
        date: b.showtime.date?.slice(0, 10),
        time: b.showtime.time,
    },
    seats: b.seats.map((s) => ({ id: s.seatId, tier: s.tier, price: s.price })),
    customer: { name: b.customerName, email: b.customerEmail, phone: b.customerPhone },
    paymentMethod: b.paymentMethod,
    total: b.total,
    status: b.status,
    createdAt: b.createdAt,
    checkedInAt: b.checkedInAt ?? undefined,
});

const upsert = (list: Booking[], booking: Booking) => {
    const index = list.findIndex((item) => item.id === booking.id);
    if (index === -1) return [booking, ...list];
    const next = [...list];
    next[index] = booking;
    return next;
};

interface BookingStore {
    selectedShowtime: BookingShowtime | null;
    selectedSeats: BookingSeat[];
    bookings: Booking[];
    selectShowtime: (showtime: BookingShowtime) => void;
    toggleSeat: (seat: BookingSeat) => void;
    clearSelection: () => void;
    /** Admin: tất cả đơn — user: đơn của mình — guest: giữ local */
    refreshBookings: () => Promise<void>;
    createBooking: (customer: CustomerInfo, paymentMethod: PaymentMethod) => Promise<Booking>;
    /** Admin: đổi trạng thái vé (xác nhận thanh toán / hủy) */
    setBookingStatus: (bookingId: string, status: BookingStatus) => Promise<void>;
    /** User gửi yêu cầu hoàn vé */
    requestRefund: (bookingId: string) => Promise<void>;
    /** Admin duyệt hoặc từ chối hoàn vé */
    resolveRefund: (bookingId: string, approve: boolean) => Promise<void>;
    /** Admin soát vé tại rạp */
    checkInBooking: (bookingId: string) => Promise<void>;
    /** Tra cứu vé qua API — dùng khi vé chưa có trong store (đặt sau khi admin mở trang) */
    lookupBooking: (bookingId: string) => Promise<void>;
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

            refreshBookings: async () => {
                const user = useAuthStore.getState().currentUser;
                if (!user) return; // guest: giữ bookings local trong session
                try {
                    // Admin không preload toàn bộ đơn (hàng nghìn đơn) — trang admin fetch phân trang riêng
                    const data = await api<ApiBooking[]>('/bookings/mine');
                    const serverBookings = data.map(mapBooking);
                    set((state) => {
                        // Merge: server thắng — giữ lại booking local chưa có trên server (guest đặt chưa login)
                        const serverIds = new Set(serverBookings.map((b) => b.id));
                        const localOnly = state.bookings.filter((b) => !serverIds.has(b.id));
                        return { bookings: [...serverBookings, ...localOnly] };
                    });
                } catch (err) {
                    console.error('Không tải được danh sách vé:', err);
                }
            },

            createBooking: async (customer, paymentMethod) => {
                const { selectedShowtime, selectedSeats } = get();
                if (!selectedShowtime || selectedSeats.length === 0) {
                    throw new Error('Vui lòng chọn suất chiếu và ghế trước khi thanh toán.');
                }

                const created = await api<ApiBooking>('/bookings', {
                    method: 'POST',
                    body: {
                        showtimeId: selectedShowtime.showtimeId,
                        seats: selectedSeats.map((s) => ({ seatId: s.id, tier: s.tier, price: s.price })),
                        customer,
                        paymentMethod,
                    },
                });

                const booking = mapBooking(created);
                set((state) => ({
                    bookings: [booking, ...state.bookings],
                    selectedShowtime: null,
                    selectedSeats: [],
                }));
                return booking;
            },

            setBookingStatus: async (bookingId, status) => {
                try {
                    const updated = await api<ApiBooking>(`/bookings/${bookingId}/status`, {
                        method: 'PATCH',
                        body: { status },
                    });
                    set((state) => ({ bookings: upsert(state.bookings, mapBooking(updated)) }));
                } catch (err) {
                    console.error('Không đổi được trạng thái vé:', err);
                }
            },

            requestRefund: async (bookingId) => {
                // Throw để trang chi tiết vé hiển thị đúng lý do bị server từ chối
                const updated = await api<ApiBooking>(`/bookings/${bookingId}/refund`, { method: 'POST' });
                set((state) => ({ bookings: upsert(state.bookings, mapBooking(updated)) }));
            },

            resolveRefund: async (bookingId, approve) => {
                try {
                    const updated = await api<ApiBooking>(`/bookings/${bookingId}/resolve-refund`, {
                        method: 'POST',
                        body: { approve },
                    });
                    set((state) => ({ bookings: upsert(state.bookings, mapBooking(updated)) }));
                } catch (err) {
                    console.error('Không xử lý được yêu cầu hoàn vé:', err);
                }
            },

            checkInBooking: async (bookingId) => {
                try {
                    const updated = await api<ApiBooking>(`/bookings/${bookingId}/checkin`, { method: 'POST' });
                    set((state) => ({ bookings: upsert(state.bookings, mapBooking(updated)) }));
                } catch (err) {
                    console.error('Không soát được vé:', err);
                }
            },

            lookupBooking: async (bookingId) => {
                try {
                    const found = await api<ApiBooking>(`/bookings/${bookingId}`);
                    set((state) => ({ bookings: upsert(state.bookings, mapBooking(found)) }));
                } catch {
                    // Không tìm thấy — UI hiển thị trạng thái rỗng sẵn có
                }
            },
        }),
        { name: 'booking-storage-v2' },
    ),
);
