import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as Components from './components/components';
import { useAuthStore } from '@/store/authStore';

function Authenticate() {
    const [signIn, toggle] = useState(true);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [signUpName, setSignUpName] = useState('');
    const [signUpEmail, setSignUpEmail] = useState('');
    const [signUpPassword, setSignUpPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);
    const navigate = useNavigate();
    const signInAction = useAuthStore((s) => s.signIn);
    const signUpAction = useAuthStore((s) => s.signUp);

    const handleSignIn = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const user = signInAction(email, password);
        if (!user) {
            setError('Đăng nhập thất bại. Vui lòng kiểm tra lại email và mật khẩu.');
            return;
        }
        setError(null);
        navigate(user.role === 'admin' ? '/admin' : '/home');
    };

    const handleSignUp = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const result = signUpAction(signUpName, signUpEmail, signUpPassword);
        if (result) {
            setError(result);
            setSuccess(null);
            return;
        }
        setError(null);
        setSuccess('Tạo tài khoản thành công! Bạn có thể đăng nhập ngay.');
        setSignUpName('');
        setSignUpEmail('');
        setSignUpPassword('');
    };

    return (
        <div
            className="w-full min-h-screen flex justify-center items-center relative"
            style={{
                backgroundImage:
                    "url('https://assets.nflxext.com/ffe/siteui/vlv3/151f3e1e-b2c9-4626-afcd-6b39d0b2694f/web/VN-vi-20241028-TRIFECTA-perspective_740cbf61-d098-4d66-a34b-b3e4f0ae5fb7_large.jpg')",
                backgroundSize: 'cover',
                backgroundPosition: 'center',
            }}
        >
            <div className="absolute top-0 left-0 w-full h-full bg-black opacity-50"></div>

            <div className="relative z-10">
                <Components.Container>
                    <Components.SignUpContainer $signinIn={signIn}>
                        <Components.Form onSubmit={handleSignUp}>
                            <Components.Title>Create Account</Components.Title>
                            <Components.Subtitle>Join theMovies and start watching</Components.Subtitle>
                            {error && !signIn && <Components.ErrorText>{error}</Components.ErrorText>}
                            {success && !signIn && <Components.SuccessText>{success}</Components.SuccessText>}
                            <Components.Input
                                type="text"
                                placeholder="Name"
                                autoComplete="name"
                                value={signUpName}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSignUpName(e.target.value)}
                            />
                            <Components.Input
                                type="email"
                                placeholder="Email"
                                autoComplete="email"
                                value={signUpEmail}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSignUpEmail(e.target.value)}
                            />
                            <Components.Input
                                type="password"
                                placeholder="Password"
                                autoComplete="new-password"
                                value={signUpPassword}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSignUpPassword(e.target.value)}
                            />
                            <Components.Button type="submit">Sign Up</Components.Button>
                        </Components.Form>
                    </Components.SignUpContainer>

                    <Components.SignInContainer $signinIn={signIn}>
                        <Components.Form onSubmit={handleSignIn}>
                            <Components.Title>Sign in</Components.Title>
                            <Components.Subtitle>Welcome back to theMovies</Components.Subtitle>
                            {error && signIn && <Components.ErrorText>{error}</Components.ErrorText>}
                            <Components.Input
                                type="email"
                                placeholder="Email"
                                autoComplete="email"
                                value={email}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
                            />
                            <Components.Input
                                type="password"
                                placeholder="Password"
                                autoComplete="current-password"
                                value={password}
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
                            />

                            <Components.Anchor href="/forgot-password">Forgot your password?</Components.Anchor>
                            <Components.Button type="submit">Sign In</Components.Button>
                        </Components.Form>
                    </Components.SignInContainer>

                    <Components.OverlayContainer $signinIn={signIn}>
                        <Components.Overlay $signinIn={signIn}>
                            <Components.LeftOverlayPanel $signinIn={signIn}>
                                <Components.Title>Welcome Back!</Components.Title>
                                <Components.Paragraph>
                                    To keep connected with us please login with your personal info
                                </Components.Paragraph>
                                <Components.GhostButton onClick={() => toggle(true)}>Sign In</Components.GhostButton>
                            </Components.LeftOverlayPanel>

                            <Components.RightOverlayPanel $signinIn={signIn}>
                                <Components.Title>Hello, Friend!</Components.Title>
                                <Components.Paragraph>
                                    Enter your personal details and start your journey with us
                                </Components.Paragraph>
                                <Components.GhostButton onClick={() => toggle(false)}>Sign Up</Components.GhostButton>
                            </Components.RightOverlayPanel>
                        </Components.Overlay>
                    </Components.OverlayContainer>
                </Components.Container>
            </div>
        </div>
    );
}

export default Authenticate;
