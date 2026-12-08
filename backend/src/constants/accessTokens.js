import { normalizePersonKey, normalizeText } from './dodScope.js';

export const DIRECTOR_TOKEN = 'DODHEBAT';

export const C_LEVEL_MINISTRY_TOKENS = {
  'MIN-HC': 'HCHUHA',
  'MIN-TG': 'TGOKIEL',
  'MIN-CE': 'CEOKAYA',
  'human capital': 'HCHUHA',
  'talent growth': 'TGOKIEL',
  'creative enterprise': 'CEOKAYA',
};

export const STAFF_PERSONAL_TOKENS = [
  // Human Capital (MIN-HC)
  { ministryCode: 'MIN-HC', ministryName: 'Human Capital', fullName: 'Naura Arni Paramita', token: 'HC-NAURA47' },
  { ministryCode: 'MIN-HC', ministryName: 'Human Capital', fullName: 'Viona Putri Maghfiroh', token: 'HC-VIONA82' },
  { ministryCode: 'MIN-HC', ministryName: 'Human Capital', fullName: 'Matthew Eric Myomin', token: 'HC-MATTHEW35' },
  { ministryCode: 'MIN-HC', ministryName: 'Human Capital', fullName: 'Queen Kasandra Kurniawan', token: 'HC-QUEEN69' },
  { ministryCode: 'MIN-HC', ministryName: 'Human Capital', fullName: 'Lana Nabila Zahirah', token: 'HC-LANA54' },
  { ministryCode: 'MIN-HC', ministryName: 'Human Capital', fullName: 'Habib Umar Muhtar', token: 'HC-UMAR91' },
  { ministryCode: 'MIN-HC', ministryName: 'Human Capital', fullName: 'A. Zhafir Mahfudz Ubaidillah', token: 'HC-ZHAFIR28' },
  { ministryCode: 'MIN-HC', ministryName: 'Human Capital', fullName: 'Muchisan Luffi Tarandeli', token: 'HC-LUFFI73' },
  { ministryCode: 'MIN-HC', ministryName: 'Human Capital', fullName: 'Adinda Marcelina F. Lumban Tobing', token: 'HC-ADINDA64' },

  // Talent Growth (MIN-TG)
  { ministryCode: 'MIN-TG', ministryName: 'Talent Growth', fullName: 'Briliant Ghithraf Albari', token: 'TG-BRILIANT39' },
  { ministryCode: 'MIN-TG', ministryName: 'Talent Growth', fullName: 'Aloysius Aris Budi Setiawan', token: 'TG-ALOYSIUS74' },
  { ministryCode: 'MIN-TG', ministryName: 'Talent Growth', fullName: 'Ananda', token: 'TG-ANANDA52' },
  { ministryCode: 'MIN-TG', ministryName: 'Talent Growth', fullName: 'Claudio Amadeus Modena', token: 'TG-CLAUDIO86' },
  { ministryCode: 'MIN-TG', ministryName: 'Talent Growth', fullName: 'Faiq Fajar Islamay', token: 'TG-FAIQ41' },
  { ministryCode: 'MIN-TG', ministryName: 'Talent Growth', fullName: 'Yenny Bubun', token: 'TG-YENNY68' },
  { ministryCode: 'MIN-TG', ministryName: 'Talent Growth', fullName: 'Aaisyah Aura Wijaya Kusuma', token: 'TG-AAISYAH93' },
  { ministryCode: 'MIN-TG', ministryName: 'Talent Growth', fullName: 'Ferrencya Audina Rudianissa', token: 'TG-FERRENCYA27' },
  { ministryCode: 'MIN-TG', ministryName: 'Talent Growth', fullName: 'Rofiatul Faizah', token: 'TG-ROFIATUL55' },
  { ministryCode: 'MIN-TG', ministryName: 'Talent Growth', fullName: 'Fitri Nur Annisa', token: 'TG-FITRI84' },

  // Creative Enterprise (MIN-CE)
  { ministryCode: 'MIN-CE', ministryName: 'Creative Enterprise', fullName: 'Aqila Najia Puterykitta', token: 'CE-AQILA62' },
  { ministryCode: 'MIN-CE', ministryName: 'Creative Enterprise', fullName: 'Aliyah Putri Azra', token: 'CE-ALIYAH37' },
  { ministryCode: 'MIN-CE', ministryName: 'Creative Enterprise', fullName: 'Puty Hanifa', token: 'CE-PUTY89' },
  { ministryCode: 'MIN-CE', ministryName: 'Creative Enterprise', fullName: 'Samuel Putra Halomoan Silitonga', token: 'CE-SAMUEL45' },
  { ministryCode: 'MIN-CE', ministryName: 'Creative Enterprise', fullName: 'Rafi Ageng Suryawijaya', token: 'CE-RAFI71' },
  { ministryCode: 'MIN-CE', ministryName: 'Creative Enterprise', fullName: 'Boyjes Sam Domu Situngkir', token: 'CE-BOYJES58' },
  { ministryCode: 'MIN-CE', ministryName: 'Creative Enterprise', fullName: 'Alya Ashila Zhafira', token: 'CE-ALYA94' },
  { ministryCode: 'MIN-CE', ministryName: 'Creative Enterprise', fullName: 'Michael Reynaldo Tan', token: 'CE-MICHAEL26' },
  { ministryCode: 'MIN-CE', ministryName: 'Creative Enterprise', fullName: 'Fairuz Zata Amani', token: 'CE-FAIRUZ83' },
  { ministryCode: 'MIN-CE', ministryName: 'Creative Enterprise', fullName: 'Muhammad Zaki Mahfuzi', token: 'CE-ZAKI49' },
];

const staffTokenMap = new Map(
  STAFF_PERSONAL_TOKENS.map((entry) => [normalizePersonKey(entry.fullName), entry])
);

export const getCLevelExpectedToken = (ministry) => {
  if (!ministry) return null;
  if (ministry.code && C_LEVEL_MINISTRY_TOKENS[ministry.code]) {
    return C_LEVEL_MINISTRY_TOKENS[ministry.code];
  }
  const byName = C_LEVEL_MINISTRY_TOKENS[normalizeText(ministry.name)];
  return byName || null;
};

export const getStaffExpectedTokenEntry = (fullName) => {
  return staffTokenMap.get(normalizePersonKey(fullName)) || null;
};

export const verifyRoleToken = ({ role, token, fullName, ministry, fallbackNim }) => {
  if (role === 'KAPEL' || role === 'WAKAPEL') {
    return { valid: true };
  }

  const cleanInput = String(token || '').trim().toUpperCase();
  if (!cleanInput) {
    return { valid: false, message: 'Masukkan token akses Anda terlebih dahulu.' };
  }

  if (role === 'DIRECTOR') {
    if (cleanInput === DIRECTOR_TOKEN) return { valid: true };
    return { valid: false, message: 'Token Board of Director tidak sesuai.' };
  }

  if (role === 'C_LEVEL') {
    const expected = getCLevelExpectedToken(ministry);
    if (expected && cleanInput === expected.toUpperCase()) {
      return { valid: true };
    }
    return { valid: false, message: 'Token C-Level untuk kementerian ini tidak sesuai.' };
  }

  if (role === 'STAFF') {
    const entry = getStaffExpectedTokenEntry(fullName);
    if (entry) {
      if (cleanInput === entry.token.toUpperCase()) {
        return { valid: true };
      }
      return { valid: false, message: 'Token personal Staff tidak sesuai untuk nama yang dipilih.' };
    }
    if (fallbackNim && String(token || '').trim() === String(fallbackNim).trim()) {
      return { valid: true };
    }
    return { valid: false, message: 'Token Staff tidak sesuai.' };
  }

  if (fallbackNim && String(token || '').trim() === String(fallbackNim).trim()) {
    return { valid: true };
  }
  return { valid: false, message: 'Token akses tidak valid.' };
};
