import React from 'react';
import { Link } from 'react-router-dom';
import { Home, Ticket } from 'lucide-react';

const NotFoundPage: React.FC = () => {
    return (
        <main className="flex min-h-dvh items-center justify-center bg-black-main px-4 py-20">
            <div className="max-w-xl text-center">
                <p className="text-7xl font-bold tabular-nums text-red-main md:text-8xl">404</p>
                <h1 className="text-balance mt-5 text-3xl font-bold text-white md:text-5xl">Không tìm thấy trang</h1>
                <p className="text-pretty mt-4 text-sm leading-6 text-gray-400 md:text-base">
                    Trang bạn truy cập không tồn tại hoặc đã được di chuyển. Bạn có thể quay về trang chủ hoặc tiếp tục đặt vé.
                </p>
                <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
                    <Link
                        to="/home"
                        className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-red-main px-6 text-sm font-semibold text-white transition hover:bg-red-main/90"
                    >
                        <Home className="size-4" />
                        Về trang chủ
                    </Link>
                    <Link
                        to="/showtimes"
                        className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-white/15 px-6 text-sm font-semibold text-gray-300 transition hover:border-red-main/50 hover:text-white"
                    >
                        <Ticket className="size-4" />
                        Đặt vé
                    </Link>
                </div>
            </div>
        </main>
    );
};

export default NotFoundPage;
