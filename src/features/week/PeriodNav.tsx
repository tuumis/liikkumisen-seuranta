// Jakson valitsin PC:n otsikkorivillä (29.12.2026): sama paikka ja koko viikolle ja kuukaudelle, jotta nuolet
// eivät siirry näkymää tai jaksoa vaihdettaessa.

import type { ReactNode } from 'react';
import { IconChevronLeft, IconChevronRight } from '../../ui/icons';

const ARROW = 'press hit flex size-10 shrink-0 items-center justify-center rounded-xl text-slate-600 hover:bg-[var(--surface-sunk)] hover:text-slate-900';

export function PeriodNav({ caption, label, prevLabel, nextLabel, onPrev, onNext }: { caption: string; label: ReactNode; prevLabel: string; nextLabel: string; onPrev: () => void; onNext: () => void }) {
  return (
    <div className="flex shrink-0 items-center gap-1 rounded-2xl bg-[var(--surface)] p-1 shadow-sm">
      <button type="button" onClick={onPrev} className={ARROW} aria-label={prevLabel}>
        <IconChevronLeft />
      </button>
      <div className="w-44 px-1 text-center" aria-live="polite">
        <div className="text-2xs font-bold uppercase tracking-[0.14em] text-slate-500">{caption}</div>
        <div className="truncate text-sm font-bold text-slate-900">{label}</div>
      </div>
      <button type="button" onClick={onNext} className={ARROW} aria-label={nextLabel}>
        <IconChevronRight />
      </button>
    </div>
  );
}
