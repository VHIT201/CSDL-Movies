import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail } from 'lucide-react';

const ForgotPasswordPage: React.FC = () => {
    const [email, setEmail] = useState('');
    const [submitted, setSubmitted] = useState(false);

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (email.trim()) setSubmitted(true);
    };

    return (
        <main className="flex min-h-dvh items-center justify-center bg-black-main px-4 py-20">
            <div className="w-full max-w-md rounded-lg border border-white/10 bg-white/[0.045] p-8 shadow-[0_8px_30px_rgba(0,0,0,0.35)]">
                <Link to="/authenticate" className="inline-flex items-center gap-2 text-sm font-medium text-gray-400 transition hover:text-red-main">
                    <ArrowLeft className="size-4" />
                    Quay lại đăng nhập
                </Link>
                <div className="mt-8 text-left">
                    <p className="inline-flex rounded-lg bg-red-main/15 p-3 text-red-main">
                        <Mail className="size-6" />
                    </p>
                    <h1 className="text-balance mt-5 text-3xl font-bold text-white">Quên mật khẩu</h1>
                    <p className="text-pretty mt-2 text-sm leading-6 text-gray-400">
                        Nhập email tài khoản để nhận hướng dẫn đặt lại mật khẩu.
                    </p>
                </div>

                {submitted ? (
                    <div className="mt-8 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-left">
                        <p className="font-semibold text-emerald-400">Yêu cầu đã được ghi nhận</p>
                        <p className="mt-1 text-sm leading-6 text-gray-400">
                            Đây là demo frontend. Khi có backend, email khôi phục sẽ được gửi tới {email}.
                        </p>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="mt-8 space-y-4">
                        <label className="block text-left">
                            <span className="mb-2 block text-sm font-medium text-gray-300">Email</span>
                            <input
                                type="email"
                                value={email}
                                onChange={(event) => setEmail(event.target.value)}
                                placeholder="email@example.com"
                                autoComplete="email"
                                className="h-12 w-full rounded-lg border border-white/10 bg-black/40 px-4 text-sm text-white outline-none transition placeholder:text-gray-500 focus:border-red-main/50"
                            />
                        </label>
                        <button
                            type="submit"
                            className="h-12 w-full rounded-lg bg-red-main text-sm font-semibold text-white transition hover:bg-red-main/90 active:scale-[0.98]"
                        >
                            Gửi yêu cầu khôi phục
                        </button>
                    </form>
                )}
            </div>
        </main>
    );
};

export default ForgotPasswordPage;
