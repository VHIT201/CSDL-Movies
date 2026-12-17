import nodemailer from 'nodemailer';
import { env } from '../env.js';

// Thông tin vé gửi qua mail — khớp shape Booking + include ở routes/bookings.ts
export interface TicketMailData {
    id: string;
    customerName: string;
    customerEmail: string;
    total: number;
    status: string;
    seats: { seatId: string; tier: string; price: number }[];
    showtime: {
        date: Date;
        time: string;
        movie: { id: string; title: string; poster: string | null; duration: number; rating: number };
        room: { name: string; format: string; cinema: { name: string; address: string | null } };
    };
}

const transporter = env.mail.host
    ? nodemailer.createTransport({
          host: env.mail.host,
          port: env.mail.port,
          secure: env.mail.encryption === 'ssl' || env.mail.port === 465,
          auth: env.mail.username ? { user: env.mail.username, pass: env.mail.password } : undefined,
      })
    : null;

const from = () => `"${env.mail.fromName}" <${env.mail.fromAddress || env.mail.username}>`;

const vnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`;
const fmtDate = (d: Date) =>
    d.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });

const shell = (title: string, body: string) => `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#0b0b0e;font-family:system-ui,Arial,sans-serif;">
<div style="max-width:560px;margin:0 auto;padding:32px 16px;">
  <div style="text-align:center;margin-bottom:24px;">
    <span style="font-size:28px;font-weight:800;color:#fff;">the<span style="color:#e50914;">Movies</span></span>
  </div>
  <div style="background:#16161c;border:1px solid #2a2a33;border-radius:16px;padding:28px;color:#e8e8ee;">
    ${title ? `<h1 style="margin:0 0 16px;font-size:20px;color:#fff;">${title}</h1>` : ''}
    ${body}
  </div>
  <p style="text-align:center;color:#55575f;font-size:12px;margin-top:20px;">
    Email tự động từ hệ thống theMovies — vui lòng không trả lời.
  </p>
</div>
</body></html>`;

const row = (label: string, value: string) =>
    `<tr><td style="padding:6px 0;color:#8b8e9c;font-size:14px;width:130px;">${label}</td><td style="padding:6px 0;font-size:14px;color:#fff;">${value}</td></tr>`;

/** Gửi mail — lỗi mail chỉ log, không bao giờ làm hỏng luồng chính */
export const sendMail = async (to: string, subject: string, html: string) => {
    if (!transporter) return;
    try {
        const info = await transporter.sendMail({ from: from(), to, subject, html });
        console.log(`[mail] sent -> ${to} | ${subject} | ${info.response}`);
    } catch (err) {
        console.error('[mail] gửi thất bại:', (err as Error).message, '->', to, subject);
    }
};

/** Lấy backdrop TMDB (ảnh ngang điện ảnh) cho phim id dạng tmdb-{id} — fail thì trả null */
const fetchBackdrop = async (movieId: string): Promise<string | null> => {
    if (!movieId.startsWith('tmdb-') || !env.tmdbApiKey) return null;
    try {
        const res = await fetch(`https://api.themoviedb.org/3/movie/${movieId.slice(5)}?api_key=${env.tmdbApiKey}`, {
            signal: AbortSignal.timeout(5000),
        });
        if (!res.ok) return null;
        const data = (await res.json()) as { backdrop_path?: string | null };
        return data.backdrop_path ? `https://image.tmdb.org/t/p/w780${data.backdrop_path}` : null;
    } catch {
        return null;
    }
};

/** HTML của mail vé — export để preview/test */
export const ticketEmailHtml = async (b: TicketMailData) => {
    const s = b.showtime;
    const m = s.movie;
    const qr = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=${encodeURIComponent(b.id)}`;
    const backdrop = await fetchBackdrop(m.id);
    const label = (t: string) =>
        `<div style="font-size:10px;letter-spacing:1.5px;color:#6d7590;font-weight:700;margin-bottom:5px;text-transform:uppercase;">${t}</div>`;
    const seatChips = b.seats
        .map(
            (x) =>
                `<span style="display:inline-block;background:#e50914;color:#fff;font-weight:700;font-size:14px;letter-spacing:1px;padding:7px 16px;border-radius:8px;margin:0 6px 6px 0;">${x.seatId}</span>`,
        )
        .join('');
    const badges = [s.room.format, `${m.duration} phút`, `&#9733; ${m.rating.toFixed(1)}`]
        .map(
            (t) =>
                `<span style="display:inline-block;border:1px solid #4a4f63;color:#cfd3e2;font-size:11px;font-weight:600;letter-spacing:0.5px;padding:4px 12px;border-radius:999px;margin:0 6px 6px 0;">${t}</span>`,
        )
        .join('');
    const hero = backdrop
        ? `<img src="${backdrop}" width="504" style="display:block;width:100%;height:auto;border-radius:14px 14px 0 0;" alt="${m.title}"/>`
        : `<div style="height:150px;border-radius:14px 14px 0 0;background:linear-gradient(135deg,#1a1f30 0%,#e50914 140%);"></div>`;
    return shell(
        '',
        `<p style="margin:0 0 20px;color:#b8bac6;font-size:14px;">Chào <b style="color:#fff;">${b.customerName}</b>, thanh toán đã được xác nhận. Đây là vé của bạn.</p>
         <div style="border:1px solid #2a2a33;border-radius:14px;overflow:hidden;background:#121218;">
           ${hero}
           <div style="padding:20px 22px;">
             ${label('E-Ticket &middot; Phim')}
             <div style="font-size:21px;font-weight:800;color:#fff;line-height:1.25;margin-bottom:10px;">${m.title}</div>
             <div>${badges}</div>
           </div>
           <div style="padding:0 22px 20px;">
             <table style="width:100%;border-collapse:collapse;border-top:1px solid #2a2a33;padding-top:16px;"><tr>
               <td style="padding-top:14px;">${label('Ngày chiếu')}<div style="font-size:15px;font-weight:700;color:#fff;">${fmtDate(s.date)}</div></td>
               <td align="right" style="padding-top:14px;">${label('Giờ chiếu')}<div style="font-size:30px;font-weight:800;color:#e50914;line-height:1;">${s.time}</div></td>
             </tr></table>
             <table style="width:100%;border-collapse:collapse;margin-top:14px;"><tr>
               <td>${label('Rạp')}<div style="font-size:14px;font-weight:600;color:#fff;">${s.room.cinema.name}</div></td>
               <td align="right">${label('Phòng')}<div style="font-size:14px;font-weight:600;color:#fff;">${s.room.name}</div></td>
             </tr></table>
             <table style="width:100%;border-collapse:collapse;margin-top:14px;"><tr>
               <td>${label('Hành khách')}<div style="font-size:14px;font-weight:600;color:#fff;">${b.customerName}</div></td>
               <td align="right">${label('Ghế')}<div>${seatChips}</div></td>
             </tr></table>
           </div>
           <table style="width:100%;border-collapse:collapse;"><tr>
             <td style="width:14px;"><div style="width:28px;height:28px;border-radius:50%;background:#16161c;margin-left:-14px;"></div></td>
             <td style="border-top:2px dashed #3a3a45;"></td>
             <td style="width:14px;"><div style="width:28px;height:28px;border-radius:50%;background:#16161c;margin-right:-14px;"></div></td>
           </tr></table>
           <div style="background:#f4f5f9;border-radius:0 0 14px 14px;padding:24px 20px;text-align:center;">
             <img src="${qr}" width="170" height="170" style="display:block;margin:0 auto;border-radius:6px;" alt="QR check-in"/>
             <div style="font-size:22px;font-weight:800;letter-spacing:2px;color:#12121a;margin-top:12px;">${b.id}</div>
             <div style="font-size:12px;color:#6b6e7d;margin-top:4px;">Đưa mã vé hoặc QR cho nhân viên soát tại rạp</div>
             <div style="margin-top:14px;"><span style="display:inline-block;background:#16a34a;color:#fff;font-size:12px;font-weight:700;letter-spacing:0.5px;padding:7px 16px;border-radius:999px;">&#10003; ĐÃ THANH TOÁN &middot; ${vnd(b.total)}</span></div>
           </div>
         </div>`,
    );
};

/** Vé sau khi thanh toán thành công — mã vé + QR check-in + thông tin suất */
export const sendTicketEmail = async (b: TicketMailData) =>
    sendMail(b.customerEmail, `Vé xem phim ${b.id} — ${b.showtime.movie.title}`, await ticketEmailHtml(b));

/** Kết quả yêu cầu hoàn vé — refundAmount = số tiền thực trả (đã trừ phí nếu có) */
export const sendRefundEmail = (b: TicketMailData, approved: boolean, refundAmount?: number) =>
    sendMail(
        b.customerEmail,
        `Hoàn vé ${b.id} — ${approved ? 'Đã duyệt' : 'Bị từ chối'}`,
        shell(
            approved ? 'Yêu cầu hoàn vé đã được duyệt' : 'Yêu cầu hoàn vé bị từ chối',
            `<p style="margin:0 0 16px;color:#b8bac6;font-size:14px;">Chào <b style="color:#fff;">${b.customerName}</b>,</p>
             <p style="margin:0 0 16px;color:#b8bac6;font-size:14px;">
               ${
                   approved
                       ? `Yêu cầu hoàn vé <b style="color:#fff;">${b.id}</b> đã được duyệt. Số tiền <b style="color:#e50914;">${vnd(refundAmount ?? b.total)}</b> sẽ được hoàn về tài khoản thanh toán của bạn trong 3-5 ngày làm việc.`
                       : `Yêu cầu hoàn vé <b style="color:#fff;">${b.id}</b> không được chấp nhận — vé của bạn vẫn giữ nguyên hiệu lực. Liên hệ rạp để biết thêm chi tiết.`
               }
             </p>
             <table style="width:100%;border-collapse:collapse;">
               ${row('Mã vé', b.id)}
               ${row('Phim', b.showtime.movie.title)}
               ${row('Suất chiếu', `${fmtDate(b.showtime.date)} ${b.showtime.time}`)}
               ${row('Trạng thái', approved ? '<b style="color:#3ecf8e;">Đã hoàn tiền</b>' : '<b style="color:#f0b429;">Từ chối hoàn</b>')}
             </table>`,
        ),
    );

/** Chào mừng tài khoản mới */
export const sendWelcomeEmail = (name: string, email: string) =>
    sendMail(
        email,
        'Chào mừng đến với theMovies',
        shell(
            `Chào mừng ${name} 🍿`,
            `<p style="margin:0 0 12px;color:#b8bac6;font-size:14px;">Tài khoản <b style="color:#fff;">${email}</b> đã được tạo thành công.</p>
             <p style="margin:0;color:#b8bac6;font-size:14px;">Đặt vé xem phim trực tuyến, thanh toán QR, nhận vé qua email — tất cả trong một chạm.</p>`,
        ),
    );
