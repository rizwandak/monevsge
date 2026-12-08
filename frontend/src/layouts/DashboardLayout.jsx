import { useEffect, useRef, useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { LogOut, RefreshCw, Menu, X, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

const ROLE_LABELS = {
  ADMIN: 'Admin',
  DIRECTOR: 'Director of Development',
  C_LEVEL: 'C-Level',
  STAFF: 'Staff',
  KAPEL: 'Ketua Pelaksana',
  WAKAPEL: 'Wakil Ketua Pelaksana',
  KD: 'Penilai KD',
  VIEWER: 'Viewer',
};

export default function DashboardLayout({ title = 'Dashboard', navItems = [] }) {
  const { profile, activeRole, assignments, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    const wasKapel = activeRole === 'KAPEL' || activeRole === 'WAKAPEL';
    await signOut();
    navigate(wasKapel ? '/loginkapel' : '/login', { replace: true });
  };
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const menuTriggerRef = useRef(null);
  const contentRef = useRef(null);

  const initials = (profile?.full_name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();

  const activeAssignment = assignments.find((a) => a.role === activeRole);
  const unitName =
    activeAssignment?.ministries?.name ||
    activeAssignment?.directorates?.name ||
    'Directorate of Development';

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        menuTriggerRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        contentRef.current,
        { opacity: 0, y: 10 },
        { opacity: 1, y: 0, duration: 0.35, ease: 'power2.out' }
      );
    }, contentRef);
    return () => ctx.revert();
  }, [location.pathname]);

  const renderNavList = (isCompact = false) => (
    <nav aria-label="Navigasi utama" className="px-3 space-y-1">
      {navItems.map((item, idx) => {
        const isActive =
          location.pathname === item.to ||
          (item.to !== '/director/dashboard' &&
            item.to !== '/c-level/dashboard' &&
            item.to !== '/staff/dashboard' &&
            item.to !== '/oc/dashboard' &&
            item.to !== '/admin/dashboard' &&
            item.to !== '/kd/dashboard' &&
            location.pathname.startsWith(`${item.to}/`));
        const indexCode = String(idx + 1).padStart(2, '0');

        return (
          <Link
            key={item.to}
            to={item.to}
            title={isCompact ? item.label : undefined}
            aria-label={isCompact ? item.label : undefined}
            aria-current={isActive ? 'page' : undefined}
            className={`min-h-11 flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm transition relative ${
              isActive
                ? 'bg-[#0B4F3A] text-white font-semibold border-l-4 border-[#FEF3C7]'
                : 'text-[#111915] hover:bg-[#ECEFEA] font-medium'
            } ${isCompact ? 'justify-center px-2' : ''}`}
          >
            <span
              className={`tabular-nums text-xs font-bold shrink-0 ${
                isActive ? 'text-[#FEF3C7]' : 'text-[#526058]'
              }`}
            >
              {indexCode}
            </span>
            {!isCompact && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-dvh bg-[#F6F7F4] text-[#111915] flex flex-col lg:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-[10px] focus:bg-[#0B4F3A] focus:text-white focus:text-sm focus:font-semibold"
      >
        Lewati ke konten utama
      </a>

      {/* Sidebar Desktop */}
      <aside
        className={`hidden lg:flex flex-col justify-between bg-white border-r border-[#D2DBD5] shrink-0 sticky top-0 h-dvh transition-[width] duration-200 ${
          collapsed ? 'w-20' : 'w-68'
        }`}
      >
        <div className="overflow-y-auto" data-lenis-prevent>
          <div className="h-16 px-4 border-b border-[#D2DBD5] flex items-center justify-between gap-2">
            {!collapsed && (
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src="/logo/kabinet-bumi-cakrawala.png"
                  alt="Logo Kabinet Bumi Cakrawala"
                  width="34"
                  height="34"
                  fetchPriority="high"
                  className="w-8.5 h-8.5 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[#111915] leading-tight truncate">
                    MONEV 2026
                  </div>
                  <div className="text-[11px] font-medium text-[#526058] truncate">
                    Dir. of Development
                  </div>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-expanded={!collapsed}
              aria-label={collapsed ? 'Perluas panel navigasi' : 'Ringkas panel navigasi'}
              className="min-h-11 min-w-11 flex items-center justify-center rounded-[10px] text-[#43524A] hover:bg-[#ECEFEA] hover:text-[#111915] transition mx-auto lg:mx-0"
            >
              {collapsed ? (
                <PanelLeftOpen aria-hidden="true" className="w-4.5 h-4.5" />
              ) : (
                <PanelLeftClose aria-hidden="true" className="w-4.5 h-4.5" />
              )}
            </button>
          </div>

          {!collapsed && (
            <div className="px-5 pt-5 pb-2">
              <div className="text-xs font-semibold text-[#526058]">Navigasi Modul</div>
            </div>
          )}
          <div className={collapsed ? 'pt-4' : ''}>{renderNavList(collapsed)}</div>
        </div>

        <div className="p-3.5 border-t border-[#D2DBD5] space-y-3 bg-[#FAFBF9]">
          <div className={`flex items-center gap-2.5 ${collapsed ? 'justify-center' : ''}`}>
            <div
              aria-hidden="true"
              className="w-9 h-9 rounded-[10px] bg-[#FEF3C7] text-[#8A3C06] border border-[#D97706]/40 flex items-center justify-center text-xs font-bold shrink-0"
            >
              {initials}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <div className="text-xs font-bold text-[#111915] truncate">
                  {profile?.full_name || 'Pengguna'}
                </div>
                <div className="text-[11px] font-semibold text-[#0B4F3A] truncate">
                  {ROLE_LABELS[activeRole] || activeRole}
                </div>
                <div className="text-[11px] text-[#526058] truncate" title={unitName}>
                  {unitName}
                </div>
              </div>
            )}
          </div>

          {!collapsed && assignments.length > 1 && (
            <Link
              to="/select-role"
              className="min-h-10 px-3 py-2 rounded-[10px] border border-[#708077] bg-white hover:bg-[#ECEFEA] flex items-center justify-center gap-2 text-xs font-semibold text-[#111915] transition"
            >
              <RefreshCw aria-hidden="true" className="w-3.5 h-3.5" />
              Ganti Peran Akses
            </Link>
          )}

          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Keluar dari sesi"
            title={collapsed ? 'Keluar dari sesi' : undefined}
            className="w-full min-h-11 px-3 py-2.5 rounded-[10px] border border-[#DC2626]/40 bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#991B1B] text-xs font-semibold flex items-center justify-center gap-2 transition"
          >
            <LogOut aria-hidden="true" className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Keluar Sesi</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 z-40 bg-[#111915]/50 lg:hidden"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              id="mobile-nav-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Menu navigasi"
              data-lenis-prevent
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-white border-r border-[#D2DBD5] flex flex-col justify-between shadow-xl lg:hidden overflow-y-auto"
            >
              <div>
                <div className="h-16 px-4 border-b border-[#D2DBD5] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src="/logo/kabinet-bumi-cakrawala.png"
                      alt="Logo Kabinet Bumi Cakrawala"
                      width="32"
                      height="32"
                      className="w-8 h-8 object-contain shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#111915] truncate">MONEV 2026</div>
                      <div className="text-[11px] text-[#526058] truncate">Dir. of Development</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      menuTriggerRef.current?.focus();
                    }}
                    aria-label="Tutup menu navigasi"
                    className="min-h-11 min-w-11 flex items-center justify-center rounded-[10px] text-[#43524A] hover:bg-[#ECEFEA]"
                  >
                    <X aria-hidden="true" className="w-5 h-5" />
                  </button>
                </div>

                <div className="px-5 pt-4 pb-2 text-xs font-semibold text-[#526058]">
                  Navigasi Modul
                </div>
                {renderNavList(false)}
              </div>

              <div className="p-4 border-t border-[#D2DBD5] space-y-3 bg-[#FAFBF9]">
                <div className="flex items-center gap-2.5">
                  <div
                    aria-hidden="true"
                    className="w-9 h-9 rounded-[10px] bg-[#FEF3C7] text-[#8A3C06] border border-[#D97706]/40 flex items-center justify-center text-xs font-bold shrink-0"
                  >
                    {initials}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#111915] truncate">
                      {profile?.full_name}
                    </div>
                    <div className="text-[11px] font-semibold text-[#0B4F3A]">
                      {ROLE_LABELS[activeRole] || activeRole}
                    </div>
                    <div className="text-[11px] text-[#526058] truncate">{unitName}</div>
                  </div>
                </div>

                {assignments.length > 1 && (
                  <Link
                    to="/select-role"
                    className="min-h-11 px-3 py-2.5 rounded-[10px] border border-[#708077] bg-white flex items-center justify-center gap-2 text-xs font-semibold text-[#111915]"
                  >
                    <RefreshCw aria-hidden="true" className="w-3.5 h-3.5" />
                    Ganti Peran Akses
                  </Link>
                )}

                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full min-h-11 px-3 py-2.5 rounded-[10px] border border-[#DC2626]/40 bg-[#FEF2F2] text-[#991B1B] text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <LogOut aria-hidden="true" className="w-4 h-4" />
                  Keluar Sesi
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-15 sm:h-16 bg-[#F6F7F4]/90 backdrop-blur-md border-b border-[#D2DBD5] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              ref={menuTriggerRef}
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              className="lg:hidden min-h-11 px-3 rounded-[10px] border border-[#708077] bg-white text-[#111915] text-xs font-semibold inline-flex items-center gap-2 shrink-0"
            >
              <Menu aria-hidden="true" className="w-4 h-4" />
              <span>Menu</span>
            </button>
            <div className="min-w-0">
              <p className="text-sm sm:text-base font-bold text-[#111915] truncate">{title}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-block px-2.5 py-1 rounded-md bg-white border border-[#D2DBD5] text-[#43524A] text-xs font-medium">
              {unitName}
            </span>
            <span className="px-2.5 py-1 rounded-md bg-[#FEF3C7] text-[#8A3C06] text-xs font-semibold tabular-nums">
              2026
            </span>
          </div>
        </header>

        <main id="main-content" className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div ref={contentRef}>{<Outlet />}</div>
        </main>
      </div>
    </div>
  );
}
