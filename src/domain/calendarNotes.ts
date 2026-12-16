// Kalenterimerkinnät (27.11.2026): arjen muut tapahtumat liikunnan rinnalla. Eivät vaikuta mihinkään lukuun.

import { clockText } from './clock';
import { addDays, diffDays, isISODate, parseISODate } from './dates';
import type { CalendarNote, ISODate, UUID } from './types';

export const NOTE_TITLE_MAX = 80;
export const NOTE_PLACE_MAX = 80;
export const NOTE_MEMO_MAX = 500;
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;

export interface CalendarNoteInput {
  /** Puuttuu = koko perhe. */
  profileId?: UUID;
  date: ISODate;
  title: string;
  startTime?: string;
  endTime?: string;
  /** Lähtö kotoa (1.1.214). */
  departTime?: string;
  location?: string;
  memo?: string;
  /** Toisto (28.11.2026): uusi sarja tai "tämä ja tulevat" -muutos. */
  repeat?: NoteRepeat;
}

export interface NoteRepeat {
  /** 1 = joka viikko, 2 = joka toinen viikko. */
  every: 1 | 2;
  /** Viimeinen mahdollinen päivä (mukaan lukien). */
  until: ISODate;
}

/** Toisto enintään vuoden päähän (noin 53 kertaa). */
export const REPEAT_MAX_DAYS = 366;

/**
 * Toiston oletusloppu (28.11.2026): kevätkauden loppu 31.5., kesällä heinäkuun loppu, syksyllä 20.12.
 * (joulun jälkeen seuraavan kevään loppu).
 */
export function defaultRepeatUntil(date: ISODate): ISODate {
  const { year, month } = parseISODate(date);
  if (month <= 5) return `${year}-05-31`;
  if (month <= 7) return `${year}-07-31`;
  return date <= `${year}-12-20` ? `${year}-12-20` : `${year + 1}-05-31`;
}

/** Sarjan päivät alkupäivästä toiston mukaan (alkupäivä aina mukana). */
export function repeatDates(date: ISODate, repeat: NoteRepeat): ISODate[] {
  const cap = addDays(date, REPEAT_MAX_DAYS);
  const last = repeat.until < cap ? repeat.until : cap;
  const out: ISODate[] = [];
  for (let d = date; d <= last; d = addDays(d, 7 * repeat.every)) out.push(d);
  return out.length ? out : [date];
}

/** "joka viikko" / "joka toinen viikko"; ei toistuva = tyhjä. */
export function repeatText(n: Pick<CalendarNote, 'seriesId' | 'repeatEvery'>): string {
  if (!n.seriesId || !n.repeatEvery) return '';
  return n.repeatEvery === 2 ? 'joka toinen viikko' : 'joka viikko';
}

/** Tarkistus ennen tallennusta: virheilmoitus tai undefined. */
export function noteError(input: CalendarNoteInput): string | undefined {
  const title = input.title.trim();
  if (!title) return 'Kirjoita merkinnän nimi';
  if (title.length > NOTE_TITLE_MAX) return `Nimi on liian pitkä (enintään ${NOTE_TITLE_MAX} merkkiä)`;
  if ((input.location ?? '').trim().length > NOTE_PLACE_MAX) return `Paikka on liian pitkä (enintään ${NOTE_PLACE_MAX} merkkiä)`;
  if ((input.memo ?? '').trim().length > NOTE_MEMO_MAX) return `Muistiinpanot ovat liian pitkät (enintään ${NOTE_MEMO_MAX} merkkiä)`;
  if (!isISODate(input.date)) return 'Tarkista päivä';
  if (input.startTime && !CLOCK.test(input.startTime)) return 'Tarkista alkamisaika';
  if (input.endTime && !CLOCK.test(input.endTime)) return 'Tarkista päättymisaika';
  if (input.endTime && !input.startTime) return 'Anna myös alkamisaika';
  if (input.departTime && !CLOCK.test(input.departTime)) return 'Tarkista lähtöaika';
  if (input.departTime && input.startTime && input.departTime > input.startTime) return 'Lähtö kotoa on alkamisajan jälkeen';
  if (input.startTime && input.endTime && input.endTime <= input.startTime) return 'Päättymisajan pitää olla alkamisajan jälkeen';
  if (input.repeat) {
    if (!isISODate(input.repeat.until)) return 'Tarkista viimeisen kerran päivä';
    if (input.repeat.until < input.date) return 'Viimeinen kerta ei voi olla ennen ensimmäistä';
    if (diffDays(input.date, input.repeat.until) > REPEAT_MAX_DAYS) return 'Toisto voi kestää enintään vuoden';
  }
  return undefined;
}

/** Päivän merkinnät: kellonajalliset aikajärjestyksessä, ilman aikaa olevat ensin (koko päivän muistiinpano). */
export const compareNotes = (a: CalendarNote, b: CalendarNote): number =>
  a.date.localeCompare(b.date) || (a.startTime ?? '').localeCompare(b.startTime ?? '') || a.title.localeCompare(b.title, 'fi');

/** "klo 14.30–15.15" tai "klo 14.30"; ilman aikaa tyhjä. */
export function noteTimeText(n: Pick<CalendarNote, 'startTime' | 'endTime'>): string {
  if (!n.startTime) return '';
  const f = (t: string) => clockText(t);
  return `klo ${f(n.startTime)}${n.endTime ? `–${f(n.endTime)}` : ''}`;
}
