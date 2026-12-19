import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BadgeCheck, CalendarDays, Clock3, MapPin, ScanLine, Search, Ticket, TriangleAlert, User } from 'lucide-react';
import { useBookingStore } from '@/store/bookingStore';
import { formatCurrency } from '@/utils/cinema';
import { api } from '@/network/api';
import { cn } from '@/utils';

const STATUS_COLOR: Record<string, string> = {
    'Đã thanh toán': 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    'Chờ thanh toán': 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    'Đã hủy': 'bg-red-main/15 text-red-main border-red-main/30',
    'Chờ hoàn vé': 'bg-violet-500/15 text-violet-400 border-violet-500/30',
    'Đã hoàn tiền': 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    'Từ chối hoàn': 'bg-orange-500/15 text-orange-400 border-orange-500/30',
};

const CheckInSection: React.FC = () => {
    const bookings = useBookingStore((s) => s.bookings);
    const checkInBooking = useBookingStore((s) => s.checkInBooking);
    const lookupBooking = useBookingStore((s) => s.lookupBooking);
    const [code, setCode] = useState('');
    const [lookup, setLookup] = useState('');

    const booking = useMemo(
        () => bookings.find((item) => item.id.toLowerCase() === lookup.trim().toLowerCase()),
        [bookings, lookup],
    );

    // Đếm soát vé hôm nay từ server — store không còn preload toàn bộ đơn
    const [checkedToday, setCheckedToday] = useState(0);
    const refreshCheckedToday = useCallback(async () => {
        try {
            const res = await api<{ stats: { checkedInToday: number } }>('/bookings?page=1&limit=1');
            setCheckedToday(res.stats.checkedInToday);
        } catch {
            /* bỏ qua — số liệu phụ */
        }
    }, []);
    useEffect(() => {
        void refreshCheckedToday();
    }, [refreshCheckedToday]);

    const handleLookup = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setLookup(code);
        // Vé có thể được đặt sau khi admin mở trang — tra qua API nếu store chưa có
        if (!bookings.some((item) => item.id.toLowerCase() === code.trim().toLowerCase())) {
            void lookupBooking(code.trim());
        }
    };

    return (
        <div>
            <div className="mb-6 flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-white">Soát vé</h1>
                    <p className="mt-1 text-sm text-gray-500">
                        Nhập mã check-in trên vé của khách để xác nhận vào cửa
                    </p>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.045] px-5 py-3 text-right">
                    <p className="text-xs text-gray-500">Đã soát hôm nay</p>
                    <p className="text-2xl font-bold tabular-nums text-white">{checkedToday}</p>
                </div>
            </div>

            <form
                onSubmit={handleLookup}
                className="mb-6 flex gap-3 rounded-lg border border-white/10 bg-white/[0.045] p-4"
            >
                <label className="relative flex-1">
                    <ScanLine className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-gray-500" />
                    <input
                        value={code}
                        onChange={(e) => setCode(e.target.value.toUpperCase())}
                        placeholder="Nhập mã vé — ví dụ BK-MXA3BMWS"
                        className="h-12 w-full rounded-lg border border-white/10 bg-black/40 pl-12 pr-4 font-mono text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-red-main/50"
                    />
                </label>
                <button
                    type="submit"
                    className="flex h-12 items-center gap-2 rounded-lg bg-red-main px-6 text-sm font-semibold text-white shadow-[0_4px_20px_rgba(229,9,20,0.4)] transition hover:bg-red-main/90 active:scale-95"
                >
                    <Search className="size-4" />
                    Tra cứu
                </button>
            </form>

            {lookup && !booking && (
                <div className="rounded-lg border border-red-main/30 bg-red-main/10 px-5 py-8 text-center">
                    <TriangleAlert className="mx-auto size-8 text-red-main" />
                    <p className="mt-3 font-semibold text-white">Không tìm thấy vé</p>
                    <p className="mt-1 text-sm text-gray-500">
                        Mã <span className="font-mono text-gray-300">{lookup}</span> không khớp đơn đặt vé nào.
                    </p>
                </div>
            )}

            {booking && (
                <div className="overflow-hidden rounded-lg border border-white/10 bg-white/[0.045] shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
                        <div className="flex items-center gap-3">
                            <Ticket className="size-5 text-red-main" />
                            <p className="font-mono font-bold text-white">{booking.id}</p>
                        </div>
                        <span
                            className={cn(
                                'rounded-lg border px-2.5 py-1 text-xs font-semibold',
                                STATUS_COLOR[booking.status],
                            )}
                        >
                            {booking.status}
                        </span>
                    </div>

                    <div className="grid gap-4 px-6 py-5 md:grid-cols-2">
                        <div className="rounded-lg border border-white/10 bg-black/30 p-4">
                            <p className="text-xs uppercase text-gray-500">Phim & suất chiếu</p>
                            <p className="mt-2 font-semibold text-white">{booking.showtime.movie}</p>
                            <p className="mt-1 flex items-center gap-2 text-sm text-gray-400">
                                <CalendarDays className="size-4" />
                                {booking.showtime.date
                                    ? new Date(`${booking.showtime.date}T00:00:00`).toLocaleDateString('vi-VN')
                                    : 'Hôm nay'}
                                <Clock3 className="size-4" />
                                <span className="tabular-nums">{booking.showtime.time}</span> · {booking.showtime.roomFormat}
                            </p>
                            <p className="mt-1 flex items-center gap-2 text-sm text-gray-500">
                                <MapPin className="size-4" />
                                {booking.showtime.cinemaName} · {booking.showtime.roomName}
                            </p>
                        </div>
                        <div className="rounded-lg border border-white/10 bg-black/30 p-4">
                            <p className="flex items-center gap-2 text-xs uppercase text-gray-500">
                                <User className="size-4" />
                                Khách hàng
                            </p>
                            <p className="mt-2 font-semibold text-white">{booking.customer.name}</p>
                            <p className="mt-1 text-sm text-gray-500">{booking.customer.phone}</p>
                            <p className="mt-2 text-sm text-gray-300">
                                Ghế:{' '}
                                <span className="font-semibold text-white">
                                    {booking.seats.map((seat) => seat.id).join(', ')}
                                </span>
                                <span className="ml-3 tabular-nums text-red-main">{formatCurrency(booking.total)}</span>
                            </p>
                        </div>
                    </div>

                    <div className="border-t border-white/10 px-6 py-5">
                        {booking.checkedInAt ? (
                            <p className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                                <BadgeCheck className="size-5" />
                                Vé đã được soát lúc{' '}
                                {new Date(booking.checkedInAt).toLocaleTimeString('vi-VN', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                })}{' '}
                                · {new Date(booking.checkedInAt).toLocaleDateString('vi-VN')}
                            </p>
                        ) : booking.status === 'Đã thanh toán' ? (
                            <button
                                type="button"
                                onClick={async () => {
                                    await checkInBooking(booking.id);
                                    void refreshCheckedToday();
                                }}
                                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-500 active:scale-[0.99]"
                            >
                                <BadgeCheck className="size-5" />
                                Xác nhận cho vào cửa
                            </button>
                        ) : booking.status === 'Chờ thanh toán' ? (
                            <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
                                Vé chưa thanh toán — yêu cầu khách thanh toán trước khi vào cửa.
                            </p>
                        ) : (
                            <p className="rounded-lg border border-white/10 bg-white/5 px-4 py-3 text-sm text-gray-400">
                                Vé ở trạng thái “{booking.status}” — không thể soát vào cửa.
                            </p>
                        )}
                    </div>
                </div>
            )}

            {!lookup && (
                <div className="rounded-lg border border-dashed border-white/15 bg-white/[0.02] px-6 py-16 text-center">
                    <ScanLine className="mx-auto size-10 text-gray-600" />
                    <p className="mt-4 text-lg font-semibold text-gray-300">Sẵn sàng soát vé</p>
                    <p className="mt-1 text-sm text-gray-500">
                        Nhập mã check-in (định dạng BK-XXXXXX) in trên vé của khách.
                    </p>
                </div>
            )}
        </div>
    );
};

export default CheckInSection;
