// Poissaolojakso (24.12.2026): sairaus, loukkaantuminen, matka tai muu poissaolo yhdeltä tai useammalta päivältä.
// Jakso on yhtenäinen joukko saman syyn päivämerkintöjä (DayFlag); erillistä jaksoa ei tallenneta.

import { addDays, diffDays } from './dates';
import type { DayFlag, DayFlagReason, ISODate, SkipReason } from './types';

export interface AbsenceRun {
  reason: DayFlagReason;
  start: ISODate;
  /** Ensimmäinen tavallinen päivä (ei itse jaksoa). */
  returnDate: ISODate;
  /** Merkitäänkö jakson suunnitellut kerrat poissaoloksi; loukkaantuneena aina. */
  skipPlans: boolean;
}

/** Pisin jakso kerralla (noin puoli vuotta); estää vahingossa valitun vuosien jakson. */
export const MAX_ABSENCE_DAYS = 180;

export const absenceDays = (r: Pick<AbsenceRun, 'start' | 'returnDate'>) => diffDays(r.start, r.returnDate);

/** Ohittaako päivämerkintä päivän suunnitellut kerrat (ennen 24.12.2026 vain loukkaantuminen). */
export const flagSkipsPlans = (f: Pick<DayFlag, 'reason' | 'skipPlans' | 'deletedAt'>): boolean => !f.deletedAt && (f.reason === 'injured' || f.skipPlans === true);

/** Oletus uudelle jaksolle: sairaana ja loukkaantuneena ei treenata, matkalla ja muuten usein kyllä. */
export const defaultSkipPlans = (r: DayFlagReason): boolean => r === 'sick' || r === 'injured';

/** Suunnitellun kerran poissaolon syy jakson syystä. */
export const ABSENCE_SKIP_REASON: Record<DayFlagReason, SkipReason> = { sick: 'sick', injured: 'injured', travel: 'other_commitment', other: 'other' };

/** Päivän `date` sisältävä yhtenäinen saman syyn jakso merkinnöistä, tai null. */
export function absenceRunAt(flags: DayFlag[], date: ISODate): AbsenceRun | null {
  const byDate = new Map(flags.filter((f) => !f.deletedAt).map((f) => [f.date, f]));
  const here = byDate.get(date);
  if (!here) return null;
  const same = (d: ISODate) => byDate.get(d)?.reason === here.reason;
  let start = date;
  while (same(addDays(start, -1))) start = addDays(start, -1);
  let end = date;
  while (same(addDays(end, 1))) end = addDays(end, 1);
  return { reason: here.reason, start, returnDate: addDays(end, 1), skipPlans: flagSkipsPlans(here) };
}
