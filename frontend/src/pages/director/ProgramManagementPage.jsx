import { useEffect, useMemo, useState, useCallback } from 'react';
import { Plus, Trash2, AlertCircle } from 'lucide-react';
import { programService } from '../../services/programService';
import { organizationService } from '../../services/organizationService';
import GlassLoader from '../../components/GlassLoader';
import CustomSelect from '../../components/CustomSelect';
import {
  dedupeOptions,
  filterAndDedupeMinistries,
  filterAndDedupePrograms,
  getMinistryOrderIndex,
} from '../../utils/dodScope';

export default function ProgramManagementPage() {
  const [rawPrograms, setRawPrograms] = useState([]);
  const [rawMinistries, setRawMinistries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ name: '', ministry_id: '', description: '' });
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [progRes, minRes] = await Promise.all([
        programService.list(),
        organizationService.getMinistries(),
      ]);
      const cleanMins = filterAndDedupeMinistries(minRes.data || []);
      setRawMinistries(cleanMins);
      setRawPrograms(progRes.data || []);
      if (cleanMins.length > 0) {
        setForm((prev) => ({
          ...prev,
          ministry_id: prev.ministry_id || cleanMins[0].id,
        }));
      }
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar program kerja.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const ministries = useMemo(() => filterAndDedupeMinistries(rawMinistries), [rawMinistries]);
  const validMinIds = useMemo(() => new Set(ministries.map((m) => m.id)), [ministries]);

  const programs = useMemo(
    () =>
      filterAndDedupePrograms(rawPrograms, validMinIds).sort((a, b) => {
        const minDiff =
          getMinistryOrderIndex(a.ministries?.name) - getMinistryOrderIndex(b.ministries?.name);
        if (minDiff !== 0) return minDiff;
        return (a.name || '').localeCompare(b.name || '');
      }),
    [rawPrograms, validMinIds]
  );

  const ministryOptions = useMemo(
    () => dedupeOptions(ministries.map((m) => ({ value: m.id, label: m.name }))),
    [ministries]
  );

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.ministry_id) return;
    setSaving(true);
    setError('');
    try {
      const selectedMin = ministries.find((m) => m.id === form.ministry_id);
      await programService.create({
        name: form.name.trim(),
        ministry_id: form.ministry_id,
        directorate_id: selectedMin?.directorate_id || undefined,
        description: form.description.trim() || null,
      });
      setForm({ name: '', ministry_id: ministries[0]?.id || '', description: '' });
      setShowForm(false);
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal menambahkan program kerja.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Hapus program kerja "${name}"?`)) return;
    try {
      await programService.remove(id);
      await loadData();
    } catch (err) {
      setError(err.message || 'Gagal menghapus program kerja.');
    }
  };

  return (
    <div className="space-y-6">
      <header className="bg-white border border-[#D2DBD5] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="heading-fluid-lg font-bold text-[#111915]">
            Manajemen Program Kerja
          </h1>
          <p className="text-xs sm:text-sm text-[#43524A] mt-1">
            Kelola daftar proker dan penanggung jawab OC pada Human Capital, Talent Growth, serta Creative Enterprise.
          </p>
        </div>
        <button
          type="button"
          aria-expanded={showForm}
          onClick={() => setShowForm((v) => !v)}
          className="min-h-11 px-4 py-2.5 rounded-[10px] bg-[#0B4F3A] hover:bg-[#073829] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus aria-hidden="true" className="w-4 h-4" />
          <span>{showForm ? 'Tutup Form' : 'Tambah Program Kerja'}</span>
        </button>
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
            onClick={loadData}
            className="min-h-10 px-3 py-1.5 rounded-md bg-white border border-[#DC2626] text-[#991B1B] font-semibold"
          >
            Muat Ulang
          </button>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-[#D2DBD5] rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-sm font-bold text-[#111915]">Tambah Program Kerja Baru</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-program-name"
                className="block text-xs font-semibold text-[#111915] mb-1.5"
              >
                Nama Program Kerja
              </label>
              <input
                id="new-program-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Contoh: PKKMB & SA"
                className="w-full min-h-11 px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915]"
              />
            </div>
            <div>
              <label
                htmlFor="new-program-ministry"
                className="block text-xs font-semibold text-[#111915] mb-1.5"
              >
                Kementerian
              </label>
              <CustomSelect
                id="new-program-ministry"
                value={form.ministry_id}
                onChange={(val) => setForm({ ...form, ministry_id: val })}
                placeholder="Pilih kementerian"
                options={ministryOptions}
              />
            </div>
          </div>
          <div>
            <label
              htmlFor="new-program-desc"
              className="block text-xs font-semibold text-[#111915] mb-1.5"
            >
              Deskripsi Singkat (Opsional)
            </label>
            <textarea
              id="new-program-desc"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Ringkasan tujuan program kerja"
              className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915]"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-11 px-4 py-2 rounded-[10px] border border-[#708077] bg-white hover:bg-[#ECEFEA] text-xs font-semibold text-[#111915]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-11 px-5 py-2 rounded-[10px] bg-[#0B4F3A] hover:bg-[#073829] text-white text-xs font-semibold disabled:opacity-60"
            >
              {saving ? 'Menyimpan...' : 'Simpan Program Kerja'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <GlassLoader label="Memuat daftar program kerja..." />
      ) : programs.length === 0 ? (
        <div className="bg-white border border-[#D2DBD5] rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm font-bold text-[#111915]">
            Belum ada program kerja terdaftar pada Directorate of Development
          </p>
          <p className="text-xs text-[#43524A]">
            Gunakan tombol Tambah Program Kerja di atas untuk mendaftarkan proker baru.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#D2DBD5] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto" data-lenis-prevent>
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-[#ECEFEA] border-b border-[#D2DBD5] text-xs font-bold text-[#43524A]">
                  <th className="py-3.5 px-4 w-12">No</th>
                  <th className="py-3.5 px-4">Nama Program Kerja</th>
                  <th className="py-3.5 px-4 w-52">Kementerian</th>
                  <th className="py-3.5 px-4">Penanggung Jawab OC</th>
                  <th className="py-3.5 px-4 w-24 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D2DBD5] text-sm">
                {programs.map((p, idx) => (
                  <tr key={p.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-3.5 px-4 tabular-nums text-xs font-semibold text-[#526058]">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#111915]">{p.name}</td>
                    <td className="py-3.5 px-4 text-xs font-semibold text-[#43524A]">
                      {p.ministries?.name}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {(p.program_committee_members || []).length === 0 ? (
                          <span className="text-xs text-[#526058]">Belum ada PIC terdaftar</span>
                        ) : (
                          p.program_committee_members.map((m) => (
                            <span
                              key={m.id}
                              className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#E3EFEA] text-[#073829] text-xs font-medium"
                            >
                              {m.member_name} ({m.role_title})
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(p.id, p.name)}
                        aria-label={`Hapus program kerja ${p.name}`}
                        className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-[10px] text-[#991B1B] hover:bg-[#FEF2F2] border border-transparent hover:border-[#DC2626]/30"
                      >
                        <Trash2 aria-hidden="true" className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
