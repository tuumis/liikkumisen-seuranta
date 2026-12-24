// Loukkaantumisjakso (24.11.2026, käyttäjän valinta): poissaolojakso, jonka syy on 'injured' (domain/absence).
// Jakson päivät eivät ole mukana suositusvertailussa, ja suunnitellut kerrat merkitään poissaoloksi.

import { absenceRunAt, type AbsenceRun } from './absence';
import type { DayFlag, ISODate } from './types';

/** Jakso: alkupäivä ja arvioitu paluupäivä (ensimmäinen tavallinen päivä, ei itse jaksoa). */
export type InjuryRun = Pick<AbsenceRun, 'start' | 'returnDate'>;

/** Päivän `date` sisältävä yhtenäinen loukkaantumisjakso merkinnöistä, tai null. */
export function injuryRunAt(flags: DayFlag[], date: ISODate): InjuryRun | null {
  const r = absenceRunAt(flags, date);
  return r?.reason === 'injured' ? { start: r.start, returnDate: r.returnDate } : null;
}
