import { LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export default function AccountNotRegisteredPage() {
  const { profile, signOut } = useAuth();

  return (
    <div className="max-w-md mx-auto bg-white border border-[#D2DBD5] rounded-2xl p-8 text-center space-y-4">
      <h1 className="heading-fluid-lg font-bold text-[#111915]">Akun Belum Terdaftar</h1>
      <p className="text-sm text-[#43524A]">
        Akun <span className="font-semibold text-[#111915]">{profile?.full_name || 'Anda'}</span> belum memiliki penugasan aktif pada Directorate of Development.
      </p>
      <p className="text-xs text-[#526058]">
        Hubungi Admin atau Director of Development untuk memverifikasi penugasan kementerian Anda.
      </p>
      <button
        type="button"
        onClick={signOut}
        className="min-h-11 px-5 py-2.5 rounded-[10px] border border-[#708077] bg-white hover:bg-[#ECEFEA] text-[#111915] text-sm font-semibold inline-flex items-center justify-center gap-2"
      >
        <LogOut aria-hidden="true" className="w-4 h-4" />
        <span>Kembali ke Halaman Masuk</span>
      </button>
    </div>
  );
}
