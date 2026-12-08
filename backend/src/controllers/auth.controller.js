import { z } from 'zod';
import { supabaseAdmin } from '../config/supabase.js';
import { successResponse, errorResponse } from '../utils/apiResponse.js';
import {
  SHORT_LEGACY_CLEVEL_NAMES,
  isDodDirectorate,
  isDodMinistry,
  normalizePersonKey,
  normalizeText,
  resolveDodIds,
} from '../constants/dodScope.js';
import { verifyRoleToken } from '../constants/accessTokens.js';

export const loginByNameSchema = z.object({
  full_name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter'),
  token: z.string().trim().optional(),
  nim: z.string().trim().optional(),
  role: z.enum(['ADMIN', 'C_LEVEL', 'STAFF', 'KAPEL', 'WAKAPEL', 'DIRECTOR', 'KD', 'VIEWER']).optional(),
  ministry_id: z.string().uuid().optional(),
  program_id: z.string().uuid().optional(),
});

export const selectRoleSchema = z.object({
  role: z.enum(['ADMIN', 'C_LEVEL', 'STAFF', 'KAPEL', 'WAKAPEL', 'DIRECTOR', 'KD', 'VIEWER']),
  assignment_id: z.string().uuid().optional(),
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

export const loginByName = async (req, res, next) => {
  try {
    if (!supabaseAdmin) {
      return errorResponse(res, 'Konfigurasi Supabase belum tersedia di backend/.env', [], 503);
    }

    const { full_name, token, nim, role, ministry_id, program_id } = req.body;
    const submittedToken = token ?? nim ?? '';
    const dod = await resolveDodIds(supabaseAdmin);

    const targetKey = normalizePersonKey(full_name);
    const { data: allActiveProfiles, error: profErr } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .ilike('full_name', `%${full_name.trim().split(/\s+/)[0]}%`);

    if (profErr) throw profErr;

    const matchingProfiles = (allActiveProfiles || []).filter(
      (p) => normalizePersonKey(p.full_name) === targetKey
    );

    // Alur khusus Ketua Pelaksana (tanpa token)
    if (role === 'KAPEL') {
      if (!program_id) {
        return errorResponse(res, 'Pilih Program Kerja terlebih dahulu.', [], 400);
      }

      const { data: program } = await supabaseAdmin
        .from('programs')
        .select('id, name, ministry_id, directorate_id')
        .eq('id', program_id)
        .maybeSingle();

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
          .insert({ full_name: full_name.trim(), is_active: true })
          .select('*')
          .single();
        if (createErr) throw createErr;
        profile = createdProfile;
      } else if (!profile.is_active) {
        return errorResponse(res, 'Akun Anda dinonaktifkan. Hubungi Admin.', [], 403);
      }

      const { data: existingAssigns } = await supabaseAdmin
        .from('user_assignments')
        .select(ASSIGNMENT_SELECT)
        .eq('profile_id', profile.id)
        .eq('is_active', true);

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

    // Alur Director, C-Level, Staff, dan role lainnya (menggunakan token)
    let candidateIds = matchingProfiles.map((p) => p.id);
    let candidateAssigns = [];
    if (candidateIds.length > 0) {
      const { data: assignsData } = await supabaseAdmin
        .from('user_assignments')
        .select(ASSIGNMENT_SELECT)
        .in('profile_id', candidateIds)
        .eq('is_active', true);
      candidateAssigns = assignsData || [];
    }

    // Pilih profil terbaik yang memiliki assignment sesuai role & cakupan Directorate of Development
    let profile =
      matchingProfiles.find((p) =>
        candidateAssigns.some(
          (a) =>
            a.profile_id === p.id &&
            (!role || a.role === role) &&
            (!ministry_id || a.ministry_id === ministry_id)
        )
      ) ||
      matchingProfiles.find((p) => p.is_active) ||
      matchingProfiles[0] ||
      null;

    // Jika C-Level ada di ministry_members namun belum tercatat di profiles
    if (!profile && (role === 'C_LEVEL' || role === 'STAFF') && ministry_id && dod.ministryIds.includes(ministry_id)) {
      const { data: minMembers } = await supabaseAdmin
        .from('ministry_members')
        .select('id, member_name, is_c_level, ministry_id')
        .eq('ministry_id', ministry_id)
        .eq('is_active', true);

      const matchedMember = (minMembers || []).find(
        (mm) =>
          normalizePersonKey(mm.member_name) === targetKey &&
          mm.is_c_level === (role === 'C_LEVEL')
      );

      if (matchedMember) {
        const targetMinistry = dod.ministries.find((m) => m.id === ministry_id);
        const tokenCheckPre = verifyRoleToken({
          role,
          token: submittedToken,
          fullName: matchedMember.member_name,
          ministry: targetMinistry,
          fallbackNim: null,
        });
        if (!tokenCheckPre.valid) {
          return errorResponse(res, tokenCheckPre.message, [], 401);
        }

        const { data: createdProf, error: cErr } = await supabaseAdmin
          .from('profiles')
          .insert({ full_name: matchedMember.member_name, is_active: true })
          .select('*')
          .single();
        if (cErr) throw cErr;
        profile = createdProf;

        await supabaseAdmin.from('user_assignments').insert({
          profile_id: profile.id,
          role,
          directorate_id: dod.directorate?.id || null,
          ministry_id,
          is_active: true,
        });
        const { data: refreshed } = await supabaseAdmin
          .from('user_assignments')
          .select(ASSIGNMENT_SELECT)
          .eq('profile_id', profile.id)
          .eq('is_active', true);
        candidateAssigns = refreshed || [];
      }
    }

    if (!profile) {
      return errorResponse(
        res,
        `Nama "${full_name}" belum terdaftar pada Directorate of Development.`,
        [],
        404
      );
    }

    if (!profile.is_active) {
      return errorResponse(res, 'Akun Anda dinonaktifkan. Hubungi Admin.', [], 403);
    }

    let profileAssigns = candidateAssigns.filter((a) => a.profile_id === profile.id);
    const effectiveRole = role || profileAssigns[0]?.role || 'STAFF';

    // Validasi cakupan Directorate of Development
    let targetMinistry = null;
    if (effectiveRole === 'C_LEVEL' || effectiveRole === 'STAFF') {
      const targetMinId =
        ministry_id ||
        profileAssigns.find((a) => a.role === effectiveRole && dod.ministryIds.includes(a.ministry_id))
          ?.ministry_id;
      targetMinistry = dod.ministries.find((m) => m.id === targetMinId) || null;
      if (!targetMinistry) {
        return errorResponse(
          res,
          'Akses saat ini dibatasi khusus untuk kementerian di bawah Directorate of Development.',
          [],
          403
        );
      }
    }

    if (effectiveRole === 'DIRECTOR') {
      const otherDirAssign = profileAssigns.find(
        (a) =>
          a.role === 'DIRECTOR' &&
          a.directorate_id &&
          dod.directorateIds.length > 0 &&
          !dod.directorateIds.includes(a.directorate_id)
      );
      const hasDodDirAssign = profileAssigns.some(
        (a) =>
          a.role === 'DIRECTOR' &&
          (!a.directorate_id || dod.directorateIds.includes(a.directorate_id))
      );
      if (otherDirAssign && !hasDodDirAssign) {
        return errorResponse(
          res,
          'Akses Director saat ini dikhususkan untuk Directorate of Development.',
          [],
          403
        );
      }
    }

    const tokenCheck = verifyRoleToken({
      role: effectiveRole,
      token: submittedToken,
      fullName: profile.full_name,
      ministry: targetMinistry,
      fallbackNim: profile.nim,
    });

    if (!tokenCheck.valid) {
      return errorResponse(res, tokenCheck.message, [], 401);
    }

    // Pastikan assignment untuk role yang dipilih terhubung ke unit Directorate of Development
    if (effectiveRole === 'DIRECTOR' && dod.directorate) {
      const dirAssign = profileAssigns.find((a) => a.role === 'DIRECTOR');
      if (dirAssign && !dirAssign.directorate_id) {
        await supabaseAdmin
          .from('user_assignments')
          .update({ directorate_id: dod.directorate.id })
          .eq('id', dirAssign.id);
        const { data: refreshed } = await supabaseAdmin
          .from('user_assignments')
          .select(ASSIGNMENT_SELECT)
          .eq('profile_id', profile.id)
          .eq('is_active', true);
        profileAssigns = refreshed || [];
      }
    }

    const scopedAssigns = deduplicateAssignments(profileAssigns).filter((a) => {
      if (a.ministry_id && !dod.ministryIds.includes(a.ministry_id)) return false;
      if (
        a.directorate_id &&
        dod.directorateIds.length > 0 &&
        !dod.directorateIds.includes(a.directorate_id)
      ) {
        return false;
      }
      return true;
    });

    return successResponse(res, 'Login berhasil', {
      registered: true,
      profile,
      assignments: scopedAssigns.length > 0 ? scopedAssigns : deduplicateAssignments(profileAssigns),
    });
  } catch (err) {
    return next(err);
  }
};

export const getLoginOptions = async (req, res, next) => {
  try {
    if (!supabaseAdmin) {
      return errorResponse(res, 'Konfigurasi Supabase belum tersedia', [], 503);
    }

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

    const profileMap = new Map((profRes.data || []).map((p) => [p.id, p]));
    const minMap = new Map(dod.ministries.map((m) => [m.id, m]));

    const rawMembers = [];

    for (const m of assignRes.data || []) {
      const prof = profileMap.get(m.profile_id);
      if (!prof?.full_name) continue;

      if (m.role === 'DIRECTOR') {
        if (m.directorate_id && !dod.directorateIds.includes(m.directorate_id)) continue;
        rawMembers.push({
          assignment_id: m.id,
          role: 'DIRECTOR',
          full_name: prof.full_name.trim(),
          directorate_id: m.directorate_id || dod.directorate?.id || null,
          directorate_name: dod.directorate?.name || m.directorates?.name || 'Directorate of Development',
          ministry_id: null,
          ministry_name: null,
          hasExplicitDodDir: Boolean(m.directorate_id && dod.directorateIds.includes(m.directorate_id)),
        });
      } else if (m.role === 'C_LEVEL' || m.role === 'STAFF') {
        if (!m.ministry_id || !dod.ministryIds.includes(m.ministry_id)) continue;
        const normName = normalizeText(prof.full_name);
        if (m.role === 'C_LEVEL' && SHORT_LEGACY_CLEVEL_NAMES.has(normName)) continue;
        const minObj = minMap.get(m.ministry_id);
        rawMembers.push({
          assignment_id: m.id,
          role: m.role,
          full_name: prof.full_name.trim(),
          directorate_id: dod.directorate?.id || null,
          directorate_name: dod.directorate?.name || 'Directorate of Development',
          ministry_id: m.ministry_id,
          ministry_name: minObj?.name || m.ministries?.name || null,
        });
      }
    }

    // Gabungkan data ministry_members untuk memastikan C-Level/Staff DoD tidak ada yang terlewat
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
        directorate_name: dod.directorate?.name || 'Directorate of Development',
        ministry_id: mm.ministry_id,
        ministry_name: minObj?.name || null,
      });
    }

    // Jika ada Director yang eksplisit ditugaskan ke DIR-DEV, saring keluar Director tanpa directorate_id
    // kecuali Rizwanda Keysha Cahya Putra (Director of Development)
    const explicitDodDirectors = rawMembers.filter((m) => m.role === 'DIRECTOR' && m.hasExplicitDodDir);
    const filteredRawMembers = rawMembers.filter((m) => {
      if (m.role !== 'DIRECTOR') return true;
      if (explicitDodDirectors.length > 0) return m.hasExplicitDodDir;
      const key = normalizePersonKey(m.full_name);
      const hasRizwanda = rawMembers.some(
        (x) => x.role === 'DIRECTOR' && normalizePersonKey(x.full_name).includes('rizwanda')
      );
      return hasRizwanda ? key.includes('rizwanda') : true;
    });

    const seenMembers = new Set();
    const members = filteredRawMembers
      .filter((m) => {
        const key = `${m.role}:${m.ministry_id || ''}:${normalizePersonKey(m.full_name)}`;
        if (seenMembers.has(key)) return false;
        seenMembers.add(key);
        return true;
      })
      .map(({ hasExplicitDodDir, ...rest }) => rest)
      .sort((a, b) => (a.full_name || '').localeCompare(b.full_name || ''));

    // Deduplikasi ministries, programs, dan committee_members
    const seenMin = new Set();
    const ministries = dod.ministries
      .filter((m) => isDodMinistry(m))
      .filter((m) => {
        const key = normalizeText(m.name);
        if (seenMin.has(key)) return false;
        seenMin.add(key);
        return true;
      });

    const seenProg = new Set();
    const programs = (progRes.data || []).filter((p) => {
      const key = `${p.ministry_id}:${normalizeText(p.name)}`;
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

    const directorates = dod.directorate ? [dod.directorate] : [];

    return successResponse(res, 'Opsi login berhasil diambil', {
      members,
      directorates,
      ministries,
      programs,
      committee_members,
    });
  } catch (err) {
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
