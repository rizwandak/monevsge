# DESIGN.md: Sistem Evaluasi Tahunan Directorate of Development (MONEV 2026)

## Identity & Purpose
- **Product**: Sistem Evaluasi Tahunan BEM FILKOM UB 2026 (Kabinet Bumi Cakrawala), difokuskan khusus untuk **Directorate of Development** (Human Capital, Talent Growth, dan Creative Enterprise).
- **Audience**: Board of Director (Director of Development), C-Level Kementerian, Staff Kementerian, Ketua Pelaksana (OC), dan Tim Penilai KPI.
- **Personality**: Editorial kelembagaan yang rapi, jujur, fokus pada keterbacaan data evaluasi, tanpa dekorasi kaca berlebihan atau klaim kosong.
- **Design Read**: Reading this as an institutional evaluation and ledger web app for BEM FILKOM UB Directorate of Development members, in a crisp editorial-ledger visual language, dial `ENERGY 2 / RHYTHM 2 / MOTION 2`.
- **Dial**: `ENERGY 2 / RHYTHM 2 / MOTION 2`

## Color System (2 Core + 1 Accent + Neutrals)
Alasan pemilihan palet (R-29, R-31): Mengangkat identitas hijau hutan dan aksen tanah/emas Kabinet Bumi Cakrawala di atas bidang kertas hangat agar tabel evaluasi panjang nyaman dibaca dan memenuhi kontras WCAG AA.

- **Canvas & Surfaces (Neutrals)**:
  - `--bg-canvas`: `#F6F7F4` (Alabaster hangat untuk mengurangi silau saat membaca tabel dan formulir panjang).
  - `--bg-surface`: `#FFFFFF` (Bidang kerja utama untuk panel formulir, tabel, dan kartu aktif).
  - `--bg-subtle`: `#ECEFEA` (Pemisah grup kementerian dan header tabel).
  - `--border-subtle`: `#D2DBD5` (Garis pembatas struktural antar baris/seksi).
  - `--border-control`: `#708077` (Batas input/tombol; kontras 4.16:1 terhadap `#FFFFFF`, melampaui syarat non-text contrast 3:1).
- **Typography Ink**:
  - `--ink-primary`: `#111915` (Kontras 16.64:1 di atas `#F6F7F4`).
  - `--ink-secondary`: `#43524A` (Kontras 8.25:1 di atas `#FFFFFF`).
  - `--ink-muted`: `#526058` (Kontras >= 6.0:1 di atas `#FFFFFF` dan `#F6F7F4`).
- **Core Brand (Cakrawala Forest)**:
  - `--brand-primary`: `#0B4F3A` (Kontras 9.57:1 dengan teks putih `#FFFFFF`; dipakai pada CTA utama dan penanda navigasi aktif).
  - `--brand-hover`: `#073829` (Status hover/active tombol utama).
  - `--brand-tint`: `#E3EFEA` (Latar lembut untuk penanda item terpilih dengan teks `#073829`).
- **Deliberate Accent (Bumi Ochre)**:
  - `--accent-ochre`: `#8A3C06` di atas `#FEF3C7` (Kontras 6.91:1; dipakai hanya pada satu titik fokus penting per layar seperti penanda peringkat teratas atau indeks seksi aktif, bukan disebar ke seluruh elemen).
- **Semantic Feedback**:
  - Error: `#991B1B` di atas `#FEF2F2` dengan garis `#DC2626` (Kontras 7.60:1, selalu disertai pesan teks eksplisit).
  - Success: `#065F46` di atas `#ECFDF5` dengan garis `#059669` (Selalu disertai teks konfirmasi).

## Typography (R-06, R-31)
- **Typeface**: `Plus Jakarta Sans` untuk judul dan teks antarmuka. Alasan: dirancang dengan proporsi x-height tinggi yang bersih untuk pembacaan bahasa Indonesia pada tabel administrasi dan formulir reflektif.
- **Tabular Numbers**: `font-variant-numeric: tabular-nums` wajib pada kolom skor KPI, nomor urut, persentase progres, dan kode token agar angka sejajar vertikal.
- **Fluid Scale**: Judul halaman menggunakan `clamp(1.35rem, 1.1rem + 1vw, 1.85rem)` agar proporsional dari layar ponsel 360px hingga desktop lebar tanpa terpotong pada zoom 200%.

## Geometry, Borders, & Elevation (R-10, R-11, R-12, R-31)
- **Radius Hierarchy**:
  - Panel utama & dialog: `16px` (`rounded-2xl`) untuk membingkai grup konten.
  - Kontrol interaktif (tombol, input, select, tab): `10px` (`rounded-[10px]`) agar tegas dibedakan dari badge/tag.
  - Tag status & kode: `6px` (`rounded-md`), bukan kapsul penuh pada semua elemen.
- **Glassmorphism Dose Cap (R-10)**: Maksimal 1 elemen per layar (hanya topbar mobile saat menempel di atas konten scroll). Sidebar, kartu, tabel, dan form menggunakan permukaan solid.
- **Shadow Purpose (R-12)**: Permukaan statis menggunakan border `1px` tanpa bayangan mengambang. Bayangan hanya dipakai pada lapisan overlay seperti menu dropdown, modal detail jawaban, dan panel navigasi mobile.

## Identity Motif & Layout Rhythm (Part 3, R-05)
- **Motif**: *Editorial Ledger Index* berupa penomoran indeks tabular (`01`, `02`, `03`) dan garis aksen struktural tipis pada header seksi kementerian (Human Capital, Talent Growth, Creative Enterprise).
- **Layout Principle**: Setiap layar disusun berdasarkan keputusan utama pengguna di halaman tersebut:
  - Halaman Login: Pemilih peran di sisi kiri/atas diikuti filter bertahap (Kementerian, Nama, Token) tanpa dekorasi berlebih.
  - Dashboard Director: Langsung menonjolkan **Rekapitulasi Jawaban Evaluasi C-Level & Staff** yang dikelompokkan per kementerian lengkap dengan filter dan tombol Export (Excel/CSV), bukan deretan kartu angka kosong.

## Motion Architecture (R-19, R-39)
- **Lenis**: Smooth scrolling halaman utama yang otomatis nonaktif jika pengguna mengaktifkan `prefers-reduced-motion: reduce` dan diabaikan pada kontainer tabel/dropdown internal (`data-lenis-prevent`).
- **GSAP**: Stagger halus satu kali (`y: 12 -> 0`, `opacity: 0 -> 1`, `0.4s power3.out`) pada header halaman dan blok konten utama untuk memandu urutan baca dari atas ke bawah. Tidak ada animasi berulang tanpa henti (zero endless loops).
- **Framer Motion**: Transisi fungsional antar langkah formulir evaluasi (5 seksi), indikator tab kementerian aktif (`layoutId`), serta buka-tutup menu pilih dan panel detail jawaban (`AnimatePresence`) dengan `MotionConfig reducedMotion="user"`.
