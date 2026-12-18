import { Router } from 'express';
import { z } from 'zod';
import { env } from '../env.js';
import { prisma } from '../lib/prisma.js';
import { sendTicketEmail } from '../lib/mailer.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

export const paymentsRouter = Router();

// GET /api/payments/sepay-config — public (checkout cần biết có bật SePay không)
paymentsRouter.get('/sepay-config', async (_req, res) => {
    const config = await prisma.sepayConfig.findUnique({ where: { id: 1 } });
    res.json(config ?? { bankBin: '', accountNo: '', accountName: '', enabled: false });
});

// PUT /api/payments/sepay-config — admin cập nhật tài khoản nhận tiền
const sepaySchema = z.object({
    bankBin: z.string().regex(/^\d{6}$/, 'Mã BIN gồm 6 chữ số'),
    accountNo: z.string().min(4),
    accountName: z.string().min(1),
    enabled: z.boolean(),
});

paymentsRouter.put('/sepay-config', authenticate, requireAdmin, async (req, res) => {
    const parsed = sepaySchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' });
        return;
    }
    res.json(
        await prisma.sepayConfig.upsert({
            where: { id: 1 },
            update: parsed.data,
            create: { id: 1, ...parsed.data },
        }),
    );
});

// GET /api/payments/refund-policy — public (trang vé cần hiển thị chính sách)
paymentsRouter.get('/refund-policy', async (_req, res) => {
    const policy = await prisma.refundPolicy.findUnique({ where: { id: 1 } });
    res.json(policy ?? { enabled: true, cutoffHours: 2, feePercent: 0 });
});

// PUT /api/payments/refund-policy — admin cập nhật chính sách hoàn vé
const refundPolicySchema = z.object({
    enabled: z.boolean(),
    cutoffHours: z.number().int().min(0).max(168),
    feePercent: z.number().int().min(0).max(100),
});

paymentsRouter.put('/refund-policy', authenticate, requireAdmin, async (req, res) => {
    const parsed = refundPolicySchema.safeParse(req.body);
    if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Dữ liệu không hợp lệ' });
        return;
    }
    res.json(
        await prisma.refundPolicy.upsert({
            where: { id: 1 },
            update: parsed.data,
            create: { id: 1, ...parsed.data },
        }),
    );
});

/**
 * POST /api/payments/sepay-webhook — SePay gọi khi có giao dịch vào.
 * Cấu hình webhook trên my.sepay.vn trỏ về endpoint này.
 * SePay gửi header "Authorization: Apikey <key>" — khớp SEPAY_WEBHOOK_KEY.
 * Body: { transferAmount, content, ... } — content chứa "THEMOVIES BK-XXXX".
 */
paymentsRouter.post('/sepay-webhook', async (req, res) => {
    const authHeader = req.headers.authorization ?? '';
    if (env.sepayWebhookKey) {
        if (authHeader !== `Apikey ${env.sepayWebhookKey}`) {
            res.status(401).json({ error: 'Invalid webhook key' });
            return;
        }
    } else if (env.isProd) {
        // Production không có key = ai biết mã BK- cũng giả được xác nhận thanh toán → từ chối hết
        console.error('[sepay-webhook] NODE_ENV=production nhưng SEPAY_WEBHOOK_KEY chưa cấu hình — từ chối webhook');
        res.status(503).json({ success: false, error: 'Webhook key not configured' });
        return;
    } else {
        console.warn('[sepay-webhook] SEPAY_WEBHOOK_KEY chưa cấu hình — request được chấp nhận không xác thực (chỉ dùng cho dev/demo, set key trước khi lên production)');
    }

    const amount = Number(req.body?.transferAmount ?? 0);
    const content = String(req.body?.content ?? '');
    const transactionRef = String(req.body?.referenceCode ?? req.body?.id ?? '');

    // Tách mã booking từ nội dung CK — hỗ trợ cả "BK-XXXX" (cũ) lẫn "BKXXXX" (khớp cấu trúc mã SePay)
    const match = content.match(/THEMOVIES\s+BK-?([A-Z0-9]{6,12})/i);
    if (!match) {
        res.status(200).json({ success: true, matched: false, reason: 'no booking code in content' });
        return;
    }
    const bookingId = `BK-${match[1].toUpperCase()}`;

    const booking = await prisma.booking.findUnique({ where: { id: bookingId } });
    if (!booking) {
        res.status(200).json({ success: true, matched: false, reason: 'booking not found' });
        return;
    }
    if (booking.status !== 'Chờ thanh toán') {
        res.status(200).json({ success: true, matched: true, bookingId, reason: `already ${booking.status}` });
        return;
    }
    if (amount < booking.total) {
        res.status(200).json({ success: true, matched: true, bookingId, reason: 'insufficient amount' });
        return;
    }

    const [, updated] = await prisma.$transaction([
        prisma.payment.create({
            data: {
                bookingId,
                amount,
                method: 'sepay',
                transactionRef,
                rawPayload: req.body,
            },
        }),
        prisma.booking.update({
            where: { id: bookingId },
            data: { status: 'Đã thanh toán' },
            include: { seats: true, showtime: { include: { movie: true, room: { include: { cinema: true } } } } },
        }),
    ]);
    void sendTicketEmail(updated);

    res.status(200).json({ success: true, matched: true, bookingId, status: 'Đã thanh toán' });
});
