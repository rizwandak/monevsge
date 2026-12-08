import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  DOD_DIRECTOR_FULL_NAME,
  DOD_SEED_ROSTER,
  normalizePersonKey,
  normalizeText,
} from '../constants/dodScope.js';

// Gunakan deterministic UUID agar ID stabil di seluruh restart maupun serverless instance
const deterministicUuid = (seed) => {
  const hash = crypto.createHash('sha256').update(`monev-dod-2026:${seed}`).digest('hex');
  return [
    hash.slice(0, 8),
    hash.slice(8, 12),
    `4${hash.slice(13, 16)}`,
    `a${hash.slice(17, 20)}`,
    hash.slice(20, 32),
  ].join('-');
};

const resolveStoreFilePath = () => {
  if (process.env.VERCEL) {
    return path.join(os.tmpdir(), 'monev-dod-store-2026.json');
  }
  const dir = path.resolve(process.cwd(), 'data');
  try {
    fs.mkdirSync(dir, { recursive: true });
    return path.join(dir, 'monev-dod-store-2026.json');
  } catch {
    return path.join(os.tmpdir(), 'monev-dod-store-2026.json');
  }
};

const INITIAL_OC_MAP = {
  'PKKMB & SA': [
    { name: 'Raihan', role: 'KAPEL', confirmed: true },
    { name: 'Diandra', role: 'WAKAPEL', confirmed: true },
  ],
  'LKMM-TM': [
    { name: 'Matthew', role: 'KAPEL', confirmed: true },
    { name: 'Viona', role: 'WAKAPEL', confirmed: true },
  ],
  'Duta FILKOM': [
    { name: 'Luffi', role: 'KAPEL', confirmed: true },
    { name: 'Naura', role: 'WAKAPEL', confirmed: true },
  ],
  'Soft Skill Campaign': [
    { name: 'Umar', role: 'KAPEL', confirmed: true },
    { name: 'Queen', role: 'WAKAPEL', confirmed: true },
  ],
  Artropolis: [
    { name: 'Fatih', role: 'KAPEL', confirmed: true },
    { name: 'Ayu', role: 'WAKAPEL', confirmed: true },
  ],
  HOLOGY: [
    { name: 'Dhika', role: 'KAPEL', confirmed: true },
    { name: 'Abdillah', role: 'WAKAPEL', confirmed: true },
  ],
  Mawapres: [
    { name: 'Ananda', role: 'KAPEL', confirmed: true },
    { name: 'Aloysius', role: 'WAKAPEL', confirmed: true },
  ],
  'WE CUP': [
    { name: 'Yenny', role: 'KAPEL', confirmed: true },
    { name: 'Claudio', role: 'WAKAPEL', confirmed: true },
  ],
  'Seeker Corner': [
    { name: 'Annisa', role: 'KAPEL', confirmed: true },
    { name: 'Refi', role: 'WAKAPEL', confirmed: true },
  ],
  FILKOMpreneur: [
    { name: 'Michael', role: 'KAPEL', confirmed: true },
    { name: 'Samuel', role: 'WAKAPEL', confirmed: true },
  ],
  'SGE Market Hub': [
    { name: 'Boyjes', role: 'KAPEL', confirmed: true },
    { name: 'Aliyah', role: 'WAKAPEL', confirmed: true },
  ],
  'Strategic Partnership': [
    { name: 'Zaki', role: 'KAPEL', confirmed: true },
    { name: 'Aqila', role: 'WAKAPEL', confirmed: true },
  ],
  'FILKOM Merchandise': [
    { name: 'Rafi Ageng', role: 'PIC_TAMBAHAN', confirmed: false },
    { name: 'Puty', role: 'PIC_TAMBAHAN', confirmed: false },
    { name: 'Alya Ashila', role: 'PIC_TAMBAHAN', confirmed: false },
  ],
};

const createInitialState = () => {
  const dirId = deterministicUuid('directorate:DIR-DEV');
  const directorate = {
    id: dirId,
    code: 'DIR-DEV',
    name: 'Directorate of Development',
    description: 'Human Capital, Talent Growth, dan Creative Enterprise',
    is_active: true,
  };

  const ministries = [];
  const profiles = [];
  const user_assignments = [];
  const ministry_members = [];
  const programs = [];
  const program_committee_members = [];

  // Director profile
  const directorProfileId = deterministicUuid(`profile:${normalizePersonKey(DOD_DIRECTOR_FULL_NAME)}`);
  profiles.push({
    id: directorProfileId,
    full_name: DOD_DIRECTOR_FULL_NAME,
    email: null,
    nim: '235150601111041',
    is_active: true,
  });
  user_assignments.push({
    id: deterministicUuid(`assign:DIRECTOR:${directorProfileId}`),
    profile_id: directorProfileId,
    role: 'DIRECTOR',
    directorate_id: dirId,
    ministry_id: null,
    is_active: true,
  });

  for (const m of DOD_SEED_ROSTER.ministries) {
    const minId = deterministicUuid(`ministry:${m.code}`);
    ministries.push({
      id: minId,
      code: m.code,
      name: m.name,
      directorate_id: dirId,
      is_active: true,
    });

    for (const cName of m.cLevels) {
      const pid = deterministicUuid(`profile:${normalizePersonKey(cName)}`);
      if (!profiles.some((p) => p.id === pid)) {
        profiles.push({ id: pid, full_name: cName, email: null, nim: null, is_active: true });
      }
      user_assignments.push({
        id: deterministicUuid(`assign:C_LEVEL:${minId}:${pid}`),
        profile_id: pid,
        role: 'C_LEVEL',
        directorate_id: dirId,
        ministry_id: minId,
        is_active: true,
      });
      ministry_members.push({
        id: deterministicUuid(`member:C_LEVEL:${minId}:${pid}`),
        ministry_id: minId,
        profile_id: pid,
        member_name: cName,
        position_title: 'C-Level',
        is_c_level: true,
        is_active: true,
      });
    }

    for (const sName of m.staff) {
      const pid = deterministicUuid(`profile:${normalizePersonKey(sName)}`);
      if (!profiles.some((p) => p.id === pid)) {
        profiles.push({ id: pid, full_name: sName, email: null, nim: null, is_active: true });
      }
      user_assignments.push({
        id: deterministicUuid(`assign:STAFF:${minId}:${pid}`),
        profile_id: pid,
        role: 'STAFF',
        directorate_id: dirId,
        ministry_id: minId,
        is_active: true,
      });
      ministry_members.push({
        id: deterministicUuid(`member:STAFF:${minId}:${pid}`),
        ministry_id: minId,
        profile_id: pid,
        member_name: sName,
        position_title: 'Staff',
        is_c_level: false,
        is_active: true,
      });
    }

    for (const pName of m.programs) {
      const progId = deterministicUuid(`program:${m.code}:${normalizeText(pName)}`);
      programs.push({
        id: progId,
        directorate_id: dirId,
        ministry_id: minId,
        name: pName,
        description: null,
        evaluation_period_label: '2026',
        is_active: true,
      });

      for (const oc of INITIAL_OC_MAP[pName] || []) {
        program_committee_members.push({
          id: deterministicUuid(`oc:${progId}:${oc.role}:${normalizePersonKey(oc.name)}`),
          program_id: progId,
          profile_id: null,
          member_name: oc.name,
          email: null,
          role_title: oc.role,
          is_confirmed: oc.confirmed,
          is_active: true,
        });
      }
    }
  }

  const cLevelTplId = deterministicUuid('hr_tpl:C_LEVEL');
  const staffTplId = deterministicUuid('hr_tpl:STAFF');

  const hr_templates = [
    {
      id: cLevelTplId,
      respondent_type: 'C_LEVEL',
      title: 'Evaluasi SDM Staff 2026',
      description: 'Formulir evaluasi Staff khusus responden C-Level',
      is_active: true,
      hr_questions: [
        {
          id: deterministicUuid('hr_q:C_LEVEL:1'),
          template_id: cLevelTplId,
          aspect_name: 'Kinerja & Tanggung Jawab',
          question_text: 'Bagaimana penilaian Anda terhadap kinerja, keaktifan, dan konsistensi Staff di kementerian Anda selama periode ini?',
          question_type: 'TEXT',
          is_gacor_question: false,
          sort_order: 1,
        },
        {
          id: deterministicUuid('hr_q:C_LEVEL:2'),
          template_id: cLevelTplId,
          aspect_name: 'Komunikasi & Kolaborasi',
          question_text: 'Apa catatan evaluasi serta saran pengembangan untuk anggota Staff di kementerian Anda?',
          question_type: 'TEXT',
          is_gacor_question: false,
          sort_order: 2,
        },
        {
          id: deterministicUuid('hr_q:C_LEVEL:gacor'),
          template_id: cLevelTplId,
          aspect_name: 'Apresiasi Khusus',
          question_text: 'Menurutmu, siapa Staff paling menonjol atau paling berperan selama periode kepengurusan ini? Jelaskan alasannya.',
          question_type: 'MEMBER_PICK_WITH_REASON',
          is_gacor_question: true,
          sort_order: 99,
        },
      ],
    },
    {
      id: staffTplId,
      respondent_type: 'STAFF',
      title: 'Evaluasi SDM C-Level 2026',
      description: 'Formulir evaluasi C-Level khusus responden Staff',
      is_active: true,
      hr_questions: [
        {
          id: deterministicUuid('hr_q:STAFF:1'),
          template_id: staffTplId,
          aspect_name: 'Kepemimpinan & Arahan',
          question_text: 'Bagaimana penilaian Anda terhadap kepemimpinan, kejelasan arahan, dan pendampingan dari jajaran C-Level di kementerian Anda?',
          question_type: 'TEXT',
          is_gacor_question: false,
          sort_order: 1,
        },
        {
          id: deterministicUuid('hr_q:STAFF:2'),
          template_id: staffTplId,
          aspect_name: 'Komunikasi & Kenyamanan Kerja',
          question_text: 'Apa hal yang sudah baik dan apa masukan Anda untuk jajaran C-Level di kementerian Anda?',
          question_type: 'TEXT',
          is_gacor_question: false,
          sort_order: 2,
        },
        {
          id: deterministicUuid('hr_q:STAFF:gacor'),
          template_id: staffTplId,
          aspect_name: 'Apresiasi Khusus',
          question_text: 'Di antara para C-Level di kementerian Anda, siapa yang paling menonjol dan berperan besar selama kepengurusan ini? Jelaskan alasannya.',
          question_type: 'MEMBER_PICK_WITH_REASON',
          is_gacor_question: true,
          sort_order: 99,
        },
      ],
    },
  ];

  return {
    directorates: [directorate],
    ministries,
    profiles,
    user_assignments,
    ministry_members,
    programs,
    program_committee_members,
    evaluation_submissions: [],
    evaluation_answers: [],
    evaluation_reviews: [],
    hr_templates,
    hr_submissions: [],
    hr_answers: [],
    kpi_assessments: [],
    kpi_results: [],
  };
};

let memoryState = null;

export const getLocalStore = () => {
  if (memoryState) return memoryState;
  const filePath = resolveStoreFilePath();
  try {
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      if (parsed && Array.isArray(parsed.ministries) && parsed.ministries.length > 0) {
        memoryState = parsed;
        return memoryState;
      }
    }
  } catch {
    // Gunakan initial state jika file belum ada atau rusak
  }
  memoryState = createInitialState();
  saveLocalStore();
  return memoryState;
};

export const saveLocalStore = () => {
  if (!memoryState) return;
  try {
    fs.writeFileSync(resolveStoreFilePath(), JSON.stringify(memoryState, null, 2), 'utf8');
  } catch {
    // Abaikan error write pada filesystem read-only
  }
};

export const makeUuid = () => crypto.randomUUID();

export const enrichLocalAssignments = (store, profileId) => {
  const dirMap = new Map(store.directorates.map((d) => [d.id, d]));
  const minMap = new Map(store.ministries.map((m) => [m.id, m]));

  return store.user_assignments
    .filter((a) => a.profile_id === profileId && a.is_active)
    .map((a) => {
      const dir = dirMap.get(a.directorate_id) || store.directorates[0] || null;
      const min = a.ministry_id ? minMap.get(a.ministry_id) || null : null;
      return {
        ...a,
        directorates: dir ? { id: dir.id, name: dir.name, code: dir.code } : null,
        ministries: min
          ? {
              id: min.id,
              name: min.name,
              code: min.code,
              directorates: dir ? { id: dir.id, name: dir.name, code: dir.code } : null,
            }
          : null,
      };
    });
};
