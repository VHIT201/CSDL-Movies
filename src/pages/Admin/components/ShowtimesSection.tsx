import React, { useMemo, useState } from 'react';
import { cn } from '@/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Clock3, Pencil, Plus, Trash2, X } from 'lucide-react';
import AddShowtimeModal from './AddShowtimeModal';
import { useCinemaStore } from '@/store/cinemaStore';
import type { Cinema, Room, Showtime } from '@/store/cinemaStore';
import { useMovieStore } from '@/store/movieStore';

const SHOWTIME_STATUS_COLOR: Record<Showtime['status'], string> = {
    'Đang bán': 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    'Gần đầy': 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    'Hết vé': 'bg-red-main/15 text-red-main border-red-main/30',
};

const FORMAT_COLOR: Record<Room['format'], string> = {
    IMAX: 'bg-red-main/15 text-red-main border-red-main/30',
    '3D': 'bg-violet-500/15 text-violet-400 border-violet-500/30',
    '2D': 'bg-white/10 text-gray-300 border-white/15',
};

const STATUSES: Showtime['status'][] = ['Đang bán', 'Gần đầy', 'Hết vé'];

interface FlatShowtime {
    cinema: Cinema;
    room: Room;
    showtime: Showtime;
}

const ShowtimesSection: React.FC = () => {
    const cinemas = useCinemaStore((s) => s.cinemas);
    const addShowtimes = useCinemaStore((s) => s.addShowtimes);
    const updateShowtime = useCinemaStore((s) => s.updateShowtime);
    const removeShowtime = useCinemaStore((s) => s.removeShowtime);
    const storeMovies = useMovieStore((s) => s.movies);

    const [query, setQuery] = useState('');
    const [cinemaFilter, setCinemaFilter] = useState('all');
    const [movieFilter, setMovieFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [addOpen, setAddOpen] = useState(false);
    const [editTarget, setEditTarget] = useState<FlatShowtime | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<FlatShowtime | null>(null);

    // Phim trong catalog + phim đang có suất chiếu nhưng chưa có trong catalog
    const movieOptions = useMemo(() => {
        const fromShowtimes = cinemas.flatMap((c) => c.rooms.flatMap((r) => r.showtimes.map((s) => s.movie)));
        return Array.from(new Set([...storeMovies.map((m) => m.title), ...fromShowtimes])).sort();
    }, [storeMovies, cinemas]);

    const flatShowtimes = useMemo<FlatShowtime[]>(
        () =>
            cinemas.flatMap((cinema) =>
                cinema.rooms.flatMap((room) => room.showtimes.map((showtime) => ({ cinema, room, showtime }))),
            ),
        [cinemas],
    );

    const visibleShowtimes = useMemo(() => {
        const q = query.trim().toLowerCase();
        return flatShowtimes
            .filter(({ cinema, room, showtime }) => {
                if (cinemaFilter !== 'all' && cinema.id !== cinemaFilter) return false;
                if (movieFilter !== 'all' && showtime.movie !== movieFilter) return false;
                if (statusFilter !== 'all' && showtime.status !== statusFilter) return false;
                if (
                    q &&
                    !showtime.movie.toLowerCase().includes(q) &&
                    !cinema.name.toLowerCase().includes(q) &&
                    !room.name.toLowerCase().includes(q)
                )
                    return false;
                return true;
            })
            .sort(
                (a, b) =>
                    (a.showtime.date ?? '').localeCompare(b.showtime.date ?? '') ||
                    a.showtime.time.localeCompare(b.showtime.time),
            );
    }, [flatShowtimes, query, cinemaFilter, movieFilter, statusFilter]);

    const handleAdd = (cinemaId: string, roomIds: string[], movie: string, times: string[], date: string) => {
        addShowtimes(cinemaId, roomIds, movie, times, date);
        setAddOpen(false);
    };

    const handleDelete = () => {
        if (!deleteTarget) return;
        removeShowtime(deleteTarget.cinema.id, deleteTarget.room.id, deleteTarget.showtime.id);
        setDeleteTarget(null);
    };

    return (
        <div>
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-white">Suất chiếu</h1>
                    <p className="mt-1 text-sm text-gray-500">
                        {flatShowtimes.length} suất chiếu · {visibleShowtimes.length} đang hiển thị
                    </p>
                </div>
                <button
                    onClick={() => setAddOpen(true)}
                    className="flex items-center gap-2 h-11 px-6 rounded-lg bg-red-main text-sm font-semibold text-white shadow-[0_4px_20px_rgba(229,9,20,0.4)] hover:bg-red-main/90 hover:shadow-[0_4px_28px_rgba(229,9,20,0.5)] active:scale-95 transition"
                >
                    <Plus className="w-4 h-4" />
                    Thêm suất chiếu
                </button>
            </div>

            {/* Data card */}
            <div className="rounded-lg bg-white/[0.045] border border-white/10 overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                {/* Toolbar */}
                <div className="flex flex-wrap items-center gap-3 px-5 py-4 border-b border-white/10">
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Tìm theo phim, rạp hoặc phòng..."
                        className="flex-1 min-w-64 bg-black/40 border border-white/10 rounded-lg px-5 py-2.5 text-sm text-white placeholder-gray-500 outline-none focus:border-red-main/50 transition"
                    />
                    <Select value={cinemaFilter} onValueChange={setCinemaFilter}>
                        <SelectTrigger className="w-56">
                            <SelectValue placeholder="Tất cả rạp" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Tất cả rạp</SelectItem>
                            {cinemas.map((c) => (
                                <SelectItem key={c.id} value={c.id}>
                                    {c.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Select value={movieFilter} onValueChange={setMovieFilter}>
                        <SelectTrigger className="w-52">
                            <SelectValue placeholder="Tất cả phim" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Tất cả phim</SelectItem>
                            {movieOptions.map((m) => (
                                <SelectItem key={m} value={m}>
                                    {m}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger className="w-40">
                            <SelectValue placeholder="Mọi trạng thái" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">Mọi trạng thái</SelectItem>
                            {STATUSES.map((status) => (
                                <SelectItem key={status} value={status}>
                                    {status}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="text-gray-500 text-left">
                                <th className="px-6 py-3 font-medium">Ngày chiếu</th>
                                <th className="px-6 py-3 font-medium">Giờ chiếu</th>
                                <th className="px-6 py-3 font-medium">Phim</th>
                                <th className="px-6 py-3 font-medium">Rạp</th>
                                <th className="px-6 py-3 font-medium">Phòng</th>
                                <th className="px-6 py-3 font-medium">Định dạng</th>
                                <th className="px-6 py-3 font-medium">Trạng thái</th>
                                <th className="px-6 py-3 font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleShowtimes.map(({ cinema, room, showtime }) => (
                                <tr
                                    key={`${room.id}-${showtime.id}`}
                                    className="border-t border-white/5 text-gray-300 hover:bg-white/5 transition"
                                >
                                    <td className="px-6 py-4">
                                        <span className="tabular-nums text-gray-300">
                                            {showtime.date
                                                ? new Date(`${showtime.date}T00:00:00`).toLocaleDateString('vi-VN')
                                                : 'Hôm nay'}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className="flex items-center gap-2 font-semibold text-white tabular-nums">
                                            <Clock3 className="w-4 h-4 text-red-main" />
                                            {showtime.time}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 font-medium text-white">{showtime.movie}</td>
                                    <td className="px-6 py-4">{cinema.name}</td>
                                    <td className="px-6 py-4">{room.name}</td>
                                    <td className="px-6 py-4">
                                        <span
                                            className={cn(
                                                'px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap',
                                                FORMAT_COLOR[room.format],
                                            )}
                                        >
                                            {room.format}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span
                                            className={cn(
                                                'px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap',
                                                SHOWTIME_STATUS_COLOR[showtime.status],
                                            )}
                                        >
                                            {showtime.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center justify-end gap-1">
                                            <button
                                                onClick={() => setEditTarget({ cinema, room, showtime })}
                                                className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
                                                aria-label={`Sửa suất ${showtime.time}`}
                                            >
                                                <Pencil className="w-4 h-4" />
                                            </button>
                                            <button
                                                onClick={() => setDeleteTarget({ cinema, room, showtime })}
                                                className="p-2 rounded-lg text-gray-400 hover:text-red-main hover:bg-white/10 transition"
                                                aria-label={`Xóa suất ${showtime.time}`}
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                            {visibleShowtimes.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="px-6 py-12 text-center text-gray-500">
                                        Không có suất chiếu nào khớp bộ lọc.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add modal — tái sử dụng modal tạo theo lô */}
            {addOpen && (
                <AddShowtimeModal
                    cinemas={cinemas}
                    movies={movieOptions}
                    onClose={() => setAddOpen(false)}
                    onSubmit={handleAdd}
                />
            )}

            {/* Edit modal */}
            {editTarget && (
                <EditShowtimeModal
                    target={editTarget}
                    movies={movieOptions}
                    onClose={() => setEditTarget(null)}
                    onSubmit={(updates) => {
                        updateShowtime(editTarget.cinema.id, editTarget.room.id, editTarget.showtime.id, updates);
                        setEditTarget(null);
                    }}
                />
            )}

            {/* Delete confirm */}
            {deleteTarget && (
                <div
                    className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
                    onClick={() => setDeleteTarget(null)}
                >
                    <div
                        className="w-full max-w-md rounded-lg bg-[#1b1b1b] border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.7)] animate-scaleUp p-6"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h2 className="text-lg font-bold text-white">Xóa suất chiếu?</h2>
                        <p className="mt-2 text-sm text-gray-400">
                            Bạn sắp xóa suất{' '}
                            <span className="text-white font-medium">
                                {deleteTarget.showtime.time} · {deleteTarget.showtime.movie}
                            </span>{' '}
                            tại {deleteTarget.cinema.name} — {deleteTarget.room.name}. Suất chiếu sẽ biến mất khỏi
                            trang đặt vé của khách.
                        </p>
                        <div className="mt-6 flex items-center justify-end gap-3">
                            <button
                                onClick={() => setDeleteTarget(null)}
                                className="h-10 px-5 rounded-lg text-sm font-medium text-gray-400 hover:text-white hover:bg-white/10 transition"
                            >
                                Hủy
                            </button>
                            <button
                                onClick={handleDelete}
                                className="h-10 px-6 rounded-lg bg-red-main text-sm font-semibold text-white hover:bg-red-main/90 active:scale-95 transition"
                            >
                                Xóa suất chiếu
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

interface EditShowtimeModalProps {
    target: FlatShowtime;
    movies: string[];
    onClose: () => void;
    onSubmit: (updates: Partial<Pick<Showtime, 'movie' | 'date' | 'time' | 'status'>>) => void;
}

const todayIso = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();

const EditShowtimeModal: React.FC<EditShowtimeModalProps> = ({ target, movies, onClose, onSubmit }) => {
    const [movie, setMovie] = useState(target.showtime.movie);
    const [date, setDate] = useState(target.showtime.date ?? todayIso);
    const [time, setTime] = useState(target.showtime.time);
    const [status, setStatus] = useState<Showtime['status']>(target.showtime.status);

    const canSubmit = !!movie && !!time;

    return (
        <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={onClose}
        >
            <div
                className="w-full max-w-md rounded-lg bg-[#1b1b1b] border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.7)] animate-scaleUp"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
                    <div>
                        <h2 className="text-lg font-bold text-white">Sửa suất chiếu</h2>
                        <p className="mt-0.5 text-xs text-gray-500">
                            {target.cinema.name} · {target.room.name}
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
                        aria-label="Đóng"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="px-6 py-5 space-y-4">
                    <div>
                        <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                            Phim
                        </label>
                        <Select value={movie} onValueChange={setMovie}>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Chọn phim" />
                            </SelectTrigger>
                            <SelectContent>
                                {movies.map((m) => (
                                    <SelectItem key={m} value={m}>
                                        {m}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                            Ngày chiếu
                        </label>
                        <input
                            type="date"
                            value={date}
                            min={todayIso}
                            onChange={(e) => setDate(e.target.value)}
                            className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white outline-none focus:border-red-main/50 transition [color-scheme:dark]"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                            Giờ chiếu
                        </label>
                        <input
                            type="time"
                            value={time}
                            onChange={(e) => setTime(e.target.value)}
                            className="w-full bg-black/40 border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white outline-none focus:border-red-main/50 transition [color-scheme:dark]"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                            Trạng thái
                        </label>
                        <div className="flex gap-2">
                            {STATUSES.map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    onClick={() => setStatus(s)}
                                    className={cn(
                                        'px-3 py-1.5 rounded-lg border text-sm font-semibold transition cursor-pointer',
                                        status === s
                                            ? 'bg-red-main border-red-main text-white'
                                            : 'bg-black/40 border-white/10 text-gray-300 hover:border-white/30',
                                    )}
                                >
                                    {s}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-white/10">
                    <button
                        onClick={onClose}
                        className="h-10 px-5 rounded-lg text-sm font-medium text-gray-400 hover:text-white hover:bg-white/10 transition"
                    >
                        Hủy
                    </button>
                    <button
                        disabled={!canSubmit}
                        onClick={() => onSubmit({ movie, date, time, status })}
                        className="h-10 px-6 rounded-lg bg-red-main text-sm font-semibold text-white shadow-[0_4px_20px_rgba(229,9,20,0.4)] hover:bg-red-main/90 active:scale-95 transition disabled:opacity-40 disabled:pointer-events-none"
                    >
                        Lưu thay đổi
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ShowtimesSection;
