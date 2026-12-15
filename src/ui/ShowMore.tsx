// "Näytä lisää" pitkille listoille (15.12.2026): päiväkirja ja tulokset näyttävät ensin uusimmat, loput pyynnöstä.

import { Button } from './components';

/** Lisää merkintöjä näkyviin (15.12.2026): sivunumeroiden sijaan, koska puhelimella vieritetään. */
export function ShowMore({ shown, total, onMore, onAll, step, unit = 'merkintää' }: { shown: number; total: number; onMore: () => void; onAll: () => void; step: number; unit?: string }) {
  const left = total - shown;
  return (
    <div className="flex flex-col items-center gap-1.5 py-1 text-center">
      <p className="text-xs text-slate-500">
        Näytetään uusimmat {shown} / {total} {unit}.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="secondary" onClick={onMore}>
          Näytä {Math.min(step, left)} lisää
        </Button>
        {left > step && (
          <Button variant="ghost" onClick={onAll}>
            Näytä kaikki
          </Button>
        )}
      </div>
    </div>
  );
}
