import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Download, FileSpreadsheet, RefreshCw, RotateCcw, Search, X, AlertCircle, ExternalLink } from 'lucide-react';
import { hrService } from '../services/hrService';
import { evaluationService } from '../services/evaluationService';
import GlassLoader from './GlassLoader';
import { getMinistryLogo } from '../constants/ministryLogos';
import {
  DOD_MINISTRIES_ORDER,
  filterAndDedupePrograms,
  getMinistryOrderIndex,
  isDodMinistry,
  normalizeText,
} from '../utils/dodScope';
import { downloadCsvFile, downloadMultiSheetExcel } from '../utils/exportTable';

const RECOMMENDATION_LABELS = {
  CONTINUE_AS_IS: 'Dilanjutkan tanpa perubahan',
  CONTINUE_WITH_IMPROVEMENT: 'Dilanjutkan dengan perbaikan',
  DEVELOP_NEW_CONCEPT: 'Dikembangkan dengan konsep baru',
  MERGE_WITH_OTHER: 'Digabung dengan proker lain',
  DISCONTINUE: 'Dihentikan',
};

const STATUS_LABELS = {
  SUBMITTED: 'Sudah Submit',
  CONFIRMED: 'Terkonfirmasi',
  REVIEWED: 'Ditinjau',
  LOCKED: 'Terkunci',
  DRAFT: 'Draft',
  NOT_STARTED: 'Belum Mengisi',
  NEEDS_CLARIFICATION: 'Perlu Klarifikasi',
};

const formatDate = (iso) => {
  if (!iso) return '-';
  try {
    return new Date(iso).toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

const parseTargetsText = (raw) => {
  if (!raw) return '-';
  try {
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr) || arr.length === 0) return '-';
    return arr
      .filter((t) => t.target || t.achievement)
      .map((t, i) => `${i + 1}. Target: ${t.target || '-'} | Capaian: ${t.achievement || '-'}`)
      .join('; ');
  } catch {
    return raw;
  }
};

export default function DirectorResponsesSection() {
  const [activeDataset, setActiveDataset] = useState('HR');
  const [ministryFilter, setMinistryFilter] = useState('ALL');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [hrSubmissions, setHrSubmissions] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState('');
  const [detailModal, setDetailModal] = useState(null);

  const loadAllResponses = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [hrRes, progRes] = await Promise.all([
        hrService.listEvaluations(),
        evaluationService.listPrograms(),
      ]);
      const cleanHr = (hrRes.data || []).filter((s) => isDodMinistry(s.ministries));
      const cleanProgs = filterAndDedupePrograms(progRes.data || []);
      setHrSubmissions(cleanHr);
      setPrograms(cleanProgs);
    } catch (err) {
      setError(err.message || 'Gagal memuat rekapitulasi jawaban C-Level dan Staff.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllResponses();
  }, [loadAllResponses]);

  const handleResetData = async () => {
    const confirmed = window.confirm(
      'Yakin ingin mereset seluruh data jawaban evaluasi (C-Level, Staff, Proker, dan KPI)? Tindakan ini tidak dapat dibatalkan.'
    );
    if (!confirmed) return;

    setResetting(true);
    setError('');
    try {
      await evaluationService.resetAllData();
      await loadAllResponses();
    } catch (err) {
      setError(err.message || 'Gagal mereset data evaluasi.');
    } finally {
      setResetting(false);
    }
  };

  useEffect(() => {
    if (!detailModal) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setDetailModal(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [detailModal]);

  // Kumpulkan seluruh kolom pertanyaan unik dari jawaban SDM untuk struktur tabel & export
  const hrQuestionColumns = useMemo(() => {
    const map = new Map();
    for (const sub of hrSubmissions) {
      for (const ans of sub.hr_answers || []) {
        const q = ans.hr_questions;
        if (!q) continue;
        const key = `${normalizeText(q.aspect_name)}:${Boolean(q.is_gacor_question)}:${normalizeText(q.question_text)}`;
        if (!map.has(key)) {
          map.set(key, {
            key,
            aspect: q.aspect_name || 'Pertanyaan',
            text: q.question_text || '',
            isGacor: Boolean(q.is_gacor_question),
            sortOrder: q.sort_order ?? 50,
          });
        }
      }
    }
    return [...map.values()].sort((a, b) => a.sortOrder - b.sortOrder);
  }, [hrSubmissions]);

  const filteredHr = useMemo(() => {
    const q = normalizeText(searchQuery);
    return hrSubmissions
      .filter((s) => {
        const minName = s.ministries?.name || '';
        if (ministryFilter !== 'ALL' && normalizeText(minName) !== normalizeText(ministryFilter)) {
          return false;
        }
        if (roleFilter !== 'ALL' && s.respondent_type !== roleFilter) {
          return false;
        }
        if (q) {
          const respondent = normalizeText(s.profiles?.full_name || '');
          const answersBlob = (s.hr_answers || [])
            .map((a) => `${a.selected_member?.member_name || ''} ${a.answer_text || ''}`)
            .join(' ')
            .toLowerCase();
          if (!respondent.includes(q) && !answersBlob.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const minDiff =
          getMinistryOrderIndex(a.ministries?.name) - getMinistryOrderIndex(b.ministries?.name);
        if (minDiff !== 0) return minDiff;
        if (a.respondent_type !== b.respondent_type) {
          return a.respondent_type === 'C_LEVEL' ? -1 : 1;
        }
        return (a.profiles?.full_name || '').localeCompare(b.profiles?.full_name || '');
      });
  }, [hrSubmissions, ministryFilter, roleFilter, searchQuery]);

  // Flatten program evaluations (SC dari C-Level & OC dari Kapel) per kementerian
  const programEvalRows = useMemo(() => {
    const rows = [];
    for (const prog of programs) {
      const minName = prog.ministries?.name || '';
      for (const sub of prog.evaluation_submissions || []) {
        const ansMap = {};
        for (const a of sub.evaluation_answers || []) {
          ansMap[a.question_key] = a.answer_text || '';
        }
        rows.push({
          id: `${prog.id}-${sub.evaluation_type}`,
          programId: prog.id,
          programName: prog.name,
          ministryName: minName,
          evaluationType: sub.evaluation_type,
          roleLabel: sub.evaluation_type === 'SC' ? 'C-Level (SC)' : 'Ketua Pelaksana (OC)',
          respondentName: sub.respondent_name || '-',
          status: sub.status || 'NOT_STARTED',
          submittedAt: sub.submitted_at,
          recommendation: sub.recommendation,
          recommendationReason: sub.recommendation_reason || '',
          answers: ansMap,
        });
      }
    }

    const q = normalizeText(searchQuery);
    return rows
      .filter((r) => {
        if (
          ministryFilter !== 'ALL' &&
          normalizeText(r.ministryName) !== normalizeText(ministryFilter)
        ) {
          return false;
        }
        if (roleFilter === 'C_LEVEL' && r.evaluationType !== 'SC') return false;
        if (roleFilter === 'STAFF' && r.evaluationType !== 'OC') return false;
        if (q) {
          const blob = normalizeText(
            `${r.programName} ${r.respondentName} ${r.recommendationReason} ${Object.values(r.answers).join(' ')}`
          );
          if (!blob.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const minDiff =
          getMinistryOrderIndex(a.ministryName) - getMinistryOrderIndex(b.ministryName);
        if (minDiff !== 0) return minDiff;
        const progDiff = a.programName.localeCompare(b.programName);
        if (progDiff !== 0) return progDiff;
        return a.evaluationType === 'SC' ? -1 : 1;
      });
  }, [programs, ministryFilter, roleFilter, searchQuery]);

  const visibleMinistries = useMemo(() => {
    if (ministryFilter !== 'ALL') return [ministryFilter];
    return DOD_MINISTRIES_ORDER;
  }, [ministryFilter]);

  // Format baris HR menjadi array untuk CSV / Excel
  const buildHrExportData = (items) => {
    const dynamicHeaders = hrQuestionColumns.map((col) =>
      col.isGacor ? `${col.aspect} (Pilihan & Alasan)` : `${col.aspect}: ${col.text}`
    );
    const headers = [
      'Kementerian',
      'Nama Responden',
      'Peran Responden',
      'Target Evaluasi',
      'Status',
      'Waktu Submit',
      ...dynamicHeaders,
    ];

    const rows = items.map((s) => {
      const answerCells = hrQuestionColumns.map((col) => {
        const matched = (s.hr_answers || []).find((a) => {
          const q = a.hr_questions;
          if (!q) return false;
          const k = `${normalizeText(q.aspect_name)}:${Boolean(q.is_gacor_question)}:${normalizeText(q.question_text)}`;
          return k === col.key;
        });
        if (!matched) return '-';
        const parts = [];
        if (matched.selected_member?.member_name) {
          parts.push(`Pilihan: ${matched.selected_member.member_name}`);
        }
        if (matched.score_value != null) {
          parts.push(`Skor: ${matched.score_value}`);
        }
        if (matched.answer_text) {
          parts.push(matched.answer_text);
        }
        return parts.join(' | ') || '-';
      });

      return [
        s.ministries?.name || '-',
        s.profiles?.full_name || '-',
        s.respondent_type === 'C_LEVEL' ? 'C-Level' : 'Staff',
        s.respondent_type === 'C_LEVEL' ? 'Menilai Staff' : 'Menilai C-Level',
        STATUS_LABELS[s.status] || s.status,
        formatDate(s.submitted_at || s.updated_at),
        ...answerCells,
      ];
    });

    return { headers, rows };
  };

  const buildProgramExportData = (items) => {
    const headers = [
      'Kementerian',
      'Program Kerja',
      'Tipe Evaluasi',
      'Nama Pengisi',
      'Status',
      'Waktu Submit',
      'Link Drive Kepanitiaan',
      'Link Dokumentasi',
      'Target & Capaian',
      'Ringkasan Ketercapaian',
      'Koordinasi SC & OC',
      'Hambatan Internal/Eksternal',
      'Hal yang Sudah Baik',
      'Evaluasi & Masukan',
      'Rekomendasi Keberlanjutan',
      'Kesan & Pesan',
      'Rating Kejujuran (/10)',
    ];

    const rows = items.map((r) => [
      r.ministryName,
      r.programName,
      r.roleLabel,
      r.respondentName,
      STATUS_LABELS[r.status] || r.status,
      formatDate(r.submittedAt),
      r.answers.lpj_link || '-',
      r.answers.doc_link || '-',
      parseTargetsText(r.answers.target_list),
      r.answers.realization_summary || '-',
      r.answers.preparation_quality || '-',
      r.answers.obstacles || '-',
      r.answers.went_well || '-',
      r.answers.needs_improvement || '-',
      RECOMMENDATION_LABELS[r.recommendation] || r.recommendation || '-',
      r.recommendationReason || '-',
      r.answers.honest_rating ? `${r.answers.honest_rating}/10` : '-',
    ]);

    return { headers, rows };
  };

  const handleExportExcelGrouped = () => {
    if (activeDataset === 'HR') {
      const sheets = DOD_MINISTRIES_ORDER.map((minName) => {
        const subset = filteredHr.filter(
          (s) => normalizeText(s.ministries?.name) === normalizeText(minName)
        );
        const { headers, rows } = buildHrExportData(subset);
        return { name: minName, headers, rows };
      });
      const allData = buildHrExportData(filteredHr);
      sheets.unshift({ name: 'Semua Kementerian', headers: allData.headers, rows: allData.rows });
      downloadMultiSheetExcel({
        filename: 'Rekap_Jawaban_CLevel_Staff_DoD_2026.xls',
        sheets,
      });
    } else {
      const sheets = DOD_MINISTRIES_ORDER.map((minName) => {
        const subset = programEvalRows.filter(
          (r) => normalizeText(r.ministryName) === normalizeText(minName)
        );
        const { headers, rows } = buildProgramExportData(subset);
        return { name: minName, headers, rows };
      });
      const allData = buildProgramExportData(programEvalRows);
      sheets.unshift({ name: 'Semua Kementerian', headers: allData.headers, rows: allData.rows });
      downloadMultiSheetExcel({
        filename: 'Rekap_Evaluasi_Proker_DoD_2026.xls',
        sheets,
      });
    }
  };

  const handleExportCsv = (specificMinistry = null) => {
    if (activeDataset === 'HR') {
      const subset = specificMinistry
        ? filteredHr.filter(
            (s) => normalizeText(s.ministries?.name) === normalizeText(specificMinistry)
          )
        : filteredHr;
      const { headers, rows } = buildHrExportData(subset);
      const slug = specificMinistry ? specificMinistry.replace(/\s+/g, '_') : 'Semua_Kementerian';
      downloadCsvFile({
        filename: `Jawaban_SDM_${slug}_2026.csv`,
        headers,
        rows,
      });
    } else {
      const subset = specificMinistry
        ? programEvalRows.filter(
            (r) => normalizeText(r.ministryName) === normalizeText(specificMinistry)
          )
        : programEvalRows;
      const { headers, rows } = buildProgramExportData(subset);
      const slug = specificMinistry ? specificMinistry.replace(/\s+/g, '_') : 'Semua_Kementerian';
      downloadCsvFile({
        filename: `Evaluasi_Proker_${slug}_2026.csv`,
        headers,
        rows,
      });
    }
  };

  return (
    <section aria-labelledby="rekap-evaluasi-heading" className="space-y-5">
      {/* Header & Tombol Export Utama */}
      <div className="bg-white border border-[#D2DBD5] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 id="rekap-evaluasi-heading" className="heading-fluid-lg font-bold text-[#111915]">
              Rekapitulasi Jawaban Evaluasi per Kementerian
            </h3>
            <p className="text-xs sm:text-sm text-[#43524A] mt-1">
              Tinjau seluruh jawaban C-Level dan Staff pada Human Capital, Talent Growth, dan Creative Enterprise, lalu unduh ke Excel atau CSV.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={loadAllResponses}
              disabled={loading}
              className="min-h-11 px-3.5 py-2 rounded-[10px] border border-[#708077] bg-white hover:bg-[#ECEFEA] text-xs font-semibold text-[#111915] inline-flex items-center gap-2"
            >
              <RefreshCw
                aria-hidden="true"
                className={`w-3.5 h-3.5 ${loading ? 'animate-spin motion-reduce:animate-none' : ''}`}
              />
              <span>Segarkan Data</span>
            </button>
            <button
              type="button"
              onClick={() => handleExportCsv(ministryFilter === 'ALL' ? null : ministryFilter)}
              disabled={loading}
              className="min-h-11 px-3.5 py-2 rounded-[10px] border border-[#0B4F3A] bg-white hover:bg-[#E3EFEA] text-xs font-semibold text-[#0B4F3A] inline-flex items-center gap-2"
            >
              <Download aria-hidden="true" className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportExcelGrouped}
              disabled={loading}
              className="min-h-11 px-4 py-2 rounded-[10px] bg-[#0B4F3A] hover:bg-[#073829] text-xs font-semibold text-white inline-flex items-center gap-2"
            >
              <FileSpreadsheet aria-hidden="true" className="w-4 h-4" />
              <span>Export Excel (Per Sheet Kementerian)</span>
            </button>
            <button
              type="button"
              onClick={handleResetData}
              disabled={loading || resetting}
              className="min-h-11 px-3.5 py-2 rounded-[10px] border border-[#DC2626] bg-[#FEF2F2] hover:bg-[#FEE2E2] disabled:opacity-60 text-xs font-semibold text-[#991B1B] inline-flex items-center gap-2"
            >
              <RotateCcw aria-hidden="true" className="w-3.5 h-3.5" />
              <span>{resetting ? 'Mereset...' : 'Reset Data'}</span>
            </button>
          </div>
        </div>

        {/* Tab Jenis Evaluasi + Filter */}
        <div className="pt-4 border-t border-[#D2DBD5] flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div role="tablist" aria-label="Jenis data evaluasi" className="flex flex-wrap gap-2">
            {[
              {
                id: 'HR',
                label: `Evaluasi SDM C-Level & Staff (${hrSubmissions.length})`,
              },
              {
                id: 'PROGRAM',
                label: `Evaluasi Proker SC & OC (${programEvalRows.length})`,
              },
            ].map((tab) => {
              const active = activeDataset === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveDataset(tab.id);
                    setRoleFilter('ALL');
                  }}
                  className={`relative min-h-11 px-4 py-2 rounded-[10px] text-xs sm:text-sm font-semibold border transition ${
                    active
                      ? 'bg-[#0B4F3A] text-white border-[#0B4F3A]'
                      : 'bg-[#FAFBF9] hover:bg-[#ECEFEA] text-[#111915] border-[#708077]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full lg:w-auto">
            <div>
              <label
                htmlFor="filter-ministry-select"
                className="block text-[11px] font-semibold text-[#43524A] mb-1"
              >
                Kementerian
              </label>
              <select
                id="filter-ministry-select"
                value={ministryFilter}
                onChange={(e) => setMinistryFilter(e.target.value)}
                className="w-full min-h-11 px-3 py-2 rounded-[10px] border border-[#708077] bg-white text-xs font-medium text-[#111915]"
              >
                <option value="ALL">Semua Kementerian (3)</option>
                {DOD_MINISTRIES_ORDER.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-role-select"
                className="block text-[11px] font-semibold text-[#43524A] mb-1"
              >
                Responden
              </label>
              <select
                id="filter-role-select"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="w-full min-h-11 px-3 py-2 rounded-[10px] border border-[#708077] bg-white text-xs font-medium text-[#111915]"
              >
                <option value="ALL">Semua Responden</option>
                <option value="C_LEVEL">
                  {activeDataset === 'HR' ? 'C-Level (Menilai Staff)' : 'C-Level (SC Proker)'}
                </option>
                <option value="STAFF">
                  {activeDataset === 'HR' ? 'Staff (Menilai C-Level)' : 'Ketua Pelaksana (OC Proker)'}
                </option>
              </select>
            </div>

            <div>
              <label
                htmlFor="director-search-input"
                className="block text-[11px] font-semibold text-[#43524A] mb-1"
              >
                Cari Nama / Isi Jawaban
              </label>
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="w-3.5 h-3.5 text-[#526058] absolute left-3 top-1/2 -translate-y-1/2"
                />
                <input
                  id="director-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ketik nama..."
                  className="w-full min-h-11 pl-8 pr-3 py-2 rounded-[10px] border border-[#708077] bg-white text-xs text-[#111915] placeholder:text-[#526058]"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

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
            onClick={loadAllResponses}
            className="min-h-10 px-3 py-1.5 rounded-md bg-white border border-[#DC2626] text-[#991B1B] font-semibold"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {loading ? (
        <GlassLoader label="Memuat jawaban evaluasi C-Level dan Staff..." />
      ) : (
        <div className="space-y-6">
          {visibleMinistries.map((minName, groupIdx) => {
            const logo = getMinistryLogo(minName);
            const hrGroup = filteredHr.filter(
              (s) => normalizeText(s.ministries?.name) === normalizeText(minName)
            );
            const progGroup = programEvalRows.filter(
              (r) => normalizeText(r.ministryName) === normalizeText(minName)
            );
            const count = activeDataset === 'HR' ? hrGroup.length : progGroup.length;

            return (
              <div
                key={minName}
                className="bg-white border border-[#D2DBD5] rounded-2xl overflow-hidden"
              >
                {/* Header Kelompok Kementerian */}
                <div className="px-5 py-4 bg-[#ECEFEA] border-b border-[#D2DBD5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums text-xs font-bold px-2 py-1 rounded-md bg-[#FEF3C7] text-[#8A3C06]">
                      {String(groupIdx + 1).padStart(2, '0')}
                    </span>
                    {logo && (
                      <img
                        src={logo}
                        alt=""
                        width="28"
                        height="28"
                        className="w-7 h-7 rounded-md bg-white p-0.5 object-contain border border-[#D2DBD5]"
                      />
                    )}
                    <div>
                      <h4 className="text-sm sm:text-base font-bold text-[#111915]">{minName}</h4>
                      <p className="text-xs text-[#43524A] tabular-nums">
                        {count} jawaban tercatat
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={count === 0}
                    onClick={() => handleExportCsv(minName)}
                    className="min-h-10 px-3 py-1.5 rounded-[10px] border border-[#708077] bg-white hover:bg-[#FAFBF9] disabled:opacity-50 text-xs font-semibold text-[#111915] inline-flex items-center gap-1.5 self-start sm:self-auto"
                  >
                    <Download aria-hidden="true" className="w-3.5 h-3.5" />
                    <span>Unduh CSV {minName}</span>
                  </button>
                </div>

                {/* Isi Tabel per Kementerian */}
                {activeDataset === 'HR' ? (
                  hrGroup.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#526058]">
                      Belum ada jawaban evaluasi SDM dari C-Level maupun Staff pada kementerian {minName} yang sesuai filter saat ini.
                    </div>
                  ) : (
                    <div className="overflow-x-auto" data-lenis-prevent>
                      <table className="w-full text-left border-collapse min-w-[760px]">
                        <thead>
                          <tr className="bg-[#FAFBF9] border-b border-[#D2DBD5] text-xs font-bold text-[#43524A]">
                            <th className="py-3 px-4 w-12">No</th>
                            <th className="py-3 px-4 w-48">Nama Responden</th>
                            <th className="py-3 px-4 w-36">Peran</th>
                            <th className="py-3 px-4 w-36">Status & Waktu</th>
                            <th className="py-3 px-4">Anggota Menonjol & Ringkasan Jawaban</th>
                            <th className="py-3 px-4 w-28 text-right">Detail</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#D2DBD5] text-xs sm:text-sm">
                          {hrGroup.map((sub, idx) => {
                            const gacorAns = (sub.hr_answers || []).find(
                              (a) => a.hr_questions?.is_gacor_question || a.selected_member
                            );
                            const otherAnswers = (sub.hr_answers || []).filter(
                              (a) => a !== gacorAns && (a.answer_text || a.score_value != null)
                            );

                            return (
                              <tr key={sub.id} className="hover:bg-[#FAFBF9] align-top">
                                <td className="py-3.5 px-4 tabular-nums font-semibold text-[#526058]">
                                  {idx + 1}
                                </td>
                                <td className="py-3.5 px-4 font-semibold text-[#111915]">
                                  {sub.profiles?.full_name || 'Responden'}
                                </td>
                                <td className="py-3.5 px-4">
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded-md text-xs font-semibold ${
                                      sub.respondent_type === 'C_LEVEL'
                                        ? 'bg-[#E3EFEA] text-[#073829]'
                                        : 'bg-[#ECEFEA] text-[#111915]'
                                    }`}
                                  >
                                    {sub.respondent_type === 'C_LEVEL' ? 'C-Level' : 'Staff'}
                                  </span>
                                  <div className="text-[11px] text-[#526058] mt-0.5">
                                    {sub.respondent_type === 'C_LEVEL'
                                      ? 'Menilai Staff'
                                      : 'Menilai C-Level'}
                                  </div>
                                </td>
                                <td className="py-3.5 px-4">
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                      sub.status === 'SUBMITTED'
                                        ? 'bg-[#ECFDF5] text-[#065F46] border border-[#059669]/30'
                                        : 'bg-[#FEF3C7] text-[#8A3C06]'
                                    }`}
                                  >
                                    {STATUS_LABELS[sub.status] || sub.status}
                                  </span>
                                  <div className="text-[11px] text-[#526058] mt-1 tabular-nums">
                                    {formatDate(sub.submitted_at || sub.updated_at)}
                                  </div>
                                </td>
                                <td className="py-3.5 px-4 space-y-1.5 max-w-md">
                                  {gacorAns && (
                                    <div className="text-xs text-[#111915]">
                                      {gacorAns.selected_member?.member_name && (
                                        <span className="font-bold text-[#0B4F3A]">
                                          Pilihan: {gacorAns.selected_member.member_name}
                                          {' · '}
                                        </span>
                                      )}
                                      <span className="text-[#43524A]">
                                        {gacorAns.answer_text || '-'}
                                      </span>
                                    </div>
                                  )}
                                  {otherAnswers.slice(0, 2).map((a) => (
                                    <div key={a.id} className="text-xs text-[#43524A] line-clamp-2">
                                      <span className="font-semibold text-[#111915]">
                                        {a.hr_questions?.aspect_name || 'Catatan'}:
                                      </span>{' '}
                                      {a.score_value != null ? `(Skor ${a.score_value}) ` : ''}
                                      {a.answer_text || ''}
                                    </div>
                                  ))}
                                  {!gacorAns && otherAnswers.length === 0 && (
                                    <span className="text-xs text-[#526058]">
                                      Belum ada rincian teks jawaban.
                                    </span>
                                  )}
                                </td>
                                <td className="py-3.5 px-4 text-right">
                                  <button
                                    type="button"
                                    onClick={() => setDetailModal({ type: 'HR', item: sub })}
                                    className="min-h-10 px-3 py-1.5 rounded-[10px] border border-[#708077] bg-white hover:border-[#0B4F3A] hover:bg-[#E3EFEA] text-xs font-semibold text-[#111915]"
                                  >
                                    Lihat Lengkap
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )
                ) : progGroup.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#526058]">
                    Belum ada jawaban evaluasi proker (SC/OC) pada kementerian {minName} yang sesuai filter saat ini.
                  </div>
                ) : (
                  <div className="overflow-x-auto" data-lenis-prevent>
                    <table className="w-full text-left border-collapse min-w-[780px]">
                      <thead>
                        <tr className="bg-[#FAFBF9] border-b border-[#D2DBD5] text-xs font-bold text-[#43524A]">
                          <th className="py-3 px-4 w-44">Program Kerja</th>
                          <th className="py-3 px-4 w-44">Tipe & Pengisi</th>
                          <th className="py-3 px-4 w-32">Status</th>
                          <th className="py-3 px-4 w-48">Rekomendasi & Rating</th>
                          <th className="py-3 px-4">Evaluasi & Masukan</th>
                          <th className="py-3 px-4 w-28 text-right">Detail</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D2DBD5] text-xs sm:text-sm">
                        {progGroup.map((row) => (
                          <tr key={row.id} className="hover:bg-[#FAFBF9] align-top">
                            <td className="py-3.5 px-4 font-bold text-[#111915]">
                              {row.programName}
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md text-xs font-semibold ${
                                  row.evaluationType === 'SC'
                                    ? 'bg-[#E3EFEA] text-[#073829]'
                                    : 'bg-[#ECEFEA] text-[#111915]'
                                }`}
                              >
                                {row.roleLabel}
                              </span>
                              <div className="text-xs text-[#43524A] mt-1">
                                {row.respondentName}
                              </div>
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                                  row.status === 'SUBMITTED' || row.status === 'CONFIRMED'
                                    ? 'bg-[#ECFDF5] text-[#065F46] border border-[#059669]/30'
                                    : 'bg-[#FEF3C7] text-[#8A3C06]'
                                }`}
                              >
                                {STATUS_LABELS[row.status] || row.status}
                              </span>
                              <div className="text-[11px] text-[#526058] mt-1 tabular-nums">
                                {formatDate(row.submittedAt)}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs">
                              <div className="font-semibold text-[#111915]">
                                {RECOMMENDATION_LABELS[row.recommendation] || '-'}
                              </div>
                              {row.answers.honest_rating && (
                                <div className="text-[#8A3C06] font-bold tabular-nums mt-0.5">
                                  Rating: {row.answers.honest_rating} / 10
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#43524A] max-w-sm">
                              <div className="line-clamp-2">
                                {row.answers.needs_improvement ||
                                  row.recommendationReason ||
                                  row.answers.realization_summary ||
                                  '-'}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => setDetailModal({ type: 'PROGRAM', item: row })}
                                className="min-h-10 px-3 py-1.5 rounded-[10px] border border-[#708077] bg-white hover:border-[#0B4F3A] hover:bg-[#E3EFEA] text-xs font-semibold text-[#111915]"
                              >
                                Lihat Lengkap
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Detail Jawaban Lengkap */}
      <AnimatePresence>
        {detailModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 bg-[#111915]/55"
              onClick={() => setDetailModal(null)}
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="detail-modal-title"
              data-lenis-prevent
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.18 }}
              className="relative z-10 w-full max-w-2xl max-h-[85dvh] bg-white border border-[#D2DBD5] rounded-2xl shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-6 py-4 border-b border-[#D2DBD5] bg-[#FAFBF9] flex items-start justify-between gap-4">
                <div>
                  <h4 id="detail-modal-title" className="text-base font-bold text-[#111915]">
                    {detailModal.type === 'HR'
                      ? `Jawaban Evaluasi SDM: ${detailModal.item.profiles?.full_name || 'Responden'}`
                      : `Evaluasi Proker: ${detailModal.item.programName}`}
                  </h4>
                  <p className="text-xs text-[#43524A] mt-0.5">
                    {detailModal.type === 'HR'
                      ? `${detailModal.item.ministries?.name || ''} · ${
                          detailModal.item.respondent_type === 'C_LEVEL'
                            ? 'C-Level (Menilai Staff)'
                            : 'Staff (Menilai C-Level)'
                        }`
                      : `${detailModal.item.ministryName} · ${detailModal.item.roleLabel} (${detailModal.item.respondentName})`}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailModal(null)}
                  aria-label="Tutup dialog rincian jawaban"
                  className="min-h-10 min-w-10 flex items-center justify-center rounded-[10px] text-[#43524A] hover:bg-[#ECEFEA]"
                >
                  <X aria-hidden="true" className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 overflow-y-auto space-y-4 text-sm">
                {detailModal.type === 'HR' ? (
                  (detailModal.item.hr_answers || []).length === 0 ? (
                    <p className="text-xs text-[#526058]">Belum ada butir jawaban tersimpan.</p>
                  ) : (
                    (detailModal.item.hr_answers || []).map((ans, idx) => (
                      <div
                        key={ans.id || idx}
                        className="p-4 rounded-[10px] bg-[#FAFBF9] border border-[#D2DBD5] space-y-1.5"
                      >
                        <div className="text-xs font-bold text-[#0B4F3A]">
                          {idx + 1}. {ans.hr_questions?.aspect_name || 'Aspek Evaluasi'}
                        </div>
                        <p className="text-xs font-medium text-[#43524A]">
                          {ans.hr_questions?.question_text}
                        </p>
                        {ans.selected_member?.member_name && (
                          <div className="pt-1 text-sm font-bold text-[#111915]">
                            Anggota Dipilih: {ans.selected_member.member_name} (
                            {ans.selected_member.position_title})
                          </div>
                        )}
                        {ans.score_value != null && (
                          <div className="text-xs font-bold text-[#8A3C06] tabular-nums">
                            Skor: {ans.score_value}
                          </div>
                        )}
                        <p className="text-sm text-[#111915] whitespace-pre-wrap pt-1">
                          {ans.answer_text || '-'}
                        </p>
                      </div>
                    ))
                  )
                ) : (
                  <div className="space-y-3">
                    {[
                      { label: 'Link Drive Kepanitiaan', val: detailModal.item.answers.lpj_link, isUrl: true },
                      { label: 'Link Dokumentasi Proker', val: detailModal.item.answers.doc_link, isUrl: true },
                      {
                        label: 'Target & Capaian',
                        val: parseTargetsText(detailModal.item.answers.target_list),
                      },
                      {
                        label: 'Deskripsi Ketercapaian Target',
                        val: detailModal.item.answers.realization_summary,
                      },
                      {
                        label: 'Koordinasi SC dan OC',
                        val: detailModal.item.answers.preparation_quality,
                      },
                      {
                        label: 'Hambatan Internal / Eksternal',
                        val: detailModal.item.answers.obstacles,
                      },
                      { label: 'Hal yang Sudah Baik', val: detailModal.item.answers.went_well },
                      {
                        label: 'Evaluasi & Masukan Edisi Selanjutnya',
                        val: detailModal.item.answers.needs_improvement,
                      },
                      {
                        label: 'Rekomendasi Keberlanjutan',
                        val:
                          RECOMMENDATION_LABELS[detailModal.item.recommendation] ||
                          detailModal.item.recommendation,
                      },
                      { label: 'Kesan & Pesan', val: detailModal.item.recommendationReason },
                      {
                        label: 'Rating Kejujuran',
                        val: detailModal.item.answers.honest_rating
                          ? `${detailModal.item.answers.honest_rating} / 10`
                          : '-',
                      },
                    ].map((field) => (
                      <div
                        key={field.label}
                        className="p-3.5 rounded-[10px] bg-[#FAFBF9] border border-[#D2DBD5]"
                      >
                        <div className="text-xs font-bold text-[#43524A]">{field.label}</div>
                        {field.isUrl && field.val ? (
                          <a
                            href={field.val}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[#0B4F3A] underline break-all"
                          >
                            <span>{field.val}</span>
                            <ExternalLink aria-hidden="true" className="w-3.5 h-3.5 shrink-0" />
                          </a>
                        ) : (
                          <p className="text-sm text-[#111915] whitespace-pre-wrap mt-1">
                            {field.val || '-'}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="px-6 py-3.5 border-t border-[#D2DBD5] bg-[#FAFBF9] flex justify-end">
                <button
                  type="button"
                  onClick={() => setDetailModal(null)}
                  className="min-h-11 px-4 py-2 rounded-[10px] bg-[#0B4F3A] hover:bg-[#073829] text-white text-xs font-semibold"
                >
                  Tutup Rincian
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </section>
  );
}
