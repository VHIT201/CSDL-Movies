import { create } from 'zustand';
import { api } from '@/network/api';

/**
 * Cấu hình tài khoản nhận tiền SePay (VietQR) — lưu trong Postgres qua API.
 * Admin cập nhật tại /admin → mục Cài đặt.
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
    loaded: boolean;
    fetchSepay: () => Promise<void>;
    setSepay: (config: SepayConfig) => Promise<void>;
}

const DEFAULT_SEPAY: SepayConfig = {
    bankBin: '970422',
    accountNo: '',
    accountName: '',
    enabled: true,
};

export const usePaymentStore = create<PaymentStore>()((set) => ({
    sepay: DEFAULT_SEPAY,
    loaded: false,

    fetchSepay: async () => {
        try {
            const data = await api<SepayConfig>('/payments/sepay-config');
            set({ sepay: { ...DEFAULT_SEPAY, ...data }, loaded: true });
        } catch (err) {
            console.error('Không tải được cấu hình SePay:', err);
        }
    },

    setSepay: async (config) => {
        const saved = await api<SepayConfig>('/payments/sepay-config', {
            method: 'PUT',
            body: config,
        });
        set({ sepay: { ...DEFAULT_SEPAY, ...saved } });
    },
}));

/** URL ảnh QR VietQR hiển thị cho khách quét chuyển khoản */
export const buildVietQrUrl = (sepay: SepayConfig, amount: number, content: string) =>
    `https://img.vietqr.io/image/${sepay.bankBin}-${sepay.accountNo}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(
        content,
    )}&accountName=${encodeURIComponent(sepay.accountName)}`;
