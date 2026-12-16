import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { sendWelcomeEmail } from '../lib/mailer.js';
import { authenticate, signToken } from '../middleware/auth.js';

export const authRouter = Router();

const credentialsSchema = z.object({
    email: z.string().email('Email không hợp lệ'),
    password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

const registerSchema = credentialsSchema.extend({
    name: z.string().min(1, 'Vui lòng nhập họ tên'),
    password: z.string().min(6, 'Mật khẩu tối thiểu 6 ký tự'),
});

const toPublicUser = (user: { id: string; name: string; email: string; role: 'USER' | 'ADMIN' }) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role.toLowerCase(),
});

authRouter.post('/register', async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' });
        return;
    }
    const { name, email, password } = parsed.data;

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
        res.status(409).json({ error: 'Email đã được đăng ký.' });
        return;
    }

    const user = await prisma.user.create({
        data: { name, email, password: await bcrypt.hash(password, 10) },
    });
    void sendWelcomeEmail(user.name, user.email);
    res.status(201).json({ user: toPublicUser(user), token: signToken(user) });
});

authRouter.post('/login', async (req, res) => {
    const parsed = credentialsSchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' });
        return;
    }
    const { email, password } = parsed.data;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password))) {
        res.status(401).json({ error: 'Email hoặc mật khẩu không đúng.' });
        return;
    }
    res.json({ user: toPublicUser(user), token: signToken(user) });
});

authRouter.get('/me', authenticate, async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
    res.json({ user: toPublicUser(user) });
});
