-- Hapus data awal C-Level dengan nama pendek dari public.ministry_members
DELETE FROM public.ministry_members
WHERE is_c_level = TRUE
  AND member_name IN (
    'Abdillah', 'Faradila', 'Ibnushaleh',
    'Dzakir', 'Pimandu', 'Layla',
    'Azka', 'Dzakwan', 'Niken',
    'Syarif', 'Herjuno', 'Salmanda',
    'Sofian', 'Mahessi', 'Gangsar',
    'Alfarel', 'Cahyo', 'Adzikra',
    'Raihan', 'Faiza', 'Setra',
    'Shafa', 'Permatasari', 'Raden',
    'Ezra', 'Ahsana', 'Rosmalita',
    'Naufal', 'Fernando'
  );
