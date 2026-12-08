import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, Check } from 'lucide-react';
import { dedupeOptions } from '../utils/dodScope';

export default function CustomSelect({
  id,
  value,
  onChange,
  options = [],
  placeholder = 'Pilih salah satu',
  disabled = false,
  ariaLabel,
}) {
  const generatedId = useId();
  const controlId = id || generatedId;
  const listboxId = `${controlId}-listbox`;
  const [open, setOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const containerRef = useRef(null);

  const uniqueOptions = useMemo(() => dedupeOptions(options), [options]);
  const selected = useMemo(
    () => uniqueOptions.find((o) => o.value === value) || null,
    [uniqueOptions, value]
  );

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (open) {
      const idx = uniqueOptions.findIndex((o) => o.value === value);
      setHighlightIdx(idx >= 0 ? idx : 0);
    }
  }, [open, uniqueOptions, value]);

  const handleKeyDown = (e) => {
    if (disabled) return;
    if (e.key === 'Escape') {
      if (open) {
        e.preventDefault();
        setOpen(false);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else if (uniqueOptions.length > 0) {
        setHighlightIdx((prev) => (prev + 1) % uniqueOptions.length);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else if (uniqueOptions.length > 0) {
        setHighlightIdx((prev) => (prev - 1 + uniqueOptions.length) % uniqueOptions.length);
      }
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      if (open && highlightIdx >= 0 && uniqueOptions[highlightIdx]) {
        e.preventDefault();
        onChange(uniqueOptions[highlightIdx].value);
        setOpen(false);
      } else if (!open) {
        e.preventDefault();
        setOpen(true);
      }
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        id={controlId}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`w-full min-h-11 px-3.5 py-2.5 rounded-[10px] border text-sm text-left flex items-center justify-between gap-2 transition ${
          disabled
            ? 'bg-[#ECEFEA] border-[#B8C4BC] text-[#526058] opacity-75'
            : open
              ? 'bg-white border-[#0B4F3A] ring-2 ring-[#0B4F3A]/20 text-[#111915]'
              : 'bg-white hover:border-[#0B4F3A] border-[#708077] text-[#111915]'
        }`}
      >
        <span className={`truncate ${selected ? 'font-medium text-[#111915]' : 'text-[#526058]'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`w-4 h-4 text-[#43524A] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listboxId}
            role="listbox"
            data-lenis-prevent
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14, ease: 'easeOut' }}
            className="absolute left-0 right-0 mt-1.5 z-50 bg-white border border-[#708077] rounded-[10px] p-1.5 max-h-60 overflow-y-auto space-y-1 shadow-lg"
          >
            {uniqueOptions.length === 0 ? (
              <li className="px-3 py-2.5 text-xs text-[#526058] text-center">
                Belum ada pilihan tersedia
              </li>
            ) : (
              uniqueOptions.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlightIdx;
                return (
                  <li key={String(opt.value)} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onMouseEnter={() => setHighlightIdx(idx)}
                      onClick={() => {
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`w-full min-h-10 px-3 py-2 rounded-md text-sm text-left flex items-center justify-between gap-2 transition ${
                        isSelected
                          ? 'bg-[#0B4F3A] text-white font-semibold'
                          : isHighlighted
                            ? 'bg-[#E3EFEA] text-[#073829] font-medium'
                            : 'text-[#111915] hover:bg-[#ECEFEA]'
                      }`}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && <Check aria-hidden="true" className="w-4 h-4 shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
