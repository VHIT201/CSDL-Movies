import React, { useState } from 'react';
import { cn } from '@/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus } from 'lucide-react';
import type { Cinema } from '@/store/cinemaStore';

const TIME_PRESETS = ['09:30', '11:45', '14:00', '16:15', '18:30', '20:45'];

export interface AddShowtimeModalProps {
    cinemas: Cinema[];
    movies: string[];
    defaultCinemaId?: string;
    defaultRoomId?: string;
    onClose: () => void;
    onSubmit: (cinemaId: string, roomIds: string[], movie: string, times: string[], date: string) => void;
}

const todayIso = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
})();

const AddShowtimeModal: React.FC<AddShowtimeModalProps> = ({
    cinemas,
    movies,
    defaultCinemaId,
    defaultRoomId,
    onClose,
    onSubmit,
}) => {
    const [movie, setMovie] = useState(movies[0] ?? '');
    const [cinemaId, setCinemaId] = useState(defaultCinemaId ?? cinemas[0]?.id ?? '');
    const [roomIds, setRoomIds] = useState<string[]>(defaultRoomId ? [defaultRoomId] : []);
    const [times, setTimes] = useState<string[]>([]);
    const [customTime, setCustomTime] = useState('');
    const [date, setDate] = useState(todayIso);

    const rooms = cinemas.find((c) => c.id === cinemaId)?.rooms ?? [];
    const count = roomIds.length * times.length;
    const canSubmit = !!movie && roomIds.length > 0 && times.length > 0;

    const toggleRoom = (id: string) =>
        setRoomIds((prev) => (prev.includes(id) ? prev.filter((r) => r !== id) : [...prev, id]));
    const toggleTime = (t: string) =>
        setTimes((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t].sort()));
    const addCustomTime = () => {
        if (customTime && !times.includes(customTime)) setTimes((prev) => [...prev, customTime].sort());
        setCustomTime('');
    };

    const chipClass = (active: boolean) =>
        cn(
            'px-3 py-1.5 rounded-lg border text-sm font-semibold transition cursor-pointer',
            active
                ? 'bg-red-main border-red-main text-white'
                : 'bg-black/40 border-white/10 text-gray-300 hover:border-white/30',
        );

    return (
        <div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={onClose}
        >
            <div
                className="w-full max-w-lg rounded-lg bg-[#1b1b1b] border border-white/10 shadow-[0_24px_80px_rgba(0,0,0,0.7)] animate-scaleUp"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
                    <h2 className="text-lg font-bold text-white">Thêm suất chiếu</h2>
                    <button
                        onClick={onClose}
                        className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition"
                        aria-label="Đóng"
                    >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Body */}
                <div className="px-6 py-5 space-y-5 max-h-[70vh] overflow-y-auto">
                    {/* Phim */}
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

                    {/* Rạp */}
                    <div>
                        <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                            Rạp
                        </label>
                        <Select value={cinemaId} onValueChange={(v) => { setCinemaId(v); setRoomIds([]); }}>
                            <SelectTrigger className="w-full">
                                <SelectValue placeholder="Chọn rạp" />
                            </SelectTrigger>
                            <SelectContent>
                                {cinemas.map((c) => (
                                    <SelectItem key={c.id} value={c.id}>
                                        {c.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    {/* Ngày chiếu */}
                    <div>
                        <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                            Ngày chiếu
                        </label>
                        <input
                            type="date"
                            value={date}
                            min={todayIso}
                            onChange={(e) => setDate(e.target.value)}
                            className="w-full rounded-lg border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-white outline-none transition focus:border-red-main/50 [color-scheme:dark]"
                        />
                    </div>

                    {/* Phòng — multi select */}
                    <div>
                        <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                            Phòng chiếu{' '}
                            <span className="text-gray-600 normal-case font-normal">
                                (chọn nhiều phòng cùng lúc)
                            </span>
                        </label>
                        <div className="flex flex-wrap gap-2">
                            {rooms.map((room) => (
                                <button
                                    key={room.id}
                                    type="button"
                                    onClick={() => toggleRoom(room.id)}
                                    className={chipClass(roomIds.includes(room.id))}
                                >
                                    {room.name} · {room.format}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Giờ chiếu — multi select */}
                    <div>
                        <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                            Khung giờ{' '}
                            <span className="text-gray-600 normal-case font-normal">
                                (chọn nhiều giờ)
                            </span>
                        </label>
                        <div className="flex flex-wrap gap-2">
                            {TIME_PRESETS.map((t) => (
                                <button
                                    key={t}
                                    type="button"
                                    onClick={() => toggleTime(t)}
                                    className={chipClass(times.includes(t))}
                                >
                                    {t}
                                </button>
                            ))}
                            {times
                                .filter((t) => !TIME_PRESETS.includes(t))
                                .map((t) => (
                                    <button
                                        key={t}
                                        type="button"
                                        onClick={() => toggleTime(t)}
                                        className={chipClass(true)}
                                    >
                                        {t}
                                    </button>
                                ))}
                            <input
                                type="time"
                                value={customTime}
                                onChange={(e) => setCustomTime(e.target.value)}
                                onBlur={addCustomTime}
                                className="px-3 py-1.5 rounded-lg border border-dashed border-white/20 bg-black/40 text-sm text-white outline-none focus:border-red-main/50 transition [color-scheme:dark]"
                            />
                        </div>
                    </div>

                    {/* Preview */}
                    <div className="rounded-lg bg-black/40 border border-white/10 px-4 py-3 text-sm">
                        {canSubmit ? (
                            <p className="text-gray-300">
                                Sẽ tạo <span className="font-bold text-red-main">{count}</span> suất chiếu cho{' '}
                                <span className="text-white font-medium">{movie}</span> ·{' '}
                                {roomIds.length} phòng × {times.length} giờ
                            </p>
                        ) : (
                            <p className="text-gray-600">Chọn phòng và khung giờ để xem trước.</p>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-white/10">
                    <button
                        onClick={onClose}
                        className="h-10 px-5 rounded-lg text-sm font-medium text-gray-400 hover:text-white hover:bg-white/10 transition"
                    >
                        Hủy
                    </button>
                    <button
                        disabled={!canSubmit}
                        onClick={() => onSubmit(cinemaId, roomIds, movie, times, date)}
                        className="flex items-center gap-2 h-10 px-6 rounded-lg bg-red-main text-sm font-semibold text-white shadow-[0_4px_20px_rgba(229,9,20,0.4)] hover:bg-red-main/90 active:scale-95 transition disabled:opacity-40 disabled:pointer-events-none"
                    >
                        <Plus className="w-4 h-4" />
                        Tạo {count > 0 ? `${count} ` : ''}suất chiếu
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AddShowtimeModal;
