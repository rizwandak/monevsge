import { Link } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getMinistryLogo } from '../../constants/ministryLogos';
import DirectorResponsesSection from '../../components/DirectorResponsesSection';

const QUICK_ACTIONS = {
  C_LEVEL: [
    {
      index: '01',
      label: 'Evaluasi Program Kerja (SC)',
      desc: 'Isi atau lanjutkan draft evaluasi program kerja pada kementerian Anda.',
      to: '/c-level/evaluations/programs',
    },
    {
      index: '02',
      label: 'Evaluasi Kinerja Staff',
      desc: 'Berikan penilaian dan apresiasi anggota Staff pada kementerian Anda.',
      to: '/c-level/evaluations/hr',
    },
  ],
  STAFF: [
    {
      index: '01',
      label: 'Evaluasi Kinerja C-Level',
      desc: 'Isi formulir evaluasi dan umpan balik untuk jajaran C-Level kementerian Anda.',
      to: '/staff/evaluations/hr',
    },
  ],
  KAPEL: [
    {
      index: '01',
      label: 'Evaluasi Program Kerja (OC)',
      desc: 'Laporkan realisasi target, koordinasi, dan refleksi pelaksanaan proker.',
      to: '/oc/evaluations/programs',
    },
  ],
  WAKAPEL: [
    {
      index: '01',
      label: 'Evaluasi Program Kerja (OC)',
      desc: 'Laporkan realisasi target, koordinasi, dan refleksi pelaksanaan proker.',
      to: '/oc/evaluations/programs',
    },
  ],
  DIRECTOR: [
    {
      index: '01',
      label: 'Manajemen Program Kerja',
      desc: 'Kelola daftar proker Human Capital, Talent Growth, dan Creative Enterprise.',
      to: '/director/programs',
    },
    {
      index: '02',
      label: 'Tinjau Evaluasi Proker',
      desc: 'Periksa kelengkapan pengisian evaluasi SC dan OC tiap program kerja.',
      to: '/director/evaluations/programs',
    },
    {
      index: '03',
      label: 'Penilaian KPI Director (75%)',
      desc: 'Input skor KPI Director untuk setiap kementerian di Directorate of Development.',
      to: '/director/kpi',
    },
    {
      index: '04',
      label: 'Peringkat KPI Kementerian',
      desc: 'Pantau klasemen KPI Final dan status kelengkapan nilai kementerian.',
      to: '/director/leaderboard',
    },
  ],
  KD: [
    {
      index: '01',
      label: 'Penilaian KD (25%)',
      desc: 'Berikan skor komponen KD untuk kementerian pada Directorate of Development.',
      to: '/kd/assessments',
    },
    {
      index: '02',
      label: 'Peringkat KPI Kementerian',
      desc: 'Lihat hasil akhir kalkulasi KPI kementerian.',
      to: '/kd/results',
    },
  ],
  ADMIN: [
    {
      index: '01',
      label: 'Manajemen Pengguna',
      desc: 'Kelola profil pengguna dan penugasan peran pada Directorate of Development.',
      to: '/admin/users',
    },
    {
      index: '02',
      label: 'Manajemen Program Kerja',
      desc: 'Kelola daftar program kerja pada tiga kementerian Directorate of Development.',
      to: '/admin/programs',
    },
  ],
};

export default function RoleDashboardPage({ roleTitle }) {
  const { profile, activeRole, assignments } = useAuth();
  const activeAssignment = assignments.find((a) => a.role === activeRole);
  const actions = QUICK_ACTIONS[activeRole] || [];
  const ministryName = activeAssignment?.ministries?.name || null;
  const ministryLogo = getMinistryLogo(ministryName);
  const showDirectorLedger = activeRole === 'DIRECTOR' || activeRole === 'ADMIN';

  return (
    <div className="space-y-6">
      {/* Header Identitas Sesi */}
      <section className="bg-white border border-[#D2DBD5] rounded-2xl p-6 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-[#0B4F3A]">
            {roleTitle || activeRole} · Directorate of Development
          </div>
          <h1 className="heading-fluid-xl font-bold text-[#111915]">
            {profile?.full_name || 'Pengguna'}
          </h1>
          <p className="text-sm text-[#43524A]">
            {ministryName
              ? `Unit penugasan aktif: Kementerian ${ministryName}, Kabinet Bumi Cakrawala 2026.`
              : 'Cakupan kerja: Human Capital, Talent Growth, dan Creative Enterprise.'}
          </p>
        </div>

        <div className="flex items-center gap-3 bg-[#FAFBF9] border border-[#D2DBD5] rounded-[10px] px-4 py-3 shrink-0 self-start md:self-center">
          {ministryLogo ? (
            <img
              src={ministryLogo}
              alt={`Logo ${ministryName}`}
              width="40"
              height="40"
              className="w-10 h-10 object-contain rounded-md bg-white p-1 border border-[#D2DBD5]"
            />
          ) : (
            <img
              src="/logo/kabinet-bumi-cakrawala.png"
              alt="Logo Kabinet Bumi Cakrawala"
              width="40"
              height="40"
              className="w-10 h-10 object-contain rounded-md bg-white p-1 border border-[#D2DBD5]"
            />
          )}
          <div>
            <div className="text-[11px] font-semibold text-[#526058]">Unit Organisasi</div>
            <div className="text-sm font-bold text-[#111915]">
              {ministryName || 'Directorate of Development'}
            </div>
          </div>
        </div>
      </section>

      {/* Tabel Rekap Jawaban C-Level & Staff Khusus Director / Admin */}
      {showDirectorLedger && <DirectorResponsesSection />}

      {/* Modul Navigasi Tugas */}
      {actions.length > 0 && (
        <section aria-labelledby="modul-tugas-heading" className="space-y-3">
          <h2 id="modul-tugas-heading" className="text-sm font-bold text-[#43524A]">
            {showDirectorLedger ? 'Modul Pengelolaan Lainnya' : 'Tugas Evaluasi Anda'}
          </h2>
          <div
            className={`grid grid-cols-1 ${
              actions.length === 1 ? 'md:grid-cols-1' : 'md:grid-cols-2'
            } gap-4`}
          >
            {actions.map((act) => (
              <Link
                key={act.to}
                to={act.to}
                className="min-h-20 bg-white border border-[#708077] hover:border-[#0B4F3A] hover:bg-[#E3EFEA]/45 rounded-2xl p-5 transition flex flex-col justify-between gap-2"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <div className="flex items-baseline gap-2.5">
                    <span className="tabular-nums text-xs font-bold text-[#8A3C06]">
                      {act.index}
                    </span>
                    <span className="text-base font-bold text-[#111915]">{act.label}</span>
                  </div>
                  <span className="text-xs font-semibold text-[#0B4F3A] shrink-0">Buka Modul</span>
                </div>
                <p className="text-xs sm:text-sm text-[#43524A] leading-relaxed">{act.desc}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
