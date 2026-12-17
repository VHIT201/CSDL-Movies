import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, CalendarDays, Clock3, Mail, MapPin, Printer, Undo2, User } from 'lucide-react';
import { useBookingStore } from '@/store/bookingStore';
import { usePaymentStore } from '@/store/paymentStore';
import { api } from '@/network/api';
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
        weekday: 'long',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    }).format(new Date(value));

const TicketDetailPage: React.FC = () => {
    const { id } = useParams<{ id: string }>();
    const booking = useBookingStore((state) => state.bookings.find((item) => item.id === id));
    const requestRefund = useBookingStore((state) => state.requestRefund);
    const refundPolicy = usePaymentStore((state) => state.refundPolicy);
    const [refundConfirm, setRefundConfirm] = useState(false);
    const [refundError, setRefundError] = useState('');
    const [resendNotice, setResendNotice] = useState('');
    const [resending, setResending] = useState(false);

    const handleResend = async () => {
        if (!booking || resending) return;
        setResending(true);
        try {
            const { email } = await api<{ email: string }>(`/bookings/${booking.id}/resend`, { method: 'POST' });
            setResendNotice(`Đã gửi lại vé về email ${email}.`);
        } catch {
            setResendNotice('Không gửi được email — thử lại sau.');
        } finally {
            setResending(false);
            window.setTimeout(() => setResendNotice(''), 4000);
        }
    };

    const handleRefundRequest = async () => {
        if (!booking) return;
        setRefundConfirm(false);
        setRefundError('');
        try {
            await requestRefund(booking.id);
        } catch (err) {
            setRefundError((err as Error).message);
        }
    };

    const qrMatrix = useMemo(() => {
        const seed = booking?.id ?? 'THE-MOVIES';
        return Array.from({ length: 14 }, (_, row) =>
            Array.from({ length: 14 }, (_, col) => {
                const code = seed.charCodeAt((row * 14 + col) % seed.length);
                const inFinder =
                    (row < 4 && col < 4) || (row < 4 && col > 9) || (row > 9 && col < 4);
                if (inFinder) return row % 3 !== 1 || col % 3 !== 1;
                return (code + row * 7 + col * 11) % 5 < 2;
            }),
        );
    }, [booking?.id]);

    if (!booking) {
        return (
            <main className="flex min-h-dvh items-center justify-center bg-black-main px-4">
                <div className="max-w-md rounded-lg border border-white/10 bg-white/[0.045] p-8 text-center">
                    <p className="text-2xl font-semibold text-white">Không tìm thấy vé</p>
                    <p className="mt-2 text-sm text-gray-500">Vé có thể chưa được tạo hoặc mã vé không đúng.</p>
                    <Link
                        to="/my-tickets"
                        className="mt-6 inline-flex rounded-lg bg-red-main px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-main/90"
                    >
                        Xem vé của tôi
                    </Link>
                </div>
            </main>
        );
    }

    return (
        <main className="min-h-dvh w-full bg-black-main px-4 pb-20 pt-28 md:px-8 xl:px-16">
            <div className="mx-auto max-w-5xl">
                <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                    <div className="text-left">
                        <Link
                            to="/my-tickets"
                            className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-gray-400 transition hover:text-red-main"
                        >
                            <ArrowLeft className="size-4" />
                            Vé của tôi
                        </Link>
                        <h1 className="text-balance text-3xl font-bold text-white md:text-5xl">Chi tiết vé</h1>
                        <p className="mt-3 text-sm text-gray-400 md:text-base">
                            Xuất trình mã này tại quầy hoặc cổng soát vé của rạp.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <button
                            type="button"
                            onClick={handleResend}
                            disabled={resending}
                            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/15 px-5 text-sm font-semibold text-gray-300 transition hover:border-white/30 hover:text-white disabled:opacity-50"
                        >
                            <Mail className="size-4" />
                            {resending ? 'Đang gửi…' : 'Gửi lại vé'}
                        </button>
                        <button
                            type="button"
                            onClick={() => window.print()}
                            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-white/15 px-5 text-sm font-semibold text-gray-300 transition hover:border-white/30 hover:text-white"
                        >
                            <Printer className="size-4" />
                            In vé
                        </button>
                        {booking.status === 'Đã thanh toán' && !booking.checkedInAt && refundPolicy.enabled && !refundConfirm && (
                            <button
                                type="button"
                                onClick={() => setRefundConfirm(true)}
                                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-red-main/40 bg-red-main/10 px-5 text-sm font-semibold text-red-main transition hover:bg-red-main/20"
                            >
                                <Undo2 className="size-4" />
                                Yêu cầu hoàn vé
                            </button>
                        )}
                    </div>
                </div>

                {resendNotice && (
                    <p className="mb-6 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-400">
                        {resendNotice}
                    </p>
                )}

                {refundError && (
                    <p className="mb-6 rounded-lg border border-red-main/30 bg-red-main/10 px-4 py-3 text-sm text-red-main">
                        {refundError}
                    </p>
                )}

                {refundConfirm && booking.status === 'Đã thanh toán' && (
                    <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-red-main/30 bg-red-main/10 px-4 py-3">
                        <div>
                            <p className="text-sm text-gray-200">
                                Xác nhận gửi yêu cầu hoàn vé <span className="font-semibold text-white">{booking.id}</span>? Yêu cầu
                                sẽ được rạp xem xét trước khi hoàn tiền.
                            </p>
                            <p className="mt-1 text-xs text-gray-500">
                                {refundPolicy.cutoffHours > 0
                                    ? `Chính sách: chỉ hoàn trước giờ chiếu tối thiểu ${refundPolicy.cutoffHours} giờ. `
                                    : ''}
                                {refundPolicy.feePercent > 0
                                    ? `Phí hoàn ${refundPolicy.feePercent}% — dự kiến nhận lại ${formatCurrency(
                                          Math.round((booking.total * (100 - refundPolicy.feePercent)) / 100),
                                      )}.`
                                    : `Hoàn đủ ${formatCurrency(booking.total)}.`}
                            </p>
                        </div>
                        <div className="flex gap-3">
                            <button
                                type="button"
                                onClick={() => setRefundConfirm(false)}
                                className="rounded-lg px-4 py-2 text-sm font-medium text-gray-400 transition hover:text-white"
                            >
                                Giữ vé
                            </button>
                            <button
                                type="button"
                                onClick={handleRefundRequest}
                                className="rounded-lg bg-red-main px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-main/90"
                            >
                                Gửi yêu cầu
                            </button>
                        </div>
                    </div>
                )}

                {booking.status === 'Chờ hoàn vé' && (
                    <p className="mb-6 rounded-lg border border-violet-500/30 bg-violet-500/10 px-4 py-3 text-sm text-violet-300">
                        Yêu cầu hoàn vé đang chờ rạp xử lý. Ghế vẫn được giữ cho đến khi yêu cầu được duyệt.
                    </p>
                )}
                {booking.status === 'Đã hoàn tiền' && (
                    <p className="mb-6 rounded-lg border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-sm text-sky-300">
                        Vé đã được hoàn tiền. Ghế đã được mở bán lại cho khách khác.
                    </p>
                )}
                {booking.status === 'Từ chối hoàn' && (
                    <p className="mb-6 rounded-lg border border-orange-500/30 bg-orange-500/10 px-4 py-3 text-sm text-orange-300">
                        Yêu cầu hoàn vé đã bị từ chối. Vé vẫn giữ nguyên hiệu lực.
                    </p>
                )}
                {booking.checkedInAt && (
                    <p className="mb-6 flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                        <BadgeCheck className="size-4" />
                        Đã soát vé vào cửa lúc{' '}
                        {new Date(booking.checkedInAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} ·{' '}
                        {new Date(booking.checkedInAt).toLocaleDateString('vi-VN')}
                    </p>
                )}

                <div className="grid overflow-hidden rounded-lg border border-white/10 bg-white/[0.045] shadow-[0_8px_30px_rgba(0,0,0,0.35)] lg:grid-cols-[1fr_340px]">
                    <section className="p-6 text-left md:p-8">
                        <div className="flex flex-wrap items-center gap-3">
                            <p className="font-bold tabular-nums text-red-main">{booking.id}</p>
                            <span className={cn('rounded-lg border px-2.5 py-1 text-xs font-semibold', STATUS_STYLE[booking.status])}>
                                {booking.status}
                            </span>
                        </div>

                        <h2 className="text-balance mt-5 text-3xl font-bold text-white md:text-4xl">
                            {booking.showtime.movie}
                        </h2>

                        <div className="mt-8 grid gap-4 md:grid-cols-2">
                            <div className="rounded-lg border border-white/10 bg-black/30 p-4">
                                <p className="flex items-center gap-2 text-xs uppercase text-gray-500">
                                    <MapPin className="size-4" />
                                    Rạp chiếu
                                </p>
                                <p className="mt-2 font-semibold text-white">{booking.showtime.cinemaName}</p>
                                <p className="mt-1 text-sm leading-6 text-gray-500">{booking.showtime.cinemaAddress}</p>
                            </div>
                            <div className="rounded-lg border border-white/10 bg-black/30 p-4">
                                <p className="flex items-center gap-2 text-xs uppercase text-gray-500">
                                    <CalendarDays className="size-4" />
                                    Suất chiếu
                                </p>
                                <p className="mt-2 font-semibold capitalize text-white">
                                    {formatDate(booking.showtime.date ? `${booking.showtime.date}T00:00:00` : booking.createdAt)}
                                </p>
                                <p className="mt-1 flex items-center gap-2 text-sm text-gray-500">
                                    <Clock3 className="size-4" />
                                    <span className="tabular-nums">{booking.showtime.time}</span> · {booking.showtime.roomFormat}
                                </p>
                            </div>
                        </div>

                        <div className="mt-6 rounded-lg border border-white/10 bg-black/30 p-4">
                            <p className="text-xs uppercase text-gray-500">Ghế đã đặt</p>
                            <div className="mt-3 flex flex-wrap gap-2">
                                {booking.seats.map((seat) => (
                                    <span
                                        key={seat.id}
                                        className="rounded-lg border border-red-main/40 bg-red-main/15 px-3 py-2 text-sm font-bold text-red-main"
                                    >
                                        {seat.id}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="mt-6 grid gap-4 md:grid-cols-2">
                            <div className="rounded-lg border border-white/10 bg-black/30 p-4">
                                <p className="flex items-center gap-2 text-xs uppercase text-gray-500">
                                    <User className="size-4" />
                                    Người đặt
                                </p>
                                <p className="mt-2 font-semibold text-white">{booking.customer.name}</p>
                                <p className="mt-1 text-sm text-gray-500">{booking.customer.email}</p>
                                <p className="text-sm tabular-nums text-gray-500">{booking.customer.phone}</p>
                            </div>
                            <div className="rounded-lg border border-white/10 bg-black/30 p-4">
                                <p className="text-xs uppercase text-gray-500">Tổng thanh toán</p>
                                <p className="mt-2 text-2xl font-bold tabular-nums text-red-main">
                                    {formatCurrency(booking.total)}
                                </p>
                                <p className="mt-1 text-sm capitalize text-gray-500">
                                    {booking.paymentMethod === 'card'
                                        ? 'Thẻ ngân hàng'
                                        : booking.paymentMethod === 'momo'
                                          ? 'Ví điện tử'
                                          : booking.paymentMethod === 'sepay'
                                            ? 'Chuyển khoản SePay'
                                            : 'Thanh toán tại rạp'}
                                </p>
                            </div>
                        </div>
                    </section>

                    <aside className="border-t border-white/10 bg-black/30 p-6 text-center md:p-8 lg:border-l lg:border-t-0">
                        <p className="text-sm font-semibold uppercase text-gray-400">Mã check-in</p>
                        <div className="mx-auto mt-6 w-fit rounded-lg bg-white p-4 shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                            <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(14, minmax(0, 1fr))' }}>
                                {qrMatrix.flatMap((row, rowIndex) =>
                                    row.map((active, colIndex) => (
                                        <span
                                            key={`${rowIndex}-${colIndex}`}
                                            className={cn('size-3 rounded-[2px]', active ? 'bg-black' : 'bg-white')}
                                        />
                                    )),
                                )}
                            </div>
                        </div>
                        <p className="mt-5 text-xl font-bold tabular-nums text-white">{booking.id}</p>
                        <p className="mt-2 text-sm leading-6 text-gray-500">
                            Vui lòng đến trước giờ chiếu 15 phút để soát vé và vào phòng.
                        </p>
                        <div className="mt-6 rounded-lg border border-red-main/20 bg-red-main/10 p-4 text-left">
                            <p className="text-sm font-semibold text-red-main">Lưu ý</p>
                            <p className="mt-1 text-sm leading-6 text-gray-400">
                                Mã QR chỉ dùng được một lần tại cổng soát vé. Vui lòng không chia sẻ ảnh vé lên mạng xã hội.
                            </p>
                        </div>
                    </aside>
                </div>
            </div>
        </main>
    );
};

export default TicketDetailPage;
