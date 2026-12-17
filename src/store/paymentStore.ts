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

/** Chính sách hoàn vé của rạp — admin cấu hình tại /admin → Cài đặt */
export interface RefundPolicy {
    /** Cho phép khách gửi yêu cầu hoàn vé trực tuyến */
    enabled: boolean;
    /** Chỉ được hoàn trước giờ chiếu tối thiểu N giờ (0 = không giới hạn) */
    cutoffHours: number;
    /** Phí hoàn vé tính theo % tổng đơn (0 = hoàn đủ) */
    feePercent: number;
}

interface PaymentStore {
    sepay: SepayConfig;
    refundPolicy: RefundPolicy;
    loaded: boolean;
    fetchSepay: () => Promise<void>;
    setSepay: (config: SepayConfig) => Promise<void>;
    fetchRefundPolicy: () => Promise<void>;
    setRefundPolicy: (policy: RefundPolicy) => Promise<void>;
}

const DEFAULT_SEPAY: SepayConfig = {
    bankBin: '970422',
    accountNo: '',
    accountName: '',
    enabled: true,
};

const DEFAULT_REFUND_POLICY: RefundPolicy = { enabled: true, cutoffHours: 2, feePercent: 0 };

export const usePaymentStore = create<PaymentStore>()((set) => ({
    sepay: DEFAULT_SEPAY,
    refundPolicy: DEFAULT_REFUND_POLICY,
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

    fetchRefundPolicy: async () => {
        try {
            const data = await api<RefundPolicy>('/payments/refund-policy');
            set({ refundPolicy: { ...DEFAULT_REFUND_POLICY, ...data } });
        } catch (err) {
            console.error('Không tải được chính sách hoàn vé:', err);
        }
    },

    setRefundPolicy: async (policy) => {
        const saved = await api<RefundPolicy>('/payments/refund-policy', {
            method: 'PUT',
            body: policy,
        });
        set({ refundPolicy: { ...DEFAULT_REFUND_POLICY, ...saved } });
    },
}));

/** URL ảnh QR VietQR hiển thị cho khách quét chuyển khoản */
export const buildVietQrUrl = (sepay: SepayConfig, amount: number, content: string) =>
    `https://img.vietqr.io/image/${sepay.bankBin}-${sepay.accountNo}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(
        content,
    )}&accountName=${encodeURIComponent(sepay.accountName)}`;
