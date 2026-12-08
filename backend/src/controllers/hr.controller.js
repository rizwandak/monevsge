import { z } from 'zod';
import {
  supabaseAdmin,
  isSupabaseCircuitOpen,
  isSupabaseConnectivityError,
} from '../config/supabase.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';
import {
  SHORT_LEGACY_CLEVEL_NAMES,
  isDodMinistry,
  normalizePersonKey,
  normalizeText,
  resolveDodIds,
} from '../constants/dodScope.js';
import { getLocalStore, makeUuid, saveLocalStore } from '../utils/localStore.js';

export const saveHrDraftSchema = z.object({
  template_id: z.string().uuid(),
  ministry_id: z.string().uuid(),
  respondent_type: z.enum(['C_LEVEL', 'STAFF']),
  answers: z.array(
    z.object({
      question_id: z.string().uuid(),
      score_value: z.number().optional().nullable(),
      answer_text: z.string().optional().nullable(),
      selected_member_id: z.string().uuid().optional().nullable(),
    })
  ),
});

export const hrNoteSchema = z.object({
  subject_id: z.string().uuid(),
  notes: z.string().min(2),
  evidence_url: z.string().optional().nullable(),
});

export const verifyFindingSchema = z.object({
  verification_status: z.enum(['UNVERIFIED', 'VERIFIED', 'REJECTED', 'NEEDS_CLARIFICATION']),
  verification_notes: z.string().optional().nullable(),
});

export const getTemplateByType = async (req, res, next) => {
  const type = req.params.type.toUpperCase();
  if (!['C_LEVEL', 'STAFF'].includes(type)) {
    return errorResponse(res, 'Tipe template harus C_LEVEL atau STAFF', [], 400);
  }

  const getLocalTemplate = () => {
    const store = getLocalStore();
    const template = store.hr_templates.find((t) => t.respondent_type === type && t.is_active);
    if (!template) return errorResponse(res, 'Template evaluasi SDM tidak ditemukan', [], 404);
    const ministryId = req.query.ministry_id;
    const targetIsCLevel = type === 'STAFF';
    const candidates = ministryId
      ? store.ministry_members.filter(
          (m) => m.ministry_id === ministryId && m.is_c_level === targetIsCLevel && m.is_active
        )
      : [];
    return successResponse(res, 'Template evaluasi SDM berhasil diambil', { template, candidates });
  };

  if (!supabaseAdmin || isSupabaseCircuitOpen()) {
    return getLocalTemplate();
  }

  try {

    const { data: templates, error } = await supabaseAdmin
      .from('hr_evaluation_templates')
      .select('*, hr_questions(*)')
      .eq('respondent_type', type)
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (error) throw error;
    const template = (templates || [])[0] || null;
    if (!template) return errorResponse(res, 'Template evaluasi SDM tidak ditemukan', [], 404);

    const seenQuestions = new Set();
    const dedupedQuestions = (template.hr_questions || [])
      .slice()
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .filter((q) => {
        const key = `${normalizeText(q.aspect_name)}:${normalizeText(q.question_text)}`;
        if (seenQuestions.has(key)) return false;
        seenQuestions.add(key);
        return true;
      });

    const ministryId = req.query.ministry_id;
    let candidates = [];
    if (ministryId) {
      const targetIsCLevel = type === 'STAFF';
      const { data: members } = await supabaseAdmin
        .from('ministry_members')
        .select('id, member_name, position_title, is_c_level')
        .eq('ministry_id', ministryId)
        .eq('is_c_level', targetIsCLevel)
        .eq('is_active', true)
        .order('member_name');

      const seenCandidates = new Set();
      candidates = (members || []).filter((c) => {
        const norm = normalizeText(c.member_name);
        if (targetIsCLevel && SHORT_LEGACY_CLEVEL_NAMES.has(norm)) return false;
        const key = normalizePersonKey(c.member_name);
        if (seenCandidates.has(key)) return false;
        seenCandidates.add(key);
        return true;
      });
    }

    return successResponse(res, 'Template evaluasi SDM berhasil diambil', {
      template: {
        ...template,
        hr_questions: dedupedQuestions,
      },
      candidates,
    });
  } catch (err) {
    if (isSupabaseConnectivityError(err)) {
      return getLocalTemplate();
    }
    return next(err);
  }
};

export const listHrSubmissions = async (req, res, next) => {
  try {
    const roles = (req.assignments || []).map((a) => a.role);
    const dod = await resolveDodIds(supabaseAdmin);

    if (dod.ministryIds.length === 0) {
      return successResponse(res, 'Daftar evaluasi SDM berhasil diambil', []);
    }

    let query = supabaseAdmin
      .from('hr_submissions')
      .select(`
        *,
        ministries(id, code, name, directorate_id),
        profiles(id, full_name),
        hr_answers(*, hr_questions(id, aspect_name, question_text, question_type, is_gacor_question, sort_order))
      `)
      .in('ministry_id', dod.ministryIds)
      .order('updated_at', { ascending: false });

    if (!roles.includes('ADMIN') && !roles.includes('DIRECTOR')) {
      query = query.eq('respondent_id', req.user.id);
    }

    const { data, error } = await query;
    if (error) throw error;

    const submissions = (data || []).filter((s) => isDodMinistry(s.ministries));

    // Enrich selected_member_id dengan nama anggota dari ministry_members
    const selectedMemberIds = [
      ...new Set(
        submissions
          .flatMap((s) => s.hr_answers || [])
          .map((a) => a.selected_member_id)
          .filter(Boolean)
      ),
    ];

    let memberMap = new Map();
    if (selectedMemberIds.length > 0) {
      const { data: members } = await supabaseAdmin
        .from('ministry_members')
        .select('id, member_name, position_title, is_c_level')
        .in('id', selectedMemberIds);
      memberMap = new Map((members || []).map((m) => [m.id, m]));
    }

    const enriched = submissions.map((s) => ({
      ...s,
      hr_answers: (s.hr_answers || [])
        .map((a) => ({
          ...a,
          selected_member: a.selected_member_id ? memberMap.get(a.selected_member_id) || null : null,
        }))
        .sort((a, b) => (a.hr_questions?.sort_order ?? 0) - (b.hr_questions?.sort_order ?? 0)),
    }));

    return successResponse(res, 'Daftar evaluasi SDM berhasil diambil', enriched);
  } catch (err) {
    if (isSupabaseConnectivityError(err)) {
      return getLocalTemplate();
    }
    return next(err);
  }
};

export const saveHrDraft = async (req, res, next) => {
  try {
    const { template_id, ministry_id, respondent_type, answers } = req.body;
    const dod = await resolveDodIds(supabaseAdmin);
    if (!dod.ministryIds.includes(ministry_id)) {
      return errorResponse(
        res,
        'Evaluasi SDM hanya berlaku untuk kementerian pada Directorate of Development.',
        [],
        403
      );
    }

    const { data: submission, error: subErr } = await supabaseAdmin
      .from('hr_submissions')
      .upsert(
        {
          template_id,
          ministry_id,
          respondent_id: req.user.id,
          respondent_type,
          status: 'DRAFT',
        },
        { onConflict: 'template_id,respondent_id' }
      )
      .select('*')
      .single();

    if (subErr) throw subErr;

    if (answers.length > 0) {
      const rows = answers.map((a) => ({
        submission_id: submission.id,
        question_id: a.question_id,
        score_value: a.score_value ?? null,
        answer_text: a.answer_text ?? null,
        selected_member_id: a.selected_member_id ?? null,
      }));
      const { error: ansErr } = await supabaseAdmin
        .from('hr_answers')
        .upsert(rows, { onConflict: 'submission_id,question_id' });
      if (ansErr) throw ansErr;
    }

    return successResponse(res, 'Draft evaluasi SDM berhasil disimpan', submission);
  } catch (err) {
    if (isSupabaseConnectivityError(err)) {
      return getLocalTemplate();
    }
    return next(err);
  }
};

export const submitHrEvaluation = async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('hr_submissions')
      .update({
        status: 'SUBMITTED',
        submitted_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .eq('respondent_id', req.user.id)
      .select('*')
      .maybeSingle();

    if (error) throw error;
    if (!data) return errorResponse(res, 'Submission SDM tidak ditemukan', [], 404);
    return successResponse(res, 'Evaluasi SDM berhasil disubmit', data);
  } catch (err) {
    if (isSupabaseConnectivityError(err)) {
      return getLocalTemplate();
    }
    return next(err);
  }
};

export const createInterview = async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('hr_interviews')
      .insert({ ...req.body, director_id: req.user.id })
      .select('*')
      .single();
    if (error) throw error;
    return successResponse(res, 'Catatan wawancara berhasil disimpan', data, 201);
  } catch (err) {
    if (isSupabaseConnectivityError(err)) {
      return getLocalTemplate();
    }
    return next(err);
  }
};

export const createObservation = async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('hr_observations')
      .insert({ ...req.body, director_id: req.user.id })
      .select('*')
      .single();
    if (error) throw error;
    return successResponse(res, 'Catatan observasi berhasil disimpan', data, 201);
  } catch (err) {
    if (isSupabaseConnectivityError(err)) {
      return getLocalTemplate();
    }
    return next(err);
  }
};

export const verifyFinding = async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('hr_findings')
      .update({
        ...req.body,
        verified_by: req.user.id,
        verified_at: new Date().toISOString(),
      })
      .eq('id', req.params.id)
      .select('*')
      .maybeSingle();
    if (error) throw error;
    if (!data) return errorResponse(res, 'Temuan tidak ditemukan', [], 404);
    return successResponse(res, 'Status verifikasi temuan diperbarui', data);
  } catch (err) {
    if (isSupabaseConnectivityError(err)) {
      return getLocalTemplate();
    }
    return next(err);
  }
};
