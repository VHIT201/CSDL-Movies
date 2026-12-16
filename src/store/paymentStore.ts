import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Cấu hình tài khoản nhận tiền SePay (VietQR).
 * Admin cập nhật tại /admin → mục Cài đặt. Dữ liệu demo lưu localStorage —
 * khi nối backend thật sẽ nằm phía server cùng webhook SePay.
 */
export interface SepayConfig {
    /** Mã BIN ngân hàng theo danh sách VietQR (vd MB=970422, VCB=970436, ACB=970416) */
    bankBin: string;
    accountNo: string;
    accountName: string;
    /** Bật/tắt phương thức thanh toán SePay ở checkout */
    enabled: boolean;
}

interface PaymentStore {
    sepay: SepayConfig;
    setSepay: (config: SepayConfig) => void;
}

const DEFAULT_SEPAY: SepayConfig = {
    bankBin: '970422',
    accountNo: '',
    accountName: '',
    enabled: true,
};

export const usePaymentStore = create<PaymentStore>()(
    persist(
        (set) => ({
            sepay: DEFAULT_SEPAY,
            setSepay: (config) => set({ sepay: config }),
        }),
        { name: 'payment-storage' },
    ),
);

/** URL ảnh QR VietQR hiển thị cho khách quét chuyển khoản */
export const buildVietQrUrl = (sepay: SepayConfig, amount: number, content: string) =>
    `https://img.vietqr.io/image/${sepay.bankBin}-${sepay.accountNo}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(
        content,
    )}&accountName=${encodeURIComponent(sepay.accountName)}`;
