// Suomen pyhäpäivät (24.12.2026): lasketaan laitteella vuosiluvusta, ei verkkohakua. Mukana myös jouluaatto ja
// juhannusaatto, jotka ovat käytännössä vapaapäiviä. Liputuspäivät ja koulujen lomat eivät ole mukana.

import { addDays, isoWeekday, toISODate } from './dates';
import type { ISODate, Weekday } from './types';

export interface PublicHoliday {
  date: ISODate;
  label: string;
}

/** Pääsiäispäivä gregoriaanisessa kalenterissa (Meeus–Jones–Butcher). */
export function easterSunday(year: number): ISODate {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return toISODate(year, Math.floor(n / 31), (n % 31) + 1);
}

/** Ensimmäinen viikonpäivä `wd` päivästä `from` alkaen (se mukaan lukien). */
const firstOnOrAfter = (from: ISODate, wd: Weekday): ISODate => addDays(from, (wd - isoWeekday(from) + 7) % 7);

const cache = new Map<number, PublicHoliday[]>();

/** Vuoden pyhäpäivät aikajärjestyksessä. */
export function publicHolidaysOf(year: number): PublicHoliday[] {
  const hit = cache.get(year);
  if (hit) return hit;
  const easter = easterSunday(year);
  const midsummer = firstOnOrAfter(toISODate(year, 6, 20), 6);
  const list: PublicHoliday[] = [
    { date: toISODate(year, 1, 1), label: 'Uudenvuodenpäivä' },
    { date: toISODate(year, 1, 6), label: 'Loppiainen' },
    { date: addDays(easter, -2), label: 'Pitkäperjantai' },
    { date: easter, label: 'Pääsiäispäivä' },
    { date: addDays(easter, 1), label: '2. pääsiäispäivä' },
    { date: toISODate(year, 5, 1), label: 'Vappu' },
    { date: addDays(easter, 39), label: 'Helatorstai' },
    { date: addDays(easter, 49), label: 'Helluntaipäivä' },
    { date: addDays(midsummer, -1), label: 'Juhannusaatto' },
    { date: midsummer, label: 'Juhannuspäivä' },
    { date: firstOnOrAfter(toISODate(year, 10, 31), 6), label: 'Pyhäinpäivä' },
    { date: toISODate(year, 12, 6), label: 'Itsenäisyyspäivä' },
    { date: toISODate(year, 12, 24), label: 'Jouluaatto' },
    { date: toISODate(year, 12, 25), label: 'Joulupäivä' },
    { date: toISODate(year, 12, 26), label: 'Tapaninpäivä' },
  ];
  list.sort((x, y) => (x.date < y.date ? -1 : x.date > y.date ? 1 : 0));
  cache.set(year, list);
  return list;
}

/** Jakson pyhäpäivät (päät mukaan luettuina). */
export function publicHolidaysBetween(from: ISODate, to: ISODate): PublicHoliday[] {
  const out: PublicHoliday[] = [];
  for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) out.push(...publicHolidaysOf(y).filter((h) => h.date >= from && h.date <= to));
  return out;
}

export const publicHolidayOn = (d: ISODate): PublicHoliday | undefined => publicHolidaysOf(Number(d.slice(0, 4))).find((h) => h.date === d);

/** Pisimpien nimien tavutus (jälkiosan eteen katkaisu ei riitä kapeassa kuukausiruudussa). */
const SOFT: Record<string, string> = {
  Itsenäisyyspäivä: 'Itsenäi\u00ADsyys\u00ADpäivä',
  Uudenvuodenpäivä: 'Uuden\u00ADvuoden\u00ADpäivä',
  Helluntaipäivä: 'Hellun\u00ADtai\u00ADpäivä',
  '2. pääsiäispäivä': '2. pääsi\u00ADäis\u00ADpäivä',
  Pääsiäispäivä: 'Pääsi\u00ADäis\u00ADpäivä',
};

/** Nimi kapeaan ruutuun: pehmeä tavuviiva jälkiosan eteen, jotta pitkä nimi katkeaa siististi. */
export const softLabel = (label: string): string => SOFT[label] ?? label.replace(/^(.{3,})(päivä|perjantai|torstai|aatto|loma)$/, '$1\u00AD$2');
