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
        movie: { title: string };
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
    <h1 style="margin:0 0 16px;font-size:20px;color:#fff;">${title}</h1>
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

/** HTML của mail vé — export để preview/test */
export const ticketEmailHtml = (b: TicketMailData) => {
    const s = b.showtime;
    const qr = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(b.id)}`;
    return shell(
            `Đặt vé thành công 🎬`,
            `<p style="margin:0 0 16px;color:#b8bac6;font-size:14px;">Chào <b style="color:#fff;">${b.customerName}</b>, thanh toán đã được xác nhận. Đưa mã vé hoặc QR dưới đây cho nhân viên soát vé.</p>
             <div style="text-align:center;background:#0b0b0e;border:1px dashed #3a3a45;border-radius:12px;padding:18px;margin-bottom:18px;">
               <div style="font-size:26px;font-weight:800;letter-spacing:2px;color:#e50914;">${b.id}</div>
               <img src="${qr}" width="150" height="150" style="margin-top:12px;border-radius:8px;" alt="QR check-in"/>
             </div>
             <table style="width:100%;border-collapse:collapse;">
               ${row('Phim', `<b>${s.movie.title}</b>`)}
               ${row('Định dạng', s.room.format)}
               ${row('Rạp / Phòng', `${s.room.cinema.name} — ${s.room.name}`)}
               ${row('Ngày chiếu', fmtDate(s.date))}
               ${row('Giờ chiếu', s.time)}
               ${row('Ghế', b.seats.map((x) => x.seatId).join(', '))}
               ${row('Tổng tiền', `<b style="color:#e50914;">${vnd(b.total)}</b>`)}
             </table>`,
    );
};

/** Vé sau khi thanh toán thành công — mã vé + QR check-in + thông tin suất */
export const sendTicketEmail = (b: TicketMailData) =>
    sendMail(b.customerEmail, `Vé xem phim ${b.id} — ${b.showtime.movie.title}`, ticketEmailHtml(b));

/** Kết quả yêu cầu hoàn vé */
export const sendRefundEmail = (b: TicketMailData, approved: boolean) =>
    sendMail(
        b.customerEmail,
        `Hoàn vé ${b.id} — ${approved ? 'Đã duyệt' : 'Bị từ chối'}`,
        shell(
            approved ? 'Yêu cầu hoàn vé đã được duyệt' : 'Yêu cầu hoàn vé bị từ chối',
            `<p style="margin:0 0 16px;color:#b8bac6;font-size:14px;">Chào <b style="color:#fff;">${b.customerName}</b>,</p>
             <p style="margin:0 0 16px;color:#b8bac6;font-size:14px;">
               ${
                   approved
                       ? `Yêu cầu hoàn vé <b style="color:#fff;">${b.id}</b> đã được duyệt. Số tiền <b style="color:#e50914;">${vnd(b.total)}</b> sẽ được hoàn về tài khoản thanh toán của bạn trong 3-5 ngày làm việc.`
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
