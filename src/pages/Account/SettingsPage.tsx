import React from 'react';
import { Bell, ShieldCheck } from 'lucide-react';
import AccountShell from './components/AccountShell';
import { usePreferencesStore } from '@/store/preferencesStore';
import type { UserPreferences } from '@/store/preferencesStore';
import { cn } from '@/utils';

interface PreferenceToggleProps {
    label: string;
    description: string;
    checked: boolean;
    onChange: () => void;
}

const PreferenceToggle: React.FC<PreferenceToggleProps> = ({ label, description, checked, onChange }) => (
    <div className="flex items-center justify-between gap-5 rounded-lg border border-white/10 bg-black/30 p-4">
        <div className="text-left">
            <p className="font-semibold text-white">{label}</p>
            <p className="mt-1 text-sm leading-6 text-gray-500">{description}</p>
        </div>
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            onClick={onChange}
            className={cn(
                'relative h-7 w-12 shrink-0 rounded-full border transition duration-150',
                checked ? 'border-red-main bg-red-main' : 'border-white/15 bg-white/10',
            )}
        >
            <span
                className={cn(
                    'absolute left-1 top-1 size-5 rounded-full bg-white transition-transform duration-150',
                    checked && 'translate-x-5',
                )}
            />
        </button>
    </div>
);

const SettingsPage: React.FC = () => {
    const preferences = usePreferencesStore();
    const setPreference = usePreferencesStore((state) => state.setPreference);

    const toggle = (key: keyof UserPreferences) => () => setPreference(key, !preferences[key]);

    return (
        <AccountShell
            eyebrow="Cài đặt"
            title="Settings & Privacy"
            description="Quản lý thông báo, quyền riêng tư và các tùy chọn hoạt động của tài khoản."
        >
            <div className="grid gap-6 lg:grid-cols-2">
                <section className="rounded-lg border border-white/10 bg-white/[0.045] p-5 shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                    <div className="mb-5 flex items-center gap-3 text-left">
                        <span className="rounded-lg bg-red-main/15 p-2 text-red-main">
                            <Bell className="size-5" />
                        </span>
                        <div>
                            <h2 className="text-lg font-semibold text-white">Thông báo</h2>
                            <p className="text-sm text-gray-500">Chọn cách theMovies liên hệ với bạn.</p>
                        </div>
                    </div>
                    <div className="space-y-3">
                        <PreferenceToggle
                            label="Email đặt vé"
                            description="Nhận xác nhận vé, mã check-in và nhắc lịch chiếu qua email."
                            checked={preferences.emailNotifications}
                            onChange={toggle('emailNotifications')}
                        />
                        <PreferenceToggle
                            label="Thông báo đẩy"
                            description="Nhận thông báo khi có suất chiếu mới hoặc ưu đãi phù hợp."
                            checked={preferences.pushNotifications}
                            onChange={toggle('pushNotifications')}
                        />
                    </div>
                </section>

                <section className="rounded-lg border border-white/10 bg-white/[0.045] p-5 shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                    <div className="mb-5 flex items-center gap-3 text-left">
                        <span className="rounded-lg bg-red-main/15 p-2 text-red-main">
                            <ShieldCheck className="size-5" />
                        </span>
                        <div>
                            <h2 className="text-lg font-semibold text-white">Quyền riêng tư</h2>
                            <p className="text-sm text-gray-500">Kiểm soát dữ liệu cá nhân và trải nghiệm.</p>
                        </div>
                    </div>
                    <div className="space-y-3">
                        <PreferenceToggle
                            label="Tự phát trailer"
                            description="Tự động phát trailer khi mở nội dung chi tiết."
                            checked={preferences.autoplayTrailers}
                            onChange={toggle('autoplayTrailers')}
                        />
                        <div className="rounded-lg border border-white/10 bg-black/30 p-4 text-left">
                            <p className="font-semibold text-white">Dữ liệu demo</p>
                            <p className="mt-1 text-sm leading-6 text-gray-500">
                                Hiện tại vé, ghế và cài đặt được lưu trong localStorage của trình duyệt. Khi có backend,
                                dữ liệu cần đồng bộ theo tài khoản thật.
                            </p>
                        </div>
                    </div>
                </section>
            </div>
        </AccountShell>
    );
};

export default SettingsPage;
