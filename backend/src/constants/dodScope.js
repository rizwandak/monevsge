export const DOD_DIRECTORATE_CODE = 'DIR-DEV';
export const DOD_DIRECTORATE_NAME = 'Directorate of Development';

export const DOD_MINISTRY_CODES = ['MIN-HC', 'MIN-TG', 'MIN-CE'];
export const DOD_MINISTRY_NAMES = ['Human Capital', 'Talent Growth', 'Creative Enterprise'];

export const SHORT_LEGACY_CLEVEL_NAMES = new Set([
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

export const resolveDodIds = async (supabaseAdmin) => {
  const [{ data: dirs }, { data: mins }] = await Promise.all([
    supabaseAdmin.from('directorates').select('id, code, name, is_active'),
    supabaseAdmin.from('ministries').select('id, code, name, directorate_id, is_active'),
  ]);

  const dodDirectorates = (dirs || []).filter(isDodDirectorate);
  const dodDirectorateIds = dodDirectorates.map((d) => d.id);

  const dodMinistries = (mins || []).filter(
    (m) => isDodMinistry(m) || (m.directorate_id && dodDirectorateIds.includes(m.directorate_id))
  );
  const dodMinistryIds = dodMinistries.map((m) => m.id);

  return {
    directorate: dodDirectorates[0] || null,
    directorateIds: dodDirectorateIds,
    ministries: dodMinistries,
    ministryIds: dodMinistryIds,
  };
};
