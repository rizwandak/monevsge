export const DOD_DIRECTORATE_CODE = 'DIR-DEV';
export const DOD_DIRECTORATE_NAME = 'Directorate of Development';

export const DOD_MINISTRIES_ORDER = ['Human Capital', 'Talent Growth', 'Creative Enterprise'];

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

export const isDodDirectorate = (dir) => {
  if (!dir) return false;
  const code = normalizeText(dir.code);
  const name = normalizeText(dir.name);
  return code === 'dir-dev' || name === 'directorate of development';
};

export const isDodMinistry = (min) => {
  if (!min) return false;
  const code = normalizeText(min.code);
  const name = normalizeText(min.name);
  return (
    ['min-hc', 'min-tg', 'min-ce'].includes(code) ||
    ['human capital', 'talent growth', 'creative enterprise'].includes(name)
  );
};

export const isDodMinistryName = (name = '') =>
  ['human capital', 'talent growth', 'creative enterprise'].includes(normalizeText(name));

export const getMinistryOrderIndex = (name = '') => {
  const norm = normalizeText(name);
  const idx = DOD_MINISTRIES_ORDER.findIndex((m) => normalizeText(m) === norm);
  return idx === -1 ? 99 : idx;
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
    .filter((m) => {
      const key = normalizeText(m.name);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => getMinistryOrderIndex(a.name) - getMinistryOrderIndex(b.name));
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
      if (validMinistryIds && validMinistryIds.size > 0 && !validMinistryIds.has(p.ministry_id)) {
        return false;
      }
      return true;
    })
    .filter((p) => {
      const key = `${p.ministry_id || normalizeText(p.ministries?.name)}:${normalizeText(p.name)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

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
        if (validMinistryIds && validMinistryIds.size > 0 && m.ministry_id && !validMinistryIds.has(m.ministry_id)) {
          return false;
        }
      }
      if (m.role === 'DIRECTOR' && m.directorate_name) {
        const normDir = normalizeText(m.directorate_name);
        if (normDir && normDir !== 'directorate of development') return false;
      }
      return true;
    })
    .filter((m) => {
      const key = `${m.role}:${m.ministry_id || ''}:${normalizePersonKey(m.full_name)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => (a.full_name || '').localeCompare(b.full_name || ''));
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
