import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, AlertCircle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { dedupeAssignments } from '../../utils/dodScope';

const ROLE_NAMES = {
  ADMIN: 'Admin Sistem',
  DIRECTOR: 'Director of Development',
  C_LEVEL: 'C-Level Kementerian',
  STAFF: 'Staff Kementerian',
  KAPEL: 'Ketua Pelaksana (OC)',
  WAKAPEL: 'Wakil Ketua Pelaksana (OC)',
  KD: 'Penilai KD',
};

export default function SelectRolePage() {
  const navigate = useNavigate();
  const { profile, assignments, selectRole, signOut } = useAuth();
  const [error, setError] = useState('');
  const [loadingId, setLoadingId] = useState(null);

  const uniqueAssignments = useMemo(() => dedupeAssignments(assignments), [assignments]);

  const handleSelect = async (assignment) => {
    setError('');
    setLoadingId(assignment.id);
    try {
      const targetPath = await selectRole(assignment.role, assignment.id);
      navigate(targetPath, { replace: true });
    } catch (err) {
      setError(err.message || 'Gagal memilih peran akses.');
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="max-w-xl mx-auto bg-white border border-[#D2DBD5] rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex items-start justify-between gap-4 border-b border-[#D2DBD5] pb-5">
        <div>
          <h1 className="heading-fluid-lg font-bold text-[#111915]">Pilih Peran Aktif</h1>
          <p className="text-xs text-[#43524A] mt-1">
            Masuk sebagai {profile?.full_name || 'Pengguna'}
          </p>
        </div>
        <button
          type="button"
          onClick={signOut}
          className="min-h-11 px-3 py-2 rounded-[10px] border border-[#DC2626]/40 bg-[#FEF2F2] text-[#991B1B] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#FEE2E2]"
        >
          <LogOut aria-hidden="true" className="w-3.5 h-3.5" />
          <span>Keluar</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-[10px] bg-[#FEF2F2] border border-[#DC2626] text-xs text-[#991B1B] flex items-start gap-2"
        >
          <AlertCircle aria-hidden="true" className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {uniqueAssignments.length === 0 ? (
        <div className="p-6 rounded-[10px] bg-[#FAFBF9] border border-[#D2DBD5] text-center space-y-2">
          <p className="text-sm font-semibold text-[#111915]">
            Tidak ada penugasan pada Directorate of Development
          </p>
          <p className="text-xs text-[#43524A]">
            Silakan keluar dan masuk kembali menggunakan akun yang terdaftar pada Human Capital, Talent Growth, atau Creative Enterprise.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {uniqueAssignments.map((a, idx) => (
            <button
              key={a.id}
              type="button"
              disabled={loadingId === a.id}
              onClick={() => handleSelect(a)}
              className="w-full min-h-14 text-left p-4 rounded-[10px] border border-[#708077] bg-white hover:border-[#0B4F3A] hover:bg-[#E3EFEA]/60 transition flex items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="tabular-nums text-xs font-bold text-[#8A3C06]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="font-bold text-sm text-[#111915]">
                    {ROLE_NAMES[a.role] || a.role}
                  </span>
                </div>
                <div className="text-xs text-[#43524A] mt-1">
                  {a.ministries?.name || a.directorates?.name || 'Directorate of Development'}
                </div>
              </div>
              <span className="text-xs font-semibold text-[#0B4F3A] shrink-0">
                {loadingId === a.id ? 'Memuat...' : 'Gunakan Peran'}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
