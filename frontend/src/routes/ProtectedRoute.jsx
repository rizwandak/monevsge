import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

export default function ProtectedRoute() {
  const { session, registered, loading } = useAuth();

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen flex items-center justify-center bg-[#F6F7F4] text-sm font-medium text-[#43524A]"
      >
        Memuat sesi pengguna...
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (!registered) {
    return <Navigate to="/account-not-registered" replace />;
  }

  return <Outlet />;
}
