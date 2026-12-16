/**
 * Client gọi backend theMovies (server/ — Express + Prisma).
 * JWT được authStore gắn qua setApiToken.
 */
const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';

let authToken: string | null = null;

export const setApiToken = (token: string | null) => {
    authToken = token;
};

interface ApiOptions {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
    const { method = 'GET', body } = options;
    const res = await fetch(`${API_URL}${path}`, {
        method,
        headers: {
            'Content-Type': 'application/json',
            ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });

    if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? `Lỗi máy chủ (${res.status})`);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
}
