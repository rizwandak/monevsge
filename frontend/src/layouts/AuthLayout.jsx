import { useEffect, useRef } from 'react';
import { Outlet } from 'react-router-dom';
import gsap from 'gsap';

export default function AuthLayout() {
  const shellRef = useRef(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-auth-reveal]',
        { opacity: 0, y: 12 },
        { opacity: 1, y: 0, duration: 0.42, stagger: 0.06, ease: 'power3.out' }
      );
    }, shellRef);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={shellRef} className="min-h-dvh bg-[#F6F7F4] text-[#111915] flex flex-col">
      <header
        data-auth-reveal
        className="w-full border-b border-[#D2DBD5] bg-white px-4 sm:px-8 py-3.5"
      >
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo/kabinet-bumi-cakrawala.png"
              alt="Logo Kabinet Bumi Cakrawala"
              width="36"
              height="36"
              fetchPriority="high"
              className="w-9 h-9 object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#111915] truncate">
                MONEV 2026 · BEM FILKOM UB
              </div>
              <div className="text-xs text-[#43524A] truncate">
                Directorate of Development · Kabinet Bumi Cakrawala
              </div>
            </div>
          </div>
          <span className="hidden sm:inline-block px-2.5 py-1 rounded-md bg-[#ECEFEA] text-[#43524A] text-xs font-semibold">
            Periode Evaluasi 2026
          </span>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div data-auth-reveal className="w-full max-w-4xl">
          <Outlet />
        </div>
      </main>

      <footer className="px-4 sm:px-8 py-4 border-t border-[#D2DBD5] text-center text-xs text-[#526058]">
        Human Capital · Talent Growth · Creative Enterprise
      </footer>
    </div>
  );
}
