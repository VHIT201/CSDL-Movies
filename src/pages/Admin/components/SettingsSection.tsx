import React, { useState } from 'react';
import { Building2, CheckCircle2, QrCode, Save } from 'lucide-react';
import { usePaymentStore } from '@/store/paymentStore';
import { cn } from '@/utils';

/** Danh sách BIN phổ biến theo chuẩn Napas/VietQR */
const BANKS = [
    { bin: '970422', name: 'MB Bank' },
    { bin: '970436', name: 'Vietcombank' },
    { bin: '970416', name: 'ACB' },
    { bin: '970418', name: 'BIDV' },
    { bin: '970405', name: 'Agribank' },
    { bin: '970432', name: 'VPBank' },
    { bin: '970423', name: 'TPBank' },
    { bin: '970407', name: 'Techcombank' },
    { bin: '970403', name: 'Sacombank' },
    { bin: '970448', name: 'OCB' },
];

const inputClass =
    'h-11 w-full rounded-lg border border-white/10 bg-black/40 px-4 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-red-main/50';

const SettingsSection: React.FC = () => {
    const sepay = usePaymentStore((s) => s.sepay);
    const setSepay = usePaymentStore((s) => s.setSepay);
    const [form, setForm] = useState(sepay);
    const [saved, setSaved] = useState(false);

    const update = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        setForm((current) => ({ ...current, [field]: e.target.value }));

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            await setSepay({ ...form, accountNo: form.accountNo.replace(/\s/g, '') });
            setSaved(true);
            window.setTimeout(() => setSaved(false), 2500);
        } catch {
            setSaved(false);
        }
    };

    return (
        <div className="max-w-2xl">
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-white">Cài đặt</h1>
                <p className="mt-1 text-sm text-gray-500">Cấu hình thanh toán và tài khoản nhận tiền của rạp</p>
            </div>

            <form
                onSubmit={handleSave}
                className="rounded-lg border border-white/10 bg-white/[0.045] p-6 shadow-[0_8px_30px_rgba(0,0,0,0.35)]"
            >
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <span className="flex size-10 items-center justify-center rounded-lg bg-red-main/15 text-red-main">
                            <QrCode className="size-5" />
                        </span>
                        <div>
                            <h2 className="font-semibold text-white">Thanh toán SePay (VietQR)</h2>
                            <p className="text-xs text-gray-500">
                                Khách quét QR chuyển khoản — giao dịch đối soát qua SePay
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setForm((c) => ({ ...c, enabled: !c.enabled }))}
                        className={cn(
                            'relative h-7 w-12 rounded-full transition',
                            form.enabled ? 'bg-emerald-500' : 'bg-white/15',
                        )}
                        aria-label="Bật tắt thanh toán SePay"
                    >
                        <span
                            className={cn(
                                'absolute top-1 size-5 rounded-full bg-white transition-all',
                                form.enabled ? 'left-6' : 'left-1',
                            )}
                        />
                    </button>
                </div>

                <div className="mt-6 space-y-4">
                    <label className="block">
                        <span className="mb-2 flex items-center gap-2 text-sm font-medium text-gray-300">
                            <Building2 className="size-4 text-gray-500" />
                            Ngân hàng
                        </span>
                        <select value={form.bankBin} onChange={update('bankBin')} className={inputClass}>
                            {BANKS.map((bank) => (
                                <option key={bank.bin} value={bank.bin}>
                                    {bank.name} (BIN {bank.bin})
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="block">
                        <span className="mb-2 block text-sm font-medium text-gray-300">Số tài khoản</span>
                        <input
                            value={form.accountNo}
                            onChange={update('accountNo')}
                            placeholder="Ví dụ: 0123456789"
                            inputMode="numeric"
                            className={cn(inputClass, 'tabular-nums')}
                        />
                    </label>
                    <label className="block">
                        <span className="mb-2 block text-sm font-medium text-gray-300">Tên chủ tài khoản</span>
                        <input
                            value={form.accountName}
                            onChange={update('accountName')}
                            placeholder="NGUYEN VAN A"
                            className={inputClass}
                        />
                    </label>
                </div>

                <p className="mt-4 text-xs leading-5 text-gray-500">
                    Để nhận giao dịch tự động, đăng ký webhook trên{' '}
                    <span className="text-gray-300">my.sepay.vn</span> với cùng tài khoản này. Hiện tại admin xác nhận
                    thanh toán thủ công trong mục Đơn đặt vé.
                </p>

                <div className="mt-6 flex items-center gap-3">
                    <button
                        type="submit"
                        className="flex items-center gap-2 rounded-lg bg-red-main px-6 py-2.5 text-sm font-semibold text-white shadow-[0_4px_20px_rgba(229,9,20,0.4)] transition hover:bg-red-main/90 active:scale-95"
                    >
                        <Save className="size-4" />
                        Lưu cấu hình
                    </button>
                    {saved && (
                        <span className="flex items-center gap-1.5 text-sm text-emerald-400">
                            <CheckCircle2 className="size-4" />
                            Đã lưu
                        </span>
                    )}
                </div>
            </form>
        </div>
    );
};

export default SettingsSection;
