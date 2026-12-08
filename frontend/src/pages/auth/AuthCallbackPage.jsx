import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, ROLE_DASHBOARD_MAP } from '../../contexts/AuthContext';

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const { session, registered, assignments, activeRole, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!session) {
      navigate('/login', { replace: true });
      return;
    }
    if (!registered) {
      navigate('/account-not-registered', { replace: true });
      return;
    }
    if (activeRole) {
      navigate(ROLE_DASHBOARD_MAP[activeRole] || '/select-role', { replace: true });
      return;
    }
    if (assignments.length === 1) {
      const onlyRole = assignments[0].role;
      navigate(ROLE_DASHBOARD_MAP[onlyRole] || '/select-role', { replace: true });
      return;
    }
    navigate('/select-role', { replace: true });
  }, [session, registered, assignments, activeRole, loading, navigate]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="max-w-md mx-auto bg-white border border-[#D2DBD5] rounded-2xl p-8 text-center"
    >
      <p className="text-sm font-medium text-[#43524A]">Memverifikasi sesi akses Anda...</p>
    </div>
  );
}
