import { z } from 'zod';
import {
  supabaseAdmin,
  isSupabaseCircuitOpen,
  isSupabaseConnectivityError,
} from '../config/supabase.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';
import { isDodMinistry, normalizePersonKey, normalizeText, resolveDodIds } from '../constants/dodScope.js';
import { getLocalStore } from '../utils/localStore.js';

export const createProgramSchema = z.object({
  directorate_id: z.string().uuid().optional().nullable(),
  ministry_id: z.string().uuid(),
  name: z.string().trim().min(2),
  description: z.string().optional().nullable(),
  evaluation_period_label: z.string().trim().default('2026'),
  is_active: z.boolean().default(true),
});

export const updateProgramSchema = createProgramSchema.partial();

export const committeeMemberSchema = z.object({
  member_name: z.string().trim().min(2),
  email: z
    .string()
    .trim()
    .email()
    .refine((v) => v.toLowerCase().endsWith('@student.ub.ac.id'), {
      message: 'Email harus @student.ub.ac.id',
    })
    .optional()
    .nullable(),
  role_title: z.enum(['KAPEL', 'WAKAPEL', 'PIC_TAMBAHAN']),
  is_confirmed: z.boolean().default(true),
});

export const indicatorSchema = z.object({
  name: z.string().trim().min(2),
  description: z.string().optional().nullable(),
  indicator_type: z.enum(['QUANTITATIVE', 'QUALITATIVE']).default('QUANTITATIVE'),
  target_value: z.number().optional().nullable(),
  target_text: z.string().optional().nullable(),
  unit: z.string().optional().nullable(),
  weight: z.number().optional().nullable(),
  sort_order: z.number().int().default(0),
});

export const listPrograms = async (req, res, next) => {
  const listLocal = () => {
    const store = getLocalStore();
    const minMap = new Map(store.ministries.map((m) => [m.id, m]));
    const dir = store.directorates[0];
    let progs = store.programs.filter((p) => p.is_active);
    if (req.query.ministry_id) progs = progs.filter((p) => p.ministry_id === req.query.ministry_id);
    const data = progs.map((p) => ({
      ...p,
      directorates: dir,
      ministries: minMap.get(p.ministry_id) || null,
      program_committee_members: store.program_committee_members.filter((c) => c.program_id === p.id),
      evaluation_submissions: store.evaluation_submissions.filter((s) => s.program_id === p.id),
    }));
    return successResponse(res, 'Daftar proker berhasil diambil', data);
  };

  if (!supabaseAdmin || isSupabaseCircuitOpen()) {
    return listLocal();
  }

  try {
    const dod = await resolveDodIds(supabaseAdmin);
    if (dod.ministryIds.length === 0) {
      return successResponse(res, 'Daftar proker berhasil diambil', []);
    }

    let query = supabaseAdmin
      .from('programs')
      .select(`
        *,
        directorates(id, code, name),
        ministries(id, code, name),
        program_committee_members(id, member_name, email, role_title, is_confirmed),
        evaluation_submissions(id, evaluation_type, status, submitted_at)
      `)
      .in('ministry_id', dod.ministryIds)
      .order('name');

    if (req.query.ministry_id) query = query.eq('ministry_id', req.query.ministry_id);

    const { data, error } = await query;
    if (error) throw error;

    const seen = new Set();
    const scoped = (data || [])
      .filter((p) => isDodMinistry(p.ministries))
      .filter((p) => {
        const key = `${p.ministry_id}:${normalizeText(p.name)}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .map((p) => {
        const seenOc = new Set();
        const dedupedOc = (p.program_committee_members || []).filter((oc) => {
          const k = `${oc.role_title}:${normalizePersonKey(oc.member_name)}`;
          if (seenOc.has(k)) return false;
          seenOc.add(k);
          return true;
        });
        return { ...p, program_committee_members: dedupedOc };
      });

    return successResponse(res, 'Daftar proker berhasil diambil', scoped);
  } catch (err) {
    if (isSupabaseConnectivityError(err)) {
      return listLocal();
    }
    return next(err);
  }
};

export const getProgramById = async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('programs')
      .select(`
        *,
        directorates(id, code, name),
        ministries(id, code, name),
        program_committee_members(*),
        program_indicators(*),
        program_documents(*),
        evaluation_submissions(*)
      `)
      .eq('id', req.params.id)
      .maybeSingle();

    if (error) throw error;
    if (!data || !isDodMinistry(data.ministries)) {
      return errorResponse(res, 'Proker tidak ditemukan pada Directorate of Development', [], 404);
    }
    return successResponse(res, 'Detail proker berhasil diambil', data);
  } catch (err) {
    return next(err);
  }
};

export const createProgram = async (req, res, next) => {
  try {
    const dod = await resolveDodIds(supabaseAdmin);
    if (!dod.ministryIds.includes(req.body.ministry_id)) {
      return errorResponse(
        res,
        'Proker hanya dapat ditambahkan pada kementerian di bawah Directorate of Development',
        [],
        403
      );
    }

    const selectedMin = dod.ministries.find((m) => m.id === req.body.ministry_id);
    const payload = {
      ...req.body,
      directorate_id: selectedMin?.directorate_id || dod.directorate?.id || req.body.directorate_id,
      created_by: req.user?.id || null,
    };

    const { data, error } = await supabaseAdmin
      .from('programs')
      .insert(payload)
      .select('*')
      .single();
    if (error) throw error;
    return successResponse(res, 'Proker berhasil ditambahkan', data, 201);
  } catch (err) {
    return next(err);
  }
};

export const updateProgram = async (req, res, next) => {
  try {
    const dod = await resolveDodIds(supabaseAdmin);
    const { data: existing } = await supabaseAdmin
      .from('programs')
      .select('id, ministry_id')
      .eq('id', req.params.id)
      .maybeSingle();
    if (!existing || !dod.ministryIds.includes(existing.ministry_id)) {
      return errorResponse(res, 'Proker tidak ditemukan pada Directorate of Development', [], 404);
    }

    const { data, error } = await supabaseAdmin
      .from('programs')
      .update(req.body)
      .eq('id', req.params.id)
      .select('*')
      .single();
    if (error) throw error;
    return successResponse(res, 'Proker berhasil diperbarui', data);
  } catch (err) {
    return next(err);
  }
};

export const deleteProgram = async (req, res, next) => {
  try {
    const dod = await resolveDodIds(supabaseAdmin);
    const { data: existing } = await supabaseAdmin
      .from('programs')
      .select('id, ministry_id')
      .eq('id', req.params.id)
      .maybeSingle();
    if (!existing || !dod.ministryIds.includes(existing.ministry_id)) {
      return errorResponse(res, 'Proker tidak ditemukan pada Directorate of Development', [], 404);
    }

    const { error } = await supabaseAdmin.from('programs').delete().eq('id', req.params.id);
    if (error) throw error;
    return successResponse(res, 'Proker berhasil dihapus', {});
  } catch (err) {
    return next(err);
  }
};

export const addCommitteeMember = async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('program_committee_members')
      .insert({ ...req.body, program_id: req.params.id })
      .select('*')
      .single();
    if (error) throw error;
    return successResponse(res, 'Penanggung jawab OC berhasil ditambahkan', data, 201);
  } catch (err) {
    return next(err);
  }
};

export const deleteCommitteeMember = async (req, res, next) => {
  try {
    const { error } = await supabaseAdmin
      .from('program_committee_members')
      .delete()
      .eq('id', req.params.memberId)
      .eq('program_id', req.params.id);
    if (error) throw error;
    return successResponse(res, 'Penanggung jawab OC berhasil dihapus', {});
  } catch (err) {
    return next(err);
  }
};

export const addIndicator = async (req, res, next) => {
  try {
    const { data, error } = await supabaseAdmin
      .from('program_indicators')
      .insert({ ...req.body, program_id: req.params.id })
      .select('*')
      .single();
    if (error) throw error;
    return successResponse(res, 'Indikator proker berhasil ditambahkan', data, 201);
  } catch (err) {
    return next(err);
  }
};

export const deleteIndicator = async (req, res, next) => {
  try {
    const { error } = await supabaseAdmin
      .from('program_indicators')
      .delete()
      .eq('id', req.params.indicatorId)
      .eq('program_id', req.params.id);
    if (error) throw error;
    return successResponse(res, 'Indikator proker berhasil dihapus', {});
  } catch (err) {
    return next(err);
  }
};
