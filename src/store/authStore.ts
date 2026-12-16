import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api, setApiToken } from '@/network/api';

export type UserRole = 'admin' | 'user';

export interface AuthUser {
    id: string;
    name: string;
    email: string;
    role: UserRole;
}

interface AuthStore {
    currentUser: AuthUser | null;
    token: string | null;
    /** Trả về user khi đúng email+password, throw Error khi sai */
    signIn: (email: string, password: string) => Promise<AuthUser | null>;
    /** Trả về chuỗi lỗi hoặc null khi đăng ký thành công */
    signUp: (name: string, email: string, password: string) => Promise<string | null>;
    signOut: () => void;
}

export const useAuthStore = create<AuthStore>()(
    persist(
        (set) => ({
            currentUser: null,
            token: null,

            signIn: async (email, password) => {
                try {
                    const res = await api<{ user: AuthUser; token: string }>('/auth/login', {
                        method: 'POST',
                        body: { email: email.trim(), password },
                    });
                    set({ currentUser: res.user, token: res.token });
                    return res.user;
                } catch {
                    return null;
                }
            },

            signUp: async (name, email, password) => {
                const trimmedName = name.trim();
                const trimmedEmail = email.trim().toLowerCase();
                if (!trimmedName) return 'Vui lòng nhập họ tên.';
                if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) return 'Email không hợp lệ.';
                if (password.length < 6) return 'Mật khẩu phải có ít nhất 6 ký tự.';
                try {
                    const res = await api<{ user: AuthUser; token: string }>('/auth/register', {
                        method: 'POST',
                        body: { name: trimmedName, email: trimmedEmail, password },
                    });
                    set({ currentUser: res.user, token: res.token });
                    return null;
                } catch (err) {
                    return err instanceof Error ? err.message : 'Không thể tạo tài khoản.';
                }
            },

            signOut: () => set({ currentUser: null, token: null }),
        }),
        { name: 'auth-storage-v2' },
    ),
);

// Đồng bộ JWT vào api client — cả khi rehydrate từ localStorage
setApiToken(useAuthStore.getState().token);
useAuthStore.subscribe((state) => setApiToken(state.token));
