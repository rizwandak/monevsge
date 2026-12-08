import { supabaseAdmin } from '../config/supabase.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';
import {
  SHORT_LEGACY_CLEVEL_NAMES,
  isDodDirectorate,
  isDodMinistry,
  normalizePersonKey,
  normalizeText,
} from '../constants/dodScope.js';

export const getDirectorates = async (req, res, next) => {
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
    return next(err);
  }
};

export const getMinistries = async (req, res, next) => {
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
      .filter((m) => {
        const key = normalizeText(m.name);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

    return successResponse(res, 'Daftar ministry berhasil diambil', scoped);
  } catch (err) {
    return next(err);
  }
};

export const getMinistryById = async (req, res, next) => {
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
    return next(err);
  }
};
