import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type UserRole = 'admin' | 'user';

export interface AuthUser {
    id: string;
    name: string;
    email: string;
    role: UserRole;
}

interface StoredAccount extends AuthUser {
    password: string;
}

// Tài khoản demo — sau này thay bằng backend/Firebase auth thật
const INITIAL_ACCOUNTS: StoredAccount[] = [
    {
        id: 'acc-admin',
        name: 'Admin theMovies',
        email: 'admin@gmail.com',
        password: 'admin',
        role: 'admin',
    },
    {
        id: 'acc-demo-user',
        name: 'Khách Demo',
        email: 'user@gmail.com',
        password: 'user123',
        role: 'user',
    },
];

interface AuthStore {
    accounts: StoredAccount[];
    currentUser: AuthUser | null;
    /** Trả về user khi đúng email+password, null khi sai */
    signIn: (email: string, password: string) => AuthUser | null;
    /** Trả về chuỗi lỗi hoặc null khi đăng ký thành công */
    signUp: (name: string, email: string, password: string) => string | null;
    signOut: () => void;
}

export const useAuthStore = create<AuthStore>()(
    persist(
        (set, get) => ({
            accounts: INITIAL_ACCOUNTS,
            currentUser: null,

            signIn: (email, password) => {
                const account = get().accounts.find(
                    (item) => item.email.toLowerCase() === email.trim().toLowerCase() && item.password === password,
                );
                if (!account) return null;
                const user: AuthUser = { id: account.id, name: account.name, email: account.email, role: account.role };
                set({ currentUser: user });
                return user;
            },

            signUp: (name, email, password) => {
                const trimmedEmail = email.trim().toLowerCase();
                const trimmedName = name.trim();
                if (!trimmedName) return 'Vui lòng nhập họ tên.';
                if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) return 'Email không hợp lệ.';
                if (password.length < 6) return 'Mật khẩu phải có ít nhất 6 ký tự.';
                if (get().accounts.some((item) => item.email.toLowerCase() === trimmedEmail)) {
                    return 'Email này đã được đăng ký.';
                }

                const account: StoredAccount = {
                    id: `acc-${Date.now().toString(36)}`,
                    name: trimmedName,
                    email: trimmedEmail,
                    password,
                    role: 'user',
                };
                set((state) => ({ accounts: [...state.accounts, account] }));
                return null;
            },

            signOut: () => set({ currentUser: null }),
        }),
        { name: 'auth-storage' },
    ),
);
