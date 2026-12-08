import { useEffect, useMemo, useState } from 'react';
import { Save, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { hrService } from '../../services/hrService';
import { useAuth } from '../../contexts/AuthContext';
import GlassLoader from '../../components/GlassLoader';
import CustomSelect from '../../components/CustomSelect';
import { dedupeCandidates, dedupeHrQuestions, dedupeOptions } from '../../utils/dodScope';

export default function HrEvaluationFormPage() {
  const { activeRole, assignments } = useAuth();
  const respondentType = activeRole === 'C_LEVEL' ? 'C_LEVEL' : 'STAFF';
  const activeAssignment = assignments.find((a) => a.role === activeRole);
  const ministryId = activeAssignment?.ministry_id || null;
  const ministryName = activeAssignment?.ministries?.name || 'Kementerian Anda';

  const [template, setTemplate] = useState(null);
  const [rawCandidates, setRawCandidates] = useState([]);
  const [answers, setAnswers] = useState({});
  const [submissionId, setSubmissionId] = useState(null);
  const [submissionStatus, setSubmissionStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    Promise.all([hrService.getTemplate(respondentType, ministryId), hrService.listEvaluations()])
      .then(([tplRes, evalRes]) => {
        const tpl = tplRes.data?.template;
        setTemplate(tpl);
        setRawCandidates(tplRes.data?.candidates || []);

        const existing = (evalRes.data || []).find((s) => s.template_id === tpl?.id);
        if (existing) {
          setSubmissionId(existing.id);
          setSubmissionStatus(existing.status);
          const map = {};
          (existing.hr_answers || []).forEach((a) => {
            map[a.question_id] = {
              score_value: a.score_value ?? '',
              answer_text: a.answer_text || '',
              selected_member_id: a.selected_member_id || '',
            };
          });
          setAnswers(map);
        }
      })
      .catch((err) => setError(err.message || 'Gagal memuat formulir evaluasi SDM.'))
      .finally(() => setLoading(false));
  }, [respondentType, ministryId]);

  const candidates = useMemo(
    () => dedupeCandidates(rawCandidates, respondentType === 'STAFF'),
    [rawCandidates, respondentType]
  );

  const questions = useMemo(
    () => dedupeHrQuestions(template?.hr_questions || []),
    [template]
  );

  const candidateOptions = useMemo(
    () =>
      dedupeOptions(
        candidates.map((c) => ({
          value: c.id,
          label: `${c.member_name} (${c.position_title})`,
        }))
      ),
    [candidates]
  );

  const updateAnswer = (qId, field, value) => {
    setAnswers((prev) => ({
      ...prev,
      [qId]: { ...(prev[qId] || {}), [field]: value },
    }));
  };

  const handleSaveDraft = async () => {
    if (!template || !ministryId) {
      setError('Penugasan kementerian Anda belum ditemukan pada Directorate of Development.');
      return null;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        template_id: template.id,
        ministry_id: ministryId,
        respondent_type: respondentType,
        answers: questions.map((q) => ({
          question_id: q.id,
          score_value:
            answers[q.id]?.score_value !== '' && answers[q.id]?.score_value != null
              ? Number(answers[q.id].score_value)
              : null,
          answer_text: answers[q.id]?.answer_text || null,
          selected_member_id: answers[q.id]?.selected_member_id || null,
        })),
      };
      const res = await hrService.saveDraft(payload);
      setSubmissionId(res.data.id);
      setSubmissionStatus(res.data.status || 'DRAFT');
      setMessage('Draft evaluasi berhasil disimpan.');
      return res.data.id;
    } catch (err) {
      setError(err.message || 'Gagal menyimpan draft evaluasi.');
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!window.confirm('Kirim evaluasi SDM ini sekarang?')) return;
    const id = (await handleSaveDraft()) || submissionId;
    if (!id) return;
    setSaving(true);
    setError('');
    try {
      await hrService.submit(id);
      setSubmissionStatus('SUBMITTED');
      setMessage('Evaluasi SDM berhasil dikirim dan tercatat di rekapitulasi Director.');
    } catch (err) {
      setError(err.message || 'Gagal mengirim evaluasi SDM.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <GlassLoader label="Memuat formulir evaluasi SDM..." />;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <header className="bg-white border border-[#D2DBD5] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-[#0B4F3A]">
            {respondentType === 'STAFF' ? 'Responden Staff' : 'Responden C-Level'} · {ministryName}
          </div>
          <h1 className="heading-fluid-lg font-bold text-[#111915] mt-0.5">
            {respondentType === 'STAFF'
              ? 'Formulir Evaluasi Kinerja C-Level 2026'
              : 'Formulir Evaluasi Kinerja Staff 2026'}
          </h1>
          <p className="text-xs sm:text-sm text-[#43524A] mt-1">
            {respondentType === 'STAFF'
              ? 'Berikan penilaian jujur dan konstruktif untuk jajaran C-Level di kementerian Anda.'
              : 'Berikan evaluasi dan apresiasi atas kontribusi anggota Staff di kementerian Anda.'}
          </p>
        </div>

        {submissionStatus && (
          <span
            className={`px-3 py-1 rounded-md text-xs font-semibold shrink-0 self-start ${
              submissionStatus === 'SUBMITTED'
                ? 'bg-[#ECFDF5] text-[#065F46] border border-[#059669]/30'
                : 'bg-[#FEF3C7] text-[#8A3C06]'
            }`}
          >
            {submissionStatus === 'SUBMITTED' ? 'Sudah Dikirim' : 'Tersimpan sebagai Draft'}
          </span>
        )}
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

      {questions.length === 0 ? (
        <div className="bg-white border border-[#D2DBD5] rounded-2xl p-8 text-center space-y-2">
          <p className="text-sm font-bold text-[#111915]">
            Pertanyaan evaluasi SDM belum dikonfigurasi
          </p>
          <p className="text-xs text-[#43524A]">
            Hubungi Admin atau Director of Development untuk mengaktifkan daftar pertanyaan evaluasi periode ini.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#D2DBD5] rounded-2xl p-6 space-y-6">
          {questions.map((q, idx) => {
            const answerId = `hr-q-${q.id}`;
            const promptText =
              respondentType === 'STAFF' && q.is_gacor_question
                ? 'Di antara para C-Level di kementerian Anda, siapa yang paling menonjol dan berperan besar selama kepengurusan ini? Jelaskan alasannya secara jujur.'
                : q.question_text;

            return (
              <div
                key={q.id}
                className="space-y-3 pb-6 border-b border-[#D2DBD5] last:border-none last:pb-0"
              >
                <div className="flex items-baseline gap-2">
                  <span className="tabular-nums text-xs font-bold px-2 py-0.5 rounded-md bg-[#FEF3C7] text-[#8A3C06]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-xs font-bold text-[#0B4F3A]">{q.aspect_name}</span>
                </div>

                <label htmlFor={answerId} className="block text-sm font-semibold text-[#111915]">
                  {promptText}
                </label>

                {q.question_type === 'MEMBER_PICK_WITH_REASON' ? (
                  <div className="space-y-3 pt-1">
                    {respondentType === 'STAFF' ? (
                      <div
                        role="radiogroup"
                        aria-label="Pilih satu C-Level"
                        className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                      >
                        {candidates.map((c) => {
                          const isSelected = answers[q.id]?.selected_member_id === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              onClick={() => updateAnswer(q.id, 'selected_member_id', c.id)}
                              className={`min-h-14 px-3.5 py-3 rounded-[10px] border text-left transition ${
                                isSelected
                                  ? 'bg-[#0B4F3A] text-white border-[#0B4F3A]'
                                  : 'bg-[#FAFBF9] hover:bg-[#ECEFEA] text-[#111915] border-[#708077]'
                              }`}
                            >
                              <div className="text-xs font-bold leading-snug">{c.member_name}</div>
                              <div
                                className={`text-[11px] mt-0.5 ${
                                  isSelected ? 'text-[#E3EFEA]' : 'text-[#526058]'
                                }`}
                              >
                                {c.position_title}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div>
                        <span className="block text-xs font-medium text-[#43524A] mb-1">
                          Pilih Anggota Staff ({ministryName})
                        </span>
                        <CustomSelect
                          value={answers[q.id]?.selected_member_id || ''}
                          onChange={(val) => updateAnswer(q.id, 'selected_member_id', val)}
                          placeholder="Pilih nama anggota Staff"
                          options={candidateOptions}
                        />
                      </div>
                    )}

                    <textarea
                      id={answerId}
                      rows={4}
                      value={answers[q.id]?.answer_text || ''}
                      onChange={(e) => updateAnswer(q.id, 'answer_text', e.target.value)}
                      placeholder="Tuliskan alasan dan contoh kontribusi nyatanya..."
                      className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915]"
                    />
                  </div>
                ) : q.question_type === 'SCALE' ? (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {[1, 2, 3, 4, 5].map((num) => {
                        const selected = Number(answers[q.id]?.score_value) === num;
                        return (
                          <button
                            key={num}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => updateAnswer(q.id, 'score_value', num)}
                            className={`min-h-11 min-w-11 px-3 rounded-[10px] border text-sm font-bold tabular-nums ${
                              selected
                                ? 'bg-[#0B4F3A] text-white border-[#0B4F3A]'
                                : 'bg-white hover:bg-[#ECEFEA] text-[#111915] border-[#708077]'
                            }`}
                          >
                            {num}
                          </button>
                        );
                      })}
                    </div>
                    <textarea
                      id={answerId}
                      rows={3}
                      value={answers[q.id]?.answer_text || ''}
                      onChange={(e) => updateAnswer(q.id, 'answer_text', e.target.value)}
                      placeholder="Catatan tambahan (opsional)..."
                      className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915]"
                    />
                  </div>
                ) : (
                  <textarea
                    id={answerId}
                    rows={4}
                    value={answers[q.id]?.answer_text || ''}
                    onChange={(e) => updateAnswer(q.id, 'answer_text', e.target.value)}
                    placeholder="Tuliskan jawaban Anda..."
                    className="w-full px-3.5 py-2.5 rounded-[10px] border border-[#708077] bg-white text-sm text-[#111915]"
                  />
                )}
              </div>
            );
          })}

          <div className="flex flex-wrap justify-end gap-2.5 pt-3 border-t border-[#D2DBD5]">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveDraft}
              className="min-h-11 px-4 py-2 rounded-[10px] border border-[#0B4F3A] bg-white hover:bg-[#E3EFEA] text-xs font-semibold text-[#0B4F3A] inline-flex items-center gap-1.5"
            >
              <Save aria-hidden="true" className="w-3.5 h-3.5" />
              <span>Simpan Draft</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSubmit}
              className="min-h-11 px-5 py-2 rounded-[10px] bg-[#0B4F3A] hover:bg-[#073829] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Send aria-hidden="true" className="w-3.5 h-3.5" />
              <span>Kirim Evaluasi</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
