import React, { useMemo, useState } from 'react';
import { cn } from '@/utils';
import { Crown, User, X } from 'lucide-react';
import { useBookingStore, Booking } from '@/store/bookingStore';
import { formatCurrency } from '@/utils/cinema';

interface CustomerSummary {
    name: string;
    email: string;
    phone: string;
    bookings: Booking[];
    tickets: number;
    spend: number;
    lastBookingAt: string;
}

const STATUS_COLOR: Record<Booking['status'], string> = {
    'Đã thanh toán': 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    'Chờ thanh toán': 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    'Đã hủy': 'bg-red-main/15 text-red-main border-red-main/30',
    'Chờ hoàn vé': 'bg-violet-500/15 text-violet-400 border-violet-500/30',
    'Đã hoàn tiền': 'bg-sky-500/15 text-sky-400 border-sky-500/30',
    'Từ chối hoàn': 'bg-orange-500/15 text-orange-400 border-orange-500/30',
};

const formatDateTime = (value: string) =>
    new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value));

const CustomersSection: React.FC = () => {
    const bookings = useBookingStore((s) => s.bookings);

    const [query, setQuery] = useState('');
    const [detailTarget, setDetailTarget] = useState<CustomerSummary | null>(null);

    // Gom đơn theo email — email là định danh duy nhất của khách trong hệ thống hiện tại
    const customers = useMemo<CustomerSummary[]>(() => {
        const byEmail = new Map<string, CustomerSummary>();
        bookings.forEach((booking) => {
            const key = booking.customer.email.toLowerCase();
            const existing = byEmail.get(key);
            const activeBookings = booking.status !== 'Đã hủy' && booking.status !== 'Đã hoàn tiền';
            if (existing) {
                existing.bookings.push(booking);
                existing.tickets += activeBookings ? booking.seats.length : 0;
                existing.spend += booking.status === 'Đã thanh toán' ? booking.total : 0;
                if (booking.createdAt > existing.lastBookingAt) existing.lastBookingAt = booking.createdAt;
            } else {
                byEmail.set(key, {
                    name: booking.customer.name,
                    email: booking.customer.email,
                    phone: booking.customer.phone,
                    bookings: [booking],
                    tickets: activeBookings ? booking.seats.length : 0,
                    spend: booking.status === 'Đã thanh toán' ? booking.total : 0,
                    lastBookingAt: booking.createdAt,
                });
            }
        });
        return Array.from(byEmail.values()).sort((a, b) => b.spend - a.spend);
    }, [bookings]);

    const visibleCustomers = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return customers;
        return customers.filter(
            (customer) =>
                customer.name.toLowerCase().includes(q) ||
                customer.email.toLowerCase().includes(q) ||
                customer.phone.includes(q),
        );
    }, [customers, query]);

    // Khách chi trên 500k được xem là VIP — hiển thị huy hiệu để admin ưu tiên chăm sóc
    const VIP_THRESHOLD = 500000;

    return (
        <div>
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-white">Khách hàng</h1>
                    <p className="mt-1 text-sm text-gray-500">
                        {customers.length} khách đã đặt vé · tổng hợp từ đơn đặt vé
                    </p>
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
                        placeholder="Tìm theo tên, email hoặc số điện thoại..."
                        className="flex-1 min-w-64 bg-black/40 border border-white/10 rounded-lg px-5 py-2.5 text-sm text-white placeholder-gray-500 outline-none focus:border-red-main/50 transition"
                    />
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-gray-500 text-left">
                                <th className="px-6 py-3 font-medium">Khách hàng</th>
                                <th className="px-6 py-3 font-medium">Liên hệ</th>
                                <th className="px-6 py-3 font-medium">Số đơn</th>
                                <th className="px-6 py-3 font-medium">Số vé</th>
                                <th className="px-6 py-3 font-medium">Tổng chi tiêu</th>
                                <th className="px-6 py-3 font-medium">Đặt gần nhất</th>
                                <th className="px-6 py-3 font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleCustomers.map((customer) => (
                                <tr key={customer.email} className="border-t border-white/5 text-gray-300 hover:bg-white/5 transition">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-gray-300 font-bold">
                                                {customer.name.charAt(0).toUpperCase()}
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <p className="font-medium text-white">{customer.name}</p>
                                                {customer.spend >= VIP_THRESHOLD && (
                                                    <span className="flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-400">
                                                        <Crown className="size-3" />
                                                        VIP
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <p>{customer.email}</p>
                                        <p className="text-xs text-gray-500 tabular-nums">{customer.phone}</p>
                                    </td>
                                    <td className="px-6 py-4 tabular-nums">{customer.bookings.length}</td>
                                    <td className="px-6 py-4 tabular-nums">{customer.tickets}</td>
                                    <td className="px-6 py-4 tabular-nums font-medium text-white">
                                        {formatCurrency(customer.spend)}
                                    </td>
                                    <td className="px-6 py-4 tabular-nums whitespace-nowrap">
                                        {formatDateTime(customer.lastBookingAt)}
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <button
                                            onClick={() => setDetailTarget(customer)}
                                            className="text-gray-400 hover:text-white transition"
                                        >
                                            Chi tiết
                                        </button>
                                    </td>
                                </tr>
                            ))}
                            {visibleCustomers.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="px-6 py-12 text-center text-gray-500">
                                        {customers.length === 0
                                            ? 'Chưa có khách hàng nào. Dữ liệu sẽ xuất hiện khi có đơn đặt vé.'
                                            : 'Không có khách nào khớp tìm kiếm.'}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Detail modal — lịch sử đặt vé của khách */}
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
                                    <User className="size-5" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-bold text-white">{detailTarget.name}</h2>
                                    <p className="text-xs text-gray-500">
                                        {detailTarget.email} · {detailTarget.phone}
                                    </p>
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

                        <div className="px-6 py-5 max-h-[70vh] overflow-y-auto">
                            <div className="grid grid-cols-3 gap-3 mb-5">
                                <div className="rounded-lg border border-white/10 bg-black/30 p-3 text-center">
                                    <p className="text-lg font-bold tabular-nums text-white">{detailTarget.bookings.length}</p>
                                    <p className="text-xs text-gray-500">Đơn</p>
                                </div>
                                <div className="rounded-lg border border-white/10 bg-black/30 p-3 text-center">
                                    <p className="text-lg font-bold tabular-nums text-white">{detailTarget.tickets}</p>
                                    <p className="text-xs text-gray-500">Vé</p>
                                </div>
                                <div className="rounded-lg border border-white/10 bg-black/30 p-3 text-center">
                                    <p className="text-lg font-bold tabular-nums text-red-main">
                                        {formatCurrency(detailTarget.spend)}
                                    </p>
                                    <p className="text-xs text-gray-500">Chi tiêu</p>
                                </div>
                            </div>

                            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">
                                Lịch sử đặt vé
                            </p>
                            <div className="space-y-3">
                                {detailTarget.bookings.map((booking) => (
                                    <div
                                        key={booking.id}
                                        className="rounded-lg border border-white/10 bg-black/30 p-4 text-sm"
                                    >
                                        <div className="flex items-center justify-between">
                                            <p className="font-medium text-red-main">{booking.id}</p>
                                            <span
                                                className={cn(
                                                    'px-2 py-0.5 rounded-lg border text-xs font-semibold',
                                                    STATUS_COLOR[booking.status],
                                                )}
                                            >
                                                {booking.status}
                                            </span>
                                        </div>
                                        <p className="mt-1.5 font-medium text-white">{booking.showtime.movie}</p>
                                        <p className="mt-0.5 text-xs text-gray-500">
                                            {booking.showtime.cinemaName} · {booking.showtime.roomName} ·{' '}
                                            {booking.showtime.time}
                                        </p>
                                        <div className="mt-2 flex items-center justify-between text-xs text-gray-400">
                                            <span className="tabular-nums">
                                                {booking.seats.map((s) => s.id).join(', ')}
                                            </span>
                                            <span className="tabular-nums font-semibold text-white">
                                                {formatCurrency(booking.total)}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CustomersSection;
