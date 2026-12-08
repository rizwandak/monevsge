import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { authService } from '../../services/authService';
import { supabase } from '../../utils/supabaseClient';
import { useAuth, ROLE_DASHBOARD_MAP } from '../../contexts/AuthContext';
import CustomSelect from '../../components/CustomSelect';
import { getMinistryLogo } from '../../constants/ministryLogos';
import {
  buildHydratedDodCatalog,
  dedupeOptions,
  normalizePersonKey,
} from '../../utils/dodScope';

export default function LoginKapelPage() {
  const navigate = useNavigate();
  const { session, registered, assignments, activeRole, signInWithName } = useAuth();

  const [ministryFilter, setMinistryFilter] = useState('ALL');
  const [selectedProgramValue, setSelectedProgramValue] = useState('');
  const [fullName, setFullName] = useState('');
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

    const loadProgramsCatalog = async () => {
      try {
        const optRes = await authService.getLoginOptions();
        if (active && optRes?.data && typeof optRes.data === 'object') {
          setApiCatalog(optRes.data);
          return;
        }
      } catch {
        // Fallback ke Supabase client jika endpoint login-options belum merespons
      }

      if (supabase) {
        try {
          const [minRes, progRes, ocRes] = await Promise.all([
            supabase.from('ministries').select('id, code, name').eq('is_active', true),
            supabase.from('programs').select('id, name, ministry_id').eq('is_active', true).order('name'),
            supabase
              .from('program_committee_members')
              .select('id, program_id, member_name, role_title')
              .eq('is_active', true),
          ]);
          if (active && (minRes.data?.length || progRes.data?.length)) {
            setApiCatalog({
              ministries: minRes.data || [],
              programs: progRes.data || [],
              committee_members: ocRes.data || [],
            });
          }
        } catch {
          // Gunakan daftar proker Directorate of Development yang terhidratasi
        }
      }
    };

    loadProgramsCatalog();
    return () => {
      active = false;
    };
  }, []);

  const catalog = useMemo(() => buildHydratedDodCatalog(apiCatalog), [apiCatalog]);
  const ministries = catalog.ministries;

  const filteredPrograms = useMemo(() => {
    if (ministryFilter === 'ALL') return catalog.programs;
    return catalog.programs.filter((p) => p.ministry_code === ministryFilter);
  }, [catalog.programs, ministryFilter]);

  const programOptions = useMemo(
    () =>
      dedupeOptions(
        filteredPrograms.map((p) => ({
          value: String(p.id),
          label:
            ministryFilter === 'ALL' && p.ministry_name
              ? `${p.name} (${p.ministry_name})`
              : p.name,
        }))
      ),
    [filteredPrograms, ministryFilter]
  );

  const selectedProgram = useMemo(
    () => catalog.programs.find((p) => String(p.id) === String(selectedProgramValue)) || null,
    [catalog.programs, selectedProgramValue]
  );

  const suggestedKapelNames = useMemo(() => {
    if (!selectedProgram) return [];
    const seen = new Set();
    return (catalog.committee_members || [])
      .filter((oc) => String(oc.program_id) === String(selectedProgram.id))
      .filter((oc) => {
        const key = normalizePersonKey(oc.member_name);
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  }, [catalog.committee_members, selectedProgram]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedProgram) {
      setAuthError('Pilih program kerja terlebih dahulu.');
      return;
    }
    if (!fullName.trim()) {
      setAuthError('Masukkan nama lengkap Anda terlebih dahulu.');
      return;
    }

    setAuthError('');
    setSubmitting(true);
    try {
      const targetPath = await signInWithName(fullName.trim(), {
        role: 'KAPEL',
        ministry_id: selectedProgram.ministry_id || undefined,
        ministry_code: selectedProgram.ministry_code || undefined,
        program_id: String(selectedProgram.id),
        program_name: selectedProgram.name,
      });
      navigate(targetPath, { replace: true });
    } catch (err) {
      setAuthError(err.message || 'Gagal masuk. Periksa kembali program kerja dan nama Anda.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white border border-[#D2DBD5] rounded-2xl overflow-hidden">
      <div className="px-6 sm:px-8 py-6 border-b border-[#D2DBD5] bg-[#FAFBF9]">
        <h1 className="heading-fluid-xl font-bold text-[#111915]">
          Masuk Ketua Pelaksana (OC)
        </h1>
        <p className="text-sm text-[#43524A] mt-1">
          Evaluasi Program Kerja Directorate of Development.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
        <div>
          <span className="block text-xs font-semibold text-[#111915] mb-2">
            Filter Kementerian
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              aria-pressed={ministryFilter === 'ALL'}
              onClick={() => {
                setMinistryFilter('ALL');
                setSelectedProgramValue('');
                setAuthError('');
              }}
              className={`min-h-11 px-3 py-2 rounded-[10px] border text-xs font-semibold transition ${
                ministryFilter === 'ALL'
                  ? 'bg-[#0B4F3A] text-white border-[#0B4F3A]'
                  : 'bg-[#FAFBF9] hover:bg-[#ECEFEA] text-[#111915] border-[#708077]'
              }`}
            >
              Semua ({catalog.programs.length})
            </button>
            {ministries.map((m) => {
              const active = ministryFilter === m.code;
              const logo = getMinistryLogo(m.name);
              return (
                <button
                  key={m.code}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setMinistryFilter(m.code);
                    setSelectedProgramValue('');
                    setAuthError('');
                  }}
                  className={`min-h-11 px-2.5 py-2 rounded-[10px] border text-left flex items-center gap-2 transition ${
                    active
                      ? 'bg-[#0B4F3A] text-white border-[#0B4F3A] font-semibold'
                      : 'bg-[#FAFBF9] hover:bg-[#ECEFEA] text-[#111915] border-[#708077] font-medium'
                  }`}
                >
                  {logo && (
                    <img
                      src={logo}
                      alt=""
                      width="20"
                      height="20"
                      className="w-5 h-5 rounded bg-white p-0.5 object-contain shrink-0"
                    />
                  )}
                  <span className="text-xs truncate">{m.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label
            htmlFor="kapel-program-select"
            className="block text-xs font-semibold text-[#111915] mb-1.5"
          >
            Program Kerja
          </label>
          <CustomSelect
            id="kapel-program-select"
            value={selectedProgramValue}
            onChange={(val) => {
              setSelectedProgramValue(val);
              setAuthError('');
            }}
            placeholder="Pilih program kerja"
            options={programOptions}
          />
        </div>

        <div>
          <label
            htmlFor="kapel-fullname-input"
            className="block text-xs font-semibold text-[#111915] mb-1.5"
          >
            Nama Ketua Pelaksana
          </label>
          <input
            id="kapel-fullname-input"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Masukkan nama lengkap Anda"
            className="w-full min-h-11 px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915] placeholder:text-[#526058] focus:border-[#0B4F3A]"
          />
          {suggestedKapelNames.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#526058]">Pilih cepat PIC terdaftar:</span>
              {suggestedKapelNames.map((oc) => (
                <button
                  key={oc.id}
                  type="button"
                  onClick={() => setFullName(oc.member_name)}
                  className="min-h-8 px-2.5 py-1 rounded-md bg-[#FAFBF9] border border-[#708077] hover:border-[#0B4F3A] hover:bg-[#E3EFEA] text-xs font-medium text-[#111915]"
                >
                  {oc.member_name} ({oc.role_title})
                </button>
              ))}
            </div>
          )}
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
          {submitting ? 'Memproses...' : 'Masuk ke Evaluasi Proker'}
        </button>
      </form>
    </div>
  );
}
