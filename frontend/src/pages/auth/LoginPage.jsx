import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import api from '../../services/api';
import { authService } from '../../services/authService';
import { useAuth, ROLE_DASHBOARD_MAP } from '../../contexts/AuthContext';
import CustomSelect from '../../components/CustomSelect';
import { getMinistryLogo } from '../../constants/ministryLogos';
import {
  dedupeOptions,
  filterAndDedupeDirectorates,
  filterAndDedupeMembers,
  filterAndDedupeMinistries,
  filterAndDedupePrograms,
  normalizePersonKey,
} from '../../utils/dodScope';

const ROLE_OPTIONS = [
  {
    value: 'DIRECTOR',
    index: '01',
    label: 'Board of Director',
    desc: 'Pantau rekap jawaban C-Level & Staff, kelola proker, dan isi KPI Director.',
  },
  {
    value: 'C_LEVEL',
    index: '02',
    label: 'C-Level Kementerian',
    desc: 'Isi evaluasi program kerja (SC) dan penilaian Staff di kementerian Anda.',
  },
  {
    value: 'STAFF',
    index: '03',
    label: 'Staff Kementerian',
    desc: 'Isi formulir evaluasi kinerja C-Level menggunakan token personal Anda.',
  },
  {
    value: 'KAPEL',
    index: '04',
    label: 'Ketua Pelaksana (OC)',
    desc: 'Isi evaluasi pelaksanaan program kerja tanpa memerlukan token.',
  },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const { session, registered, assignments, activeRole, signInWithName } = useAuth();

  const [selectedRole, setSelectedRole] = useState('C_LEVEL');
  const [ministryId, setMinistryId] = useState('');
  const [programId, setProgramId] = useState('');
  const [fullName, setFullName] = useState('');
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);

  const [rawOptions, setRawOptions] = useState({
    members: [],
    directorates: [],
    ministries: [],
    programs: [],
    committee_members: [],
  });
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [backendError, setBackendError] = useState('');
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (session) {
      if (!registered) {
        navigate('/account-not-registered', { replace: true });
      } else if (activeRole) {
        navigate(ROLE_DASHBOARD_MAP[activeRole] || '/select-role', { replace: true });
      } else if (assignments.length > 1) {
        navigate('/select-role', { replace: true });
      }
    }
  }, [session, registered, assignments, activeRole, navigate]);

  const loadLoginData = () => {
    setLoadingOptions(true);
    setBackendError('');
    Promise.all([api.get('/health'), authService.getLoginOptions()])
      .then(([, optRes]) => {
        if (optRes?.data) {
          setRawOptions(optRes.data);
        }
      })
      .catch(() => {
        setBackendError(
          'Server backend belum merespons. Pastikan layanan backend berjalan di port 5000 lalu coba muat ulang.'
        );
      })
      .finally(() => setLoadingOptions(false));
  };

  useEffect(() => {
    loadLoginData();
  }, []);

  const directorates = useMemo(
    () => filterAndDedupeDirectorates(rawOptions.directorates),
    [rawOptions.directorates]
  );

  const ministries = useMemo(
    () => filterAndDedupeMinistries(rawOptions.ministries),
    [rawOptions.ministries]
  );

  const validMinistryIds = useMemo(
    () => new Set(ministries.map((m) => m.id)),
    [ministries]
  );

  const cleanMembers = useMemo(
    () => filterAndDedupeMembers(rawOptions.members, validMinistryIds),
    [rawOptions.members, validMinistryIds]
  );

  const cleanPrograms = useMemo(
    () => filterAndDedupePrograms(rawOptions.programs, validMinistryIds),
    [rawOptions.programs, validMinistryIds]
  );

  useEffect(() => {
    if (
      (selectedRole === 'C_LEVEL' || selectedRole === 'STAFF' || selectedRole === 'KAPEL') &&
      !ministryId &&
      ministries.length > 0
    ) {
      setMinistryId(ministries[0].id);
    }
  }, [selectedRole, ministryId, ministries]);

  const roleMembers = useMemo(() => {
    return cleanMembers.filter((m) => {
      if (m.role !== selectedRole) return false;
      if (selectedRole === 'C_LEVEL' || selectedRole === 'STAFF') {
        return ministryId ? m.ministry_id === ministryId : true;
      }
      return true;
    });
  }, [cleanMembers, selectedRole, ministryId]);

  const filteredPrograms = useMemo(() => {
    return cleanPrograms.filter((p) => !ministryId || p.ministry_id === ministryId);
  }, [cleanPrograms, ministryId]);

  const suggestedKapelNames = useMemo(() => {
    if (!programId) return [];
    const seen = new Set();
    return (rawOptions.committee_members || [])
      .filter((oc) => oc.program_id === programId)
      .filter((oc) => {
        const key = normalizePersonKey(oc.member_name);
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [rawOptions.committee_members, programId]);

  const memberSelectOptions = useMemo(
    () => dedupeOptions(roleMembers.map((m) => ({ value: m.full_name, label: m.full_name }))),
    [roleMembers]
  );

  const programSelectOptions = useMemo(
    () => dedupeOptions(filteredPrograms.map((p) => ({ value: p.id, label: p.name }))),
    [filteredPrograms]
  );

  const handleRoleChange = (role) => {
    setSelectedRole(role);
    setFullName('');
    setToken('');
    setProgramId('');
    setAuthError('');
    if ((role === 'C_LEVEL' || role === 'STAFF' || role === 'KAPEL') && ministries.length > 0) {
      setMinistryId((prev) => prev || ministries[0].id);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if ((selectedRole === 'C_LEVEL' || selectedRole === 'STAFF') && !ministryId) {
      setAuthError('Pilih kementerian terlebih dahulu.');
      return;
    }
    if (selectedRole === 'KAPEL' && (!ministryId || !programId)) {
      setAuthError('Pilih kementerian dan program kerja terlebih dahulu.');
      return;
    }
    if (!fullName.trim()) {
      setAuthError('Pilih atau ketik nama lengkap Anda terlebih dahulu.');
      return;
    }
    if (selectedRole !== 'KAPEL' && !token.trim()) {
      setAuthError('Masukkan token akses sesuai peran Anda.');
      return;
    }

    setAuthError('');
    setSubmitting(true);
    try {
      const targetPath = await signInWithName(fullName.trim(), {
        token: selectedRole === 'KAPEL' ? undefined : token.trim(),
        role: selectedRole,
        ministry_id: ministryId || undefined,
        program_id: programId || undefined,
      });
      navigate(targetPath, { replace: true });
    } catch (err) {
      setAuthError(err.message || 'Gagal masuk. Periksa kembali nama dan token akses Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  const tokenLabel =
    selectedRole === 'DIRECTOR'
      ? 'Token Akses Director'
      : selectedRole === 'C_LEVEL'
        ? 'Token Kementerian C-Level'
        : 'Token Personal Staff';

  const tokenPlaceholder =
    selectedRole === 'DIRECTOR'
      ? 'Masukkan token Director'
      : selectedRole === 'C_LEVEL'
        ? 'Masukkan token C-Level kementerian Anda'
        : 'Masukkan token personal Staff (contoh: HC-...)';

  return (
    <div className="bg-white border border-[#D2DBD5] rounded-2xl overflow-hidden">
      {/* Header Halaman Login */}
      <div className="px-6 sm:px-8 py-6 border-b border-[#D2DBD5] bg-[#FAFBF9] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="heading-fluid-xl font-bold text-[#111915]">
            Masuk ke Sistem Evaluasi Tahunan
          </h1>
          <p className="text-sm text-[#43524A] mt-1">
            Cakupan aktif: {directorates[0]?.name || 'Directorate of Development'} (Human Capital, Talent Growth, dan Creative Enterprise).
          </p>
        </div>
      </div>

      {backendError && (
        <div
          role="alert"
          className="mx-6 sm:mx-8 mt-6 p-4 rounded-[10px] bg-[#FEF2F2] border border-[#DC2626] text-xs text-[#991B1B] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle aria-hidden="true" className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{backendError}</span>
          </div>
          <button
            type="button"
            onClick={loadLoginData}
            className="min-h-10 px-3 py-1.5 rounded-md bg-white border border-[#DC2626] text-[#991B1B] font-semibold shrink-0 hover:bg-[#FEE2E2]"
          >
            Muat Ulang
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
      >
        {/* Kolom Kiri: Pemilihan Peran */}
        <fieldset className="lg:col-span-5 space-y-2.5">
          <legend className="text-xs font-bold text-[#43524A] mb-2">
            1. Pilih Peran Akses
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
            {ROLE_OPTIONS.map((r) => {
              const active = selectedRole === r.value;
              return (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => handleRoleChange(r.value)}
                  aria-pressed={active}
                  className={`relative min-h-14 p-3.5 rounded-[10px] border text-left transition ${
                    active
                      ? 'border-[#0B4F3A] bg-[#E3EFEA] text-[#073829]'
                      : 'border-[#D2DBD5] bg-white hover:border-[#708077] text-[#111915]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="login-role-bar"
                      className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r bg-[#0B4F3A]"
                    />
                  )}
                  <div className="flex items-baseline gap-2">
                    <span className="tabular-nums text-xs font-bold text-[#8A3C06]">{r.index}</span>
                    <span className="text-sm font-bold">{r.label}</span>
                  </div>
                  <p className="text-xs text-[#43524A] mt-1 leading-relaxed">{r.desc}</p>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Kolom Kanan: Identitas & Kredensial */}
        <div className="lg:col-span-7 space-y-5 bg-[#FAFBF9] border border-[#D2DBD5] rounded-2xl p-5 sm:p-6">
          <div className="text-xs font-bold text-[#43524A]">
            2. Lengkapi Identitas {ROLE_OPTIONS.find((r) => r.value === selectedRole)?.label}
          </div>

          {loadingOptions ? (
            <div role="status" className="py-8 text-center text-sm text-[#43524A]">
              Memuat daftar kementerian dan anggota Directorate of Development...
            </div>
          ) : (
            <>
              {/* Kementerian untuk C-Level, Staff, dan Kapel */}
              {(selectedRole === 'C_LEVEL' || selectedRole === 'STAFF' || selectedRole === 'KAPEL') && (
                <div>
                  <span className="block text-xs font-semibold text-[#111915] mb-2">
                    Kementerian (Directorate of Development)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {ministries.map((m) => {
                      const active = ministryId === m.id;
                      const logo = getMinistryLogo(m.name);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setMinistryId(m.id);
                            setProgramId('');
                            setFullName('');
                            setAuthError('');
                          }}
                          className={`min-h-12 px-3 py-2.5 rounded-[10px] border text-left flex items-center gap-2.5 transition ${
                            active
                              ? 'bg-[#0B4F3A] text-white border-[#0B4F3A] font-semibold'
                              : 'bg-white hover:bg-[#ECEFEA] text-[#111915] border-[#708077] font-medium'
                          }`}
                        >
                          {logo && (
                            <img
                              src={logo}
                              alt=""
                              width="24"
                              height="24"
                              className="w-6 h-6 rounded bg-white p-0.5 object-contain shrink-0"
                            />
                          )}
                          <span className="text-xs leading-snug">{m.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Pemilih Nama untuk Director, C-Level, dan Staff */}
              {(selectedRole === 'DIRECTOR' || selectedRole === 'C_LEVEL' || selectedRole === 'STAFF') && (
                <div>
                  <label
                    htmlFor="member-name-select"
                    className="block text-xs font-semibold text-[#111915] mb-1.5"
                  >
                    Nama Lengkap
                  </label>
                  <CustomSelect
                    id="member-name-select"
                    value={fullName}
                    onChange={(val) => {
                      setFullName(val);
                      setAuthError('');
                    }}
                    placeholder="Pilih nama lengkap Anda"
                    options={memberSelectOptions}
                  />
                </div>
              )}

              {/* Pemilih Program Kerja & Nama untuk Ketua Pelaksana */}
              {selectedRole === 'KAPEL' && (
                <>
                  <div>
                    <label
                      htmlFor="kapel-program-select"
                      className="block text-xs font-semibold text-[#111915] mb-1.5"
                    >
                      Program Kerja
                    </label>
                    <CustomSelect
                      id="kapel-program-select"
                      value={programId}
                      disabled={!ministryId}
                      onChange={(val) => {
                        setProgramId(val);
                        setFullName('');
                        setAuthError('');
                      }}
                      placeholder="Pilih program kerja yang Anda pimpin"
                      options={programSelectOptions}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="kapel-name-input"
                      className="block text-xs font-semibold text-[#111915] mb-1.5"
                    >
                      Nama Ketua Pelaksana / Penanggung Jawab OC
                    </label>
                    <input
                      id="kapel-name-input"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ketik nama lengkap Anda"
                      className="w-full min-h-11 px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915] placeholder:text-[#526058] focus:border-[#0B4F3A]"
                    />
                    {suggestedKapelNames.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] text-[#526058]">Terdaftar pada proker ini:</span>
                        {suggestedKapelNames.map((oc) => (
                          <button
                            key={oc.id}
                            type="button"
                            onClick={() => setFullName(oc.member_name)}
                            className="min-h-8 px-2.5 py-1 rounded-md bg-white border border-[#708077] hover:border-[#0B4F3A] hover:bg-[#E3EFEA] text-xs font-medium text-[#111915]"
                          >
                            {oc.member_name} ({oc.role_title})
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-3 rounded-[10px] bg-[#E3EFEA] border border-[#0B4F3A]/25 text-xs text-[#073829]">
                    Ketua Pelaksana dapat langsung masuk untuk mengisi Evaluasi Proker (OC) tanpa memasukkan token.
                  </div>
                </>
              )}

              {/* Input Token untuk Director, C-Level, dan Staff */}
              {selectedRole !== 'KAPEL' && (
                <div>
                  <label
                    htmlFor="access-token-input"
                    className="block text-xs font-semibold text-[#111915] mb-1.5"
                  >
                    {tokenLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="access-token-input"
                      type={showToken ? 'text' : 'password'}
                      autoComplete="off"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      placeholder={tokenPlaceholder}
                      className="w-full min-h-11 pl-3.5 pr-12 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915] placeholder:text-[#526058] focus:border-[#0B4F3A] tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken((v) => !v)}
                      aria-label={showToken ? 'Sembunyikan token' : 'Tampilkan token'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-h-9 min-w-9 flex items-center justify-center rounded-md text-[#43524A] hover:bg-[#ECEFEA]"
                    >
                      {showToken ? (
                        <EyeOff aria-hidden="true" className="w-4 h-4" />
                      ) : (
                        <Eye aria-hidden="true" className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="p-3.5 rounded-[10px] bg-[#FEF2F2] border border-[#DC2626] text-xs text-[#991B1B] font-medium flex items-start gap-2"
                >
                  <AlertCircle aria-hidden="true" className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-12 px-4 py-3 rounded-[10px] bg-[#0B4F3A] hover:bg-[#073829] active:bg-[#05291E] disabled:opacity-60 text-white text-sm font-semibold transition"
              >
                {submitting ? 'Memverifikasi Akses...' : 'Masuk ke Workspace Evaluasi'}
              </button>
            </>
          )}
        </div>
      </form>
    </div>
  );
}
