import {
  supabaseAdmin,
  isSupabaseCircuitOpen,
  isSupabaseConnectivityError,
} from '../config/supabase.js';
import { successResponse } from '../utils/apiResponse.js';
import { isDodMinistry, normalizeText } from '../constants/dodScope.js';
import { getLocalStore } from '../utils/localStore.js';

export const getLeaderboard = async (req, res, next) => {
  const getLocalLeaderboard = () => {
    const store = getLocalStore();
    const minMap = new Map(store.ministries.map((m) => [m.id, m]));
    const dir = store.directorates[0];
    const rows = store.kpi_results.map((r) => {
      const m = minMap.get(r.ministry_id);
      return { ...r, ministries: m ? { ...m, directorates: dir } : null };
    });
    const eligible = rows.filter((r) => r.is_eligible_for_ranking && r.final_kpi_score != null);
    const incomplete = rows.filter((r) => !r.is_eligible_for_ranking || r.final_kpi_score == null);
    return successResponse(res, 'Leaderboard KPI berhasil diambil', {
      best_ministry: eligible[0] || null,
      ranking: eligible,
      incomplete,
    });
  };

  if (!supabaseAdmin || isSupabaseCircuitOpen()) {
    return getLocalLeaderboard();
  }

  try {
    const { data, error } = await supabaseAdmin
      .from('kpi_results')
      .select('*, ministries(id, name, code, directorates(id, name, code))')
      .eq('evaluation_period_label', '2026')
      .order('final_kpi_score', { ascending: false, nullsFirst: false });

    if (error) throw error;

    const seen = new Set();
    const dodRows = (data || [])
      .filter((r) => isDodMinistry(r.ministries))
      .filter((r) => {
        const key = normalizeText(r.ministries?.name || r.ministry_id);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });

    const eligible = dodRows.filter((r) => r.is_eligible_for_ranking && r.final_kpi_score != null);
    const incomplete = dodRows.filter((r) => !r.is_eligible_for_ranking || r.final_kpi_score == null);

    return successResponse(res, 'Leaderboard KPI berhasil diambil', {
      best_ministry: eligible[0] || null,
      ranking: eligible,
      incomplete,
    });
  } catch (err) {
    if (isSupabaseConnectivityError(err)) {
      return getLocalLeaderboard();
    }
    return next(err);
  }
};
