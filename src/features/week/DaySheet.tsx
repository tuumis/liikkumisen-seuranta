// Päivän toiminnot (pitkä painallus): lisää kerta, sairaus- ja matkapäivät (SPEC 12) sekä loukkaantumisjakso.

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
  other: 'Ei seurantaa',
  injured: 'Loukkaantunut',
};

// Loukkaantuminen merkitään jaksona omassa paneelissaan (InjurySheet), ei päivä kerrallaan.
const FLAG_ACTION: Record<Exclude<DayFlagReason, 'injured'>, string> = {
  sick: 'Merkitse sairaaksi',
  travel: 'Merkitse matkapäiväksi',
  other: 'Merkitse muuksi poissaoloksi',
};

export function DaySheet({
  date,
  flag,
  profile,
  onClose,
  onAdd,
  onPlan,
  onInjury,
  onSleep,
}: {
  date: ISODate | null;
  flag?: DayFlag;
  profile: Profile;
  onClose: () => void;
  onAdd: (date: ISODate) => void;
  /** Tulevalle päivälle: suunniteltu kerta. */
  onPlan?: (date: ISODate) => void;
  /** Loukkaantumisjakson merkintä tai muokkaus (24.11.2026). */
  onInjury?: (date: ISODate) => void;
  /** Unen kirjaus tai muokkaus (15.12.2026), kun profiilissa Unen seuranta. */
  onSleep?: (date: ISODate) => void;
}) {
  const toast = useToast();
  const today = todayFn();

  async function setFlag(reason: DayFlagReason) {
    if (!date) return;
    const prev = flag?.reason;
    await repo.setDayFlag(profile.id, date, reason);
    onClose();
    toast(`${dayLabel(date)}: ${FLAG_LABEL[reason].toLowerCase()}`, {
      label: 'Kumoa',
      run: () => (prev ? repo.setDayFlag(profile.id, date, prev) : repo.clearDayFlag(profile.id, date)),
    });
  }

  async function clear() {
    if (!date || !flag) return;
    const prev = flag.reason;
    await repo.clearDayFlag(profile.id, date);
    onClose();
    toast(`${dayLabel(date)}: merkintä poistettu`, { label: 'Kumoa', run: () => repo.setDayFlag(profile.id, date, prev) });
  }

  return (
    <Sheet open={!!date} onClose={onClose} title={date ? `${dayLabel(date)} · ${profile.name}` : ''}>
      {date && (
        <div className="space-y-2">
          {date <= today && (
            <Button className="w-full" onClick={() => onAdd(date)}>
              <IconPlus size="1.1rem" /> Lisää kerta tälle päivälle
            </Button>
          )}
          {date > today && onPlan && (
            <Button className="w-full" onClick={() => onPlan(date)}>
              <IconPlus size="1rem" /> Suunnittele kerta tälle päivälle
            </Button>
          )}
          {onSleep && date <= today && (
            <Button variant="secondary" className="w-full" onClick={() => onSleep(date)}>
              Kirjaa tai muokkaa unta
            </Button>
          )}
          {(Object.keys(FLAG_ACTION) as Exclude<DayFlagReason, 'injured'>[])
            .filter((r) => r !== flag?.reason)
            .map((r) => (
              <Button key={r} variant="secondary" className="w-full" onClick={() => setFlag(r)}>
                {FLAG_ACTION[r]}
              </Button>
            ))}
          {onInjury && (
            <Button variant="secondary" className="w-full" onClick={() => onInjury(date)}>
              {flag?.reason === 'injured' ? 'Muuta loukkaantumisjaksoa' : 'Merkitse loukkaantuneeksi'}
            </Button>
          )}
          {flag && flag.reason !== 'injured' && (
            <Button variant="secondary" className="w-full" onClick={clear}>
              Poista merkintä ({FLAG_LABEL[flag.reason].toLowerCase()})
            </Button>
          )}
          <p className="pt-1 text-xs text-slate-500">
            Merkittyä päivää ei lasketa mukaan suositusvertailuun. Päivän kirjaukset säilyvät.
          </p>
        </div>
      )}
    </Sheet>
  );
}
