import { useEffect, useMemo, useState, useCallback } from 'react';
import { Plus, Trash2, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import { organizationService } from '../../services/organizationService';
import GlassLoader from '../../components/GlassLoader';
import CustomSelect from '../../components/CustomSelect';
import {
  dedupeOptions,
  filterAndDedupeMinistries,
  isDodDirectorate,
  isDodMinistry,
  normalizePersonKey,
} from '../../utils/dodScope';

const ROLE_OPTIONS = [
  { value: 'DIRECTOR', label: 'DIRECTOR (Board of Director)' },
  { value: 'C_LEVEL', label: 'C_LEVEL (C-Level Kementerian)' },
  { value: 'STAFF', label: 'STAFF (Staff Kementerian)' },
  { value: 'KAPEL', label: 'KAPEL (Ketua Pelaksana)' },
  { value: 'WAKAPEL', label: 'WAKAPEL (Wakil Ketua Pelaksana)' },
  { value: 'KD', label: 'KD (Penilai KD)' },
  { value: 'ADMIN', label: 'ADMIN (Admin Sistem)' },
];

export default function UserManagementPage() {
  const [rawUsers, setRawUsers] = useState([]);
  const [ministries, setMinistries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    role: 'STAFF',
    ministry_id: '',
  });
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [userRes, minRes] = await Promise.all([
        api.get('/users'),
        organizationService.getMinistries(),
      ]);
      const cleanMins = filterAndDedupeMinistries(minRes.data || []);
      setMinistries(cleanMins);
      setRawUsers(userRes.data || []);
      if (cleanMins.length > 0) {
        setForm((prev) => ({ ...prev, ministry_id: prev.ministry_id || cleanMins[0].id }));
      }
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar pengguna.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const users = useMemo(() => {
    const seen = new Set();
    return (rawUsers || [])
      .filter((u) => {
        const assigns = u.user_assignments || [];
        if (assigns.length === 0) return false;
        return assigns.some(
          (a) =>
            isDodMinistry(a.ministries) ||
            isDodDirectorate(a.directorates) ||
            ['ADMIN', 'KD'].includes(a.role)
        );
      })
      .filter((u) => {
        const key = normalizePersonKey(u.full_name);
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [rawUsers]);

  const ministryOptions = useMemo(
    () => dedupeOptions(ministries.map((m) => ({ value: m.id, label: m.name }))),
    [ministries]
  );

  const needsMinistry = ['C_LEVEL', 'STAFF', 'KAPEL', 'WAKAPEL'].includes(form.role);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const selectedMin = ministries.find((m) => m.id === form.ministry_id);
      await api.post('/users', {
        full_name: form.full_name.trim(),
        email: form.email.trim() || null,
        role: form.role,
        ministry_id: needsMinistry ? form.ministry_id || null : null,
        directorate_id: selectedMin?.directorate_id || null,
      });
      setForm({
        full_name: '',
        email: '',
        role: 'STAFF',
        ministry_id: ministries[0]?.id || '',
      });
      setShowForm(false);
      await loadUsers();
    } catch (err) {
      setError(err.message || 'Gagal menambahkan pengguna.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Hapus akun pengguna "${name}"?`)) return;
    try {
      await api.delete(`/users/${id}`);
      await loadUsers();
    } catch (err) {
      setError(err.message || 'Gagal menghapus pengguna.');
    }
  };

  return (
    <div className="space-y-6">
      <header className="bg-white border border-[#D2DBD5] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="heading-fluid-lg font-bold text-[#111915]">Manajemen Pengguna</h1>
          <p className="text-xs sm:text-sm text-[#43524A] mt-1">
            Kelola akun dan penugasan anggota pada Directorate of Development.
          </p>
        </div>
        <button
          type="button"
          aria-expanded={showForm}
          onClick={() => setShowForm((v) => !v)}
          className="min-h-11 px-4 py-2.5 rounded-[10px] bg-[#0B4F3A] hover:bg-[#073829] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 self-start sm:self-auto"
        >
          <Plus aria-hidden="true" className="w-4 h-4" />
          <span>{showForm ? 'Tutup Form' : 'Tambah Pengguna'}</span>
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
            onClick={loadUsers}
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
          <h2 className="text-sm font-bold text-[#111915]">Daftarkan Pengguna Baru</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="new-user-fullname"
                className="block text-xs font-semibold text-[#111915] mb-1.5"
              >
                Nama Lengkap
              </label>
              <input
                id="new-user-fullname"
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="Ketik nama lengkap anggota"
                className="w-full min-h-11 px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915]"
              />
            </div>
            <div>
              <label
                htmlFor="new-user-email"
                className="block text-xs font-semibold text-[#111915] mb-1.5"
              >
                Email UB (Opsional)
              </label>
              <input
                id="new-user-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="email@student.ub.ac.id"
                className="w-full min-h-11 px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915]"
              />
            </div>
            <div>
              <label
                htmlFor="new-user-role"
                className="block text-xs font-semibold text-[#111915] mb-1.5"
              >
                Peran Akses
              </label>
              <CustomSelect
                id="new-user-role"
                value={form.role}
                onChange={(val) => setForm({ ...form, role: val })}
                options={ROLE_OPTIONS}
              />
            </div>
            {needsMinistry && (
              <div>
                <label
                  htmlFor="new-user-ministry"
                  className="block text-xs font-semibold text-[#111915] mb-1.5"
                >
                  Kementerian
                </label>
                <CustomSelect
                  id="new-user-ministry"
                  value={form.ministry_id}
                  onChange={(val) => setForm({ ...form, ministry_id: val })}
                  options={ministryOptions}
                />
              </div>
            )}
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
              {saving ? 'Menyimpan...' : 'Simpan Pengguna'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <GlassLoader label="Memuat daftar pengguna Directorate of Development..." />
      ) : users.length === 0 ? (
        <div className="bg-white border border-[#D2DBD5] rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-bold text-[#111915]">
            Belum ada pengguna terdaftar pada Directorate of Development
          </p>
          <p className="text-xs text-[#43524A]">
            Gunakan tombol Tambah Pengguna di atas untuk menambahkan anggota baru.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#D2DBD5] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto" data-lenis-prevent>
            <table className="w-full text-left border-collapse min-w-[620px]">
              <thead>
                <tr className="bg-[#ECEFEA] border-b border-[#D2DBD5] text-xs font-bold text-[#43524A]">
                  <th className="py-3.5 px-4 w-12">No</th>
                  <th className="py-3.5 px-4">Nama Lengkap</th>
                  <th className="py-3.5 px-4">Email</th>
                  <th className="py-3.5 px-4">Peran & Kementerian</th>
                  <th className="py-3.5 px-4 w-20 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D2DBD5] text-sm">
                {users.map((u, idx) => (
                  <tr key={u.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-3.5 px-4 tabular-nums text-xs font-semibold text-[#526058]">
                      {idx + 1}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#111915]">{u.full_name}</td>
                    <td className="py-3.5 px-4 text-xs text-[#43524A]">{u.email || '-'}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {(u.user_assignments || []).map((a) => (
                          <span
                            key={a.id}
                            className="px-2.5 py-0.5 rounded-md bg-[#E3EFEA] text-[#073829] text-xs font-semibold"
                          >
                            {a.role}
                            {a.ministries?.name ? ` · ${a.ministries.name}` : ''}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(u.id, u.full_name)}
                        aria-label={`Hapus pengguna ${u.full_name}`}
                        className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-[10px] text-[#991B1B] hover:bg-[#FEF2F2]"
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
