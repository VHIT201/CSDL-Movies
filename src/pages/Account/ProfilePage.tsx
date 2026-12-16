import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, Heart, Settings, Ticket, UserRound } from 'lucide-react';
import AccountShell from './components/AccountShell';
import { fetchUserInfo } from '@/services/user/userService';
import { useBookingStore } from '@/store/bookingStore';
import { useFavoriteStore } from '@/store/favoriteStore';
import type { User } from '@/types';
import { formatCurrency } from '@/utils/cinema';

const quickLinkClass =
    'group flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.045] p-5 text-left transition hover:border-red-main/40 hover:bg-white/[0.06]';

const ProfilePage: React.FC = () => {
    const { data: userInfo } = useQuery<User>({
        queryKey: ['userInfo'],
        queryFn: fetchUserInfo,
        retry: false,
    });
    const bookings = useBookingStore((state) => state.bookings);
    const favoriteList = useFavoriteStore((state) => state.favoriteList);

    const displayName = userInfo?.username || 'Khách theMovies';
    const totalSpent = bookings.reduce((sum, booking) => sum + booking.total, 0);

    return (
        <AccountShell
            eyebrow="Tài khoản"
            title="Hồ sơ của tôi"
            description="Xem nhanh thông tin tài khoản, lịch sử đặt vé và các nội dung đã lưu."
        >
            <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
                <section className="h-fit rounded-lg border border-white/10 bg-white/[0.045] p-6 text-center shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                    {userInfo?.avatar?.tmdb?.avatar_path ? (
                        <img
                            src={`https://image.tmdb.org/t/p/w185${userInfo.avatar.tmdb.avatar_path}`}
                            alt={displayName}
                            className="mx-auto size-24 rounded-full border border-white/10 object-cover"
                        />
                    ) : (
                        <div className="mx-auto flex size-24 items-center justify-center rounded-full border border-red-main/30 bg-red-main/10 text-red-main">
                            <UserRound className="size-10" />
                        </div>
                    )}
                    <h2 className="mt-5 text-2xl font-bold text-white">{displayName}</h2>
                    <p className="mt-1 text-sm text-gray-500">{userInfo?.name || 'Tài khoản demo phía frontend'}</p>
                    <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/10 pt-5 text-center">
                        <div>
                            <p className="text-2xl font-bold tabular-nums text-white">{bookings.length}</p>
                            <p className="mt-1 text-xs text-gray-500">Đơn vé</p>
                        </div>
                        <div>
                            <p className="text-2xl font-bold tabular-nums text-white">{favoriteList.length}</p>
                            <p className="mt-1 text-xs text-gray-500">Yêu thích</p>
                        </div>
                        <div>
                            <p className="text-2xl font-bold tabular-nums text-white">{bookings.reduce((sum, item) => sum + item.seats.length, 0)}</p>
                            <p className="mt-1 text-xs text-gray-500">Ghế</p>
                        </div>
                    </div>
                </section>

                <div className="space-y-6">
                    <section className="rounded-lg border border-white/10 bg-white/[0.045] p-5 shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                        <h3 className="text-left text-lg font-semibold text-white">Tổng quan</h3>
                        <div className="mt-4 grid gap-4 md:grid-cols-3">
                            <div className="rounded-lg bg-black/30 p-4 text-left">
                                <p className="text-sm text-gray-500">Vé đã đặt</p>
                                <p className="mt-2 text-2xl font-bold tabular-nums text-white">{bookings.length}</p>
                            </div>
                            <div className="rounded-lg bg-black/30 p-4 text-left">
                                <p className="text-sm text-gray-500">Tổng chi tiêu demo</p>
                                <p className="mt-2 text-2xl font-bold tabular-nums text-red-main">{formatCurrency(totalSpent)}</p>
                            </div>
                            <div className="rounded-lg bg-black/30 p-4 text-left">
                                <p className="text-sm text-gray-500">Phim yêu thích</p>
                                <p className="mt-2 text-2xl font-bold tabular-nums text-white">{favoriteList.length}</p>
                            </div>
                        </div>
                    </section>

                    <section className="grid gap-4 md:grid-cols-3">
                        <Link to="/my-tickets" className={quickLinkClass}>
                            <span className="flex items-center gap-3">
                                <span className="rounded-lg bg-red-main/15 p-2 text-red-main">
                                    <Ticket className="size-5" />
                                </span>
                                <span>
                                    <span className="block font-semibold text-white">Vé của tôi</span>
                                    <span className="mt-1 block text-sm text-gray-500">Xem vé và mã check-in</span>
                                </span>
                            </span>
                            <ChevronRight className="size-5 text-gray-500 transition group-hover:text-red-main" />
                        </Link>
                        <Link to="/favorite" className={quickLinkClass}>
                            <span className="flex items-center gap-3">
                                <span className="rounded-lg bg-red-main/15 p-2 text-red-main">
                                    <Heart className="size-5" />
                                </span>
                                <span>
                                    <span className="block font-semibold text-white">Yêu thích</span>
                                    <span className="mt-1 block text-sm text-gray-500">Danh sách phim đã lưu</span>
                                </span>
                            </span>
                            <ChevronRight className="size-5 text-gray-500 transition group-hover:text-red-main" />
                        </Link>
                        <Link to="/settings" className={quickLinkClass}>
                            <span className="flex items-center gap-3">
                                <span className="rounded-lg bg-red-main/15 p-2 text-red-main">
                                    <Settings className="size-5" />
                                </span>
                                <span>
                                    <span className="block font-semibold text-white">Cài đặt</span>
                                    <span className="mt-1 block text-sm text-gray-500">Thông báo và quyền riêng tư</span>
                                </span>
                            </span>
                            <ChevronRight className="size-5 text-gray-500 transition group-hover:text-red-main" />
                        </Link>
                    </section>
                </div>
            </div>
        </AccountShell>
    );
};

export default ProfilePage;
