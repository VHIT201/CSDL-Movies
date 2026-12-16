import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../env.js';
import { prisma } from '../lib/prisma.js';

export interface AuthUser {
    id: string;
    email: string;
    role: 'USER' | 'ADMIN';
}

declare module 'express-serve-static-core' {
    interface Request {
        user?: AuthUser;
    }
}

const parseToken = (req: Request): AuthUser | null => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) return null;
    try {
        const payload = jwt.verify(header.slice(7), env.jwtSecret) as AuthUser;
        return payload;
    } catch {
        return null;
    }
};

/** Bắt buộc đăng nhập — gắn req.user nếu token hợp lệ */
export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
    const payload = parseToken(req);
    if (!payload) {
        res.status(401).json({ error: 'Chưa đăng nhập hoặc token hết hạn.' });
        return;
    }
    const user = await prisma.user.findUnique({
        where: { id: payload.id },
        select: { id: true, email: true, role: true },
    });
    if (!user) {
        res.status(401).json({ error: 'Tài khoản không tồn tại.' });
        return;
    }
    req.user = user;
    next();
};

/** Token không bắt buộc — gắn req.user nếu có */
export const optionalAuth = (req: Request, _res: Response, next: NextFunction) => {
    req.user = parseToken(req) ?? undefined;
    next();
};

export const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
    if (req.user?.role !== 'ADMIN') {
        res.status(403).json({ error: 'Yêu cầu quyền quản trị.' });
        return;
    }
    next();
};

export const signToken = (user: AuthUser) =>
    jwt.sign({ id: user.id, email: user.email, role: user.role }, env.jwtSecret, { expiresIn: '7d' });
