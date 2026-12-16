import React, { useMemo, useState } from 'react';
import { cn } from '@/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Clapperboard, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useMovieStore, AdminMovie, MovieStatus } from '@/store/movieStore';
import { useCinemaStore } from '@/store/cinemaStore';

const STATUS_COLOR: Record<MovieStatus, string> = {
    'Đang chiếu': 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    'Sắp chiếu': 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    'Ngừng chiếu': 'bg-white/10 text-gray-400 border-white/15',
};

const STATUSES: MovieStatus[] = ['Đang chiếu', 'Sắp chiếu', 'Ngừng chiếu'];

const EMPTY_FORM = {
    title: '',
    genre: '',
    duration: 120,
    year: new Date().getFullYear(),
    rating: 7,
    status: 'Đang chiếu' as MovieStatus,
    description: '',
};

const MoviesSection: React.FC = () => {
    const movies = useMovieStore((s) => s.movies);
    const addMovie = useMovieStore((s) => s.addMovie);
    const updateMovie = useMovieStore((s) => s.updateMovie);
    const removeMovie = useMovieStore((s) => s.removeMovie);
    const cinemas = useCinemaStore((s) => s.cinemas);

    const [query, setQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [formOpen, setFormOpen] = useState(false);
    const [editingMovie, setEditingMovie] = useState<AdminMovie | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<AdminMovie | null>(null);

    // Đếm số suất chiếu đang dùng mỗi phim — chặn xóa phim còn suất chiếu
    const showtimeCountByMovie = useMemo(() => {
        const counts: Record<string, number> = {};
        cinemas.forEach((cinema) =>
            cinema.rooms.forEach((room) =>
                room.showtimes.forEach((showtime) => {
                    counts[showtime.movie] = (counts[showtime.movie] ?? 0) + 1;
                }),
            ),
        );
        return counts;
    }, [cinemas]);

    const visibleMovies = useMemo(() => {
        const q = query.trim().toLowerCase();
        return movies.filter((movie) => {
            if (statusFilter !== 'all' && movie.status !== statusFilter) return false;
            if (q && !movie.title.toLowerCase().includes(q) && !movie.genre.toLowerCase().includes(q)) return false;
            return true;
        });
    }, [movies, query, statusFilter]);

    const openAddForm = () => {
        setEditingMovie(null);
        setFormOpen(true);
    };

    const openEditForm = (movie: AdminMovie) => {
        setEditingMovie(movie);
        setFormOpen(true);
    };

    const handleSubmitForm = (values: Omit<AdminMovie, 'id'>) => {
        if (editingMovie) {
            updateMovie(editingMovie.id, values);
        } else {
            addMovie(values);
        }
        setFormOpen(false);
        setEditingMovie(null);
    };

    const handleDelete = () => {
        if (!deleteTarget) return;
        removeMovie(deleteTarget.id);
        setDeleteTarget(null);
    };

    const deleteInUseCount = deleteTarget ? (showtimeCountByMovie[deleteTarget.title] ?? 0) : 0;

    return (
        <div>
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-white">Phim</h1>
                    <p className="mt-1 text-sm text-gray-500">
                        {movies.length} phim · {movies.filter((m) => m.status === 'Đang chiếu').length} đang chiếu
                    </p>
                </div>
                <button
                    onClick={openAddForm}
                    className="flex items-center gap-2 h-11 px-6 rounded-lg bg-red-main text-sm font-semibold text-white shadow-[0_4px_20px_rgba(229,9,20,0.4)] hover:bg-red-main/90 hover:shadow-[0_4px_28px_rgba(229,9,20,0.5)] active:scale-95 transition"
                >
                    <Plus className="w-4 h-4" />
                    Thêm phim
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
                        placeholder="Tìm theo tên phim hoặc thể loại..."
                        className="flex-1 min-w-64 bg-black/40 border border-white/10 rounded-lg px-5 py-2.5 text-sm text-white placeholder-gray-500 outline-none focus:border-red-main/50 transition"
                    />
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger className="w-44">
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
                                <th className="px-6 py-3 font-medium">Phim</th>
                                <th className="px-6 py-3 font-medium">Thể loại</th>
                                <th className="px-6 py-3 font-medium">Thời lượng</th>
                                <th className="px-6 py-3 font-medium">Năm</th>
                                <th className="px-6 py-3 font-medium">Đánh giá</th>
                                <th className="px-6 py-3 font-medium">Suất chiếu</th>
                                <th className="px-6 py-3 font-medium">Trạng thái</th>
                                <th className="px-6 py-3 font-medium text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleMovies.map((movie) => {
                                const inUse = showtimeCountByMovie[movie.title] ?? 0;
                                return (
                                    <tr key={movie.id} className="border-t border-white/5 text-gray-300 hover:bg-white/5 transition">
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                {movie.poster ? (
                                                    <img
                                                        src={movie.poster}
                                                        alt={movie.title}
                                                        className="size-10 shrink-0 rounded-lg object-cover"
                                                    />
                                                ) : (
                                                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-red-main/15 text-red-main">
                                                        <Clapperboard className="size-5" />
                                                    </div>
                                                )}
                                                <div>
                                                    <p className="font-medium text-white">{movie.title}</p>
                                                    <p className="text-xs text-gray-500 line-clamp-1 max-w-64">{movie.description}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">{movie.genre}</td>
                                        <td className="px-6 py-4 tabular-nums">{movie.duration} phút</td>
                                        <td className="px-6 py-4 tabular-nums">{movie.year}</td>
                                        <td className="px-6 py-4">
                                            <span className="text-amber-400 font-semibold tabular-nums">★ {movie.rating.toFixed(1)}</span>
                                        </td>
                                        <td className="px-6 py-4 tabular-nums">{inUse > 0 ? `${inUse} suất` : '—'}</td>
                                        <td className="px-6 py-4">
                                            <span
                                                className={cn(
                                                    'px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap',
                                                    STATUS_COLOR[movie.status],
                                                )}
                                            >
                                                {movie.status}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center justify-end gap-1">
                                                <button
                                                    onClick={() => openEditForm(movie)}
                                                    className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
                                                    aria-label={`Sửa ${movie.title}`}
                                                >
                                                    <Pencil className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => setDeleteTarget(movie)}
                                                    className="p-2 rounded-lg text-gray-400 hover:text-red-main hover:bg-white/10 transition"
                                                    aria-label={`Xóa ${movie.title}`}
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            {visibleMovies.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="px-6 py-12 text-center text-gray-500">
                                        Không có phim nào khớp bộ lọc.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Form modal */}
            {formOpen && (
                <MovieFormModal
                    initial={editingMovie}
                    onClose={() => {
                        setFormOpen(false);
                        setEditingMovie(null);
                    }}
                    onSubmit={handleSubmitForm}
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
                        <h2 className="text-lg font-bold text-white">Xóa phim?</h2>
                        <p className="mt-2 text-sm text-gray-400">
                            Bạn sắp xóa <span className="text-white font-medium">{deleteTarget.title}</span>.
                        </p>
                        {deleteInUseCount > 0 && (
                            <p className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-400">
                                Phim này đang có {deleteInUseCount} suất chiếu. Xóa phim sẽ không xóa suất chiếu,
                                nhưng phim sẽ không còn trong danh sách quản lý.
                            </p>
                        )}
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
                                Xóa phim
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

interface MovieFormModalProps {
    initial: AdminMovie | null;
    onClose: () => void;
    onSubmit: (values: Omit<AdminMovie, 'id'>) => void;
}

const MovieFormModal: React.FC<MovieFormModalProps> = ({ initial, onClose, onSubmit }) => {
    const [form, setForm] = useState<Omit<AdminMovie, 'id'>>(
        initial
            ? {
                  title: initial.title,
                  genre: initial.genre,
                  duration: initial.duration,
                  year: initial.year,
                  rating: initial.rating,
                  status: initial.status,
                  description: initial.description,
              }
            : EMPTY_FORM,
    );

    const canSubmit = form.title.trim().length > 0 && form.genre.trim().length > 0 && form.duration > 0;

    const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
        setForm((prev) => ({ ...prev, [key]: value }));

    const inputClass =
        'w-full bg-black/40 border border-white/10 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-500 outline-none focus:border-red-main/50 transition';
    const labelClass = 'block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2';

    return (
        <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={onClose}
        >
            <div
                className="w-full max-w-lg rounded-lg bg-[#1b1b1b] border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.7)] animate-scaleUp"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
                    <h2 className="text-lg font-bold text-white">{initial ? 'Sửa phim' : 'Thêm phim'}</h2>
                    <button
                        onClick={onClose}
                        className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
                        aria-label="Đóng"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="px-6 py-5 space-y-4 max-h-[70vh] overflow-y-auto">
                    <div>
                        <label className={labelClass}>Tên phim</label>
                        <input
                            type="text"
                            value={form.title}
                            onChange={(e) => set('title', e.target.value)}
                            placeholder="VD: Gladiator II"
                            className={inputClass}
                        />
                    </div>
                    <div>
                        <label className={labelClass}>Thể loại</label>
                        <input
                            type="text"
                            value={form.genre}
                            onChange={(e) => set('genre', e.target.value)}
                            placeholder="VD: Hành động, Phiêu lưu"
                            className={inputClass}
                        />
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                        <div>
                            <label className={labelClass}>Thời lượng (phút)</label>
                            <input
                                type="number"
                                min={1}
                                value={form.duration}
                                onChange={(e) => set('duration', Number(e.target.value))}
                                className={inputClass}
                            />
                        </div>
                        <div>
                            <label className={labelClass}>Năm</label>
                            <input
                                type="number"
                                min={1900}
                                max={2100}
                                value={form.year}
                                onChange={(e) => set('year', Number(e.target.value))}
                                className={inputClass}
                            />
                        </div>
                        <div>
                            <label className={labelClass}>Đánh giá (0-10)</label>
                            <input
                                type="number"
                                min={0}
                                max={10}
                                step={0.1}
                                value={form.rating}
                                onChange={(e) => set('rating', Math.min(10, Math.max(0, Number(e.target.value))))}
                                className={inputClass}
                            />
                        </div>
                    </div>
                    <div>
                        <label className={labelClass}>Trạng thái</label>
                        <Select value={form.status} onValueChange={(v) => set('status', v as MovieStatus)}>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Chọn trạng thái" />
                            </SelectTrigger>
                            <SelectContent>
                                {STATUSES.map((status) => (
                                    <SelectItem key={status} value={status}>
                                        {status}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div>
                        <label className={labelClass}>Mô tả</label>
                        <textarea
                            value={form.description}
                            onChange={(e) => set('description', e.target.value)}
                            rows={3}
                            placeholder="Tóm tắt nội dung phim..."
                            className={cn(inputClass, 'resize-none')}
                        />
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
                        onClick={() => onSubmit(form)}
                        className="flex items-center gap-2 h-10 px-6 rounded-lg bg-red-main text-sm font-semibold text-white shadow-[0_4px_20px_rgba(229,9,20,0.4)] hover:bg-red-main/90 active:scale-95 transition disabled:opacity-40 disabled:pointer-events-none"
                    >
                        {initial ? 'Lưu thay đổi' : 'Thêm phim'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default MoviesSection;
