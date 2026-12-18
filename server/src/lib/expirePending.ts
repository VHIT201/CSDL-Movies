import { env } from '../env.js';
import { prisma } from './prisma.js';

/**
 * Tự hủy đơn SePay "Chờ thanh toán" quá hạn và nhả ghế (released = true).
 * Chỉ áp dụng cho sepay — đơn cash giữ ghế đến khi thu ngân xử lý.
 */
export const expirePendingBookings = async (): Promise<number> => {
    const cutoff = new Date(Date.now() - env.pendingHoldMinutes * 60_000);
    const stale = await prisma.booking.findMany({
        where: { status: 'Chờ thanh toán', paymentMethod: 'sepay', createdAt: { lt: cutoff } },
        select: { id: true },
    });

    let expired = 0;
    for (const { id } of stale) {
        // Điều kiện status trong updateMany: nếu webhook vừa xác nhận thanh toán thì count = 0, không hủy nhầm
        const done = await prisma.$transaction(async (tx) => {
            const res = await tx.booking.updateMany({
                where: { id, status: 'Chờ thanh toán' },
                data: { status: 'Đã hủy' },
            });
            if (res.count === 0) return false;
            await tx.bookingSeat.updateMany({ where: { bookingId: id, released: false }, data: { released: true } });
            return true;
        });
        if (done) expired += 1;
    }
    return expired;
};

export const startExpireJob = () => {
    const run = () =>
        expirePendingBookings()
            .then((n) => n > 0 && console.log(`[expire] đã hủy ${n} đơn quá hạn thanh toán`))
            .catch((err) => console.error('[expire] lỗi', err));
    void run();
    setInterval(run, 60_000).unref();
};
