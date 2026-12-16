import React, { useMemo, useState } from 'react';
import { cn } from '@/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Banknote, Ticket, X } from 'lucide-react';
import { useBookingStore, Booking, PaymentMethod } from '@/store/bookingStore';
import { formatCurrency } from '@/utils/cinema';

const STATUS_COLOR: Record<Booking['status'], string> = {
    'Đã thanh toán': 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    'Chờ thanh toán': 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    'Đã hủy': 'bg-red-main/15 text-red-main border-red-main/30',
    'Chờ hoàn vé': 'bg-violet-500/15 text-violet-400 border-violet-500/30',
    'Đã hoàn tiền': 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    'Từ chối hoàn': 'bg-orange-500/15 text-orange-400 border-orange-500/30',
};

const PAYMENT_LABEL: Record<PaymentMethod, string> = {
    card: 'Thẻ ngân hàng',
    momo: 'Ví điện tử',
    cash: 'Tại rạp',
    sepay: 'Chuyển khoản SePay',
};

const STATUSES: Booking['status'][] = [
    'Đã thanh toán',
    'Chờ thanh toán',
    'Chờ hoàn vé',
    'Đã hoàn tiền',
    'Từ chối hoàn',
    'Đã hủy',
];

const formatDateTime = (value: string) =>
    new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));

const BookingsSection: React.FC = () => {
    const bookings = useBookingStore((s) => s.bookings);
    const setBookingStatus = useBookingStore((s) => s.setBookingStatus);
    const resolveRefund = useBookingStore((s) => s.resolveRefund);

    const [query, setQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [detailTarget, setDetailTarget] = useState<Booking | null>(null);
    const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);

    const visibleBookings = useMemo(() => {
        const q = query.trim().toLowerCase();
        return bookings.filter((booking) => {
            if (statusFilter !== 'all' && booking.status !== statusFilter) return false;
            if (
                q &&
                !booking.id.toLowerCase().includes(q) &&
                !booking.customer.name.toLowerCase().includes(q) &&
                !booking.customer.email.toLowerCase().includes(q) &&
                !booking.showtime.movie.toLowerCase().includes(q)
            )
                return false;
            return true;
        });
    }, [bookings, query, statusFilter]);

    const totalRevenue = bookings.filter((b) => b.status === 'Đã thanh toán').reduce((sum, b) => sum + b.total, 0);
    const paidCount = bookings.filter((b) => b.status === 'Đã thanh toán').length;
    const pendingCount = bookings.filter((b) => b.status === 'Chờ thanh toán').length;
    const refundCount = bookings.filter((b) => b.status === 'Chờ hoàn vé').length;

    const handleCancel = () => {
        if (!cancelTarget) return;
        setBookingStatus(cancelTarget.id, 'Đã hủy');
        setCancelTarget(null);
    };

    return (
        <div>
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-white">Đơn đặt vé</h1>
                    <p className="mt-1 text-sm text-gray-500">
                        {bookings.length} đơn · {paidCount} đã thanh toán · {pendingCount} chờ thanh toán
                        {refundCount > 0 && <span className="text-violet-400"> · {refundCount} chờ hoàn vé</span>}
                    </p>
                </div>
                <div className="rounded-lg border border-white/10 bg-white/[0.045] px-5 py-3 text-right">
                    <p className="text-xs text-gray-500">Doanh thu đã thu</p>
                    <p className="text-xl font-bold tabular-nums text-red-main">{formatCurrency(totalRevenue)}</p>
                </div>
            </div>

            {/* Data card */}
            <div className="rounded-lg bg-white/[0.045] border border-white/10 overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                {/* Toolbar */}
                <div className="flex flex-wrap items-center gap-3 px-5 py-4 border-b border-white/10">
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Tìm theo mã vé, khách hàng, email hoặc phim..."
                        className="flex-1 min-w-64 bg-black/40 border border-white/10 rounded-lg px-5 py-2.5 text-sm text-white placeholder-gray-500 outline-none focus:border-red-main/50 transition"
                    />
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger className="w-44">
                            <SelectValue placeholder="Mọi trạng thái" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Mọi trạng thái</SelectItem>
                            {STATUSES.map((status) => (
                                <SelectItem key={status} value={status}>
                                    {status}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-gray-500 text-left">
                                <th className="px-6 py-3 font-medium">Mã vé</th>
                                <th className="px-6 py-3 font-medium">Khách hàng</th>
                                <th className="px-6 py-3 font-medium">Phim</th>
                                <th className="px-6 py-3 font-medium">Rạp / Phòng</th>
                                <th className="px-6 py-3 font-medium">Suất</th>
                                <th className="px-6 py-3 font-medium">Ghế</th>
                                <th className="px-6 py-3 font-medium">Tổng tiền</th>
                                <th className="px-6 py-3 font-medium">Trạng thái</th>
                                <th className="px-6 py-3 font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleBookings.map((booking) => (
                                <tr key={booking.id} className="border-t border-white/5 text-gray-300 hover:bg-white/5 transition">
                                    <td className="px-6 py-4 text-red-main font-medium whitespace-nowrap">{booking.id}</td>
                                    <td className="px-6 py-4">
                                        <p className="font-medium text-white">{booking.customer.name}</p>
                                        <p className="text-xs text-gray-500">{booking.customer.email}</p>
                                    </td>
                                    <td className="px-6 py-4">{booking.showtime.movie}</td>
                                    <td className="px-6 py-4">
                                        <p>{booking.showtime.cinemaName}</p>
                                        <p className="text-xs text-gray-500">{booking.showtime.roomName}</p>
                                    </td>
                                    <td className="px-6 py-4 tabular-nums whitespace-nowrap">{booking.showtime.time}</td>
                                    <td className="px-6 py-4">
                                        <div className="flex flex-wrap gap-1 max-w-40">
                                            {booking.seats.map((seat) => (
                                                <span
                                                    key={seat.id}
                                                    className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-xs tabular-nums"
                                                >
                                                    {seat.id}
                                                </span>
                                            ))}
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 tabular-nums whitespace-nowrap">{formatCurrency(booking.total)}</td>
                                    <td className="px-6 py-4">
                                        <span
                                            className={cn(
                                                'px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap',
                                                STATUS_COLOR[booking.status],
                                            )}
                                        >
                                            {booking.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-right whitespace-nowrap space-x-3">
                                        <button
                                            onClick={() => setDetailTarget(booking)}
                                            className="text-gray-400 hover:text-white transition"
                                        >
                                            Chi tiết
                                        </button>
                                        {booking.status === 'Chờ thanh toán' && (
                                            <button
                                                onClick={() => setBookingStatus(booking.id, 'Đã thanh toán')}
                                                className="text-emerald-400/80 hover:text-emerald-400 transition"
                                            >
                                                Xác nhận
                                            </button>
                                        )}
                                        {booking.status === 'Chờ hoàn vé' && (
                                            <>
                                                <button
                                                    onClick={() => resolveRefund(booking.id, true)}
                                                    className="text-sky-400/80 hover:text-sky-400 transition"
                                                >
                                                    Duyệt hoàn
                                                </button>
                                                <button
                                                    onClick={() => resolveRefund(booking.id, false)}
                                                    className="text-orange-400/80 hover:text-orange-400 transition"
                                                >
                                                    Từ chối
                                                </button>
                                            </>
                                        )}
                                        {booking.status !== 'Đã hủy' &&
                                            booking.status !== 'Đã hoàn tiền' &&
                                            booking.status !== 'Chờ hoàn vé' && (
                                            <button
                                                onClick={() => setCancelTarget(booking)}
                                                className="text-gray-400 hover:text-red-main transition"
                                            >
                                                Hủy vé
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                            {visibleBookings.length === 0 && (
                                <tr>
                                    <td colSpan={9} className="px-6 py-12 text-center text-gray-500">
                                        {bookings.length === 0
                                            ? 'Chưa có đơn đặt vé nào. Đơn sẽ xuất hiện khi khách đặt vé trên trang người dùng.'
                                            : 'Không có đơn nào khớp bộ lọc.'}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Detail modal */}
            {detailTarget && (
                <div
                    className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
                    onClick={() => setDetailTarget(null)}
                >
                    <div
                        className="w-full max-w-lg rounded-lg bg-[#1b1b1b] border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.7)] animate-scaleUp"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
                            <div className="flex items-center gap-3">
                                <div className="flex size-10 items-center justify-center rounded-lg bg-red-main/15 text-red-main">
                                    <Ticket className="size-5" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-white">{detailTarget.id}</h2>
                                    <p className="text-xs text-gray-500">Đặt lúc {formatDateTime(detailTarget.createdAt)}</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setDetailTarget(null)}
                                className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
                                aria-label="Đóng"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto text-sm">
                            <div className="flex items-center justify-between">
                                <span className="text-gray-500">Trạng thái</span>
                                <span
                                    className={cn(
                                        'px-2.5 py-1 rounded-lg border text-xs font-semibold',
                                        STATUS_COLOR[detailTarget.status],
                                    )}
                                >
                                    {detailTarget.status}
                                </span>
                            </div>
                            <div className="rounded-lg border border-white/10 bg-black/30 p-4 space-y-2">
                                <p className="text-xs uppercase text-gray-500">Khách hàng</p>
                                <p className="font-medium text-white">{detailTarget.customer.name}</p>
                                <p className="text-gray-400">{detailTarget.customer.email}</p>
                                <p className="text-gray-400 tabular-nums">{detailTarget.customer.phone}</p>
                            </div>
                            <div className="rounded-lg border border-white/10 bg-black/30 p-4 space-y-2">
                                <p className="text-xs uppercase text-gray-500">Suất chiếu</p>
                                <p className="font-medium text-white">{detailTarget.showtime.movie}</p>
                                <p className="text-gray-400">
                                    {detailTarget.showtime.cinemaName} · {detailTarget.showtime.roomName} ·{' '}
                                    <span className="tabular-nums">{detailTarget.showtime.time}</span> ·{' '}
                                    {detailTarget.showtime.roomFormat}
                                </p>
                            </div>
                            <div className="rounded-lg border border-white/10 bg-black/30 p-4">
                                <p className="text-xs uppercase text-gray-500 mb-2">Ghế ({detailTarget.seats.length})</p>
                                <div className="space-y-1.5">
                                    {detailTarget.seats.map((seat) => (
                                        <div key={seat.id} className="flex items-center justify-between text-gray-300">
                                            <span className="tabular-nums">{seat.id}</span>
                                            <span className="tabular-nums">{formatCurrency(seat.price)}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                            <div className="flex items-center justify-between border-t border-white/10 pt-4">
                                <span className="flex items-center gap-2 text-gray-400">
                                    <Banknote className="w-4 h-4" />
                                    {PAYMENT_LABEL[detailTarget.paymentMethod]}
                                </span>
                                <span className="text-lg font-bold tabular-nums text-red-main">
                                    {formatCurrency(detailTarget.total)}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Cancel confirm */}
            {cancelTarget && (
                <div
                    className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
                    onClick={() => setCancelTarget(null)}
                >
                    <div
                        className="w-full max-w-md rounded-lg bg-[#1b1b1b] border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.7)] animate-scaleUp p-6"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h2 className="text-lg font-bold text-white">Hủy vé {cancelTarget.id}?</h2>
                        <p className="mt-2 text-sm text-gray-400">
                            Vé của <span className="text-white font-medium">{cancelTarget.customer.name}</span> sẽ
                            chuyển sang trạng thái <span className="text-red-main">Đã hủy</span> và các ghế{' '}
                            {cancelTarget.seats.map((s) => s.id).join(', ')} sẽ được mở bán lại.
                        </p>
                        <div className="mt-6 flex items-center justify-end gap-3">
                            <button
                                onClick={() => setCancelTarget(null)}
                                className="h-10 px-5 rounded-lg text-sm font-medium text-gray-400 hover:text-white hover:bg-white/10 transition"
                            >
                                Quay lại
                            </button>
                            <button
                                onClick={handleCancel}
                                className="h-10 px-6 rounded-lg bg-red-main text-sm font-semibold text-white hover:bg-red-main/90 active:scale-95 transition"
                            >
                                Xác nhận hủy vé
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BookingsSection;
