import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { authService } from '../../services/authService';
import { supabase } from '../../utils/supabaseClient';
import { useAuth, ROLE_DASHBOARD_MAP } from '../../contexts/AuthContext';
import CustomSelect from '../../components/CustomSelect';
import { getMinistryLogo } from '../../constants/ministryLogos';
import {
  DOD_DIRECTOR_DISPLAY_NAME,
  DOD_DIRECTOR_FULL_NAME,
  buildHydratedDodCatalog,
  dedupeOptions,
  getCanonicalMinistryCode,
} from '../../utils/dodScope';

const ROLE_OPTIONS = [
  { value: 'DIRECTOR', index: '01', label: 'Director of Development' },
  { value: 'C_LEVEL', index: '02', label: 'C-Level Kementerian' },
  { value: 'STAFF', index: '03', label: 'Staff Kementerian' },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const { session, registered, assignments, activeRole, signInWithName } = useAuth();

  const [selectedRole, setSelectedRole] = useState('DIRECTOR');
  const [ministryCode, setMinistryCode] = useState('MIN-HC');
  const [fullName, setFullName] = useState('');
  const [token, setToken] = useState('');
  const [showToken, setShowToken] = useState(false);

  const [apiCatalog, setApiCatalog] = useState({});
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

  useEffect(() => {
    let active = true;

    const loadCatalog = async () => {
      try {
        const optRes = await authService.getLoginOptions();
        if (active && optRes?.data && typeof optRes.data === 'object') {
          setApiCatalog(optRes.data);
          return;
        }
      } catch {
        // Fallback ke pembacaan langsung Supabase jika endpoint login-options belum merespons
      }

      if (supabase) {
        try {
          const [minRes, memRes] = await Promise.all([
            supabase.from('ministries').select('id, code, name, directorate_id').eq('is_active', true),
            supabase.from('ministry_members').select('id, ministry_id, member_name, is_c_level').eq('is_active', true),
          ]);
          if (active && (minRes.data?.length || memRes.data?.length)) {
            const members = (memRes.data || []).map((mm) => ({
              role: mm.is_c_level ? 'C_LEVEL' : 'STAFF',
              full_name: mm.member_name,
              ministry_id: mm.ministry_id,
            }));
            setApiCatalog({
              ministries: minRes.data || [],
              members,
            });
          }
        } catch {
          // Gunakan master roster DoD yang terhidratasi
        }
      }
    };

    loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  const catalog = useMemo(() => buildHydratedDodCatalog(apiCatalog), [apiCatalog]);
  const ministries = catalog.ministries;

  const selectedMinistry = useMemo(
    () => ministries.find((m) => m.code === ministryCode) || ministries[0] || null,
    [ministries, ministryCode]
  );

  const roleMembers = useMemo(() => {
    if (selectedRole === 'DIRECTOR') return [];
    return catalog.members.filter((m) => {
      if (m.role !== selectedRole) return false;
      const mCode = m.ministry_code || getCanonicalMinistryCode(m.ministry_name);
      return mCode === selectedMinistry?.code;
    });
  }, [catalog.members, selectedRole, selectedMinistry]);

  const memberSelectOptions = useMemo(
    () => dedupeOptions(roleMembers.map((m) => ({ value: m.full_name, label: m.full_name }))),
    [roleMembers]
  );

  const handleRoleChange = (role) => {
    setSelectedRole(role);
    setFullName('');
    setToken('');
    setAuthError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const effectiveName =
      selectedRole === 'DIRECTOR'
        ? fullName.trim() || DOD_DIRECTOR_FULL_NAME
        : fullName.trim();

    if ((selectedRole === 'C_LEVEL' || selectedRole === 'STAFF') && !selectedMinistry) {
      setAuthError('Pilih kementerian terlebih dahulu.');
      return;
    }
    if (!effectiveName) {
      setAuthError('Pilih nama lengkap Anda terlebih dahulu.');
      return;
    }
    if (!token.trim()) {
      setAuthError('Masukkan token akses terlebih dahulu.');
      return;
    }

    setAuthError('');
    setSubmitting(true);
    try {
      const targetPath = await signInWithName(effectiveName, {
        token: token.trim(),
        role: selectedRole,
        ministry_id:
          selectedRole === 'DIRECTOR' ? undefined : selectedMinistry?.id || undefined,
        ministry_code:
          selectedRole === 'DIRECTOR' ? undefined : selectedMinistry?.code || undefined,
      });
      navigate(targetPath, { replace: true });
    } catch (err) {
      setAuthError(err.message || 'Gagal masuk. Pastikan pilihan dan token akses sudah sesuai.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeRoleLabel = ROLE_OPTIONS.find((r) => r.value === selectedRole)?.label;

  return (
    <div className="bg-white border border-[#D2DBD5] rounded-2xl overflow-hidden">
      <div className="px-6 sm:px-8 py-6 border-b border-[#D2DBD5] bg-[#FAFBF9]">
        <h1 className="heading-fluid-xl font-bold text-[#111915]">
          Masuk ke Sistem Evaluasi Tahunan
        </h1>
        <p className="text-sm text-[#43524A] mt-1">
          Directorate of Development: Human Capital, Talent Growth, dan Creative Enterprise.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
      >
        <fieldset className="lg:col-span-4 space-y-2.5">
          <legend className="text-xs font-bold text-[#43524A] mb-2">
            1. Pilih Peran Akses
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2.5">
            {ROLE_OPTIONS.map((r) => {
              const active = selectedRole === r.value;
              return (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => handleRoleChange(r.value)}
                  aria-pressed={active}
                  className={`relative min-h-12 px-4 py-3 rounded-[10px] border text-left transition flex items-center gap-2.5 ${
                    active
                      ? 'border-[#0B4F3A] bg-[#E3EFEA] text-[#073829]'
                      : 'border-[#D2DBD5] bg-white hover:border-[#708077] text-[#111915]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="login-role-bar"
                      className="absolute left-0 top-2 bottom-2 w-1 rounded-r bg-[#0B4F3A]"
                    />
                  )}
                  <span className="tabular-nums text-xs font-bold text-[#8A3C06]">{r.index}</span>
                  <span className="text-sm font-bold">{r.label}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="lg:col-span-8 space-y-5 bg-[#FAFBF9] border border-[#D2DBD5] rounded-2xl p-5 sm:p-6">
          <div className="text-xs font-bold text-[#43524A]">
            2. Masuk sebagai {activeRoleLabel}
          </div>

          {selectedRole === 'DIRECTOR' && (
            <div>
              <label
                htmlFor="director-name-input"
                className="block text-xs font-semibold text-[#111915] mb-1.5"
              >
                Nama Lengkap
              </label>
              <input
                id="director-name-input"
                type="text"
                readOnly
                value=""
                placeholder={DOD_DIRECTOR_DISPLAY_NAME}
                className="w-full min-h-11 px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-[#ECEFEA] text-sm font-semibold text-[#111915] placeholder:text-[#111915] placeholder:font-bold"
              />
            </div>
          )}

          {(selectedRole === 'C_LEVEL' || selectedRole === 'STAFF') && (
            <>
              <div>
                <span className="block text-xs font-semibold text-[#111915] mb-2">
                  Pilih Kementerian
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {ministries.map((m) => {
                    const active = selectedMinistry?.code === m.code;
                    const logo = getMinistryLogo(m.name);
                    return (
                      <button
                        key={m.code}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setMinistryCode(m.code);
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
                  placeholder={`Pilih nama ${selectedRole === 'C_LEVEL' ? 'C-Level' : 'Staff'} ${selectedMinistry?.name || ''}`}
                  options={memberSelectOptions}
                />
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="access-token-input"
              className="block text-xs font-semibold text-[#111915] mb-1.5"
            >
              Token Akses
            </label>
            <div className="relative">
              <input
                id="access-token-input"
                type={showToken ? 'text' : 'password'}
                autoComplete="off"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Masukkan token akses Anda"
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
        </div>
      </form>
    </div>
  );
}
