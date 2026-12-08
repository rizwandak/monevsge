export const DOD_DIRECTORATE_CODE = 'DIR-DEV';
export const DOD_DIRECTORATE_NAME = 'Directorate of Development';
export const DOD_DIRECTOR_DISPLAY_NAME = 'RIZWANDA KEYSHA CAHYA PUTRA';
export const DOD_DIRECTOR_FULL_NAME = 'Rizwanda Keysha Cahya Putra';

export const DOD_MINISTRIES_ORDER = ['Human Capital', 'Talent Growth', 'Creative Enterprise'];

export const DOD_SEED_ROSTER = {
  director: DOD_DIRECTOR_FULL_NAME,
  ministries: [
    {
      code: 'MIN-HC',
      name: 'Human Capital',
      cLevels: ['Muhammad Abdillah', 'Faradila Aurelia Lianto', 'Rafi Ibnushaleh'],
      staff: [
        'Naura Arni Paramita',
        'Viona Putri Maghfiroh',
        'Matthew Eric Myomin',
        'Queen Kasandra Kurniawan',
        'Lana Nabila Zahirah',
        'Habib Umar Muhtar',
        'A. Zhafir Mahfudz Ubaidillah',
        'Muchisan Luffi Tarandeli',
        'Adinda Marcelina F. Lumban Tobing',
      ],
      programs: ['PKKMB & SA', 'LKMM-TM', 'Duta FILKOM', 'Soft Skill Campaign'],
    },
    {
      code: 'MIN-TG',
      name: 'Talent Growth',
      cLevels: ['M Dzakir Thuha Al Ghaffar', 'Sang Pimandu Banjaran', "Layla 'Afifah Ramadhani"],
      staff: [
        'Briliant Ghithraf Albari',
        'Aloysius Aris Budi Setiawan',
        'Ananda',
        'Claudio Amadeus Modena',
        'Faiq Fajar Islamay',
        'Yenny Bubun',
        'Aaisyah Aura Wijaya Kusuma',
        'Ferrencya Audina Rudianissa',
        'Rofiatul Faizah',
        'Fitri Nur Annisa',
      ],
      programs: ['Artropolis', 'HOLOGY', 'Mawapres', 'WE CUP', 'Seeker Corner'],
    },
    {
      code: 'MIN-CE',
      name: 'Creative Enterprise',
      cLevels: ['Azka Mitsalia Zamzami', 'Niken Nur Baiti', 'Muhammad Dzakwan Ikram'],
      staff: [
        'Aqila Najia Puterykitta',
        'Aliyah Putri Azra',
        'Puty Hanifa',
        'Samuel Putra Halomoan Silitonga',
        'Rafi Ageng Suryawijaya',
        'Boyjes Sam Domu Situngkir',
        'Alya Ashila Zhafira',
        'Michael Reynaldo Tan',
        'Fairuz Zata Amani',
        'Muhammad Zaki Mahfuzi',
      ],
      programs: ['FILKOMpreneur', 'SGE Market Hub', 'FILKOM Merchandise', 'Strategic Partnership'],
    },
  ],
};

const SHORT_LEGACY_CLEVEL_NAMES = new Set([
  'abdillah',
  'faradila',
  'faradilla',
  'ibnushaleh',
  'dzakir',
  'pimandu',
  'layla',
  'azka',
  'dzakwan',
  'niken',
  'syarif',
  'herjuno',
  'salmanda',
  'sofian',
  'mahessi',
  'gangsar',
  'alfarel',
  'cahyo',
  'adzikra',
  'raihan',
  'faiza',
  'setra',
  'shafa',
  'permatasari',
  'raden',
  'ezra',
  'ahsana',
  'rosmalita',
  'naufal',
  'fernando',
]);

const NAME_ALIAS_MAP = {
  'faradilla aurellia lianto': 'faradila aurelia lianto',
  'layla afifah ramadhani': "layla 'afifah ramadhani",
};

export const normalizeText = (value = '') =>
  String(value || '')
    .trim()
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, ' ')
    .toLowerCase();

export const normalizePersonKey = (value = '') => {
  const base = normalizeText(value);
  return NAME_ALIAS_MAP[base] || base;
};

export const getCanonicalMinistryCode = (minOrText) => {
  if (!minOrText) return null;
  const code =
    typeof minOrText === 'object' ? normalizeText(minOrText.code) : normalizeText(minOrText);
  const name =
    typeof minOrText === 'object' ? normalizeText(minOrText.name) : normalizeText(minOrText);

  if (code === 'min-hc' || code === 'hc' || name.includes('human capital')) return 'MIN-HC';
  if (code === 'min-tg' || code === 'tg' || name.includes('talent growth')) return 'MIN-TG';
  if (code === 'min-ce' || code === 'ce' || name.includes('creative enterprise')) return 'MIN-CE';
  return null;
};

export const getCanonicalMinistryName = (minOrText) => {
  const code = getCanonicalMinistryCode(minOrText);
  if (code === 'MIN-HC') return 'Human Capital';
  if (code === 'MIN-TG') return 'Talent Growth';
  if (code === 'MIN-CE') return 'Creative Enterprise';
  return typeof minOrText === 'object' ? minOrText?.name || '' : String(minOrText || '');
};

export const isDodDirectorate = (dir) => {
  if (!dir) return false;
  const code = normalizeText(dir.code);
  const name = normalizeText(dir.name);
  return ['dir-dev', 'dod', 'dev', 'development'].includes(code) || name.includes('development');
};

export const isDodMinistry = (min) => Boolean(getCanonicalMinistryCode(min));

export const isDodMinistryName = (name = '') => Boolean(getCanonicalMinistryCode(name));

export const getMinistryOrderIndex = (nameOrObj = '') => {
  const code = getCanonicalMinistryCode(nameOrObj);
  if (code === 'MIN-HC') return 0;
  if (code === 'MIN-TG') return 1;
  if (code === 'MIN-CE') return 2;
  return 99;
};

export const dedupeOptions = (options = []) => {
  const seenValues = new Set();
  const seenLabels = new Set();
  const result = [];

  for (const opt of options) {
    if (!opt || opt.value == null) continue;
    const valKey = String(opt.value).trim();
    const labelKey = normalizePersonKey(opt.label ?? opt.value);
    if (!valKey || seenValues.has(valKey) || seenLabels.has(labelKey)) continue;
    seenValues.add(valKey);
    seenLabels.add(labelKey);
    result.push(opt);
  }
  return result;
};

export const filterAndDedupeMinistries = (ministries = []) => {
  const seen = new Set();
  return (ministries || [])
    .filter(isDodMinistry)
    .map((m) => ({
      ...m,
      code: getCanonicalMinistryCode(m) || m.code,
      name: getCanonicalMinistryName(m) || m.name,
    }))
    .filter((m) => {
      const key = m.code || normalizeText(m.name);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => getMinistryOrderIndex(a) - getMinistryOrderIndex(b));
};

export const filterAndDedupeDirectorates = (directorates = []) => {
  const seen = new Set();
  return (directorates || [])
    .filter(isDodDirectorate)
    .filter((d) => {
      const key = normalizeText(d.name);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

export const filterAndDedupePrograms = (programs = [], validMinistryIds = null) => {
  const seen = new Set();
  return (programs || [])
    .filter((p) => {
      if (p.ministries && !isDodMinistry(p.ministries)) return false;
      if (p.ministry_name && !isDodMinistryName(p.ministry_name)) return false;
      if (validMinistryIds && validMinistryIds.size > 0 && p.ministry_id && !validMinistryIds.has(p.ministry_id)) {
        return false;
      }
      return true;
    })
    .filter((p) => {
      const minKey =
        getCanonicalMinistryCode(p.ministries || p.ministry_code || p.ministry_name) ||
        p.ministry_id ||
        '';
      const key = `${minKey}:${normalizeText(p.name)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

const CHIEF_CLEVEL_KEYS = new Set([
  'muhammad abdillah',
  'm dzakir thuha al ghaffar',
  'azka mitsalia zamzami',
]);

export const isChiefCLevel = (name = '') => CHIEF_CLEVEL_KEYS.has(normalizePersonKey(name));

export const filterAndDedupeMembers = (members = [], validMinistryIds = null) => {
  const seen = new Set();
  return (members || [])
    .filter((m) => {
      if (!m?.full_name) return false;
      if (m.role === 'C_LEVEL' && SHORT_LEGACY_CLEVEL_NAMES.has(normalizeText(m.full_name))) {
        return false;
      }
      if (m.role === 'C_LEVEL' || m.role === 'STAFF') {
        if (m.ministry_name && !isDodMinistryName(m.ministry_name)) return false;
        if (
          validMinistryIds &&
          validMinistryIds.size > 0 &&
          m.ministry_id &&
          !validMinistryIds.has(m.ministry_id)
        ) {
          return false;
        }
      }
      if (m.role === 'DIRECTOR' && m.directorate_name) {
        if (!normalizeText(m.directorate_name).includes('development')) return false;
      }
      return true;
    })
    .filter((m) => {
      const minKey =
        getCanonicalMinistryCode(m.ministry_code || m.ministry_name) || m.ministry_id || '';
      const key = `${m.role}:${minKey}:${normalizePersonKey(m.full_name)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => {
      if (a.role === 'C_LEVEL' && b.role === 'C_LEVEL') {
        const aChief = isChiefCLevel(a.full_name) ? 0 : 1;
        const bChief = isChiefCLevel(b.full_name) ? 0 : 1;
        if (aChief !== bChief) return aChief - bChief;
      }
      return (a.full_name || '').localeCompare(b.full_name || '');
    });
};

// Menggabungkan data API / Supabase dengan master roster DoD agar dropdown C-Level, Staff, dan Proker selalu terisi lengkap
export const buildHydratedDodCatalog = (apiData = {}) => {
  const apiMins = filterAndDedupeMinistries(apiData?.ministries || []);
  const minByCode = new Map(apiMins.map((m) => [getCanonicalMinistryCode(m), m]));

  const ministries = DOD_SEED_ROSTER.ministries.map((seedMin) => {
    const existing = minByCode.get(seedMin.code);
    return existing
      ? { ...existing, code: seedMin.code, name: seedMin.name }
      : { id: seedMin.code, code: seedMin.code, name: seedMin.name };
  });

  const minIdByCode = new Map(ministries.map((m) => [m.code, m.id]));
  const codeByMinId = new Map(ministries.map((m) => [m.id, m.code]));
  for (const m of apiData?.ministries || []) {
    const c = getCanonicalMinistryCode(m);
    if (c && m.id) codeByMinId.set(m.id, c);
  }

  const rawMembers = [];
  for (const m of apiData?.members || []) {
    const code =
      getCanonicalMinistryCode(m.ministry_code || m.ministry_name) ||
      codeByMinId.get(m.ministry_id) ||
      null;
    if ((m.role === 'C_LEVEL' || m.role === 'STAFF') && !code) continue;
    rawMembers.push({
      ...m,
      ministry_code: code,
      ministry_id: code ? minIdByCode.get(code) || m.ministry_id : m.ministry_id,
      ministry_name: code ? getCanonicalMinistryName(code) : m.ministry_name,
    });
  }

  for (const seedMin of DOD_SEED_ROSTER.ministries) {
    const minId = minIdByCode.get(seedMin.code);
    for (const cName of seedMin.cLevels) {
      rawMembers.push({
        role: 'C_LEVEL',
        full_name: cName,
        ministry_id: minId,
        ministry_code: seedMin.code,
        ministry_name: seedMin.name,
      });
    }
    for (const sName of seedMin.staff) {
      rawMembers.push({
        role: 'STAFF',
        full_name: sName,
        ministry_id: minId,
        ministry_code: seedMin.code,
        ministry_name: seedMin.name,
      });
    }
  }

  const members = filterAndDedupeMembers(rawMembers);

  const rawPrograms = [];
  for (const p of apiData?.programs || []) {
    const code =
      getCanonicalMinistryCode(p.ministries || p.ministry_code || p.ministry_name) ||
      codeByMinId.get(p.ministry_id) ||
      null;
    if (!code) continue;
    rawPrograms.push({
      ...p,
      ministry_code: code,
      ministry_id: minIdByCode.get(code) || p.ministry_id,
      ministry_name: getCanonicalMinistryName(code),
    });
  }

  for (const seedMin of DOD_SEED_ROSTER.ministries) {
    const minId = minIdByCode.get(seedMin.code);
    for (const pName of seedMin.programs) {
      rawPrograms.push({
        id: `${seedMin.code}:${pName}`,
        name: pName,
        ministry_id: minId,
        ministry_code: seedMin.code,
        ministry_name: seedMin.name,
      });
    }
  }

  const programs = filterAndDedupePrograms(rawPrograms).sort((a, b) => {
    const minDiff =
      getMinistryOrderIndex(a.ministry_code) - getMinistryOrderIndex(b.ministry_code);
    if (minDiff !== 0) return minDiff;
    return (a.name || '').localeCompare(b.name || '');
  });

  return {
    ministries,
    members,
    programs,
    committee_members: apiData?.committee_members || [],
  };
};

export const dedupeCandidates = (candidates = [], targetIsCLevel = false) => {
  const seen = new Set();
  return (candidates || [])
    .filter((c) => {
      if (!c?.member_name) return false;
      if (targetIsCLevel && SHORT_LEGACY_CLEVEL_NAMES.has(normalizeText(c.member_name))) {
        return false;
      }
      const key = normalizePersonKey(c.member_name);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => (a.member_name || '').localeCompare(b.member_name || ''));
};

export const dedupeHrQuestions = (questions = []) => {
  const seen = new Set();
  return (questions || [])
    .slice()
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .filter((q) => {
      const key = `${normalizeText(q.aspect_name)}:${normalizeText(q.question_text)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

export const dedupeAssignments = (assignments = []) => {
  const seen = new Set();
  return (assignments || []).filter((a) => {
    if (a.ministries && !isDodMinistry(a.ministries)) return false;
    if (a.directorates && !isDodDirectorate(a.directorates)) return false;
    const key = `${a.role}:${a.directorate_id || ''}:${a.ministry_id || ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
