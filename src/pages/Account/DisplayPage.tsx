import React from 'react';
import { Monitor, Moon, Type, Zap } from 'lucide-react';
import AccountShell from './components/AccountShell';
import { usePreferencesStore } from '@/store/preferencesStore';
import type { UserPreferences } from '@/store/preferencesStore';
import { cn } from '@/utils';

interface DisplayToggleProps {
    icon: React.ReactNode;
    label: string;
    description: string;
    checked: boolean;
    onChange: () => void;
}

const DisplayToggle: React.FC<DisplayToggleProps> = ({ icon, label, description, checked, onChange }) => (
    <div className="flex items-center justify-between gap-5 rounded-lg border border-white/10 bg-black/30 p-4">
        <div className="flex items-start gap-3 text-left">
            <span className="rounded-lg bg-red-main/15 p-2 text-red-main">{icon}</span>
            <div>
                <p className="font-semibold text-white">{label}</p>
                <p className="mt-1 text-sm leading-6 text-gray-500">{description}</p>
            </div>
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

const DisplayPage: React.FC = () => {
    const preferences = usePreferencesStore();
    const setPreference = usePreferencesStore((state) => state.setPreference);
    const toggle = (key: keyof UserPreferences) => () => setPreference(key, !preferences[key]);

    return (
        <AccountShell
            eyebrow="Hiển thị"
            title="Display & Accessibility"
            description="Tùy chỉnh mật độ giao diện, cỡ chữ và chuyển động để phù hợp với thị giác của bạn."
        >
            <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
                <section className="space-y-3 rounded-lg border border-white/10 bg-white/[0.045] p-5 shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                    <DisplayToggle
                        icon={<Monitor className="size-5" />}
                        label="Chế độ compact"
                        description="Giảm khoảng trắng để hiển thị nhiều nội dung hơn trên một màn hình."
                        checked={preferences.compactMode}
                        onChange={toggle('compactMode')}
                    />
                    <DisplayToggle
                        icon={<Type className="size-5" />}
                        label="Chữ lớn"
                        description="Tăng kích thước chữ cho các trang tài khoản và đặt vé."
                        checked={preferences.largeText}
                        onChange={toggle('largeText')}
                    />
                    <DisplayToggle
                        icon={<Zap className="size-5" />}
                        label="Giảm chuyển động"
                        description="Hạn chế hiệu ứng chuyển động không cần thiết trong giao diện."
                        checked={preferences.reduceMotion}
                        onChange={toggle('reduceMotion')}
                    />
                </section>

                <aside className="h-fit rounded-lg border border-white/10 bg-white/[0.045] p-5 text-left shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                    <div className="flex items-center gap-3">
                        <span className="rounded-lg bg-red-main/15 p-2 text-red-main">
                            <Moon className="size-5" />
                        </span>
                        <div>
                            <h2 className="text-lg font-semibold text-white">Giao diện tối</h2>
                            <p className="text-sm text-gray-500">Đang bật mặc định</p>
                        </div>
                    </div>
                    <div className="mt-5 overflow-hidden rounded-lg border border-white/10 bg-black-main p-4">
                        <div className="h-24 rounded-lg bg-[#1b1b1b] p-4">
                            <div className="h-3 w-24 rounded bg-red-main" />
                            <div className="mt-3 h-2 w-full rounded bg-white/10" />
                            <div className="mt-2 h-2 w-2/3 rounded bg-white/10" />
                        </div>
                    </div>
                    <p className="mt-4 text-sm leading-6 text-gray-500">
                        theMovies đang dùng dark theme cinematic làm nhận diện chính. Các tùy chọn hiển thị được lưu trong trình duyệt.
                    </p>
                </aside>
            </div>
        </AccountShell>
    );
};

export default DisplayPage;
