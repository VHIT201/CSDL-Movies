import 'dotenv/config';

export const env = {
    isProd: process.env.NODE_ENV === 'production',
    databaseUrl: process.env.DATABASE_URL ?? '',
    jwtSecret: process.env.JWT_SECRET ?? 'dev-secret-do-not-use-in-prod',
    port: Number(process.env.PORT ?? 4000),
    clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
    sepayWebhookKey: process.env.SEPAY_WEBHOOK_KEY ?? '',
    // Đơn SePay chưa thanh toán sau N phút sẽ tự hủy và nhả ghế
    pendingHoldMinutes: Number(process.env.PENDING_HOLD_MINUTES ?? 15),
    tmdbApiKey: process.env.TMDB_API_KEY ?? '',
    mail: {
        host: process.env.MAIL_HOST ?? '',
        port: Number(process.env.MAIL_PORT ?? 465),
        username: process.env.MAIL_USERNAME ?? '',
        password: process.env.MAIL_PASSWORD ?? '',
        encryption: (process.env.MAIL_ENCRYPTION ?? 'ssl').toLowerCase(),
        fromAddress: process.env.MAIL_FROM_ADDRESS ?? '',
        fromName: process.env.MAIL_FROM_NAME ?? 'theMovies',
    },
};
