// Päivän toiminnot (pitkä painallus tai ⋯): lisää kerta, uni ja poissaolo (SPEC 12; poissaolo jaksona 24.12.2026).

import { absenceRunAt } from '../../domain/absence';
import type { DayFlag, DayFlagReason, ISODate, Profile } from '../../domain/types';
import { repo } from '../../db/repositories';
import { Button } from '../../ui/components';
import { dayLabel } from '../../ui/format';
import { Sheet } from '../../ui/Sheet';
import { useToast } from '../../ui/Toast';
import { today as todayFn } from '../../ui/today';
import { IconPlus } from '../../ui/icons';

export const FLAG_LABEL: Record<DayFlagReason, string> = {
  sick: 'Sairas',
  travel: 'Matkapäivä',
  other: 'Muu poissaolo',
  injured: 'Loukkaantunut',
};

export function DaySheet({
  date,
  flag,
  profile,
  onClose,
  onAdd,
  onAbsence,
  onSleep,
}: {
  date: ISODate | null;
  flag?: DayFlag;
  profile: Profile;
  onClose: () => void;
  /** Uusi kerta; tulevalle päivälle suunnitelma. */
  onAdd: (date: ISODate) => void;
  /** Poissaolon merkintä tai muokkaus (AbsenceSheet). */
  onAbsence: (date: ISODate) => void;
  /** Unen kirjaus tai muokkaus (15.12.2026), kun profiilissa Unen seuranta. */
  onSleep?: (date: ISODate) => void;
}) {
  const toast = useToast();
  const today = todayFn();

  /** Merkintä pois vain tältä päivältä (jakso jatkuu muina päivinä). */
  async function clear() {
    if (!date || !flag) return;
    const day = absenceRunAt([flag], date);
    const before = await repo.setAbsence(profile.id, null, day);
    onClose();
    toast(`${dayLabel(date)}: merkintä poistettu`, { label: 'Kumoa', run: () => repo.restoreDayFlags(profile.id, before) });
  }

  return (
    <Sheet open={!!date} onClose={onClose} title={date ? `${dayLabel(date)} · ${profile.name}` : ''}>
      {date && (
        <div className="space-y-2">
          <Button className="w-full" onClick={() => onAdd(date)}>
            <IconPlus size="1.1rem" /> {date > today ? 'Suunnittele kerta tälle päivälle' : 'Lisää kerta tälle päivälle'}
          </Button>
          {onSleep && date <= today && (
            <Button variant="secondary" className="w-full" onClick={() => onSleep(date)}>
              Kirjaa tai muokkaa unta
            </Button>
          )}
          <Button variant="secondary" className="w-full" onClick={() => onAbsence(date)}>
            {flag ? `Muokkaa poissaoloa (${FLAG_LABEL[flag.reason].toLowerCase()})` : 'Merkitse poissaolo'}
          </Button>
          {flag && (
            <Button variant="secondary" className="w-full" onClick={clear}>
              Poista merkintä tältä päivältä
            </Button>
          )}
          <p className="pt-1 text-xs text-slate-500">
            Poissaolo: sairaus, loukkaantuminen, matka tai muu syy, yhdeltä tai useammalta päivältä. Merkittyjä päiviä ei lasketa mukaan suositusvertailuun, ja päivän kirjaukset säilyvät.
          </p>
        </div>
      )}
    </Sheet>
  );
}
