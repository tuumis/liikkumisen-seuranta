// Päivän vaihtuminen sovelluksen ollessa auki (22.12.2026, 1.1.218): puhelimella ja työpöydällä sovellus jää usein
// auki yön yli. Näkymä, joka oli kuluvassa viikossa, siirtyy uuteen päivään; selattu muu viikko tai kuukausi pysyy.

import { startOfIsoWeek } from './dates';
import type { ISODate } from './types';

/** Näytettävä viikko päivän vaihduttua: kuluva viikko seuraa päivää, muu viikko pysyy. */
export function weekAfterRollover(weekStart: ISODate, prev: ISODate, today: ISODate): ISODate {
  return weekStart === startOfIsoWeek(prev) ? startOfIsoWeek(today) : weekStart;
}

/** Valittu päivä päivän vaihduttua: tänään, kun näkymä oli kuluvassa viikossa; muuten valinta pysyy. */
export function dayAfterRollover(selected: ISODate, weekStart: ISODate, prev: ISODate, today: ISODate): ISODate {
  return selected === prev || weekStart === startOfIsoWeek(prev) ? today : selected;
}

/** Näytettävä kuukausi (YYYY-MM) päivän vaihduttua. */
export function monthAfterRollover(month: string, prev: ISODate, today: ISODate): string {
  return month === prev.slice(0, 7) ? today.slice(0, 7) : month;
}
