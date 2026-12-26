// Koti/vieras-valinta (18.11.2026): valinnainen tieto pelille ja turnauksen otteluohjelman riville.
// Näkyy halutessa ennakko- ja tuloskuvassa.

import { HOME_AWAY_LABEL } from '../../domain/football';
import type { HomeAway } from '../../domain/types';
import { ToggleChip } from '../../ui/controls';

/** Koti / Vieras -painikkeet; uudelleen painallus poistaa valinnan. */
export function HomeAwayChips({ value, onChange, label, compact }: { value: HomeAway | ''; onChange: (v: HomeAway | '') => void; label: string; /** Pieni koko otteluohjelman ja turnauksen pelin riville (26.12.2026). */ compact?: boolean }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {(['home', 'away'] as const).map((v) => (
        <ToggleChip compact={compact} key={v} on={value === v} onChange={() => onChange(value === v ? '' : v)}>
          {HOME_AWAY_LABEL[v]}
        </ToggleChip>
      ))}
    </div>
  );
}
