import { create } from 'zustand';
import { persist } from 'zustand/middleware';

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
}

// Mock data — sau này thay bằng API/backend
const INITIAL_MOVIES: AdminMovie[] = [
    {
        id: 'mv1',
        title: 'Gladiator II',
        genre: 'Hành động, Phiêu lưu',
        duration: 148,
        year: 2024,
        rating: 7.2,
        status: 'Đang chiếu',
        description: 'Lucius phải bước vào đấu trường Colosseum để khôi phục vinh quang cho Rome.',
    },
    {
        id: 'mv2',
        title: 'Deadpool & Wolverine',
        genre: 'Hành động, Hài',
        duration: 128,
        year: 2024,
        rating: 7.8,
        status: 'Đang chiếu',
        description: 'Deadpool và Wolverine bắt tay trong một nhiệm vụ xuyên đa vũ trụ.',
    },
    {
        id: 'mv3',
        title: 'Moana 2',
        genre: 'Hoạt hình, Phiêu lưu',
        duration: 100,
        year: 2024,
        rating: 7.0,
        status: 'Đang chiếu',
        description: 'Moana cùng Maui ra khơi trong hành trình mạo hiểm nhất từ trước đến nay.',
    },
    {
        id: 'mv4',
        title: 'Wicked',
        genre: 'Nhạc kịch, Giả tưởng',
        duration: 160,
        year: 2024,
        rating: 7.6,
        status: 'Đang chiếu',
        description: 'Câu chuyện về Elphaba và Glinda trước khi trở thành Phù thủy xứ Oz.',
    },
    {
        id: 'mv5',
        title: 'Venom: The Last Dance',
        genre: 'Hành động, Khoa học viễn tưởng',
        duration: 110,
        year: 2024,
        rating: 6.5,
        status: 'Đang chiếu',
        description: 'Eddie và Venom chạy trốn khỏi cả hai thế giới trong chương cuối cùng.',
    },
    {
        id: 'mv6',
        title: 'Red One',
        genre: 'Hành động, Giáng sinh',
        duration: 123,
        year: 2024,
        rating: 6.4,
        status: 'Đang chiếu',
        description: 'Ông già Noel bị bắt cóc, đội trưởng an ninh North Pole phải hành động.',
    },
    {
        id: 'mv7',
        title: 'Mufasa: The Lion King',
        genre: 'Hoạt hình, Phiêu lưu',
        duration: 120,
        year: 2024,
        rating: 7.1,
        status: 'Sắp chiếu',
        description: 'Câu chuyện về hành trình Mufasa trở thành vị vua vĩ đại của Pride Lands.',
    },
    {
        id: 'mv8',
        title: 'Sonic the Hedgehog 3',
        genre: 'Hành động, Gia đình',
        duration: 110,
        year: 2024,
        rating: 7.3,
        status: 'Sắp chiếu',
        description: 'Sonic đối đầu Shadow — kẻ thù mạnh nhất từ trước đến nay.',
    },
];

interface MovieStore {
    movies: AdminMovie[];
    addMovie: (movie: Omit<AdminMovie, 'id'>) => void;
    updateMovie: (id: string, updates: Partial<Omit<AdminMovie, 'id'>>) => void;
    removeMovie: (id: string) => void;
}

export const useMovieStore = create<MovieStore>()(
    persist(
        (set) => ({
            movies: INITIAL_MOVIES,

            addMovie: (movie) =>
                set((state) => ({
                    movies: [...state.movies, { ...movie, id: `mv-${Date.now()}` }],
                })),

            updateMovie: (id, updates) =>
                set((state) => ({
                    movies: state.movies.map((movie) => (movie.id === id ? { ...movie, ...updates } : movie)),
                })),

            removeMovie: (id) =>
                set((state) => ({
                    movies: state.movies.filter((movie) => movie.id !== id),
                })),
        }),
        { name: 'movie-storage' },
    ),
);
