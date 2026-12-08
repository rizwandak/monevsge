export const MINISTRY_LOGO_MAP = {
  'Human Capital': '/logo/ministries/human-capital.png',
  'Talent Growth': '/logo/ministries/talent-growth.png',
  'Creative Enterprise': '/logo/ministries/creative-enterprise.png',
  'Student Advocacy & Welfare': '/logo/ministries/student-advocacy.png',
  'Inter-Agency Affairs': '/logo/ministries/inter-agency.png',
  'Studies & Strategic Action': '/logo/ministries/studies-action.png',
  'Social Equity & Environment': '/logo/ministries/social-equity.png',
  'Administration & Finance': '/logo/ministries/admin-finance.png',
  'Creative Media & Information': '/logo/ministries/creative-media.png',
  'IT Solutions': '/logo/ministries/it-solutions.png',
};

export const getMinistryLogo = (ministryName) => {
  if (!ministryName) return null;
  if (MINISTRY_LOGO_MAP[ministryName]) return MINISTRY_LOGO_MAP[ministryName];
  const norm = String(ministryName).toLowerCase();
  if (norm.includes('human capital')) return '/logo/ministries/human-capital.png';
  if (norm.includes('talent growth')) return '/logo/ministries/talent-growth.png';
  if (norm.includes('creative enterprise')) return '/logo/ministries/creative-enterprise.png';
  return null;
};
