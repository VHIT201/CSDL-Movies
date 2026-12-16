import { create } from 'zustand';
import { api } from '@/network/api';

export type MovieStatus = 'Đang chiếu' | 'Sắp chiếu' | 'Ngừng chiếu';

export interface AdminMovie {
    id: string;
    title: string;
    genre: string;
    duration: number;
    year: number;
    rating: number;
    status: MovieStatus;
    description: string;
    poster?: string;
}

interface ApiMovie {
    id: string;
    title: string;
    genre: string;
    duration: number;
    year: number;
    rating: number;
    status: MovieStatus;
    description?: string | null;
    poster?: string | null;
}

const mapMovie = (movie: ApiMovie): AdminMovie => ({
    id: movie.id,
    title: movie.title,
    genre: movie.genre,
    duration: movie.duration,
    year: movie.year,
    rating: movie.rating,
    status: movie.status,
    description: movie.description ?? '',
    poster: movie.poster ?? undefined,
});

interface MovieStore {
    movies: AdminMovie[];
    loaded: boolean;
    fetchMovies: () => Promise<void>;
    addMovie: (movie: Omit<AdminMovie, 'id'>) => void;
    updateMovie: (id: string, updates: Partial<Omit<AdminMovie, 'id'>>) => void;
    removeMovie: (id: string) => void;
}

export const useMovieStore = create<MovieStore>()((set, get) => {
    const run = (fn: () => Promise<unknown>) => {
        void fn()
            .then(() => get().fetchMovies())
            .catch((err) => console.error('Movie mutation failed:', err));
    };

    return {
        movies: [],
        loaded: false,

        fetchMovies: async () => {
            const data = await api<ApiMovie[]>('/movies');
            set({ movies: data.map(mapMovie), loaded: true });
        },

        addMovie: (movie) => run(() => api('/movies', { method: 'POST', body: movie })),

        updateMovie: (id, updates) =>
            run(() => api(`/movies/${id}`, { method: 'PUT', body: updates })),

        removeMovie: (id) => run(() => api(`/movies/${id}`, { method: 'DELETE' })),
    };
});
