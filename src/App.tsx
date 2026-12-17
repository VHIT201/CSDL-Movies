//Core
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { lazy, Suspense, useEffect } from 'react';
import { useAuthStore } from './store/authStore';
import { useCinemaStore } from './store/cinemaStore';
import { useMovieStore } from './store/movieStore';
import { useBookingStore } from './store/bookingStore';
import { usePaymentStore } from './store/paymentStore';

// CSS
import './App.css';

// Components
import Spinner from './components/Spinner/Spinner';
import MainLayout from './layouts/mainlayout/mainLayout';

// Lazy loading pages


import {
    HomePage,
    MediaPage,
    FilmDetailPage,
    FavoriteListPage,
    AdminPage,
    ShowtimesPage,
    SeatSelectionPage,
    CheckoutPage,
    MyTicketsPage,
    TicketDetailPage,
    ProfilePage,
    SettingsPage,
    DisplayPage,
    HelpPage,
    ForgotPasswordPage,
    SePayPaymentPage,
    NotFoundPage,
} from './pages';

const Authenticate = lazy(() => import("./pages/Authenticate/Authenticate"));

const AdminRoute: React.FC = () => {
    const currentUser = useAuthStore((s) => s.currentUser);
    if (!currentUser || currentUser.role !== 'admin') {
        return <Navigate to="/authenticate" replace />;
    }
    return <AdminPage />;
};

function App() {
    const userId = useAuthStore((s) => s.currentUser?.id);

    // Nạp dữ liệu từ backend khi app khởi động
    useEffect(() => {
        void useCinemaStore.getState().fetchCinemas().catch(console.error);
        void useMovieStore.getState().fetchMovies().catch(console.error);
        void usePaymentStore.getState().fetchSepay();
        void usePaymentStore.getState().fetchRefundPolicy();
    }, []);

    // Nạp vé theo vai trò khi đăng nhập/đăng xuất
    useEffect(() => {
        void useBookingStore.getState().refreshBookings();
    }, [userId]);

    return (
        <div className="app-container bg-black">
            <Router>
                <Suspense fallback={<Spinner />}>
                    <Routes>
                        <Route path="/" element={<Authenticate />} />
                        <Route path="/authenticate" element={<Authenticate />} />
                        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                        <Route path="/admin" element={<AdminRoute />} />
                        <Route element={<MainLayout />}>
                            <Route path="/home" element={<HomePage />} />
                            <Route path="/showtimes" element={<ShowtimesPage />} />
                            <Route path="/booking/:cinemaId/:roomId/:showtimeId/seats" element={<SeatSelectionPage />} />
                            <Route path="/booking/checkout" element={<CheckoutPage />} />
                            <Route path="/my-tickets" element={<MyTicketsPage />} />
                            <Route path="/my-tickets/:id" element={<TicketDetailPage />} />
                            <Route path="/payment/sepay/:bookingId" element={<SePayPaymentPage />} />
                            <Route path="/profile" element={<ProfilePage />} />
                            <Route path="/settings" element={<SettingsPage />} />
                            <Route path="/display" element={<DisplayPage />} />
                            <Route path="/help" element={<HelpPage />} />
                            <Route path="/favorite" element={<FavoriteListPage />} />
                            <Route path="/movie" element={<MediaPage />} />
                            <Route path="/tv" element={<MediaPage />} />
                            <Route path="/movie/:id" element={<FilmDetailPage />} />
                            <Route path="/tv/:id" element={<FilmDetailPage />} />
                            <Route path="*" element={<NotFoundPage />} />
                        </Route>
                    </Routes>
                </Suspense>
            </Router>
        </div>
    );
}

export default App;
