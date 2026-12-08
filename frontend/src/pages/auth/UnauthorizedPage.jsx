import { Link } from 'react-router-dom';
import { useAuth, ROLE_DASHBOARD_MAP } from '../../contexts/AuthContext';

export default function UnauthorizedPage() {
  const { activeRole, assignments } = useAuth();
  const targetPath =
    (activeRole && ROLE_DASHBOARD_MAP[activeRole]) ||
    (assignments.length > 1 ? '/select-role' : '/login');

  return (
    <div className="max-w-md mx-auto bg-white border border-[#D2DBD5] rounded-2xl p-8 text-center space-y-4">
      <h1 className="heading-fluid-lg font-bold text-[#111915]">Halaman di Luar Hak Akses</h1>
      <p className="text-sm text-[#43524A]">
        Peran aktif Anda saat ini tidak memiliki izin untuk membuka halaman tersebut.
      </p>
      <Link
        to={targetPath}
        className="min-h-11 px-5 py-2.5 rounded-[10px] bg-[#0B4F3A] hover:bg-[#073829] text-white text-sm font-semibold inline-flex items-center justify-center"
      >
        Kembali ke Halaman Utama
      </Link>
    </div>
  );
}
