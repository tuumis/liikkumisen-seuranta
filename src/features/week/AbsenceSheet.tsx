// Poissaolon merkintä (24.12.2026): sairaus, loukkaantuminen, matka tai muu poissaolo yhdeltä tai useammalta
// päivältä samalla paneelilla (aiemmin muut kuin loukkaantuminen päivä kerrallaan). Jakson päiviä ei lasketa
// suositusvertailuun; suunnitellut kerrat merkitään poissaoloksi valinnan mukaan, loukkaantuneena aina.

import { useEffect, useState } from 'react';
import { absenceDays, defaultSkipPlans, MAX_ABSENCE_DAYS, type AbsenceRun } from '../../domain/absence';
import { addDays } from '../../domain/dates';
import type { DayFlagReason, ISODate, Profile } from '../../domain/types';
import { repo } from '../../db/repositories';
import { Button, Field, inputClass } from '../../ui/components';
import { ToggleChip } from '../../ui/controls';
import { DateInput } from '../../ui/DateInput';
import { dayLabel } from '../../ui/format';
import { Sheet } from '../../ui/Sheet';
import { useToast } from '../../ui/Toast';
import { Switch } from '../settings/DesktopSection';

const REASONS: [DayFlagReason, string][] = [
  ['sick', 'Sairas'],
  ['injured', 'Loukkaantunut'],
  ['travel', 'Matka'],
  ['other', 'Muu poissaolo'],
];
export const ABSENCE_LABEL = Object.fromEntries(REASONS) as Record<DayFlagReason, string>;

const QUICK: Record<'short' | 'long', [string, number][]> = {
  short: [
    ['1 pv', 1],
    ['2 pv', 2],
    ['3 pv', 3],
    ['1 vk', 7],
    ['2 vk', 14],
  ],
  long: [
    ['1 vk', 7],
    ['2 vk', 14],
    ['4 vk', 28],
    ['6 vk', 42],
  ],
};
const defaultDays = (r: DayFlagReason) => (r === 'injured' ? 7 : 1);
const daysText = (n: number) => `${n} ${n === 1 ? 'päivä' : 'päivää'}`;

/** Jakso tekstinä: loukkaantuneella arvioitu paluu, muilla päivä tai viimeinen päivä. */
export function absenceText(r: AbsenceRun): string {
  if (r.reason === 'injured') return `arvioitu paluu ${dayLabel(r.returnDate).toLowerCase()}`;
  const last = addDays(r.returnDate, -1);
  return last === r.start ? dayLabel(last).toLowerCase() : `${dayLabel(r.start).toLowerCase()} – ${dayLabel(last).toLowerCase()}`;
}

/** `date`: päivä, jolta paneeli avattiin; jos sillä on merkintä, sen jaksoa muokataan. */
export function AbsenceSheet({ profile, date, onClose }: { profile: Profile; date: ISODate | null; onClose: () => void }) {
  const toast = useToast();
  // undefined = jaksoa haetaan, null = uusi jakso.
  const [prev, setPrev] = useState<AbsenceRun | null | undefined>(undefined);
  const [reason, setReason] = useState<DayFlagReason>('sick');
  const [start, setStart] = useState<ISODate | ''>('');
  const [ret, setRet] = useState<ISODate | ''>('');
  const [skip, setSkip] = useState(true);
  /** Onko päivät valittu itse: syyn vaihto ei silloin muuta niitä. */
  const [touched, setTouched] = useState(false);
  const [skipTouched, setSkipTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [seen, setSeen] = useState<ISODate | null>(null);
  if (date !== seen) {
    setSeen(date);
    setPrev(undefined);
  }
  useEffect(() => {
    if (!date) return;
    let alive = true;
    void repo.absenceAt(profile.id, date).then((r) => {
      if (!alive) return;
      setPrev(r);
      setReason(r?.reason ?? 'sick');
      setStart(r?.start ?? date);
      setRet(r?.returnDate ?? addDays(date, defaultDays('sick')));
      setSkip(r?.skipPlans ?? defaultSkipPlans('sick'));
      setTouched(!!r);
      setSkipTouched(false);
    });
    return () => {
      alive = false;
    };
  }, [date, profile.id]);

  const injured = reason === 'injured';
  const days = start && ret ? absenceDays({ start, returnDate: ret }) : 0;
  const valid = !!start && !!ret && days >= 1 && days <= MAX_ABSENCE_DAYS;
  const quick = QUICK[injured ? 'long' : 'short'];

  function pickReason(r: DayFlagReason) {
    setReason(r);
    if (!touched && start) setRet(addDays(start, defaultDays(r)));
    if (!skipTouched) setSkip(defaultSkipPlans(r));
  }

  async function save() {
    if (!valid || prev === undefined || saving) return;
    const run: AbsenceRun = { reason, start: start as ISODate, returnDate: ret as ISODate, skipPlans: injured || skip };
    setSaving(true);
    try {
      const before = await repo.setAbsence(profile.id, run, prev);
      onClose();
      toast(`${profile.name}: ${ABSENCE_LABEL[reason].toLowerCase()}, ${absenceText(run)}`, { label: 'Kumoa', run: () => repo.restoreDayFlags(profile.id, before) });
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!prev || saving) return;
    const before = await repo.setAbsence(profile.id, null, prev);
    onClose();
    toast(`Poissaolo poistettu (${daysText(absenceDays(prev))})`, { label: 'Kumoa', run: () => repo.restoreDayFlags(profile.id, before) });
  }

  return (
    <Sheet open={!!date} onClose={onClose} title={prev ? 'Muokkaa poissaoloa' : 'Merkitse poissaolo'}>
      {date && prev !== undefined && (
        <div className="space-y-4">
          <div>
            <div className="mb-1.5 text-sm font-medium text-slate-700">Syy</div>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Syy">
              {REASONS.map(([r, label]) => (
                <ToggleChip key={r} on={reason === r} onChange={() => pickReason(r)}>
                  {label}
                </ToggleChip>
              ))}
            </div>
          </div>
          <div className="grid gap-3 min-[360px]:grid-cols-2">
            <Field label={injured ? 'Alkaen' : 'Ensimmäinen päivä'}>
              <DateInput
                className={inputClass}
                value={start}
                onChange={(d) => {
                  // Jakson pituus säilyy, jos alku siirtyy lopun ohi.
                  setStart(d);
                  setTouched(true);
                  if (ret && ret <= d) setRet(addDays(d, Math.max(1, days)));
                }}
                aria-label={injured ? 'Alkaen' : 'Ensimmäinen päivä'}
              />
            </Field>
            {injured ? (
              <Field label="Arvioitu paluu">
                <DateInput
                  className={inputClass}
                  value={ret}
                  min={start ? addDays(start, 1) : undefined}
                  onChange={(d) => {
                    setTouched(true);
                    setRet(d);
                  }}
                  aria-label="Arvioitu paluu"
                />
              </Field>
            ) : (
              <Field label="Viimeinen päivä">
                <DateInput
                  className={inputClass}
                  value={ret ? addDays(ret, -1) : ''}
                  min={start || undefined}
                  onChange={(d) => {
                    setTouched(true);
                    setRet(d ? addDays(d, 1) : '');
                  }}
                  aria-label="Viimeinen päivä"
                />
              </Field>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Jakson pituus">
            {quick.map(([label, n]) => (
              <button
                key={label}
                type="button"
                aria-pressed={days === n}
                onClick={() => {
                  if (!start) return;
                  setTouched(true);
                  setRet(addDays(start, n));
                }}
                className={`press min-h-9 rounded-full px-3 text-sm font-semibold ring-1 ${days === n ? 'bg-green-700 text-white ring-green-700' : 'bg-[var(--surface-raised)] text-slate-700 ring-slate-200 hover:bg-slate-100'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {!valid && (
            <p className="text-sm font-medium text-red-700" role="alert">
              {days > MAX_ABSENCE_DAYS ? `Jakso voi olla enintään ${MAX_ABSENCE_DAYS} päivää.` : injured ? 'Paluun pitää olla alun jälkeen.' : 'Viimeinen päivä ei voi olla ennen ensimmäistä.'}
            </p>
          )}
          {injured ? (
            <p className="text-sm text-slate-600">Paluupäivä on ensimmäinen tavallinen päivä, ja sitä voi muuttaa myöhemmin. Jakson suunnitellut treenit ja pelit merkitään poissaoloksi.</p>
          ) : (
            <div className="border-y border-[var(--line)]">
              <Switch
                on={skip}
                onChange={(on) => {
                  setSkip(on);
                  setSkipTouched(true);
                }}
                label="Suunnitellut kerrat poissaoloksi"
                text="Jakson kuittaamattomat treenit ja pelit merkitään poissaoloksi, eikä niitä tarvitse kuitata yksitellen."
              />
            </div>
          )}
          <div className="space-y-2">
            <Button className="w-full" disabled={!valid || saving} onClick={save}>
              {valid ? `Tallenna · ${daysText(days)}` : 'Tallenna'}
            </Button>
            {prev && (
              <Button variant="secondary" className="w-full" disabled={saving} onClick={remove}>
                Poista poissaolo ({daysText(absenceDays(prev))})
              </Button>
            )}
          </div>
          <p className="text-xs leading-relaxed text-slate-500">Poissaolopäiviä ei lasketa mukaan suositusvertailuun. Päivien kirjaukset säilyvät.</p>
        </div>
      )}
    </Sheet>
  );
}
