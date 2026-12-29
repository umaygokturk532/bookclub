import { Routes, Route } from "react-router";
import Layout from "@/components/Layout";
import ProtectedRoute from "@/components/ProtectedRoute";
import GuestRoute from "@/components/GuestRoute";
import HomePage from "@/pages/HomePage";
import LoginPage from "@/pages/LoginPage";
import SignUpPage from "@/pages/SignUpPage";
import DashboardPage from "@/pages/DashboardPage";
import ProfilePage from "@/pages/ProfilePage";
import NotFoundPage from "@/pages/NotFoundPage";
import ForgotPasswordPage from "@/pages/ForgotPasswordPage";
import ResetPasswordPage from "@/pages/ResetPasswordPage";
import ClubPage from "@/pages/ClubPage";
import JoinPage from "@/pages/JoinPage";
import BookPage from "@/pages/BookPage";
import ClubBookPage from "@/pages/ClubBookPage";

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Only for logged-OUT users */}
        {/* Only for logged-OUT users */}
        <Route element={<GuestRoute />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignUpPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        {/* Public: works whether logged in or not */}
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/join/:code" element={<JoinPage />} />

        {/* Only for logged-IN users */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/clubs/:id" element={<ClubPage />} />
          <Route path="/clubs/:id/books/:bookId" element={<ClubBookPage />} />
          <Route path="/books/:bookId" element={<BookPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default App;