export const DOD_DIRECTORATE_CODE = 'DIR-DEV';
export const DOD_DIRECTORATE_NAME = 'Directorate of Development';
export const DOD_DIRECTOR_FULL_NAME = 'Rizwanda Keysha Cahya Putra';

export const DOD_MINISTRY_CODES = ['MIN-HC', 'MIN-TG', 'MIN-CE'];
export const DOD_MINISTRY_NAMES = ['Human Capital', 'Talent Growth', 'Creative Enterprise'];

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
  return typeof minOrText === 'object' ? minOrText?.name || null : String(minOrText || '');
};

export const isDodDirectorate = (dir) => {
  if (!dir) return false;
  const code = normalizeText(dir.code);
  const name = normalizeText(dir.name);
  return (
    ['dir-dev', 'dod', 'dev', 'development'].includes(code) ||
    name.includes('development')
  );
};

export const isDodMinistry = (min) => Boolean(getCanonicalMinistryCode(min));

import { isSupabaseCircuitOpen, isSupabaseConnectivityError } from '../config/supabase.js';

let cachedDod = null;
let cachedDodAt = 0;
const DOD_CACHE_TTL_MS = 5 * 60 * 1000;

export const resolveDodIds = async (supabaseAdmin) => {
  if (!supabaseAdmin || isSupabaseCircuitOpen()) {
    const err = new Error('SUPABASE_UNREACHABLE_FAST');
    err.code = 'SUPABASE_UNREACHABLE_FAST';
    throw err;
  }

  if (cachedDod && Date.now() - cachedDodAt < DOD_CACHE_TTL_MS) {
    return cachedDod;
  }

  const [dirRes, minRes] = await Promise.all([
    supabaseAdmin.from('directorates').select('id, code, name, is_active'),
    supabaseAdmin.from('ministries').select('id, code, name, directorate_id, is_active'),
  ]);

  if (dirRes.error && isSupabaseConnectivityError(dirRes.error)) throw dirRes.error;
  if (minRes.error && isSupabaseConnectivityError(minRes.error)) throw minRes.error;
  if (dirRes.error) throw dirRes.error;
  if (minRes.error) throw minRes.error;

  const dirs = dirRes.data || [];
  const mins = minRes.data || [];

  const dodDirectorates = (dirs || []).filter(isDodDirectorate);
  const dodDirectorateIds = dodDirectorates.map((d) => d.id);

  const dodMinistries = (mins || []).filter(
    (m) => isDodMinistry(m) || (m.directorate_id && dodDirectorateIds.includes(m.directorate_id))
  );
  const dodMinistryIds = dodMinistries.map((m) => m.id);

  // Jika directorate tidak terdeteksi lewat nama/kode tetapi ministry DoD punya directorate_id, ambil directorate_id-nya
  if (dodDirectorateIds.length === 0 && dodMinistries.length > 0) {
    for (const m of dodMinistries) {
      if (m.directorate_id && !dodDirectorateIds.includes(m.directorate_id)) {
        dodDirectorateIds.push(m.directorate_id);
      }
    }
  }

  const matchedDir =
    dodDirectorates[0] ||
    (dirs || []).find((d) => dodDirectorateIds.includes(d.id)) ||
    null;

  const result = {
    directorate: matchedDir,
    directorateIds: dodDirectorateIds,
    ministries: dodMinistries,
    ministryIds: dodMinistryIds,
  };
  cachedDod = result;
  cachedDodAt = Date.now();
  return result;
};
