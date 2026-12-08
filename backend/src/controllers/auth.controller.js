import { z } from 'zod';
import {
  supabaseAdmin,
  isSupabaseCircuitOpen,
  isSupabaseConnectivityError,
} from '../config/supabase.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';
import {
  DOD_DIRECTOR_FULL_NAME,
  DOD_SEED_ROSTER,
  SHORT_LEGACY_CLEVEL_NAMES,
  getCanonicalMinistryCode,
  getCanonicalMinistryName,
  isDodDirectorate,
  isDodMinistry,
  normalizePersonKey,
  normalizeText,
  resolveDodIds,
} from '../constants/dodScope.js';
import { verifyRoleToken } from '../constants/accessTokens.js';
import {
  enrichLocalAssignments,
  getLocalStore,
  makeUuid,
  saveLocalStore,
} from '../utils/localStore.js';

export const loginByNameSchema = z.object({
  full_name: z.string().trim().optional().default(''),
  token: z.string().trim().optional(),
  nim: z.string().trim().optional(),
  role: z.enum(['ADMIN', 'C_LEVEL', 'STAFF', 'KAPEL', 'WAKAPEL', 'DIRECTOR', 'KD', 'VIEWER']).optional(),
  ministry_id: z.string().trim().optional(),
  ministry_code: z.string().trim().optional(),
  program_id: z.string().trim().optional(),
  program_name: z.string().trim().optional(),
});

export const selectRoleSchema = z.object({
  role: z.enum(['ADMIN', 'C_LEVEL', 'STAFF', 'KAPEL', 'WAKAPEL', 'DIRECTOR', 'KD', 'VIEWER']),
  assignment_id: z.string().optional(),
});

const ASSIGNMENT_SELECT =
  'id, role, directorate_id, ministry_id, is_active, directorates(id, name, code), ministries(id, name, code, directorates(id, name, code))';

const deduplicateAssignments = (assignments = []) => {
  const seen = new Set();
  return assignments.filter((a) => {
    const key = `${a.role}:${a.directorate_id || ''}:${a.ministry_id || ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

const resolveMinistryRecord = (ministriesList, ministryIdOrCode) => {
  if (!ministryIdOrCode) return null;
  const byId = ministriesList.find((m) => m.id === ministryIdOrCode);
  if (byId) return byId;
  const canonical = getCanonicalMinistryCode(ministryIdOrCode);
  if (!canonical) return null;
  return ministriesList.find((m) => getCanonicalMinistryCode(m) === canonical) || null;
};

const loginWithLocalStore = (req, res) => {
  const { token, nim, role, ministry_id, ministry_code, program_id, program_name } = req.body;
  const rawName = (req.body.full_name || '').trim();
  const effectiveFullName = role === 'DIRECTOR' && !rawName ? DOD_DIRECTOR_FULL_NAME : rawName;

  if (!effectiveFullName || effectiveFullName.length < 2) {
    return errorResponse(res, 'Nama lengkap minimal 2 karakter.', [], 400);
  }

  const store = getLocalStore();
  const dir = store.directorates[0];
  const targetKey = normalizePersonKey(effectiveFullName);

  if (role === 'KAPEL') {
    if (!program_id && !program_name) {
      return errorResponse(res, 'Pilih Program Kerja terlebih dahulu.', [], 400);
    }

    const lookupName =
      program_name ||
      (program_id && program_id.includes(':') ? program_id.split(':').slice(1).join(':') : program_id);

    const program =
      store.programs.find((p) => p.id === program_id) ||
      store.programs.find((p) => normalizeText(p.name) === normalizeText(lookupName)) ||
      null;

    if (!program) {
      return errorResponse(res, 'Program Kerja tidak ditemukan pada Directorate of Development.', [], 404);
    }

    let profile = store.profiles.find((p) => normalizePersonKey(p.full_name) === targetKey);
    if (!profile) {
      profile = {
        id: makeUuid(),
        full_name: effectiveFullName,
        email: null,
        nim: null,
        is_active: true,
      };
      store.profiles.push(profile);
    }

    const hasAssign = store.user_assignments.some(
      (a) =>
        a.profile_id === profile.id &&
        (a.role === 'KAPEL' || a.role === 'WAKAPEL') &&
        a.ministry_id === program.ministry_id
    );
    if (!hasAssign) {
      store.user_assignments.push({
        id: makeUuid(),
        profile_id: profile.id,
        role: 'KAPEL',
        directorate_id: dir.id,
        ministry_id: program.ministry_id,
        is_active: true,
      });
    }

    const matchedOc = store.program_committee_members.find(
      (oc) =>
        oc.program_id === program.id &&
        (oc.profile_id === profile.id ||
          normalizePersonKey(oc.member_name) === targetKey ||
          targetKey.includes(normalizeText(oc.member_name)))
    );
    if (matchedOc) {
      matchedOc.profile_id = profile.id;
    } else {
      store.program_committee_members.push({
        id: makeUuid(),
        program_id: program.id,
        profile_id: profile.id,
        member_name: profile.full_name,
        email: null,
        role_title: 'KAPEL',
        is_confirmed: true,
        is_active: true,
      });
    }

    saveLocalStore();
    return successResponse(res, 'Login Ketua Pelaksana berhasil', {
      registered: true,
      profile,
      assignments: deduplicateAssignments(enrichLocalAssignments(store, profile.id)),
    });
  }

  const submittedToken = token ?? nim ?? '';
  const effectiveRole = role || 'STAFF';
  const targetMinistry =
    effectiveRole === 'DIRECTOR'
      ? null
      : resolveMinistryRecord(store.ministries, ministry_id || ministry_code);

  if ((effectiveRole === 'C_LEVEL' || effectiveRole === 'STAFF') && !targetMinistry) {
    return errorResponse(res, 'Pilih kementerian terlebih dahulu.', [], 400);
  }

  let profile = store.profiles.find((p) => normalizePersonKey(p.full_name) === targetKey);
  const tokenCheck = verifyRoleToken({
    role: effectiveRole,
    token: submittedToken,
    fullName: profile?.full_name || effectiveFullName,
    ministry: targetMinistry,
    fallbackNim: profile?.nim,
  });

  if (!tokenCheck.valid) {
    return errorResponse(res, tokenCheck.message, [], 401);
  }

  if (!profile) {
    profile = {
      id: makeUuid(),
      full_name: effectiveFullName,
      email: null,
      nim: null,
      is_active: true,
    };
    store.profiles.push(profile);
  }

  const hasRoleAssign = store.user_assignments.some(
    (a) =>
      a.profile_id === profile.id &&
      a.role === effectiveRole &&
      (effectiveRole === 'DIRECTOR' || a.ministry_id === targetMinistry?.id)
  );
  if (!hasRoleAssign) {
    store.user_assignments.push({
      id: makeUuid(),
      profile_id: profile.id,
      role: effectiveRole,
      directorate_id: dir.id,
      ministry_id: targetMinistry?.id || null,
      is_active: true,
    });
  }

  saveLocalStore();
  return successResponse(res, 'Login berhasil', {
    registered: true,
    profile,
    assignments: deduplicateAssignments(enrichLocalAssignments(store, profile.id)),
  });
};

const getLoginOptionsFromLocalStore = (res) => {
  const store = getLocalStore();
  const minMap = new Map(store.ministries.map((m) => [m.id, m]));
  const profMap = new Map(store.profiles.map((p) => [p.id, p]));

  const members = store.user_assignments
    .filter((a) => ['DIRECTOR', 'C_LEVEL', 'STAFF'].includes(a.role) && a.is_active)
    .map((a) => {
      const prof = profMap.get(a.profile_id);
      const min = a.ministry_id ? minMap.get(a.ministry_id) : null;
      return {
        assignment_id: a.id,
        role: a.role,
        full_name: prof?.full_name || '',
        directorate_id: store.directorates[0].id,
        directorate_name: 'Directorate of Development',
        ministry_id: min?.id || null,
        ministry_code: min?.code || null,
        ministry_name: min?.name || null,
      };
    })
    .filter((m) => Boolean(m.full_name))
    .sort((a, b) => a.full_name.localeCompare(b.full_name));

  const programs = store.programs
    .filter((p) => p.is_active)
    .map((p) => {
      const min = minMap.get(p.ministry_id);
      return {
        id: p.id,
        name: p.name,
        ministry_id: p.ministry_id,
        ministry_code: min?.code || null,
        ministry_name: min?.name || null,
      };
    });

  return successResponse(res, 'Opsi login berhasil diambil', {
    members,
    directorates: store.directorates,
    ministries: store.ministries,
    programs,
    committee_members: store.program_committee_members.filter((c) => c.is_active),
  });
};

export const loginByName = async (req, res, next) => {
  const { token, nim, role, ministry_id, ministry_code } = req.body;
  const rawName = (req.body.full_name || '').trim();
  const effectiveFullName = role === 'DIRECTOR' && !rawName ? DOD_DIRECTOR_FULL_NAME : rawName;
  const submittedToken = token ?? nim ?? '';

  // Verifikasi token di memori terlebih dahulu (0ms) sebelum memanggil database
  if (role === 'DIRECTOR') {
    const check = verifyRoleToken({ role: 'DIRECTOR', token: submittedToken, fullName: effectiveFullName });
    if (!check.valid) return errorResponse(res, check.message, [], 401);
  } else if (role === 'C_LEVEL' && (ministry_code || ministry_id)) {
    const knownCode = getCanonicalMinistryCode(ministry_code || ministry_id);
    if (knownCode) {
      const check = verifyRoleToken({
        role: 'C_LEVEL',
        token: submittedToken,
        fullName: effectiveFullName,
        ministry: { code: knownCode },
      });
      if (!check.valid) return errorResponse(res, check.message, [], 401);
    }
  } else if (role === 'STAFF' && effectiveFullName) {
    const check = verifyRoleToken({ role: 'STAFF', token: submittedToken, fullName: effectiveFullName });
    if (!check.valid) return errorResponse(res, check.message, [], 401);
  }

  if (!supabaseAdmin || isSupabaseCircuitOpen()) {
    return loginWithLocalStore(req, res);
  }

  try {
    const { program_id, program_name } = req.body;
    if (!effectiveFullName || effectiveFullName.length < 2) {
      return errorResponse(res, 'Nama lengkap minimal 2 karakter.', [], 400);
    }

    const dod = await resolveDodIds(supabaseAdmin);
    const targetKey = normalizePersonKey(effectiveFullName);
    const firstWord = effectiveFullName.split(/\s+/)[0];

    const { data: allActiveProfiles, error: profErr } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .ilike('full_name', `%${firstWord}%`);

    if (profErr) throw profErr;

    const matchingProfiles = (allActiveProfiles || []).filter(
      (p) => normalizePersonKey(p.full_name) === targetKey
    );

    if (role === 'KAPEL') {
      if (!program_id && !program_name) {
        return errorResponse(res, 'Pilih Program Kerja terlebih dahulu.', [], 400);
      }

      let program = null;
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        program_id || ''
      );

      if (isUuid) {
        const { data: byId, error: pErr } = await supabaseAdmin
          .from('programs')
          .select('id, name, ministry_id, directorate_id')
          .eq('id', program_id)
          .maybeSingle();
        if (pErr) throw pErr;
        program = byId;
      }

      if (!program && (program_name || program_id)) {
        const lookupName =
          program_name || String(program_id).split(':').slice(1).join(':') || program_id;
        const { data: dodProgs, error: dpErr } = await supabaseAdmin
          .from('programs')
          .select('id, name, ministry_id, directorate_id')
          .in('ministry_id', dod.ministryIds);
        if (dpErr) throw dpErr;
        program =
          (dodProgs || []).find((p) => normalizeText(p.name) === normalizeText(lookupName)) || null;
      }

      if (!program || !dod.ministryIds.includes(program.ministry_id)) {
        return errorResponse(
          res,
          'Program Kerja tidak ditemukan pada Directorate of Development.',
          [],
          404
        );
      }

      let profile = matchingProfiles.find((p) => p.is_active) || matchingProfiles[0] || null;
      if (!profile) {
        const { data: createdProfile, error: createErr } = await supabaseAdmin
          .from('profiles')
          .insert({ full_name: effectiveFullName, is_active: true })
          .select('*')
          .single();
        if (createErr) throw createErr;
        profile = createdProfile;
      }

      const { data: existingAssigns, error: eaErr } = await supabaseAdmin
        .from('user_assignments')
        .select(ASSIGNMENT_SELECT)
        .eq('profile_id', profile.id)
        .eq('is_active', true);
      if (eaErr) throw eaErr;

      const hasKapelAssign = (existingAssigns || []).some(
        (a) => (a.role === 'KAPEL' || a.role === 'WAKAPEL') && a.ministry_id === program.ministry_id
      );

      if (!hasKapelAssign) {
        await supabaseAdmin.from('user_assignments').insert({
          profile_id: profile.id,
          role: 'KAPEL',
          directorate_id: program.directorate_id,
          ministry_id: program.ministry_id,
          is_active: true,
        });
      }

      const { data: existingOc } = await supabaseAdmin
        .from('program_committee_members')
        .select('id, profile_id, member_name')
        .eq('program_id', program.id)
        .eq('is_active', true);

      const matchedOc = (existingOc || []).find(
        (oc) =>
          oc.profile_id === profile.id ||
          normalizePersonKey(oc.member_name) === targetKey ||
          targetKey.includes(normalizeText(oc.member_name))
      );

      if (matchedOc && !matchedOc.profile_id) {
        await supabaseAdmin
          .from('program_committee_members')
          .update({ profile_id: profile.id })
          .eq('id', matchedOc.id);
      } else if (!matchedOc) {
        await supabaseAdmin.from('program_committee_members').insert({
          program_id: program.id,
          profile_id: profile.id,
          member_name: profile.full_name,
          role_title: 'KAPEL',
          is_confirmed: true,
          is_active: true,
        });
      }

      const { data: finalAssigns } = await supabaseAdmin
        .from('user_assignments')
        .select(ASSIGNMENT_SELECT)
        .eq('profile_id', profile.id)
        .eq('is_active', true);

      return successResponse(res, 'Login Ketua Pelaksana berhasil', {
        registered: true,
        profile,
        assignments: deduplicateAssignments(finalAssigns || []),
      });
    }

    if (role === 'DIRECTOR') {
      let profile = matchingProfiles.find((p) => p.is_active) || matchingProfiles[0] || null;
      if (!profile) {
        const { data: createdProf, error: cErr } = await supabaseAdmin
          .from('profiles')
          .insert({ full_name: DOD_DIRECTOR_FULL_NAME, is_active: true })
          .select('*')
          .single();
        if (cErr) throw cErr;
        profile = createdProf;
      }

      const { data: profileAssigns, error: paErr } = await supabaseAdmin
        .from('user_assignments')
        .select(ASSIGNMENT_SELECT)
        .eq('profile_id', profile.id)
        .eq('is_active', true);
      if (paErr) throw paErr;

      const hasDirAssign = (profileAssigns || []).some((a) => a.role === 'DIRECTOR');
      if (!hasDirAssign) {
        await supabaseAdmin.from('user_assignments').insert({
          profile_id: profile.id,
          role: 'DIRECTOR',
          directorate_id: dod.directorate?.id || null,
          is_active: true,
        });
      } else if (dod.directorate) {
        const dirAssign = (profileAssigns || []).find((a) => a.role === 'DIRECTOR');
        if (dirAssign && dirAssign.directorate_id !== dod.directorate.id) {
          await supabaseAdmin
            .from('user_assignments')
            .update({ directorate_id: dod.directorate.id })
            .eq('id', dirAssign.id);
        }
      }

      const { data: refreshed } = await supabaseAdmin
        .from('user_assignments')
        .select(ASSIGNMENT_SELECT)
        .eq('profile_id', profile.id)
        .eq('is_active', true);

      return successResponse(res, 'Login Director of Development berhasil', {
        registered: true,
        profile,
        assignments: deduplicateAssignments(refreshed || []),
      });
    }

    const resolvedInputMinistry = resolveMinistryRecord(dod.ministries, ministry_id || ministry_code);
    const resolvedMinistryId = resolvedInputMinistry?.id || null;

    let candidateIds = matchingProfiles.map((p) => p.id);
    let candidateAssigns = [];
    if (candidateIds.length > 0) {
      const { data: assignsData, error: caErr } = await supabaseAdmin
        .from('user_assignments')
        .select(ASSIGNMENT_SELECT)
        .in('profile_id', candidateIds)
        .eq('is_active', true);
      if (caErr) throw caErr;
      candidateAssigns = assignsData || [];
    }

    let profile =
      matchingProfiles.find((p) =>
        candidateAssigns.some(
          (a) =>
            a.profile_id === p.id &&
            (!role || a.role === role) &&
            (!resolvedMinistryId || a.ministry_id === resolvedMinistryId)
        )
      ) ||
      matchingProfiles.find((p) => p.is_active) ||
      matchingProfiles[0] ||
      null;

    const effectiveRole = role || candidateAssigns[0]?.role || 'STAFF';
    const targetMinistry =
      resolvedInputMinistry ||
      dod.ministries.find((m) =>
        candidateAssigns.some((a) => a.role === effectiveRole && a.ministry_id === m.id)
      ) ||
      null;

    if (!targetMinistry) {
      return errorResponse(res, 'Pilih kementerian terlebih dahulu.', [], 400);
    }

    const tokenCheck = verifyRoleToken({
      role: effectiveRole,
      token: submittedToken,
      fullName: profile?.full_name || effectiveFullName,
      ministry: targetMinistry,
      fallbackNim: profile?.nim,
    });
    if (!tokenCheck.valid) {
      return errorResponse(res, tokenCheck.message, [], 401);
    }

    if (!profile) {
      const { data: createdProf, error: cErr } = await supabaseAdmin
        .from('profiles')
        .insert({ full_name: effectiveFullName, is_active: true })
        .select('*')
        .single();
      if (cErr) throw cErr;
      profile = createdProf;
    }

    let profileAssigns = candidateAssigns.filter((a) => a.profile_id === profile.id);
    const hasRoleAssign = profileAssigns.some(
      (a) => a.role === effectiveRole && a.ministry_id === targetMinistry.id
    );

    if (!hasRoleAssign) {
      await supabaseAdmin.from('user_assignments').insert({
        profile_id: profile.id,
        role: effectiveRole,
        directorate_id: targetMinistry.directorate_id || dod.directorate?.id || null,
        ministry_id: targetMinistry.id,
        is_active: true,
      });
      const { data: refreshed } = await supabaseAdmin
        .from('user_assignments')
        .select(ASSIGNMENT_SELECT)
        .eq('profile_id', profile.id)
        .eq('is_active', true);
      profileAssigns = refreshed || [];
    }

    return successResponse(res, 'Login berhasil', {
      registered: true,
      profile,
      assignments: deduplicateAssignments(profileAssigns),
    });
  } catch (err) {
    if (isSupabaseConnectivityError(err)) {
      return loginWithLocalStore(req, res);
    }
    return next(err);
  }
};

export const getLoginOptions = async (req, res, next) => {
  if (!supabaseAdmin || isSupabaseCircuitOpen()) {
    return getLoginOptionsFromLocalStore(res);
  }

  try {
    const dod = await resolveDodIds(supabaseAdmin);

    const [assignRes, profRes, minMembersRes, progRes, ocRes] = await Promise.all([
      supabaseAdmin
        .from('user_assignments')
        .select(
          'id, role, profile_id, directorate_id, ministry_id, directorates(id, name, code), ministries(id, name, code)'
        )
        .in('role', ['DIRECTOR', 'C_LEVEL', 'STAFF'])
        .eq('is_active', true),
      supabaseAdmin.from('profiles').select('id, full_name, is_active').eq('is_active', true),
      dod.ministryIds.length > 0
        ? supabaseAdmin
            .from('ministry_members')
            .select('id, ministry_id, member_name, is_c_level, is_active')
            .in('ministry_id', dod.ministryIds)
            .eq('is_active', true)
        : Promise.resolve({ data: [] }),
      dod.ministryIds.length > 0
        ? supabaseAdmin
            .from('programs')
            .select('id, name, ministry_id')
            .in('ministry_id', dod.ministryIds)
            .eq('is_active', true)
            .order('name')
        : Promise.resolve({ data: [] }),
      supabaseAdmin
        .from('program_committee_members')
        .select('id, program_id, member_name, role_title, is_confirmed, is_active')
        .eq('is_active', true)
        .order('member_name'),
    ]);

    if (assignRes.error) throw assignRes.error;
    if (profRes.error) throw profRes.error;

    const seenMin = new Set();
    const ministries = dod.ministries
      .filter((m) => isDodMinistry(m))
      .map((m) => ({
        ...m,
        code: getCanonicalMinistryCode(m) || m.code,
        name: getCanonicalMinistryName(m) || m.name,
      }))
      .filter((m) => {
        const key = m.code || normalizeText(m.name);
        if (seenMin.has(key)) return false;
        seenMin.add(key);
        return true;
      });

    const minMap = new Map(dod.ministries.map((m) => [m.id, m]));
    const minByCanonicalCode = new Map(
      ministries.map((m) => [getCanonicalMinistryCode(m), m])
    );

    const profileMap = new Map((profRes.data || []).map((p) => [p.id, p]));
    const rawMembers = [
      {
        assignment_id: 'dod-director',
        role: 'DIRECTOR',
        full_name: DOD_DIRECTOR_FULL_NAME,
        directorate_id: dod.directorate?.id || null,
        directorate_name: 'Directorate of Development',
        ministry_id: null,
        ministry_name: null,
      },
    ];

    for (const m of assignRes.data || []) {
      const prof = profileMap.get(m.profile_id);
      if (!prof?.full_name) continue;
      if (m.role === 'C_LEVEL' || m.role === 'STAFF') {
        if (!m.ministry_id || !dod.ministryIds.includes(m.ministry_id)) continue;
        const normName = normalizeText(prof.full_name);
        if (m.role === 'C_LEVEL' && SHORT_LEGACY_CLEVEL_NAMES.has(normName)) continue;
        const minObj = minMap.get(m.ministry_id);
        rawMembers.push({
          assignment_id: m.id,
          role: m.role,
          full_name: prof.full_name.trim(),
          directorate_id: dod.directorate?.id || null,
          directorate_name: 'Directorate of Development',
          ministry_id: m.ministry_id,
          ministry_code: getCanonicalMinistryCode(minObj),
          ministry_name: getCanonicalMinistryName(minObj),
        });
      }
    }

    for (const mm of minMembersRes.data || []) {
      if (!dod.ministryIds.includes(mm.ministry_id)) continue;
      const role = mm.is_c_level ? 'C_LEVEL' : 'STAFF';
      const normName = normalizeText(mm.member_name);
      if (role === 'C_LEVEL' && SHORT_LEGACY_CLEVEL_NAMES.has(normName)) continue;
      const minObj = minMap.get(mm.ministry_id);
      rawMembers.push({
        assignment_id: mm.id,
        role,
        full_name: mm.member_name.trim(),
        directorate_id: dod.directorate?.id || null,
        directorate_name: 'Directorate of Development',
        ministry_id: mm.ministry_id,
        ministry_code: getCanonicalMinistryCode(minObj),
        ministry_name: getCanonicalMinistryName(minObj),
      });
    }

    for (const seedMin of DOD_SEED_ROSTER.ministries) {
      const dbMin = minByCanonicalCode.get(seedMin.code);
      const minId = dbMin?.id || seedMin.code;
      for (const cName of seedMin.cLevels) {
        rawMembers.push({
          assignment_id: `seed-c-${seedMin.code}-${normalizePersonKey(cName)}`,
          role: 'C_LEVEL',
          full_name: cName,
          directorate_id: dod.directorate?.id || null,
          directorate_name: 'Directorate of Development',
          ministry_id: minId,
          ministry_code: seedMin.code,
          ministry_name: seedMin.name,
        });
      }
      for (const sName of seedMin.staff) {
        rawMembers.push({
          assignment_id: `seed-s-${seedMin.code}-${normalizePersonKey(sName)}`,
          role: 'STAFF',
          full_name: sName,
          directorate_id: dod.directorate?.id || null,
          directorate_name: 'Directorate of Development',
          ministry_id: minId,
          ministry_code: seedMin.code,
          ministry_name: seedMin.name,
        });
      }
    }

    const seenMembers = new Set();
    const members = rawMembers
      .filter((m) => {
        const minKey = m.ministry_code || m.ministry_id || '';
        const key = `${m.role}:${minKey}:${normalizePersonKey(m.full_name)}`;
        if (seenMembers.has(key)) return false;
        seenMembers.add(key);
        return true;
      })
      .sort((a, b) => (a.full_name || '').localeCompare(b.full_name || ''));

    const rawPrograms = (progRes.data || []).map((p) => {
      const minObj = minMap.get(p.ministry_id);
      return {
        ...p,
        ministry_code: getCanonicalMinistryCode(minObj),
        ministry_name: getCanonicalMinistryName(minObj),
      };
    });

    for (const seedMin of DOD_SEED_ROSTER.ministries) {
      const dbMin = minByCanonicalCode.get(seedMin.code);
      if (!dbMin) continue;
      for (const pName of seedMin.programs) {
        const exists = rawPrograms.some(
          (p) => p.ministry_id === dbMin.id && normalizeText(p.name) === normalizeText(pName)
        );
        if (!exists) {
          rawPrograms.push({
            id: `${seedMin.code}:${pName}`,
            name: pName,
            ministry_id: dbMin.id,
            ministry_code: seedMin.code,
            ministry_name: seedMin.name,
          });
        }
      }
    }

    const seenProg = new Set();
    const programs = rawPrograms.filter((p) => {
      const key = `${p.ministry_code || p.ministry_id}:${normalizeText(p.name)}`;
      if (seenProg.has(key)) return false;
      seenProg.add(key);
      return true;
    });

    const progIdSet = new Set(programs.map((p) => p.id));
    const seenOc = new Set();
    const committee_members = (ocRes.data || [])
      .filter((oc) => progIdSet.has(oc.program_id))
      .filter((oc) => {
        const key = `${oc.program_id}:${normalizePersonKey(oc.member_name)}`;
        if (seenOc.has(key)) return false;
        seenOc.add(key);
        return true;
      });

    const directorates = dod.directorate
      ? [{ ...dod.directorate, name: 'Directorate of Development', code: 'DIR-DEV' }]
      : [{ id: 'DIR-DEV', code: 'DIR-DEV', name: 'Directorate of Development' }];

    return successResponse(res, 'Opsi login berhasil diambil', {
      members,
      directorates,
      ministries,
      programs,
      committee_members,
    });
  } catch (err) {
    if (isSupabaseConnectivityError(err)) {
      return getLoginOptionsFromLocalStore(res);
    }
    return next(err);
  }
};

export const getMe = async (req, res) => {
  if (!req.user) {
    return successResponse(res, 'Akun valid namun belum terdaftar di sistem', {
      registered: false,
      email: req.authUser?.email || null,
      full_name: req.authUser?.user_metadata?.full_name || null,
      profile: null,
      assignments: [],
    });
  }

  const scoped = deduplicateAssignments(req.assignments || []).filter((a) => {
    if (a.ministries && !isDodMinistry(a.ministries)) return false;
    if (a.directorates && !isDodDirectorate(a.directorates)) return false;
    return true;
  });

  return successResponse(res, 'Data profil berhasil diambil', {
    registered: true,
    profile: req.user,
    assignments: scoped.length > 0 ? scoped : deduplicateAssignments(req.assignments || []),
  });
};

export const getAssignments = async (req, res) => {
  if (!req.user) {
    return errorResponse(res, 'Akun belum terdaftar dalam sistem', [], 403);
  }
  return successResponse(res, 'Daftar penugasan berhasil diambil', {
    assignments: deduplicateAssignments(req.assignments || []),
  });
};

export const selectRole = async (req, res) => {
  if (!req.user) {
    return errorResponse(res, 'Akun belum terdaftar dalam sistem', [], 403);
  }

  const { role, assignment_id } = req.body;
  const matched = req.assignments.find(
    (a) => a.role === role && (!assignment_id || a.id === assignment_id)
  );

  if (!matched) {
    return errorResponse(res, 'Role yang dipilih tidak terdaftar pada penugasan Anda', [], 403);
  }

  return successResponse(res, 'Role berhasil diverifikasi', {
    selected_role: matched.role,
    assignment: matched,
  });
};

export const logout = async (req, res) => {
  return successResponse(res, 'Logout berhasil', {});
};
