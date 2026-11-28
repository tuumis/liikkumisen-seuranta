// Pelipäivän pikakirjauskortin Valmis-painike (28.11.2026).

import type { ReactNode } from 'react';
import { Button } from '../../ui/components';
import { IconCheck } from '../../ui/icons';

/** Kortin lopetus (28.11.2026): piilottaa pikakirjauksen tältä päivältä; tulokset säilyvät ja niitä voi muokata päiväkirjassa. */
export function DoneButton({ onDone, children }: { onDone: () => void; children?: ReactNode }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[var(--line)] pt-3">
      {children}
      <span className="ml-auto flex items-center gap-3">
        <span className="hidden text-xs text-slate-500 sm:inline">Piilottaa kortin tältä päivältä</span>
        <Button variant="secondary" className="shrink-0 gap-1.5 px-4" onClick={onDone} aria-label="Valmis: piilota pikakirjaus tältä päivältä">
          <IconCheck size="1rem" /> Valmis
        </Button>
      </span>
    </div>
  );
}
