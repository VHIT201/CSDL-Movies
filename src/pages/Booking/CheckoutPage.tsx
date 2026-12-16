import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Banknote, CreditCard, QrCode, Smartphone, Ticket } from 'lucide-react';
import { useBookingStore } from '@/store/bookingStore';
import type { CustomerInfo, PaymentMethod } from '@/store/bookingStore';
import { usePaymentStore } from '@/store/paymentStore';
import { useAuthStore } from '@/store/authStore';
import { formatCurrency } from '@/utils/cinema';
import { cn } from '@/utils';

const PAYMENT_OPTIONS: { value: PaymentMethod; label: string; description: string; icon: React.ReactNode }[] = [
    {
        value: 'sepay',
        label: 'Chuyển khoản QR (SePay)',
        description: 'Quét mã VietQR — hệ thống ghi nhận giao dịch qua SePay',
        icon: <QrCode className="size-5" />,
    },
    {
        value: 'card',
        label: 'Thẻ ngân hàng',
        description: 'Thanh toán ngay bằng thẻ nội địa hoặc quốc tế',
        icon: <CreditCard className="size-5" />,
    },
    {
        value: 'momo',
        label: 'Ví điện tử',
        description: 'Quét mã MoMo hoặc ví liên kết',
        icon: <Smartphone className="size-5" />,
    },
    {
        value: 'cash',
        label: 'Thanh toán tại rạp',
        description: 'Giữ vé trước, thanh toán tại quầy',
        icon: <Banknote className="size-5" />,
    },
];

const inputClass =
    'h-12 w-full rounded-lg border border-white/10 bg-black/40 px-4 text-sm text-white outline-none transition placeholder:text-gray-500 focus:border-red-main/50';

const CheckoutPage: React.FC = () => {
    const navigate = useNavigate();
    const selectedShowtime = useBookingStore((state) => state.selectedShowtime);
    const selectedSeats = useBookingStore((state) => state.selectedSeats);
    const createBooking = useBookingStore((state) => state.createBooking);
    const sepayConfig = usePaymentStore((state) => state.sepay);
    const currentUser = useAuthStore((state) => state.currentUser);
    const [customer, setCustomer] = useState<CustomerInfo>({
        name: currentUser?.name ?? '',
        email: currentUser?.email ?? '',
        phone: '',
    });
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
        sepayConfig.enabled && sepayConfig.accountNo ? 'sepay' : 'card',
    );
    const [error, setError] = useState('');

    const total = selectedSeats.reduce((sum, seat) => sum + seat.price, 0);
    const paymentOptions = sepayConfig.enabled
        ? PAYMENT_OPTIONS
        : PAYMENT_OPTIONS.filter((option) => option.value !== 'sepay');

    if (!selectedShowtime || selectedSeats.length === 0) {
        return (
            <main className="flex min-h-dvh items-center justify-center bg-black-main px-4">
                <div className="max-w-md rounded-lg border border-white/10 bg-white/[0.045] p-8 text-center">
                    <p className="text-2xl font-semibold text-white">Chưa có ghế để thanh toán</p>
                    <p className="mt-2 text-sm text-gray-500">Vui lòng chọn suất chiếu và ghế trước khi thanh toán.</p>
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

    const updateCustomer = (field: keyof CustomerInfo) => (event: React.ChangeEvent<HTMLInputElement>) => {
        setCustomer((current) => ({ ...current, [field]: event.target.value }));
        setError('');
    };

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!customer.name.trim() || !customer.email.trim() || !customer.phone.trim()) {
            setError('Vui lòng nhập đầy đủ họ tên, email và số điện thoại.');
            return;
        }

        if (!/^\S+@\S+\.\S+$/.test(customer.email.trim())) {
            setError('Email chưa đúng định dạng.');
            return;
        }

        try {
            const booking = await createBooking(
                {
                    name: customer.name.trim(),
                    email: customer.email.trim(),
                    phone: customer.phone.trim(),
                },
                paymentMethod,
            );
            navigate(paymentMethod === 'sepay' ? `/payment/sepay/${booking.id}` : `/my-tickets/${booking.id}`);
        } catch (bookingError) {
            setError(bookingError instanceof Error ? bookingError.message : 'Không thể tạo đơn đặt vé.');
        }
    };

    return (
        <main className="min-h-dvh w-full bg-black-main px-4 pb-20 pt-28 md:px-8 xl:px-16">
            <div className="mx-auto max-w-screen-xl">
                <div className="mb-8 text-left">
                    <Link
                        to={`/booking/${selectedShowtime.cinemaId}/${selectedShowtime.roomId}/${selectedShowtime.showtimeId}/seats`}
                        className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-gray-400 transition hover:text-red-main"
                    >
                        <ArrowLeft className="size-4" />
                        Quay lại chọn ghế
                    </Link>
                    <h1 className="text-balance text-3xl font-bold text-white md:text-5xl">Thanh toán</h1>
                    <p className="text-pretty mt-3 max-w-2xl text-sm leading-6 text-gray-400 md:text-base">
                        Kiểm tra thông tin vé, nhập thông tin liên hệ và chọn phương thức thanh toán.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1fr_380px]">
                    <div className="space-y-6">
                        <section className="rounded-lg border border-white/10 bg-white/[0.045] p-5 text-left shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                            <h2 className="text-lg font-semibold text-white">Thông tin liên hệ</h2>
                            <p className="mt-1 text-sm text-gray-500">Vé điện tử và mã check-in sẽ được gửi theo thông tin này.</p>
                            <div className="mt-5 grid gap-4 md:grid-cols-2">
                                <label className="block md:col-span-2">
                                    <span className="mb-2 block text-sm font-medium text-gray-300">Họ và tên</span>
                                    <input
                                        value={customer.name}
                                        onChange={updateCustomer('name')}
                                        placeholder="Nguyễn Văn A"
                                        autoComplete="name"
                                        className={inputClass}
                                    />
                                </label>
                                <label className="block">
                                    <span className="mb-2 block text-sm font-medium text-gray-300">Email</span>
                                    <input
                                        type="email"
                                        value={customer.email}
                                        onChange={updateCustomer('email')}
                                        placeholder="email@example.com"
                                        autoComplete="email"
                                        className={inputClass}
                                    />
                                </label>
                                <label className="block">
                                    <span className="mb-2 block text-sm font-medium text-gray-300">Số điện thoại</span>
                                    <input
                                        type="tel"
                                        value={customer.phone}
                                        onChange={updateCustomer('phone')}
                                        placeholder="09xx xxx xxx"
                                        autoComplete="tel"
                                        className={inputClass}
                                    />
                                </label>
                            </div>
                        </section>

                        <section className="rounded-lg border border-white/10 bg-white/[0.045] p-5 text-left shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                            <h2 className="text-lg font-semibold text-white">Phương thức thanh toán</h2>
                            <div className="mt-5 grid gap-3">
                                {paymentOptions.map((option) => (
                                    <label
                                        key={option.value}
                                        className={cn(
                                            'flex cursor-pointer items-start gap-4 rounded-lg border p-4 transition',
                                            paymentMethod === option.value
                                                ? 'border-red-main/60 bg-red-main/10'
                                                : 'border-white/10 bg-black/30 hover:border-white/25',
                                        )}
                                    >
                                        <input
                                            type="radio"
                                            name="payment-method"
                                            value={option.value}
                                            checked={paymentMethod === option.value}
                                            onChange={() => setPaymentMethod(option.value)}
                                            className="mt-1 accent-red-main"
                                        />
                                        <span className="text-red-main">{option.icon}</span>
                                        <span>
                                            <span className="block font-semibold text-white">{option.label}</span>
                                            <span className="mt-1 block text-sm text-gray-500">{option.description}</span>
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </section>
                    </div>

                    <aside className="h-fit rounded-lg border border-white/10 bg-white/[0.045] shadow-[0_8px_30px_rgba(0,0,0,0.35)] lg:sticky lg:top-28">
                        <div className="border-b border-white/10 px-5 py-5 text-left">
                            <p className="flex items-center gap-2 text-lg font-semibold text-white">
                                <Ticket className="size-5 text-red-main" />
                                Tóm tắt đơn vé
                            </p>
                        </div>
                        <div className="space-y-4 px-5 py-5 text-left">
                            <div>
                                <p className="text-xs uppercase text-gray-500">Phim</p>
                                <p className="mt-1 font-semibold text-white">{selectedShowtime.movie}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-3 text-sm">
                                <div>
                                    <p className="text-xs uppercase text-gray-500">Rạp</p>
                                    <p className="mt-1 text-gray-200">{selectedShowtime.cinemaName}</p>
                                </div>
                                <div>
                                    <p className="text-xs uppercase text-gray-500">Phòng</p>
                                    <p className="mt-1 text-gray-200">{selectedShowtime.roomName}</p>
                                </div>
                                <div>
                                    <p className="text-xs uppercase text-gray-500">Ngày chiếu</p>
                                    <p className="mt-1 tabular-nums text-gray-200">
                                        {selectedShowtime.date
                                            ? new Date(`${selectedShowtime.date}T00:00:00`).toLocaleDateString('vi-VN')
                                            : 'Hôm nay'}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-xs uppercase text-gray-500">Giờ chiếu</p>
                                    <p className="mt-1 tabular-nums text-gray-200">{selectedShowtime.time}</p>
                                </div>
                                <div>
                                    <p className="text-xs uppercase text-gray-500">Định dạng</p>
                                    <p className="mt-1 text-gray-200">{selectedShowtime.roomFormat}</p>
                                </div>
                            </div>

                            <div>
                                <p className="text-xs uppercase text-gray-500">Ghế</p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                    {selectedSeats.map((seat) => (
                                        <span
                                            key={seat.id}
                                            className="rounded-lg border border-red-main/40 bg-red-main/15 px-2.5 py-1 text-xs font-bold text-red-main"
                                        >
                                            {seat.id}
                                        </span>
                                    ))}
                                </div>
                            </div>

                            <div className="space-y-2 border-t border-white/10 pt-4 text-sm">
                                {selectedSeats.map((seat) => (
                                    <div key={seat.id} className="flex justify-between text-gray-400">
                                        <span>Ghế {seat.id}</span>
                                        <span className="tabular-nums text-gray-200">{formatCurrency(seat.price)}</span>
                                    </div>
                                ))}
                                <div className="flex justify-between border-t border-white/10 pt-3 text-lg font-bold text-white">
                                    <span>Tổng cộng</span>
                                    <span className="tabular-nums text-red-main">{formatCurrency(total)}</span>
                                </div>
                            </div>

                            {error && (
                                <p className="rounded-lg border border-red-main/30 bg-red-main/10 px-3 py-2 text-sm text-red-main">
                                    {error}
                                </p>
                            )}

                            <button
                                type="submit"
                                className="h-12 w-full rounded-lg bg-red-main text-sm font-semibold text-white shadow-[0_4px_20px_rgba(229,9,20,0.35)] transition hover:bg-red-main/90 active:scale-[0.98]"
                            >
                                Xác nhận đặt vé
                            </button>
                            <p className="text-center text-xs leading-5 text-gray-500">
                                Đây là thanh toán demo phía frontend. Chưa có giao dịch thật hoặc trừ tiền người dùng.
                            </p>
                        </div>
                    </aside>
                </form>
            </div>
        </main>
    );
};

export default CheckoutPage;
