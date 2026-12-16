import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Armchair, ScreenShare, Ticket } from 'lucide-react';
import { useCinemaStore } from '@/store/cinemaStore';
import { useBookingStore } from '@/store/bookingStore';
import { api } from '@/network/api';
import type { SeatTier } from '@/utils/seatLayout';
import {
    buildDefaultLayout,
    findShowtimeContext,
    formatCurrency,
    getRoomTicketPrices,
    getSeatLabel,
    getSeededOccupiedSeatIds,
    ROW_LABELS,
} from '@/utils/cinema';
import { cn } from '@/utils';

const SEAT_STYLE: Record<SeatTier, string> = {
    standard: 'border-white/20 bg-white/10 text-gray-200 hover:border-white/60',
    vip: 'border-red-main/60 bg-red-main/25 text-red-100 hover:border-red-main',
    couple: 'border-violet-400/60 bg-violet-500/25 text-violet-100 hover:border-violet-300',
    empty: 'border-transparent bg-transparent text-transparent',
};

const TIER_LABEL: Record<Exclude<SeatTier, 'empty'>, string> = {
    standard: 'Ghế thường',
    vip: 'Ghế VIP',
    couple: 'Ghế đôi',
};

const SeatSelectionPage: React.FC = () => {
    const { cinemaId, roomId, showtimeId } = useParams<{
        cinemaId: string;
        roomId: string;
        showtimeId: string;
    }>();
    const navigate = useNavigate();
    const cinemas = useCinemaStore((state) => state.cinemas);
    const defaultPrices = useCinemaStore((state) => state.defaultPrices);
    const formatSurcharge = useCinemaStore((state) => state.formatSurcharge);
    const selectedShowtime = useBookingStore((state) => state.selectedShowtime);
    const selectedSeats = useBookingStore((state) => state.selectedSeats);
    const selectShowtime = useBookingStore((state) => state.selectShowtime);
    const toggleSeat = useBookingStore((state) => state.toggleSeat);

    const context = findShowtimeContext(cinemas, cinemaId, roomId, showtimeId);
    const cinema = context?.cinema;
    const room = context?.room;
    const showtime = context?.showtime;

    const showtimePayload = useMemo(() => {
        if (!cinema || !room || !showtime) return null;
        return {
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
        };
    }, [cinema, room, showtime]);

    useEffect(() => {
        if (showtimePayload && selectedShowtime?.showtimeId !== showtimePayload.showtimeId) {
            selectShowtime(showtimePayload);
        }
    }, [selectShowtime, selectedShowtime?.showtimeId, showtimePayload]);

    const layout = useMemo(() => (room ? room.layout ?? buildDefaultLayout(room.seats) : null), [room]);
    const prices = useMemo(
        () => (room ? getRoomTicketPrices(room, defaultPrices, formatSurcharge) : null),
        [defaultPrices, formatSurcharge, room],
    );

    // Ghế đã bán lấy từ backend — cộng thêm ghế seed trang trí
    const [soldSeatIds, setSoldSeatIds] = useState<string[]>([]);
    useEffect(() => {
        if (!showtimeId) return;
        api<{ seatId: string }[]>(`/showtimes/${showtimeId}/seats`)
            .then((seats) => setSoldSeatIds(seats.map((seat) => seat.seatId)))
            .catch((err) => console.error('Không tải được ghế đã bán:', err));
    }, [showtimeId]);

    const occupiedSeatIds = useMemo(() => {
        if (!layout || !showtime) return new Set<string>();
        const occupied = getSeededOccupiedSeatIds(showtime.id, layout);
        soldSeatIds.forEach((seatId) => occupied.add(seatId));
        return occupied;
    }, [layout, showtime, soldSeatIds]);

    if (!context || !layout || !prices || !cinema || !room || !showtime) {
        return (
            <main className="flex min-h-dvh items-center justify-center bg-black-main px-4">
                <div className="max-w-md rounded-lg border border-white/10 bg-white/[0.045] p-8 text-center">
                    <p className="text-2xl font-semibold text-white">Không tìm thấy suất chiếu</p>
                    <p className="mt-2 text-sm text-gray-500">Suất chiếu có thể đã thay đổi hoặc không còn khả dụng.</p>
                    <Link
                        to="/showtimes"
                        className="mt-6 inline-flex rounded-lg bg-red-main px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-main/90"
                    >
                        Chọn suất chiếu khác
                    </Link>
                </div>
            </main>
        );
    }

    const total = selectedSeats.reduce((sum, seat) => sum + seat.price, 0);
    const maxCols = Math.max(...layout.seats.map((row) => row.length));

    return (
        <main className="min-h-dvh w-full bg-black-main px-4 pb-20 pt-28 md:px-8 xl:px-16">
            <div className="mx-auto max-w-screen-2xl">
                <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                    <div className="text-left">
                        <Link
                            to="/showtimes"
                            className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-gray-400 transition hover:text-red-main"
                        >
                            <ArrowLeft className="size-4" />
                            Đổi suất chiếu
                        </Link>
                        <h1 className="text-balance text-3xl font-bold text-white md:text-5xl">Chọn ghế</h1>
                        <p className="text-pretty mt-3 max-w-2xl text-sm leading-6 text-gray-400 md:text-base">
                            {showtime.movie} · {cinema.name} · {room.name} ·{' '}
                            {showtime.date ? new Date(`${showtime.date}T00:00:00`).toLocaleDateString('vi-VN') : 'Hôm nay'} ·{' '}
                            {showtime.time}
                        </p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/[0.045] px-5 py-4 text-left">
                        <p className="text-sm text-gray-500">Tạm tính</p>
                        <p className="mt-1 text-3xl font-bold tabular-nums text-white">{formatCurrency(total)}</p>
                    </div>
                </div>

                <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
                    <section className="overflow-hidden rounded-lg border border-white/10 bg-white/[0.045] shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                        <div className="border-b border-white/10 px-5 py-5 text-left">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-lg border border-red-main/30 bg-red-main/15 px-3 py-1 text-xs font-bold text-red-main">
                                    {room.format}
                                </span>
                                <span className="rounded-lg bg-white/10 px-3 py-1 text-xs text-gray-300">{room.name}</span>
                                <span className="rounded-lg bg-white/10 px-3 py-1 text-xs tabular-nums text-gray-300">
                                    {room.seats} ghế
                                </span>
                            </div>
                        </div>

                        <div className="relative">
                            <div className="overflow-x-auto px-3 py-8 md:px-5">
                                <div className="mx-auto mb-8 min-w-max max-w-3xl text-center">
                                    <div className="mx-auto flex h-10 w-4/5 min-w-52 items-center justify-center rounded-b-[48px] border-t-4 border-red-main/80 bg-white/[0.03] md:h-12">
                                        <span className="flex items-center gap-2 text-[10px] font-bold uppercase text-gray-400 md:text-xs">
                                            <ScreenShare className="size-4" />
                                            Màn hình
                                        </span>
                                    </div>
                                </div>

                                <div className="mx-auto w-max min-w-max space-y-1.5 md:space-y-2">
                                    {layout.seats.map((seatRow, rowIndex) => (
                                        <div key={rowIndex} className="flex items-center justify-center gap-1.5 md:gap-2">
                                            <span className="w-4 shrink-0 text-[10px] font-bold text-gray-500 md:w-8 md:text-sm">
                                                {ROW_LABELS[rowIndex] ?? rowIndex + 1}
                                            </span>
                                            <div
                                                className="grid gap-1 md:gap-1.5"
                                                style={{ gridTemplateColumns: `repeat(${maxCols}, auto)` }}
                                            >
                                                {seatRow.map((tier, colIndex) => {
                                                    const seatId = getSeatLabel(rowIndex, colIndex);
                                                    const isEmpty = tier === 'empty';
                                                    const isOccupied = occupiedSeatIds.has(seatId);
                                                    const isSelected = selectedSeats.some((seat) => seat.id === seatId);
                                                    const seatNumber = seatRow.slice(0, colIndex + 1).filter((t) => t !== 'empty').length;

                                                    return (
                                                        <button
                                                            key={seatId}
                                                            type="button"
                                                            disabled={isEmpty || isOccupied}
                                                            aria-label={
                                                                tier === 'empty'
                                                                    ? `Lối đi ${seatId}`
                                                                    : `${seatId}, ${TIER_LABEL[tier]}, ${formatCurrency(prices[tier])}`
                                                            }
                                                            onClick={() => {
                                                                if (tier !== 'empty' && !isOccupied) {
                                                                    toggleSeat({ id: seatId, tier, price: prices[tier] });
                                                                }
                                                            }}
                                                            className={cn(
                                                                'flex size-6 items-center justify-center rounded-md border text-[9px] font-bold tabular-nums transition md:size-8 md:rounded-lg md:text-[11px]',
                                                                SEAT_STYLE[tier],
                                                                isSelected && 'border-red-main bg-red-main text-white hover:border-red-main',
                                                                isOccupied &&
                                                                    'cursor-not-allowed border-white/5 bg-white/[0.02] text-gray-600 opacity-40 line-through hover:border-white/5',
                                                                isEmpty && 'cursor-default',
                                                            )}
                                                        >
                                                            {tier !== 'empty' ? seatNumber : ''}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                            <span className="w-4 shrink-0 text-[10px] font-bold text-gray-500 md:w-8 md:text-sm">
                                                {ROW_LABELS[rowIndex] ?? rowIndex + 1}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-black-main/90 to-transparent md:hidden" />
                            <p className="pb-3 text-center text-[11px] text-gray-500 md:hidden">
                                Vuốt ngang để xem toàn bộ sơ đồ ghế
                            </p>
                            </div>

                            <div className="mt-2 flex flex-wrap items-center justify-center gap-4 px-3 pb-6 text-xs text-gray-400 md:px-5">
                                <span className="flex items-center gap-2">
                                    <span className="size-3 rounded border border-white/20 bg-white/10" />
                                    Thường · {formatCurrency(prices.standard)}
                                </span>
                                <span className="flex items-center gap-2">
                                    <span className="size-3 rounded border border-red-main/60 bg-red-main/25" />
                                    VIP · {formatCurrency(prices.vip)}
                                </span>
                                <span className="flex items-center gap-2">
                                    <span className="size-3 rounded border border-violet-400/60 bg-violet-500/25" />
                                    Đôi · {formatCurrency(prices.couple)}
                                </span>
                                <span className="flex items-center gap-2">
                                    <span className="size-3 rounded border border-white/5 bg-white/[0.04]" />
                                    Đã bán
                                </span>
                                <span className="flex items-center gap-2">
                                    <span className="size-3 rounded border border-red-main bg-red-main" />
                                    Đang chọn
                                </span>
                            </div>
                    </section>

                    <aside className="h-fit rounded-lg border border-white/10 bg-white/[0.045] shadow-[0_8px_30px_rgba(0,0,0,0.35)] xl:sticky xl:top-28">
                        <div className="border-b border-white/10 px-5 py-5 text-left">
                            <p className="flex items-center gap-2 text-lg font-semibold text-white">
                                <Ticket className="size-5 text-red-main" />
                                Thông tin vé
                            </p>
                        </div>
                        <div className="space-y-4 px-5 py-5 text-left">
                            <div>
                                <p className="text-xs uppercase text-gray-500">Phim</p>
                                <p className="mt-1 font-semibold text-white">{showtime.movie}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-3 text-sm">
                                <div>
                                    <p className="text-xs uppercase text-gray-500">Rạp</p>
                                    <p className="mt-1 text-gray-200">{cinema.name}</p>
                                </div>
                                <div>
                                    <p className="text-xs uppercase text-gray-500">Phòng</p>
                                    <p className="mt-1 text-gray-200">{room.name}</p>
                                </div>
                                <div>
                                    <p className="text-xs uppercase text-gray-500">Ngày chiếu</p>
                                    <p className="mt-1 tabular-nums text-gray-200">
                                        {showtime.date
                                            ? new Date(`${showtime.date}T00:00:00`).toLocaleDateString('vi-VN')
                                            : 'Hôm nay'}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-xs uppercase text-gray-500">Giờ chiếu</p>
                                    <p className="mt-1 tabular-nums text-gray-200">{showtime.time}</p>
                                </div>
                                <div>
                                    <p className="text-xs uppercase text-gray-500">Định dạng</p>
                                    <p className="mt-1 text-gray-200">{room.format}</p>
                                </div>
                            </div>

                            <div className="rounded-lg border border-white/10 bg-black/30 p-4">
                                <p className="flex items-center gap-2 text-sm font-semibold text-white">
                                    <Armchair className="size-4 text-red-main" />
                                    Ghế đã chọn
                                </p>
                                {selectedSeats.length > 0 ? (
                                    <div className="mt-3 flex flex-wrap gap-2">
                                        {selectedSeats.map((seat) => (
                                            <span
                                                key={seat.id}
                                                className="rounded-lg border border-red-main/40 bg-red-main/15 px-2.5 py-1 text-xs font-bold text-red-main"
                                            >
                                                {seat.id}
                                            </span>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="mt-3 text-sm text-gray-500">Chọn ít nhất một ghế để tiếp tục.</p>
                                )}
                            </div>

                            <div className="space-y-2 border-t border-white/10 pt-4 text-sm">
                                <div className="flex justify-between text-gray-400">
                                    <span>Số lượng</span>
                                    <span className="tabular-nums text-white">{selectedSeats.length} vé</span>
                                </div>
                                <div className="flex justify-between text-lg font-bold text-white">
                                    <span>Tổng cộng</span>
                                    <span className="tabular-nums text-red-main">{formatCurrency(total)}</span>
                                </div>
                            </div>

                            <button
                                type="button"
                                disabled={selectedSeats.length === 0}
                                onClick={() => navigate('/booking/checkout')}
                                className="h-12 w-full rounded-lg bg-red-main text-sm font-semibold text-white shadow-[0_4px_20px_rgba(229,9,20,0.35)] transition hover:bg-red-main/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-gray-500 disabled:shadow-none"
                            >
                                Tiếp tục thanh toán
                            </button>
                        </div>
                    </aside>
                </div>
            </div>
        </main>
    );
};

export default SeatSelectionPage;
