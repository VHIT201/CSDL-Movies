import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock3, Copy, QrCode } from 'lucide-react';
import { useBookingStore } from '@/store/bookingStore';
import { buildVietQrUrl, usePaymentStore } from '@/store/paymentStore';
import { formatCurrency } from '@/utils/cinema';

const SePayPaymentPage: React.FC = () => {
    const { bookingId } = useParams<{ bookingId: string }>();
    const booking = useBookingStore((state) => state.bookings.find((item) => item.id === bookingId));
    const lookupBooking = useBookingStore((state) => state.lookupBooking);
    const sepay = usePaymentStore((state) => state.sepay);

    // Poll trạng thái đơn mỗi 4s — webhook SePay xác nhận xong là UI tự đổi "Đã thanh toán"
    useEffect(() => {
        if (!booking || booking.status !== 'Chờ thanh toán') return;
        const timer = setInterval(() => void lookupBooking(booking.id), 4000);
        return () => clearInterval(timer);
    }, [booking, lookupBooking]);

    if (!booking) {
        return (
            <main className="flex min-h-dvh items-center justify-center bg-black-main px-4">
                <div className="max-w-md rounded-lg border border-white/10 bg-white/[0.045] p-8 text-center">
                    <p className="text-2xl font-semibold text-white">Không tìm thấy đơn thanh toán</p>
                    <Link
                        to="/showtimes"
                        className="mt-6 inline-flex rounded-lg bg-red-main px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-main/90"
                    >
                        Chọn suất chiếu
                    </Link>
                </div>
            </main>
        );
    }

    const configured = sepay.enabled && !!sepay.accountNo;
    // Nội dung CK không chứa '-' để khớp cấu trúc mã thanh toán SePay (tiền tố BK + hậu tố số&chữ)
    const transferContent = `THEMOVIES ${booking.id.replace('-', '')}`;

    return (
        <main className="min-h-dvh w-full bg-black-main px-4 pb-20 pt-28 md:px-8 xl:px-16">
            <div className="mx-auto max-w-3xl">
                <div className="mb-8 text-left">
                    <Link
                        to={`/my-tickets/${booking.id}`}
                        className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-gray-400 transition hover:text-red-main"
                    >
                        <ArrowLeft className="size-4" />
                        Vé của tôi
                    </Link>
                    <h1 className="text-balance text-3xl font-bold text-white md:text-4xl">Thanh toán chuyển khoản</h1>
                    {booking.status === 'Đã thanh toán' ? (
                        <p className="mt-2 flex items-center gap-2 text-sm text-emerald-400">
                            <CheckCircle2 className="size-4" />
                            Đơn {booking.id} đã thanh toán thành công — vé đã được gửi về email của bạn.
                        </p>
                    ) : (
                        <p className="mt-2 flex items-center gap-2 text-sm text-amber-400">
                            <Clock3 className="size-4" />
                            Đơn {booking.id} đang chờ thanh toán — vé sẽ được xác nhận ngay khi hệ thống ghi nhận giao dịch.
                        </p>
                    )}
                </div>

                {booking.status === 'Đã thanh toán' && (
                    <div className="mb-6 grid gap-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-6 text-center md:p-8">
                        <CheckCircle2 className="mx-auto size-14 text-emerald-400" />
                        <p className="text-xl font-bold text-white">Thanh toán thành công!</p>
                        <p className="text-sm text-gray-300">
                            Giao dịch đã được SePay xác nhận — e-ticket kèm mã QR đã gửi về{' '}
                            <span className="font-semibold text-white">{booking.customer.email}</span>
                        </p>
                        <Link
                            to={`/my-tickets/${booking.id}`}
                            className="mx-auto mt-2 inline-flex rounded-lg bg-red-main px-8 py-3 text-sm font-semibold text-white transition hover:bg-red-main/90"
                        >
                            Xem vé của tôi
                        </Link>
                    </div>
                )}

                <div className="grid gap-6 rounded-lg border border-white/10 bg-white/[0.045] p-6 shadow-[0_8px_30px_rgba(0,0,0,0.35)] md:grid-cols-[300px_1fr] md:p-8">
                    <div className="text-center">
                        {configured ? (
                            <div className="mx-auto w-fit rounded-lg bg-white p-3">
                                <img
                                    src={buildVietQrUrl(sepay, booking.total, transferContent)}
                                    alt={`QR chuyển khoản ${booking.id}`}
                                    className="w-64"
                                />
                            </div>
                        ) : (
                            <div className="mx-auto flex h-64 w-64 items-center justify-center rounded-lg border border-dashed border-white/20 bg-black/40">
                                <QrCode className="size-10 text-gray-600" />
                            </div>
                        )}
                        {!configured && (
                            <p className="mt-3 text-xs leading-5 text-amber-400/80">
                                Rạp chưa cấu hình tài khoản SePay. Vui lòng chọn phương thức khác hoặc liên hệ quầy.
                            </p>
                        )}
                    </div>

                    <div className="text-left">
                        <p className="text-xs uppercase text-gray-500">Số tiền cần chuyển</p>
                        <p className="mt-1 text-3xl font-bold tabular-nums text-red-main">{formatCurrency(booking.total)}</p>

                        <div className="mt-6 space-y-4 text-sm">
                            <div className="rounded-lg border border-white/10 bg-black/30 p-4">
                                <p className="text-xs uppercase text-gray-500">Nội dung chuyển khoản (bắt buộc)</p>
                                <div className="mt-2 flex items-center justify-between gap-3">
                                    <p className="font-mono font-semibold text-white">{transferContent}</p>
                                    <button
                                        type="button"
                                        onClick={() => navigator.clipboard?.writeText(transferContent)}
                                        className="rounded-lg border border-white/15 p-2 text-gray-400 transition hover:border-white/30 hover:text-white"
                                        aria-label="Sao chép nội dung chuyển khoản"
                                    >
                                        <Copy className="size-4" />
                                    </button>
                                </div>
                            </div>

                            <div className="rounded-lg border border-white/10 bg-black/30 p-4">
                                <p className="text-xs uppercase text-gray-500">Tài khoản nhận</p>
                                {configured ? (
                                    <>
                                        <p className="mt-2 font-semibold text-white">{sepay.accountName || '—'}</p>
                                        <p className="mt-0.5 tabular-nums text-gray-400">
                                            {sepay.accountNo} · BIN {sepay.bankBin}
                                        </p>
                                    </>
                                ) : (
                                    <p className="mt-2 text-gray-500">Chưa cấu hình — admin cập nhật tại mục Cài đặt.</p>
                                )}
                            </div>

                            <div className="rounded-lg border border-white/10 bg-black/30 p-4">
                                <p className="text-xs uppercase text-gray-500">Đơn vé</p>
                                <p className="mt-2 text-gray-300">
                                    {booking.showtime.movie} · {booking.showtime.cinemaName} ·{' '}
                                    <span className="tabular-nums">{booking.showtime.time}</span>
                                </p>
                                <p className="mt-1 text-gray-500">
                                    {booking.seats.map((seat) => seat.id).join(', ')}
                                </p>
                            </div>
                        </div>

                        <p className="mt-5 flex items-start gap-2 text-xs leading-5 text-gray-500">
                            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" />
                            Sau khi chuyển khoản đúng số tiền và nội dung, giao dịch sẽ được đối soát qua SePay và rạp xác
                            nhận vé. Bạn có thể theo dõi trạng thái trong mục Vé của tôi.
                        </p>
                    </div>
                </div>
            </div>
        </main>
    );
};

export default SePayPaymentPage;
