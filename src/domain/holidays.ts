// Lomajaksot (SPEC 16): koulun lomat ym. Lomapäivinä arkipäivä lasketaan arkiliikunnan
// perusarviossa viikonlopun arvoilla, ja avoimet koululiikuntasuunnitelmat ohitetaan syyllä "Loma".
// Jaksot tallentuvat synkronoituvaan asetusriviin (yhteiset kaikille profiileille tai rajattu).

import { datesBetween, isoWeekday, isWeekend } from './dates';
import { publicHolidayOn, publicHolidaysBetween } from './publicHolidays';
import type { Estimate, ISODate, UUID } from './types';

export interface Holiday {
  id: string;
  label: string;
  start: ISODate;
  /** Mukaan luettu päivä. */
  end: ISODate;
  /** Profiilit, joita jakso koskee; puuttuu = kaikki profiilit. */
  profileIds?: UUID[];
}

/** Ehdotetut nimet (Suomen koulujen lomat). */
export const HOLIDAY_SUGGESTIONS = ['Syysloma', 'Joululoma', 'Talviloma', 'Pääsiäinen', 'Kesäloma'] as const;

export const appliesTo = (h: Holiday, profileId: UUID) => !h.profileIds || h.profileIds.length === 0 || h.profileIds.includes(profileId);

/**
 * Asetusten lomat (24.12.2026): omat lomajaksot ja valinnaiset Suomen pyhäpäivät. Kaikki näkymät ja laskenta käyttävät
 * tätä samaa muotoa, joten arkipyhä on lomapäivä kaikkialla tai ei missään.
 */
export interface HolidaySettings {
  holidays?: readonly Holiday[];
  publicHolidays?: boolean;
}

/** Profiilin lomapäivät jaksolta `from`–`to` (mukaan luettuina). */
export function holidayDates(s: HolidaySettings, profileId: UUID, from: ISODate, to: ISODate): Set<ISODate> {
  const out = new Set<ISODate>();
  if (s.publicHolidays) for (const h of publicHolidaysBetween(from, to)) out.add(h.date);
  for (const h of s.holidays ?? []) {
    if (!appliesTo(h, profileId) || h.end < from || h.start > to) continue;
    for (const d of datesBetween(h.start < from ? from : h.start, h.end > to ? to : h.end)) out.add(d);
  }
  return out;
}

/** Päivän loma, jos sellainen on: pyhäpäivä ennen omaa lomajaksoa (nimi on tarkempi). */
export function holidayOn(s: HolidaySettings, profileId: UUID, d: ISODate): Pick<Holiday, 'label'> | undefined {
  return (s.publicHolidays ? publicHolidayOn(d) : undefined) ?? s.holidays?.find((h) => appliesTo(h, profileId) && h.start <= d && d <= h.end);
}

/** Pyhäpäivä tai la–su: unen esitäytössä vapaa-aamu. Omat lomajaksot eivät muuta unirytmiä. */
export const freeMorning = (s: HolidaySettings | undefined) => (d: ISODate): boolean => isWeekend(d) || (!!s?.publicHolidays && !!publicHolidayOn(d));

/** Päivän nimi kalentereissa. */
export interface DayName {
  label: string;
  /** Suomen pyhäpäivä (muuten oma lomajakso). */
  pub: boolean;
  /** Näytetäänkö nimi ruudussa: pyhäpäivä aina, lomajakso ensimmäisenä päivänä ja viikon alussa. */
  lead: boolean;
}

/** Jakson päivien nimet: pyhäpäivät ja profiilin omat lomajaksot. */
export function dayNames(s: HolidaySettings, profileId: UUID, from: ISODate, to: ISODate): Map<ISODate, DayName> {
  const out = new Map<ISODate, DayName>();
  if (s.publicHolidays) for (const h of publicHolidaysBetween(from, to)) out.set(h.date, { label: h.label, pub: true, lead: true });
  for (const h of s.holidays ?? []) {
    if (!appliesTo(h, profileId) || h.end < from || h.start > to) continue;
    for (const d of datesBetween(h.start < from ? from : h.start, h.end > to ? to : h.end))
      if (!out.has(d)) out.set(d, { label: h.label, pub: false, lead: d === h.start || isoWeekday(d) === 1 });
  }
  return out;
}

/** Jaksoon osuvat pyhäpäivät ja lomajaksot aikajärjestyksessä (luettelo kalenterin alle). */
export function holidayList(s: HolidaySettings, profileId: UUID, from: ISODate, to: ISODate): { label: string; start: ISODate; end: ISODate; pub: boolean }[] {
  const list = [
    ...(s.publicHolidays ? publicHolidaysBetween(from, to).map((h) => ({ label: h.label, start: h.date, end: h.date, pub: true })) : []),
    ...(s.holidays ?? []).filter((h) => appliesTo(h, profileId) && h.end >= from && h.start <= to).map((h) => ({ label: h.label, start: h.start, end: h.end, pub: false })),
  ];
  return list.sort((a, b) => a.start.localeCompare(b.start));
}

/** Lasketaanko päivä perusarviossa viikonlopuksi: la–su tai lomapäivä. */
export const weekendLike = (d: ISODate, holiday = false) => holiday || isWeekend(d);

/** Perusarvion kesto päivälle (ei tehokerrointa): arki- tai viikonloppuminuutit (loma = viikonloppu). */
export const estimateBaseMin = (e: Estimate, d: ISODate, holiday = false) => (weekendLike(d, holiday) ? e.weekendMin : e.weekdayMin);

/** Jakson tarkistus: virheilmoitus tai null. */
export function holidayError(h: Pick<Holiday, 'label' | 'start' | 'end'>): string | null {
  if (!h.label.trim()) return 'Anna jaksolle nimi';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(h.start) || !/^\d{4}-\d{2}-\d{2}$/.test(h.end)) return 'Valitse alku- ja loppupäivä';
  if (h.end < h.start) return 'Loppupäivä on ennen alkupäivää';
  if (datesBetween(h.start, h.end).length > 120) return 'Jakso voi olla enintään 120 päivää';
  return null;
}

/** Järjestys näyttöön: uusin alku ensin. */
export const sortHolidays = (hs: readonly Holiday[]) => [...hs].sort((a, b) => (a.start < b.start ? 1 : a.start > b.start ? -1 : a.label.localeCompare(b.label, 'fi')));
