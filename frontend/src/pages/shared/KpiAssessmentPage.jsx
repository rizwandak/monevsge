import { useEffect, useMemo, useState, useCallback } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { organizationService } from '../../services/organizationService';
import { kpiService } from '../../services/kpiService';
import { useAuth } from '../../contexts/AuthContext';
import GlassLoader from '../../components/GlassLoader';
import { getMinistryLogo } from '../../constants/ministryLogos';
import { filterAndDedupeMinistries } from '../../utils/dodScope';

export default function KpiAssessmentPage() {
  const { activeRole } = useAuth();
  const isKd = activeRole === 'KD';

  const [rawMinistries, setRawMinistries] = useState([]);
  const [scores, setScores] = useState({});
  const [reasons, setReasons] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [minRes, resRes] = await Promise.all([
        organizationService.getMinistries(),
        kpiService.getResults(),
      ]);
      setRawMinistries(minRes.data || []);
      const map = {};
      (resRes.data || []).forEach((r) => {
        map[r.ministry_id] = isKd ? r.kd_score ?? '' : r.director_score ?? '';
      });
      setScores(map);
    } catch (err) {
      setError(err.message || 'Gagal memuat data penilaian KPI.');
    } finally {
      setLoading(false);
    }
  }, [isKd]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const ministries = useMemo(() => filterAndDedupeMinistries(rawMinistries), [rawMinistries]);

  const handleSave = async (ministryId) => {
    const rawVal = scores[ministryId];
    const val = Number(rawVal);
    if (rawVal === '' || rawVal == null || Number.isNaN(val) || val < 0 || val > 100) {
      setError('Nilai KPI harus berupa angka antara 0 hingga 100.');
      return;
    }
    setError('');
    setMessage('');
    setSavingId(ministryId);
    try {
      const payload = {
        final_score: val,
        adjustment_reason: reasons[ministryId] || null,
        lock: false,
      };
      if (isKd) {
        await kpiService.submitKd(ministryId, payload);
      } else {
        await kpiService.submitDirector(ministryId, payload);
      }
      await kpiService.calculate(ministryId);
      setMessage('Nilai KPI berhasil disimpan dan diperbarui.');
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal menyimpan nilai KPI.');
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header className="bg-white border border-[#D2DBD5] rounded-2xl p-6">
        <h1 className="heading-fluid-lg font-bold text-[#111915]">
          {isKd
            ? 'Penilaian KPI Komponen KD (Bobot 25%)'
            : 'Penilaian KPI Director of Development (Bobot 75%)'}
        </h1>
        <p className="text-xs sm:text-sm text-[#43524A] mt-1">
          Formula KPI Final = (Skor Director × 0,75) + (Skor KD × 0,25). Kementerian tetap berstatus belum lengkap hingga kedua komponen terisi.
        </p>
      </header>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-[10px] bg-[#FEF2F2] border border-[#DC2626] text-xs text-[#991B1B] flex items-center gap-2"
        >
          <AlertCircle aria-hidden="true" className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {message && (
        <div
          role="status"
          className="p-3.5 rounded-[10px] bg-[#ECFDF5] border border-[#059669] text-xs text-[#065F46] font-medium flex items-center gap-2"
        >
          <CheckCircle2 aria-hidden="true" className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {loading ? (
        <GlassLoader label="Memuat daftar kementerian Directorate of Development..." />
      ) : ministries.length === 0 ? (
        <div className="bg-white border border-[#D2DBD5] rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-bold text-[#111915]">
            Daftar kementerian belum tersedia
          </p>
          <p className="text-xs text-[#43524A]">
            Pastikan data Human Capital, Talent Growth, dan Creative Enterprise aktif pada basis data.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#D2DBD5] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto" data-lenis-prevent>
            <table className="w-full text-left border-collapse min-w-[660px]">
              <thead>
                <tr className="bg-[#ECEFEA] border-b border-[#D2DBD5] text-xs font-bold text-[#43524A]">
                  <th className="py-3.5 px-4">Kementerian</th>
                  <th className="py-3.5 px-4 w-44">Skor (0 sampai 100)</th>
                  <th className="py-3.5 px-4">Catatan Penilaian (Opsional)</th>
                  <th className="py-3.5 px-4 w-40 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D2DBD5] text-sm">
                {ministries.map((m) => {
                  const logo = getMinistryLogo(m.name);
                  const scoreInputId = `kpi-score-${m.id}`;
                  const noteInputId = `kpi-note-${m.id}`;
                  return (
                    <tr key={m.id} className="hover:bg-[#FAFBF9]">
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2.5">
                          {logo && (
                            <img
                              src={logo}
                              alt=""
                              width="28"
                              height="28"
                              className="w-7 h-7 rounded-md bg-white p-0.5 object-contain border border-[#D2DBD5]"
                            />
                          )}
                          <span className="font-bold text-[#111915]">{m.name}</span>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <label htmlFor={scoreInputId} className="sr-only">
                          Skor KPI {m.name}
                        </label>
                        <input
                          id={scoreInputId}
                          type="number"
                          min="0"
                          max="100"
                          step="0.01"
                          value={scores[m.id] ?? ''}
                          onChange={(e) => setScores((p) => ({ ...p, [m.id]: e.target.value }))}
                          placeholder="0.00"
                          className="w-32 min-h-11 px-3.5 py-2 rounded-[10px] border border-[#708077] bg-white text-sm font-semibold text-[#111915] tabular-nums"
                        />
                      </td>
                      <td className="py-4 px-4">
                        <label htmlFor={noteInputId} className="sr-only">
                          Catatan penilaian {m.name}
                        </label>
                        <input
                          id={noteInputId}
                          type="text"
                          value={reasons[m.id] ?? ''}
                          onChange={(e) => setReasons((p) => ({ ...p, [m.id]: e.target.value }))}
                          placeholder="Catatan atau dasar pertimbangan..."
                          className="w-full min-h-11 px-3.5 py-2 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915]"
                        />
                      </td>
                      <td className="py-4 px-4 text-right">
                        <button
                          type="button"
                          disabled={savingId === m.id}
                          onClick={() => handleSave(m.id)}
                          className="min-h-11 px-4 py-2 rounded-[10px] bg-[#0B4F3A] hover:bg-[#073829] disabled:opacity-60 text-white text-xs font-semibold"
                        >
                          {savingId === m.id ? 'Menyimpan...' : 'Simpan & Hitung'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
