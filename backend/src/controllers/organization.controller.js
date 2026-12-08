import {
  supabaseAdmin,
  isSupabaseCircuitOpen,
  isSupabaseConnectivityError,
} from '../config/supabase.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';
import {
  SHORT_LEGACY_CLEVEL_NAMES,
  getCanonicalMinistryCode,
  getCanonicalMinistryName,
  isDodDirectorate,
  isDodMinistry,
  normalizePersonKey,
  normalizeText,
} from '../constants/dodScope.js';
import { getLocalStore } from '../utils/localStore.js';

export const getDirectorates = async (req, res, next) => {
  if (!supabaseAdmin || isSupabaseCircuitOpen()) {
    const store = getLocalStore();
    const data = store.directorates.map((d) => ({ ...d, ministries: store.ministries }));
    return successResponse(res, 'Daftar directorate berhasil diambil', data);
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('directorates')
      .select('*, ministries(id, code, name, is_active)')
      .order('name');
    if (error) throw error;

    const scoped = (data || [])
      .filter(isDodDirectorate)
      .map((d) => ({
        ...d,
        ministries: (d.ministries || []).filter(isDodMinistry),
      }));

    return successResponse(res, 'Daftar directorate berhasil diambil', scoped);
  } catch (err) {
    if (isSupabaseConnectivityError(err)) {
      const store = getLocalStore();
      return successResponse(
        res,
        'Daftar directorate berhasil diambil',
        store.directorates.map((d) => ({ ...d, ministries: store.ministries }))
      );
    }
    return next(err);
  }
};

export const getMinistries = async (req, res, next) => {
  if (!supabaseAdmin || isSupabaseCircuitOpen()) {
    const store = getLocalStore();
    return successResponse(
      res,
      'Daftar ministry berhasil diambil',
      store.ministries.map((m) => ({ ...m, directorates: store.directorates[0] }))
    );
  }

  try {
    let query = supabaseAdmin
      .from('ministries')
      .select('*, directorates(id, code, name)')
      .order('name');

    if (req.query.directorate_id) {
      query = query.eq('directorate_id', req.query.directorate_id);
    }

    const { data, error } = await query;
    if (error) throw error;

    const seen = new Set();
    const scoped = (data || [])
      .filter(isDodMinistry)
      .map((m) => ({
        ...m,
        code: getCanonicalMinistryCode(m) || m.code,
        name: getCanonicalMinistryName(m) || m.name,
      }))
      .filter((m) => {
        const key = m.code || normalizeText(m.name);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

    return successResponse(res, 'Daftar ministry berhasil diambil', scoped);
  } catch (err) {
    if (isSupabaseConnectivityError(err)) {
      const store = getLocalStore();
      return successResponse(
        res,
        'Daftar ministry berhasil diambil',
        store.ministries.map((m) => ({ ...m, directorates: store.directorates[0] }))
      );
    }
    return next(err);
  }
};

export const getMinistryById = async (req, res, next) => {
  if (!supabaseAdmin || isSupabaseCircuitOpen()) {
    const store = getLocalStore();
    const min = store.ministries.find((m) => m.id === req.params.id);
    if (!min) return errorResponse(res, 'Ministry tidak ditemukan', [], 404);
    return successResponse(res, 'Detail ministry berhasil diambil', {
      ...min,
      directorates: store.directorates[0],
      ministry_members: store.ministry_members.filter((mm) => mm.ministry_id === min.id),
    });
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('ministries')
      .select('*, directorates(id, code, name), ministry_members(id, member_name, position_title, is_c_level, is_active)')
      .eq('id', req.params.id)
      .maybeSingle();

    if (error) throw error;
    if (!data || !isDodMinistry(data)) {
      return errorResponse(res, 'Ministry tidak ditemukan pada Directorate of Development', [], 404);
    }

    const seen = new Set();
    const members = (data.ministry_members || []).filter((mm) => {
      if (!mm.is_active) return false;
      if (mm.is_c_level && SHORT_LEGACY_CLEVEL_NAMES.has(normalizeText(mm.member_name))) return false;
      const key = `${mm.is_c_level}:${normalizePersonKey(mm.member_name)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    return successResponse(res, 'Detail ministry berhasil diambil', {
      ...data,
      ministry_members: members,
    });
  } catch (err) {
    if (isSupabaseConnectivityError(err)) {
      const store = getLocalStore();
      const min = store.ministries.find((m) => m.id === req.params.id);
      if (!min) return errorResponse(res, 'Ministry tidak ditemukan', [], 404);
      return successResponse(res, 'Detail ministry berhasil diambil', {
        ...min,
        directorates: store.directorates[0],
        ministry_members: store.ministry_members.filter((mm) => mm.ministry_id === min.id),
      });
    }
    return next(err);
  }
};
