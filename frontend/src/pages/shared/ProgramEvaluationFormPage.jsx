import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Save, Send, ChevronLeft, ChevronRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { evaluationService } from '../../services/evaluationService';
import { useAuth } from '../../contexts/AuthContext';
import GlassLoader from '../../components/GlassLoader';
import CustomSelect from '../../components/CustomSelect';

const SECTIONS = [
  { key: 'IDENTITY', index: '01', title: 'Identitas & Tautan' },
  { key: 'REALIZATION', index: '02', title: 'Target & Realisasi' },
  { key: 'PREPARATION', index: '03', title: 'Koordinasi & Hambatan' },
  { key: 'REFLECTION', index: '04', title: 'Evaluasi & Refleksi' },
  { key: 'RECOMMENDATION', index: '05', title: 'Rekomendasi' },
];

const QUESTION_SECTION_MAP = {
  lpj_link: 'IDENTITY',
  doc_link: 'IDENTITY',
  target_list: 'REALIZATION',
  realization_summary: 'REALIZATION',
  preparation_quality: 'PREPARATION',
  obstacles: 'PREPARATION',
  went_well: 'REFLECTION',
  needs_improvement: 'REFLECTION',
  honest_rating: 'RECOMMENDATION',
};

const RECOMMENDATION_OPTIONS = [
  { value: 'CONTINUE_AS_IS', label: 'Dilanjutkan tanpa perubahan' },
  { value: 'CONTINUE_WITH_IMPROVEMENT', label: 'Dilanjutkan dengan perbaikan' },
  { value: 'DEVELOP_NEW_CONCEPT', label: 'Dikembangkan dengan konsep baru' },
  { value: 'MERGE_WITH_OTHER', label: 'Digabung dengan program kerja lain' },
  { value: 'DISCONTINUE', label: 'Dihentikan' },
];

export default function ProgramEvaluationFormPage() {
  const { programId } = useParams();
  const navigate = useNavigate();
  const { activeRole } = useAuth();
  const isReviewer = activeRole === 'DIRECTOR' || activeRole === 'ADMIN';
  const [viewType, setViewType] = useState(activeRole === 'C_LEVEL' ? 'SC' : isReviewer ? 'SC' : 'OC');
  const evaluationType = isReviewer ? viewType : activeRole === 'C_LEVEL' ? 'SC' : 'OC';

  const [program, setProgram] = useState(null);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({});
  const [recommendation, setRecommendation] = useState('CONTINUE_WITH_IMPROVEMENT');
  const [recommendationReason, setRecommendationReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    evaluationService
      .getProgramEvaluation(programId)
      .then((res) => {
        const data = res.data;
        setProgram(data);
        const sub = data.evaluation_submissions?.find((s) => s.evaluation_type === evaluationType);
        if (sub) {
          const map = {};
          (sub.evaluation_answers || []).forEach((a) => {
            map[a.question_key] = a.answer_text || '';
          });
          setAnswers(map);
          setRecommendation(sub.recommendation || 'CONTINUE_WITH_IMPROVEMENT');
          setRecommendationReason(sub.recommendation_reason || '');
        } else {
          setAnswers({});
          setRecommendation('CONTINUE_WITH_IMPROVEMENT');
          setRecommendationReason('');
        }
      })
      .catch((err) => setError(err.message || 'Gagal memuat formulir evaluasi proker.'))
      .finally(() => setLoading(false));
  }, [programId, evaluationType]);

  const setAnswer = (key, val) => setAnswers((prev) => ({ ...prev, [key]: val }));

  const targetList = (() => {
    try {
      const parsed = JSON.parse(answers.target_list || '[]');
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : [{ target: '', achievement: '' }];
    } catch {
      return [{ target: '', achievement: '' }];
    }
  })();

  const updateTargetList = (next) => {
    setAnswer('target_list', JSON.stringify(next));
  };

  const buildPayload = () => ({
    evaluation_type: evaluationType,
    answers: Object.entries(answers).map(([question_key, answer_text]) => ({
      section_key: QUESTION_SECTION_MAP[question_key] || SECTIONS[step].key,
      question_key,
      answer_text,
    })),
    recommendation,
    recommendation_reason: recommendationReason,
  });

  const handleSaveDraft = async () => {
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await evaluationService.saveDraft(programId, buildPayload());
      setMessage('Draft evaluasi berhasil disimpan.');
    } catch (err) {
      setError(err.message || 'Gagal menyimpan draft.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!window.confirm('Kirim evaluasi program kerja ini sekarang?')) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await evaluationService.saveDraft(programId, buildPayload());
      await evaluationService.submitEvaluation(programId, evaluationType);
      setMessage('Evaluasi program kerja berhasil dikirim.');
      setTimeout(() => navigate(-1), 1100);
    } catch (err) {
      setError(err.message || 'Gagal mengirim evaluasi.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <GlassLoader label="Memuat formulir evaluasi program kerja..." />;
  }

  const progress = Math.round(((step + 1) / SECTIONS.length) * 100);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Header Formulir & Tahapan */}
      <div className="bg-white border border-[#D2DBD5] rounded-2xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-[#0B4F3A]">
              {isReviewer
                ? `Tinjauan Evaluasi ${evaluationType}`
                : `Formulir Evaluasi ${evaluationType}`}
            </div>
            <h1 className="heading-fluid-lg font-bold text-[#111915] mt-0.5">{program?.name}</h1>
            <p className="text-xs text-[#43524A] mt-0.5">{program?.ministries?.name}</p>
          </div>

          {isReviewer ? (
            <div className="flex items-center gap-2">
              {['SC', 'OC'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setViewType(t)}
                  className={`min-h-10 px-3.5 py-1.5 rounded-[10px] border text-xs font-semibold ${
                    viewType === t
                      ? 'bg-[#0B4F3A] text-white border-[#0B4F3A]'
                      : 'bg-[#FAFBF9] text-[#111915] border-[#708077]'
                  }`}
                >
                  Lihat {t}
                </button>
              ))}
            </div>
          ) : (
            <span className="tabular-nums text-xs font-bold px-2.5 py-1 rounded-md bg-[#FEF3C7] text-[#8A3C06] self-start">
              Tahap {step + 1}/{SECTIONS.length} ({progress}%)
            </span>
          )}
        </div>

        <div className="w-full h-2 bg-[#ECEFEA] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#0B4F3A] transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>

        <div role="tablist" aria-label="Tahapan evaluasi proker" className="flex gap-2 overflow-x-auto pb-1">
          {SECTIONS.map((s, idx) => {
            const active = idx === step;
            return (
              <button
                key={s.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStep(idx)}
                className={`min-h-10 px-3 py-2 rounded-[10px] text-xs font-semibold whitespace-nowrap border transition ${
                  active
                    ? 'bg-[#0B4F3A] text-white border-[#0B4F3A]'
                    : 'bg-[#FAFBF9] text-[#111915] border-[#D2DBD5] hover:border-[#708077]'
                }`}
              >
                <span className="tabular-nums mr-1.5">{s.index}</span>
                {s.title}
              </button>
            );
          })}
        </div>
      </div>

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

      {/* Konten Seksi Aktif */}
      <div className="bg-white border border-[#D2DBD5] rounded-2xl p-6 space-y-5">
        <AnimatePresence mode="wait">
          <motion.div
            key={`${evaluationType}-${step}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16 }}
            className="space-y-5"
          >
            {step === 0 && (
              <>
                <div>
                  <label
                    htmlFor="lpj-link-input"
                    className="block text-xs font-semibold text-[#111915] mb-1.5"
                  >
                    1. Tautan Google Drive Kepanitiaan
                  </label>
                  <input
                    id="lpj-link-input"
                    type="url"
                    disabled={isReviewer}
                    value={answers.lpj_link || ''}
                    onChange={(e) => setAnswer('lpj_link', e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="w-full min-h-11 px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915] placeholder:text-[#526058]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="doc-link-input"
                    className="block text-xs font-semibold text-[#111915] mb-1.5"
                  >
                    2. Tautan Google Drive Dokumentasi Keseluruhan Proker
                  </label>
                  <input
                    id="doc-link-input"
                    type="url"
                    disabled={isReviewer}
                    value={answers.doc_link || ''}
                    onChange={(e) => setAnswer('doc_link', e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="w-full min-h-11 px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915] placeholder:text-[#526058]"
                  />
                </div>
              </>
            )}

            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                    <span className="text-xs font-semibold text-[#111915]">
                      1. Daftar Target yang Dicanangkan & Realisasi Ketercapaiannya
                    </span>
                    {!isReviewer && (
                      <button
                        type="button"
                        onClick={() =>
                          updateTargetList([...targetList, { target: '', achievement: '' }])
                        }
                        className="min-h-10 px-3 py-1.5 rounded-[10px] bg-[#E3EFEA] text-[#073829] border border-[#0B4F3A]/30 text-xs font-semibold hover:bg-[#D1E7DF] self-start"
                      >
                        + Tambah Butir Target
                      </button>
                    )}
                  </div>

                  <div className="space-y-3">
                    {targetList.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-4 rounded-[10px] border border-[#D2DBD5] bg-[#FAFBF9] space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#43524A] tabular-nums">
                            Target #{idx + 1}
                          </span>
                          {!isReviewer && targetList.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                updateTargetList(targetList.filter((_, i) => i !== idx))
                              }
                              className="min-h-8 px-2.5 py-1 rounded-md text-xs font-semibold text-[#991B1B] bg-[#FEF2F2] border border-[#DC2626]/30 hover:bg-[#FEE2E2]"
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                        <div>
                          <label
                            htmlFor={`target-name-${idx}`}
                            className="block text-[11px] font-semibold text-[#43524A] mb-1"
                          >
                            Rencana Target #{idx + 1}
                          </label>
                          <input
                            id={`target-name-${idx}`}
                            type="text"
                            disabled={isReviewer}
                            value={item.target}
                            onChange={(e) => {
                              const next = [...targetList];
                              next[idx] = { ...next[idx], target: e.target.value };
                              updateTargetList(next);
                            }}
                            placeholder="Tuliskan indikator atau target yang ingin diraih"
                            className="w-full min-h-11 px-3.5 py-2 rounded-[10px] border border-[#708077] text-sm bg-white text-[#111915]"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`target-ach-${idx}`}
                            className="block text-[11px] font-semibold text-[#43524A] mb-1"
                          >
                            Realisasi Ketercapaian #{idx + 1}
                          </label>
                          <input
                            id={`target-ach-${idx}`}
                            type="text"
                            disabled={isReviewer}
                            value={item.achievement}
                            onChange={(e) => {
                              const next = [...targetList];
                              next[idx] = { ...next[idx], achievement: e.target.value };
                              updateTargetList(next);
                            }}
                            placeholder="Tuliskan hasil capaian aktual di lapangan"
                            className="w-full min-h-11 px-3.5 py-2 rounded-[10px] border border-[#708077] text-sm bg-white text-[#111915]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="realization-summary-input"
                    className="block text-xs font-semibold text-[#111915] mb-1.5"
                  >
                    2. Menurut Anda, apakah keseluruhan target telah tercapai? Berikan penjelasannya
                  </label>
                  <textarea
                    id="realization-summary-input"
                    rows={4}
                    disabled={isReviewer}
                    value={answers.realization_summary || ''}
                    onChange={(e) => setAnswer('realization_summary', e.target.value)}
                    placeholder="Jelaskan penilaian ketercapaian target beserta konteks pelaksanaannya"
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915]"
                  />
                </div>
              </div>
            )}

            {step === 2 && (
              <>
                <div>
                  <label
                    htmlFor="prep-quality-input"
                    className="block text-xs font-semibold text-[#111915] mb-1.5"
                  >
                    1. Bagaimana jalannya koordinasi antara Steering Committee (SC) dan Organizing Committee (OC)?
                  </label>
                  <textarea
                    id="prep-quality-input"
                    rows={4}
                    disabled={isReviewer}
                    value={answers.preparation_quality || ''}
                    onChange={(e) => setAnswer('preparation_quality', e.target.value)}
                    placeholder="Ceritakan alur komunikasi, pembagian peran, dan efektivitas koordinasi"
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="obstacles-input"
                    className="block text-xs font-semibold text-[#111915] mb-1.5"
                  >
                    2. Apa saja hambatan internal maupun eksternal yang dihadapi selama persiapan dan pelaksanaan?
                  </label>
                  <textarea
                    id="obstacles-input"
                    rows={4}
                    disabled={isReviewer}
                    value={answers.obstacles || ''}
                    onChange={(e) => setAnswer('obstacles', e.target.value)}
                    placeholder="Uraikan kendala teknis, birokrasi, SDM, atau waktu"
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915]"
                  />
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div>
                  <label
                    htmlFor="went-well-input"
                    className="block text-xs font-semibold text-[#111915] mb-1.5"
                  >
                    1. Hal apa saja yang sudah berjalan baik dan patut dipertahankan?
                  </label>
                  <textarea
                    id="went-well-input"
                    rows={4}
                    disabled={isReviewer}
                    value={answers.went_well || ''}
                    onChange={(e) => setAnswer('went_well', e.target.value)}
                    placeholder="Tuliskan praktik atau inovasi yang berhasil pada pelaksanaan proker ini"
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="needs-improvement-input"
                    className="block text-xs font-semibold text-[#111915] mb-1.5"
                  >
                    2. Apa catatan evaluasi dan masukan perbaikan untuk pelaksanaan periode berikutnya?
                  </label>
                  <textarea
                    id="needs-improvement-input"
                    rows={4}
                    disabled={isReviewer}
                    value={answers.needs_improvement || ''}
                    onChange={(e) => setAnswer('needs_improvement', e.target.value)}
                    placeholder="Tuliskan saran konkret untuk kepengurusan selanjutnya"
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915]"
                  />
                </div>
              </>
            )}

            {step === 4 && (
              <>
                <div>
                  <label
                    htmlFor="recommendation-select"
                    className="block text-xs font-semibold text-[#111915] mb-1.5"
                  >
                    1. Rekomendasi Keberlanjutan Program Kerja
                  </label>
                  <CustomSelect
                    id="recommendation-select"
                    disabled={isReviewer}
                    value={recommendation}
                    onChange={setRecommendation}
                    options={RECOMMENDATION_OPTIONS}
                  />
                </div>
                <div>
                  <label
                    htmlFor="recommendation-reason-input"
                    className="block text-xs font-semibold text-[#111915] mb-1.5"
                  >
                    2. Sebagai {evaluationType === 'SC' ? 'Steering Committee (SC)' : 'Organizing Committee (OC)'}, bagaimana kesan dan catatan akhir Anda terhadap proker ini?
                  </label>
                  <textarea
                    id="recommendation-reason-input"
                    rows={4}
                    disabled={isReviewer}
                    value={recommendationReason}
                    onChange={(e) => setRecommendationReason(e.target.value)}
                    placeholder="Tuliskan alasan rekomendasi serta kesan Anda selama mengawal proker ini"
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915]"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="honest-rating-range"
                      className="block text-xs font-semibold text-[#111915]"
                    >
                      3. Penilaian Jujur Keseluruhan Proker (Skala 1 sampai 10)
                    </label>
                    <span className="tabular-nums px-2.5 py-0.5 rounded-md bg-[#FEF3C7] text-[#8A3C06] text-xs font-bold">
                      {answers.honest_rating || 8} / 10
                    </span>
                  </div>
                  <input
                    id="honest-rating-range"
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    disabled={isReviewer}
                    value={Number(answers.honest_rating || 8)}
                    onChange={(e) => setAnswer('honest_rating', e.target.value)}
                    className="w-full h-3 accent-[#0B4F3A]"
                  />
                  <div className="flex justify-between text-xs text-[#526058] tabular-nums mt-1">
                    <span>1</span>
                    <span>5</span>
                    <span>10</span>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>

        {/* Navigasi Langkah & Aksi Simpan */}
        <div className="pt-5 border-t border-[#D2DBD5] flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => s - 1)}
            className="min-h-11 px-4 py-2 rounded-[10px] border border-[#708077] bg-white hover:bg-[#ECEFEA] text-xs font-semibold text-[#111915] disabled:opacity-40 inline-flex items-center gap-1.5"
          >
            <ChevronLeft aria-hidden="true" className="w-4 h-4" />
            <span>Sebelumnya</span>
          </button>

          <div className="flex flex-wrap items-center gap-2.5">
            {!isReviewer && (
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveDraft}
                className="min-h-11 px-4 py-2 rounded-[10px] border border-[#0B4F3A] bg-white hover:bg-[#E3EFEA] text-xs font-semibold text-[#0B4F3A] inline-flex items-center gap-1.5"
              >
                <Save aria-hidden="true" className="w-3.5 h-3.5" />
                <span>Simpan Draft</span>
              </button>
            )}

            {step < SECTIONS.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="min-h-11 px-4 py-2 rounded-[10px] bg-[#0B4F3A] hover:bg-[#073829] text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>Tahap Berikutnya</span>
                <ChevronRight aria-hidden="true" className="w-4 h-4" />
              </button>
            ) : (
              !isReviewer && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSubmit}
                  className="min-h-11 px-5 py-2 rounded-[10px] bg-[#0B4F3A] hover:bg-[#073829] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Send aria-hidden="true" className="w-3.5 h-3.5" />
                  <span>Kirim Evaluasi Proker</span>
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
