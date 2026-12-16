import React, { useState } from 'react';
import { ChevronDown, HelpCircle, Mail, MessageCircle, Ticket } from 'lucide-react';
import AccountShell from './components/AccountShell';
import { cn } from '@/utils';

const FAQS = [
    {
        question: 'Làm sao để đặt vé xem phim?',
        answer: 'Vào trang Đặt vé, chọn rạp và suất chiếu, chọn ghế mong muốn rồi nhập thông tin thanh toán. Sau khi hoàn tất, vé sẽ xuất hiện trong mục Vé của tôi.',
    },
    {
        question: 'Vé của tôi được lưu ở đâu?',
        answer: 'Ở phiên bản frontend hiện tại, vé demo được lưu trong localStorage của trình duyệt. Khi backend hoàn thiện, vé sẽ gắn với tài khoản và đồng bộ trên nhiều thiết bị.',
    },
    {
        question: 'Tôi có thể đổi ghế sau khi thanh toán không?',
        answer: 'Phiên bản demo chưa hỗ trợ đổi ghế sau thanh toán. Bạn nên kiểm tra kỹ sơ đồ ghế, giờ chiếu và rạp trước khi xác nhận.',
    },
    {
        question: 'Thanh toán có trừ tiền thật không?',
        answer: 'Không. Checkout hiện tại là luồng demo để hoàn thiện UI/UX. Chưa có cổng thanh toán hoặc giao dịch thật nào được kết nối.',
    },
];

const HelpPage: React.FC = () => {
    const [openIndex, setOpenIndex] = useState(0);

    return (
        <AccountShell
            eyebrow="Hỗ trợ"
            title="Help & Support"
            description="Câu hỏi thường gặp và các kênh hỗ trợ khi bạn cần trợ giúp về đặt vé."
        >
            <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
                <section className="rounded-lg border border-white/10 bg-white/[0.045] p-5 shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                    <div className="mb-5 flex items-center gap-3 text-left">
                        <span className="rounded-lg bg-red-main/15 p-2 text-red-main">
                            <HelpCircle className="size-5" />
                        </span>
                        <div>
                            <h2 className="text-lg font-semibold text-white">Câu hỏi thường gặp</h2>
                            <p className="text-sm text-gray-500">Các vấn đề phổ biến khi đặt vé.</p>
                        </div>
                    </div>
                    <div className="divide-y divide-white/10 rounded-lg border border-white/10 bg-black/30">
                        {FAQS.map((item, index) => {
                            const isOpen = openIndex === index;
                            return (
                                <div key={item.question}>
                                    <button
                                        type="button"
                                        onClick={() => setOpenIndex(isOpen ? -1 : index)}
                                        aria-expanded={isOpen}
                                        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-white transition hover:text-red-main"
                                    >
                                        {item.question}
                                        <ChevronDown className={cn('size-5 shrink-0 transition-transform duration-150', isOpen && 'rotate-180')} />
                                    </button>
                                    {isOpen && <p className="text-pretty px-5 pb-5 text-left text-sm leading-6 text-gray-400">{item.answer}</p>}
                                </div>
                            );
                        })}
                    </div>
                </section>

                <aside className="h-fit space-y-4">
                    <div className="rounded-lg border border-white/10 bg-white/[0.045] p-5 text-left shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                        <span className="inline-flex rounded-lg bg-red-main/15 p-2 text-red-main">
                            <Ticket className="size-5" />
                        </span>
                        <h3 className="mt-4 font-semibold text-white">Vấn đề về vé</h3>
                        <p className="mt-2 text-sm leading-6 text-gray-500">
                            Kiểm tra mục Vé của tôi để xem mã check-in, ghế, rạp và trạng thái thanh toán.
                        </p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/[0.045] p-5 text-left shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                        <span className="inline-flex rounded-lg bg-red-main/15 p-2 text-red-main">
                            <MessageCircle className="size-5" />
                        </span>
                        <h3 className="mt-4 font-semibold text-white">Chat hỗ trợ</h3>
                        <p className="mt-2 text-sm leading-6 text-gray-500">
                            Kênh chat sẽ được tích hợp khi có backend và hệ thống chăm sóc khách hàng.
                        </p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-white/[0.045] p-5 text-left shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                        <span className="inline-flex rounded-lg bg-red-main/15 p-2 text-red-main">
                            <Mail className="size-5" />
                        </span>
                        <h3 className="mt-4 font-semibold text-white">Email</h3>
                        <p className="mt-2 text-sm leading-6 text-gray-500">support@themovies.local</p>
                    </div>
                </aside>
            </div>
        </AccountShell>
    );
};

export default HelpPage;
