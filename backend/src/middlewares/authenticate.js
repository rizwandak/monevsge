import {
  supabase,
  supabaseAdmin,
  isSupabaseCircuitOpen,
  isSupabaseConnectivityError,
} from '../config/supabase.js';
import { isAllowedUbEmail } from '../constants/roles.js';
import { errorResponse } from '../utils/apiResponse.js';
import { enrichLocalAssignments, getLocalStore } from '../utils/localStore.js';

const authenticateFromLocalStore = (req, res, next, profileIdHeader) => {
  const store = getLocalStore();
  const profile = store.profiles.find((p) => p.id === profileIdHeader) || null;
  if (!profile) {
    req.authUser = null;
    req.user = null;
    req.assignments = [];
    return next();
  }
  if (!profile.is_active) {
    return errorResponse(res, 'Akun Anda dinonaktifkan. Hubungi Admin.', [], 403);
  }
  req.authUser = null;
  req.user = profile;
  req.assignments = enrichLocalAssignments(store, profile.id);
  req.activeRole = req.headers['x-active-role'] || null;
  return next();
};

export const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  const profileIdHeader = req.headers['x-profile-id'];

  if (!authHeader && !profileIdHeader) {
    return errorResponse(res, 'Sesi autentikasi tidak ditemukan', [], 401);
  }

  if ((!supabaseAdmin || isSupabaseCircuitOpen()) && profileIdHeader) {
    return authenticateFromLocalStore(req, res, next, profileIdHeader);
  }

  try {
    if (!supabaseAdmin) {
      return errorResponse(res, 'Konfigurasi Supabase Service Role belum tersedia di backend/.env', [], 503);
    }

    let profile = null;
    let authUser = null;

    if (authHeader && authHeader.startsWith('Bearer ') && supabase) {
      const token = authHeader.split(' ')[1];
      const { data: userData, error: authError } = await supabase.auth.getUser(token);
      if (authError && isSupabaseConnectivityError(authError) && profileIdHeader) {
        return authenticateFromLocalStore(req, res, next, profileIdHeader);
      }
      if (authError || !userData?.user) {
        return errorResponse(res, 'Token tidak valid atau sudah kedaluwarsa', [], 401);
      }
      authUser = userData.user;
      if (!isAllowedUbEmail(authUser.email)) {
        return errorResponse(res, 'Hanya akun @student.ub.ac.id yang diizinkan', [], 403);
      }

      const { data: byAuth, error: pErr } = await supabaseAdmin
        .from('profiles')
        .select('*')
        .eq('auth_user_id', authUser.id)
        .maybeSingle();
      if (pErr && isSupabaseConnectivityError(pErr) && profileIdHeader) {
        return authenticateFromLocalStore(req, res, next, profileIdHeader);
      }
      profile = byAuth;
    } else if (profileIdHeader) {
      const { data: byId, error: pErr } = await supabaseAdmin
        .from('profiles')
        .select('*')
        .eq('id', profileIdHeader)
        .maybeSingle();
      if (pErr && isSupabaseConnectivityError(pErr)) {
        return authenticateFromLocalStore(req, res, next, profileIdHeader);
      }
      // Jika user login saat mode lokal dan ID berasal dari localStore
      if (!byId) {
        const localProf = getLocalStore().profiles.find((p) => p.id === profileIdHeader);
        if (localProf) {
          return authenticateFromLocalStore(req, res, next, profileIdHeader);
        }
      }
      profile = byId;
    }

    if (!profile) {
      req.authUser = authUser;
      req.user = null;
      req.assignments = [];
      return next();
    }

    if (!profile.is_active) {
      return errorResponse(res, 'Akun Anda dinonaktifkan. Hubungi Admin.', [], 403);
    }

    const { data: assignments, error: aErr } = await supabaseAdmin
      .from('user_assignments')
      .select('id, role, directorate_id, ministry_id, is_active, directorates(id, name, code), ministries(id, name, code)')
      .eq('profile_id', profile.id)
      .eq('is_active', true);

    if (aErr && isSupabaseConnectivityError(aErr)) {
      return authenticateFromLocalStore(req, res, next, profile.id);
    }

    req.authUser = authUser;
    req.user = profile;
    req.assignments = assignments || [];
    req.activeRole = req.headers['x-active-role'] || null;

    return next();
  } catch (err) {
    if (isSupabaseConnectivityError(err) && profileIdHeader) {
      return authenticateFromLocalStore(req, res, next, profileIdHeader);
    }
    return next(err);
  }
};
