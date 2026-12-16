import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Heart, Search } from 'lucide-react';
import FilmItem from '@/components/FilmItem';
import Spinner from '@/components/Spinner/Spinner';
import { getFavoriteMedia } from '@/services/media/mediaService';
import { MediaType } from '@/services/media/lib/type';
import type { FavoriteFilm } from '@/types';

const withMediaType = (items: FavoriteFilm[], mediaType: MediaType) =>
    items.map((item) => ({ ...item, media_type: mediaType }));

const FavoriteListPage: React.FC = () => {
    const {
        data: favorites = [],
        isLoading,
        error,
    } = useQuery({
        queryKey: ['favorites', 'all'],
        queryFn: async () => {
            const [movies, tvSeries] = await Promise.all([
                getFavoriteMedia(MediaType.Movie, 1),
                getFavoriteMedia(MediaType.TV, 1),
            ]);

            return [...withMediaType(movies, MediaType.Movie), ...withMediaType(tvSeries, MediaType.TV)];
        },
        retry: false,
    });

    return (
        <main className="min-h-dvh w-full bg-black-main px-4 pb-20 pt-28 md:px-8 xl:px-16">
            <div className="mx-auto max-w-screen-2xl">
                <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                    <div className="max-w-2xl text-left">
                        <p className="mb-3 inline-flex items-center gap-2 rounded-lg border border-red-main/30 bg-red-main/10 px-3 py-1 text-sm font-semibold text-red-main">
                            <Heart className="size-4" />
                            Danh sách yêu thích
                        </p>
                        <h1 className="text-balance text-3xl font-bold text-white md:text-5xl">Phim đã lưu</h1>
                        <p className="text-pretty mt-3 text-sm leading-6 text-gray-400 md:text-base">
                            Tất cả phim và series bạn đánh dấu yêu thích sẽ xuất hiện tại đây.
                        </p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/[0.045] px-5 py-4 text-left">
                        <p className="text-sm text-gray-500">Tổng số</p>
                        <p className="mt-1 text-3xl font-bold tabular-nums text-white">{favorites.length}</p>
                    </div>
                </div>

                {isLoading && (
                    <div className="flex h-[45vh] flex-col items-center justify-center gap-4 rounded-lg border border-white/10 bg-white/[0.045]">
                        <Spinner />
                        <p className="text-sm text-gray-400">Đang tải danh sách yêu thích...</p>
                    </div>
                )}

                {!isLoading && error && (
                    <div className="rounded-lg border border-white/10 bg-white/[0.045] px-6 py-16 text-center">
                        <p className="text-2xl font-semibold text-white">Không tải được danh sách yêu thích</p>
                        <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-gray-500">
                            API yêu thích hiện đang phụ thuộc tài khoản TMDB demo. Bạn vẫn có thể tiếp tục khám phá và lưu phim từ danh sách.
                        </p>
                        <Link
                            to="/movie"
                            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-red-main px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-main/90"
                        >
                            <Search className="size-4" />
                            Khám phá phim
                        </Link>
                    </div>
                )}

                {!isLoading && !error && favorites.length === 0 && (
                    <div className="rounded-lg border border-white/10 bg-white/[0.045] px-6 py-20 text-center">
                        <p className="text-2xl font-semibold text-white">Chưa có phim yêu thích</p>
                        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
                            Nhấn biểu tượng trái tim trên bất kỳ phim nào để lưu vào danh sách này.
                        </p>
                        <Link
                            to="/movie"
                            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-red-main px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-main/90"
                        >
                            <Search className="size-4" />
                            Tìm phim ngay
                        </Link>
                    </div>
                )}

                {!isLoading && !error && favorites.length > 0 && (
                    <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
                        {favorites.map((item) => (
                            <FilmItem
                                key={`${item.media_type}-${item.id}`}
                                id={item.id}
                                original_title={item.original_title ?? item.title ?? ''}
                                original_name={item.original_name ?? ''}
                                name={item.name ?? ''}
                                media_type={item.media_type ?? MediaType.Movie}
                                poster_path={item.poster_path}
                                className="w-full"
                            />
                        ))}
                    </div>
                )}
            </div>
        </main>
    );
};

export default FavoriteListPage;
