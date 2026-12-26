import { useState } from 'react';
import type { SkipReason } from '../../domain/types';
import { inputClass } from '../../ui/components';
import { SKIP_REASON_LABEL } from '../../ui/labels';

/**
 * Ohituksen syyn valinta; "Ilman syytä" ohittaa valinnaisen syyn. "Loma" tulee lomajaksoista, ei valita käsin.
 * Vapaa kommentti (24.11.2026, käyttäjän toive): kirjoitetaan ennen syyn valintaa ja tallentuu sen mukana.
 * `onRemove` (26.12.2026): kerran poisto kokonaan suoraan syiden alta; `removeHint` kertoo eron väliin jäämiseen.
 */
export function SkipReasons({
  onPick,
  onCancel,
  onRemove,
  removeHint = 'Poistettu kerta häviää kokonaan eikä vaikuta toteutumaan.',
}: {
  onPick: (r?: SkipReason, note?: string) => void;
  onCancel?: () => void;
  onRemove?: () => void;
  removeHint?: string;
}) {
  const [note, setNote] = useState('');
  const pick = (r?: SkipReason) => onPick(r, note.trim() || undefined);
  return (
    <div className="space-y-2">
    <input
      className={inputClass}
      value={note}
      onChange={(e) => setNote(e.target.value)}
      maxLength={200}
      placeholder="Kommentti (valinnainen), esim. kipeä kurkku"
      aria-label="Kommentti väliin jäämisestä"
    />
    <div className="flex flex-wrap gap-2">
      {(Object.keys(SKIP_REASON_LABEL) as SkipReason[]).filter((r) => r !== 'holiday').map((r) => (
        <button
          key={r}
          type="button"
          onClick={() => pick(r)}
          className="press min-h-10 rounded-full bg-[var(--surface-sunk)] px-3.5 text-sm font-semibold text-slate-800 ring-1 ring-slate-200 hover:bg-slate-100"
        >
          {SKIP_REASON_LABEL[r]}
        </button>
      ))}
      <button
        type="button"
        onClick={() => pick(undefined)}
        className="min-h-10 rounded-full bg-slate-100 px-3 text-sm font-medium text-slate-700 active:bg-slate-200"
      >
        Ilman syytä
      </button>
      {onCancel && (
        <button type="button" onClick={onCancel} className="min-h-10 px-2 text-sm text-slate-500">
          Peruuta
        </button>
      )}
    </div>
    {onRemove && (
      <div className="border-t border-[var(--line)] pt-3">
        <button
          type="button"
          onClick={onRemove}
          className="press min-h-11 w-full rounded-xl bg-[var(--surface-raised)] px-4 text-sm font-semibold text-red-700 shadow-xs ring-1 ring-red-200 hover:bg-red-50"
        >
          Poista kerta
        </button>
        <p className="mt-1.5 text-xs text-slate-500">{removeHint}</p>
      </div>
    )}
    </div>
  );
}
