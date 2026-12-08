import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { kpiService } from '../../services/kpiService';
import GlassLoader from '../../components/GlassLoader';
import { getMinistryLogo } from '../../constants/ministryLogos';
import { isDodMinistry, normalizeText } from '../../utils/dodScope';

const dedupeKpiRows = (rows = []) => {
  const seen = new Set();
  return (rows || [])
    .filter((r) => isDodMinistry(r.ministries))
    .filter((r) => {
      const key = normalizeText(r.ministries?.name || r.ministry_id);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

export default function LeaderboardPage() {
  const [rawData, setRawData] = useState({ best_ministry: null, ranking: [], incomplete: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLeaderboard = useCallback(() => {
    setLoading(true);
    setError('');
    kpiService
      .getLeaderboard()
      .then((res) =>
        setRawData(res.data || { best_ministry: null, ranking: [], incomplete: [] })
      )
      .catch((err) => setError(err.message || 'Gagal memuat peringkat KPI kementerian.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  const ranking = useMemo(() => dedupeKpiRows(rawData.ranking), [rawData.ranking]);
  const incomplete = useMemo(() => dedupeKpiRows(rawData.incomplete), [rawData.incomplete]);
  const bestMinistry = ranking[0] || null;

  if (loading) {
    return <GlassLoader label="Memuat klasemen KPI Directorate of Development..." />;
  }

  return (
    <div className="space-y-6">
      <header className="bg-white border border-[#D2DBD5] rounded-2xl p-6">
        <h1 className="heading-fluid-lg font-bold text-[#111915]">
          Klasemen KPI Kementerian · Directorate of Development
        </h1>
        <p className="text-xs sm:text-sm text-[#43524A] mt-1">
          Peringkat akhir kementerian (Human Capital, Talent Growth, dan Creative Enterprise) yang telah memiliki nilai Director (75%) dan KD (25%).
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
            onClick={loadLeaderboard}
            className="min-h-10 px-3 py-1.5 rounded-md bg-white border border-[#DC2626] text-[#991B1B] font-semibold"
          >
            Muat Ulang
          </button>
        </div>
      )}

      {bestMinistry && (
        <section className="bg-[#0B4F3A] text-white rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            {getMinistryLogo(bestMinistry.ministries?.name) && (
              <img
                src={getMinistryLogo(bestMinistry.ministries?.name)}
                alt={`Logo ${bestMinistry.ministries?.name}`}
                width="52"
                height="52"
                className="w-13 h-13 rounded-[10px] bg-white p-1.5 object-contain shrink-0"
              />
            )}
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#FEF3C7] text-[#8A3C06] text-xs font-bold">
                Peringkat Tertinggi · Directorate of Development
              </span>
              <h2 className="text-xl font-bold mt-1.5">{bestMinistry.ministries?.name}</h2>
            </div>
          </div>

          <div className="sm:text-right">
            <div className="text-3xl font-extrabold text-[#FEF3C7] tabular-nums">
              {bestMinistry.final_kpi_score}
            </div>
            <div className="text-xs text-[#E3EFEA] mt-0.5">Skor KPI Final</div>
          </div>
        </section>
      )}

      <div className="bg-white border border-[#D2DBD5] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto" data-lenis-prevent>
          <table className="w-full text-left border-collapse min-w-[560px]">
            <thead>
              <tr className="bg-[#ECEFEA] border-b border-[#D2DBD5] text-xs font-bold text-[#43524A]">
                <th className="py-3.5 px-4 w-24">Peringkat</th>
                <th className="py-3.5 px-4">Kementerian</th>
                <th className="py-3.5 px-4 w-36">Director (75%)</th>
                <th className="py-3.5 px-4 w-32">KD (25%)</th>
                <th className="py-3.5 px-4 w-32 text-right">KPI Final</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D2DBD5] text-sm">
              {ranking.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 px-4 text-center text-xs sm:text-sm text-[#43524A]">
                    Belum ada kementerian dengan nilai KPI lengkap. Isi skor melalui halaman Penilaian KPI Director dan Penilaian KD terlebih dahulu.
                  </td>
                </tr>
              ) : (
                ranking.map((r, idx) => {
                  const logo = getMinistryLogo(r.ministries?.name);
                  return (
                    <tr key={r.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-3.5 px-4 font-bold text-[#111915] tabular-nums">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          {logo && (
                            <img
                              src={logo}
                              alt=""
                              width="26"
                              height="26"
                              className="w-6.5 h-6.5 rounded bg-white p-0.5 object-contain border border-[#D2DBD5]"
                            />
                          )}
                          <span className="font-bold text-[#111915]">{r.ministries?.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#43524A] tabular-nums">
                        {r.director_score}
                      </td>
                      <td className="py-3.5 px-4 text-[#43524A] tabular-nums">{r.kd_score}</td>
                      <td className="py-3.5 px-4 text-right font-extrabold text-[#0B4F3A] tabular-nums">
                        {r.final_kpi_score}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {incomplete.length > 0 && (
        <section className="bg-[#FEF3C7]/60 border border-[#8A3C06]/30 rounded-2xl p-5 space-y-2.5">
          <div className="text-xs font-bold text-[#8A3C06]">
            Kementerian Menunggu Kelengkapan Komponen Nilai ({incomplete.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {incomplete.map((r) => (
              <span
                key={r.id}
                className="px-3 py-1 rounded-md bg-white border border-[#8A3C06]/35 text-xs font-semibold text-[#8A3C06]"
              >
                {r.ministries?.name}
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
