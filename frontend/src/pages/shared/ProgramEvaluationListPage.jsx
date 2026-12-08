import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { evaluationService } from '../../services/evaluationService';
import { useAuth } from '../../contexts/AuthContext';
import GlassLoader from '../../components/GlassLoader';
import { getMinistryLogo } from '../../constants/ministryLogos';
import {
  DOD_MINISTRIES_ORDER,
  filterAndDedupePrograms,
  getMinistryOrderIndex,
  normalizeText,
} from '../../utils/dodScope';

const formatStatusBadge = (prefix, status) => {
  if (status === 'DRAFT' || status === 'NEEDS_CLARIFICATION') {
    return {
      text: `${prefix}: Sedang Mengisi`,
      cls: 'bg-[#FEF3C7] text-[#8A3C06]',
    };
  }
  if (['SUBMITTED', 'REVIEWED', 'CONFIRMED', 'LOCKED'].includes(status)) {
    return {
      text: `${prefix}: Sudah Submit`,
      cls: 'bg-[#ECFDF5] text-[#065F46] border border-[#059669]/30',
    };
  }
  return {
    text: `${prefix}: Belum Mengisi`,
    cls: 'bg-[#ECEFEA] text-[#43524A]',
  };
};

export default function ProgramEvaluationListPage({ basePath = '/c-level/evaluations/programs' }) {
  const { activeRole } = useAuth();
  const [rawPrograms, setRawPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPrograms = useCallback(() => {
    setLoading(true);
    setError('');
    evaluationService
      .listPrograms()
      .then((res) => setRawPrograms(res.data || []))
      .catch((err) => setError(err.message || 'Gagal memuat daftar program kerja.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadPrograms();
  }, [loadPrograms]);

  const programs = useMemo(
    () =>
      filterAndDedupePrograms(rawPrograms).sort((a, b) => {
        const minDiff =
          getMinistryOrderIndex(a.ministries?.name) - getMinistryOrderIndex(b.ministries?.name);
        if (minDiff !== 0) return minDiff;
        return (a.name || '').localeCompare(b.name || '');
      }),
    [rawPrograms]
  );

  const groupedByMinistry = useMemo(() => {
    const groups = [];
    for (const minName of DOD_MINISTRIES_ORDER) {
      const items = programs.filter(
        (p) => normalizeText(p.ministries?.name) === normalizeText(minName)
      );
      if (items.length > 0) {
        groups.push({ ministryName: minName, items });
      }
    }
    return groups;
  }, [programs]);

  const targetType =
    activeRole === 'C_LEVEL'
      ? 'SC'
      : activeRole === 'KAPEL' || activeRole === 'WAKAPEL'
        ? 'OC'
        : null;

  return (
    <div className="space-y-6">
      <header className="bg-white border border-[#D2DBD5] rounded-2xl p-6">
        <h1 className="heading-fluid-lg font-bold text-[#111915]">
          Evaluasi Program Kerja {targetType ? `(${targetType})` : '(SC & OC)'}
        </h1>
        <p className="text-xs sm:text-sm text-[#43524A] mt-1">
          {targetType
            ? `Pilih program kerja di bawah ini untuk mulai mengisi atau melanjutkan draft evaluasi ${targetType}.`
            : 'Pilih program kerja untuk meninjau perbandingan jawaban Steering Committee (SC) dan Organizing Committee (OC).'}
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-[10px] bg-[#FEF2F2] border border-[#DC2626] text-xs text-[#991B1B] flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <AlertCircle aria-hidden="true" className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadPrograms}
            className="min-h-10 px-3 py-1.5 rounded-md bg-white border border-[#DC2626] text-[#991B1B] font-semibold"
          >
            Muat Ulang
          </button>
        </div>
      )}

      {loading ? (
        <GlassLoader label="Memuat daftar program kerja Directorate of Development..." />
      ) : programs.length === 0 ? (
        <div className="bg-white border border-[#D2DBD5] rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-bold text-[#111915]">
            Belum ada program kerja yang ditugaskan pada akun Anda
          </p>
          <p className="text-xs text-[#43524A]">
            Pastikan kementerian atau kepanitiaan Anda telah terdaftar pada Human Capital, Talent Growth, atau Creative Enterprise.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByMinistry.map((group, gIdx) => {
            const logo = getMinistryLogo(group.ministryName);
            return (
              <section key={group.ministryName} className="space-y-3">
                <div className="flex items-center gap-2.5 px-1">
                  <span className="tabular-nums text-xs font-bold px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[#8A3C06]">
                    {String(gIdx + 1).padStart(2, '0')}
                  </span>
                  {logo && (
                    <img
                      src={logo}
                      alt=""
                      width="24"
                      height="24"
                      className="w-6 h-6 rounded bg-white p-0.5 object-contain border border-[#D2DBD5]"
                    />
                  )}
                  <h2 className="text-sm sm:text-base font-bold text-[#111915]">
                    {group.ministryName}
                  </h2>
                  <span className="text-xs text-[#526058] tabular-nums">
                    ({group.items.length} proker)
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {group.items.map((p) => {
                    const scSub = p.evaluation_submissions?.find((s) => s.evaluation_type === 'SC');
                    const ocSub = p.evaluation_submissions?.find((s) => s.evaluation_type === 'OC');
                    const scBadge = formatStatusBadge('SC', scSub?.status);
                    const ocBadge = formatStatusBadge('OC', ocSub?.status);

                    return (
                      <Link
                        key={p.id}
                        to={`${basePath}/${p.id}`}
                        className="bg-white border border-[#708077] hover:border-[#0B4F3A] hover:bg-[#E3EFEA]/40 rounded-2xl p-5 transition flex flex-col justify-between gap-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="text-base font-bold text-[#111915]">{p.name}</div>
                            <div className="text-xs text-[#43524A] mt-0.5">
                              {p.ministries?.name}
                            </div>
                          </div>
                          <span className="text-xs font-semibold text-[#0B4F3A] shrink-0">
                            {targetType ? 'Isi Evaluasi' : 'Tinjau'}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <span className={`px-2.5 py-1 rounded-md text-xs font-semibold ${scBadge.cls}`}>
                            {scBadge.text}
                          </span>
                          <span className={`px-2.5 py-1 rounded-md text-xs font-semibold ${ocBadge.cls}`}>
                            {ocBadge.text}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
