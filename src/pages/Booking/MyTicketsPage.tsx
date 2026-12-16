import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, MapPin, Ticket } from 'lucide-react';
import { useBookingStore } from '@/store/bookingStore';
import { formatCurrency } from '@/utils/cinema';
import { cn } from '@/utils';

const STATUS_STYLE: Record<string, string> = {
    'Đã thanh toán': 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400',
    'Chờ thanh toán': 'border-amber-500/30 bg-amber-500/15 text-amber-400',
    'Đã hủy': 'border-red-main/30 bg-red-main/15 text-red-main',
    'Chờ hoàn vé': 'border-violet-500/30 bg-violet-500/15 text-violet-400',
    'Đã hoàn tiền': 'border-sky-500/30 bg-sky-500/15 text-sky-400',
    'Từ chối hoàn': 'border-orange-500/30 bg-orange-500/15 text-orange-400',
};

const formatDate = (value: string) =>
    new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));

const MyTicketsPage: React.FC = () => {
    const bookings = useBookingStore((state) => state.bookings);

    return (
        <main className="min-h-dvh w-full bg-black-main px-4 pb-20 pt-28 md:px-8 xl:px-16">
            <div className="mx-auto max-w-screen-xl">
                <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                    <div className="text-left">
                        <p className="mb-3 inline-flex items-center gap-2 rounded-lg border border-red-main/30 bg-red-main/10 px-3 py-1 text-sm font-semibold text-red-main">
                            <Ticket className="size-4" />
                            Vé điện tử
                        </p>
                        <h1 className="text-balance text-3xl font-bold text-white md:text-5xl">Vé của tôi</h1>
                        <p className="text-pretty mt-3 max-w-2xl text-sm leading-6 text-gray-400 md:text-base">
                            Quản lý các vé đã đặt, xem mã check-in và thông tin suất chiếu.
                        </p>
                    </div>
                    <Link
                        to="/showtimes"
                        className="inline-flex h-11 items-center justify-center rounded-lg bg-red-main px-5 text-sm font-semibold text-white transition hover:bg-red-main/90"
                    >
                        Đặt vé mới
                    </Link>
                </div>

                {bookings.length === 0 ? (
                    <div className="rounded-lg border border-white/10 bg-white/[0.045] px-6 py-20 text-center shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                        <p className="text-2xl font-semibold text-white">Bạn chưa có vé nào</p>
                        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
                            Chọn một suất chiếu, chọn ghế và hoàn tất đặt vé để xem vé tại đây.
                        </p>
                        <Link
                            to="/showtimes"
                            className="mt-6 inline-flex rounded-lg bg-red-main px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-main/90"
                        >
                            Khám phá suất chiếu
                        </Link>
                    </div>
                ) : (
                    <div className="grid gap-4">
                        {bookings.map((booking) => (
                            <Link
                                key={booking.id}
                                to={`/my-tickets/${booking.id}`}
                                className="group rounded-lg border border-white/10 bg-white/[0.045] p-5 shadow-[0_8px_30px_rgba(0,0,0,0.35)] transition hover:border-red-main/40 hover:bg-white/[0.06]"
                            >
                                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                                    <div className="min-w-0 text-left">
                                        <div className="flex flex-wrap items-center gap-3">
                                            <p className="font-bold tabular-nums text-red-main">{booking.id}</p>
                                            <span
                                                className={cn(
                                                    'rounded-lg border px-2.5 py-1 text-xs font-semibold',
                                                    STATUS_STYLE[booking.status],
                                                )}
                                            >
                                                {booking.status}
                                            </span>
                                        </div>
                                        <h2 className="text-balance mt-3 text-xl font-bold text-white transition group-hover:text-red-main">
                                            {booking.showtime.movie}
                                        </h2>
                                        <p className="mt-2 flex items-center gap-2 text-sm text-gray-500">
                                            <MapPin className="size-4 shrink-0" />
                                            {booking.showtime.cinemaName} · {booking.showtime.roomName} ·{' '}
                                            {booking.showtime.date
                                                ? new Date(`${booking.showtime.date}T00:00:00`).toLocaleDateString('vi-VN')
                                                : 'Hôm nay'}{' '}
                                            · {booking.showtime.time}
                                        </p>
                                        <p className="mt-1 text-xs text-gray-600">Đặt lúc {formatDate(booking.createdAt)}</p>
                                    </div>

                                    <div className="flex items-center justify-between gap-6 border-t border-white/10 pt-4 lg:border-t-0 lg:pt-0">
                                        <div className="text-left lg:text-right">
                                            <p className="text-xs uppercase text-gray-500">Ghế</p>
                                            <p className="mt-1 font-semibold text-white">
                                                {booking.seats.map((seat) => seat.id).join(', ')}
                                            </p>
                                            <p className="mt-2 text-sm text-gray-500">
                                                Tổng <span className="font-bold tabular-nums text-red-main">{formatCurrency(booking.total)}</span>
                                            </p>
                                        </div>
                                        <ChevronRight className="size-5 shrink-0 text-gray-500 transition group-hover:translate-x-1 group-hover:text-red-main" />
                                    </div>
                                </div>
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </main>
    );
};

export default MyTicketsPage;
