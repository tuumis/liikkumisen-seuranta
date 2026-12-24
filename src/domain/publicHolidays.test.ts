import { describe, expect, it } from 'vitest';
import { easterSunday, publicHolidayOn, publicHolidaysBetween, publicHolidaysOf, softLabel } from './publicHolidays';
import { dayNames, holidayDates, holidayList, holidayOn, type Holiday } from './holidays';
import { isoWeekday } from './dates';
import { prefillNight, rhythmFromTwo, rhythmNight } from './sleep';
import type { SleepLog } from './types';

describe('Suomen pyhäpäivät', () => {
  it('pääsiäinen tunnetuilta vuosilta (myös aikaisin ja myöhäisin)', () => {
    expect([2024, 2025, 2026, 2027, 2028, 2008, 2038].map(easterSunday)).toEqual([
      '2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2028-04-16', '2008-03-23', '2038-04-25',
    ]);
  });
  it('vuosi 2027 kokonaan', () => {
    expect(publicHolidaysOf(2027).map((h) => `${h.date.slice(5)} ${h.label}`)).toEqual([
      '01-01 Uudenvuodenpäivä', '01-06 Loppiainen', '03-26 Pitkäperjantai', '03-28 Pääsiäispäivä', '03-29 2. pääsiäispäivä',
      '05-01 Vappu', '05-06 Helatorstai', '05-16 Helluntaipäivä', '06-25 Juhannusaatto', '06-26 Juhannuspäivä',
      '11-06 Pyhäinpäivä', '12-06 Itsenäisyyspäivä', '12-24 Jouluaatto', '12-25 Joulupäivä', '12-26 Tapaninpäivä',
    ]);
  });
  it('viikonpäivät ja välit pitävät jokaisena vuonna 2020–2060', () => {
    for (let y = 2020; y <= 2060; y++) {
      const on = (label: string) => publicHolidaysOf(y).find((h) => h.label === label)!.date;
      expect(isoWeekday(easterSunday(y))).toBe(7);
      expect(isoWeekday(on('Pitkäperjantai'))).toBe(5);
      expect(isoWeekday(on('Helatorstai'))).toBe(4);
      expect(isoWeekday(on('Juhannusaatto'))).toBe(5);
      expect(on('Juhannuspäivä') >= `${y}-06-20` && on('Juhannuspäivä') <= `${y}-06-26`).toBe(true);
      expect(isoWeekday(on('Pyhäinpäivä'))).toBe(6);
      expect(on('Pyhäinpäivä') >= `${y}-10-31` && on('Pyhäinpäivä') <= `${y}-11-06`).toBe(true);
    }
  });
  it('jakso vuodenvaihteen yli ja yksittäinen päivä', () => {
    expect(publicHolidaysBetween('2026-12-25', '2027-01-06').map((h) => h.label)).toEqual(['Joulupäivä', 'Tapaninpäivä', 'Uudenvuodenpäivä', 'Loppiainen']);
    expect(publicHolidayOn('2026-12-24')?.label).toBe('Jouluaatto');
    expect(publicHolidayOn('2026-12-23')).toBeUndefined();
  });
  it('pitkä nimi katkeaa jälkiosan edestä', () => {
    expect(softLabel('Tapaninpäivä')).toBe('Tapanin\u00ADpäivä');
    expect(softLabel('Itsenäisyyspäivä').replaceAll('\u00AD', '')).toBe('Itsenäisyyspäivä');
    expect(softLabel('Vappu')).toBe('Vappu');
  });
});

describe('pyhäpäivät asetuksena', () => {
  const joulu: Holiday = { id: 'j', label: 'Joululoma', start: '2026-12-21', end: '2027-01-05' };
  it('vain valittuna; koskee kaikkia profiileja', () => {
    expect(holidayDates({ holidays: [] }, 'p1', '2026-12-21', '2026-12-27').size).toBe(0);
    expect([...holidayDates({ publicHolidays: true }, 'p1', '2026-12-21', '2026-12-27')]).toEqual(['2026-12-24', '2026-12-25', '2026-12-26']);
    expect(holidayOn({ publicHolidays: false }, 'p1', '2026-12-24')).toBeUndefined();
    expect(holidayOn({ holidays: [joulu], publicHolidays: true }, 'p1', '2026-12-24')?.label).toBe('Jouluaatto');
    expect(holidayOn({ holidays: [joulu], publicHolidays: true }, 'p1', '2026-12-23')?.label).toBe('Joululoma');
  });
  it('nimet kalenteriin: pyhäpäivä ensin, lomajakso jakson ja viikon alussa', () => {
    const m = dayNames({ holidays: [joulu], publicHolidays: true }, 'p1', '2026-12-01', '2026-12-31');
    expect(m.get('2026-12-06')).toEqual({ label: 'Itsenäisyyspäivä', pub: true, lead: true });
    expect(m.get('2026-12-21')).toEqual({ label: 'Joululoma', pub: false, lead: true });
    expect(m.get('2026-12-22')).toEqual({ label: 'Joululoma', pub: false, lead: false });
    expect(m.get('2026-12-24')).toEqual({ label: 'Jouluaatto', pub: true, lead: true });
    expect(m.get('2026-12-28')?.lead).toBe(true);
    expect(m.has('2026-12-20')).toBe(false);
  });
  it('kuukauden luettelo aikajärjestyksessä, rajattu jakso vain omalle profiilille', () => {
    const s = { holidays: [{ ...joulu, profileIds: ['p2'] }], publicHolidays: true };
    expect(holidayList(s, 'p1', '2026-12-01', '2026-12-31').map((h) => h.label)).toEqual(['Itsenäisyyspäivä', 'Jouluaatto', 'Joulupäivä', 'Tapaninpäivä']);
    expect(holidayList(s, 'p2', '2026-12-01', '2026-12-31').map((h) => h.label)[1]).toBe('Joululoma');
  });
});

describe('uni arkipyhän aamuna', () => {
  const free = (d: string) => isoWeekday(d) >= 6 || !!publicHolidayOn(d);
  const rhythm = rhythmFromTwo({ bedtime: '20:30', wake: '07:00' }, { bedtime: '21:30', wake: '08:30' });
  const log = (date: string, bedtime: string, wake: string): SleepLog => ({ id: date, profileId: 'p', date, bedtime, wake, updatedAt: 'x', updatedBy: 'd' });
  it('unirytmistä viikonlopun ajat; ilman valintaa arjen', () => {
    expect(rhythmNight(rhythm, '2026-12-24', free)?.wake).toBe('08:30');
    expect(rhythmNight(rhythm, '2026-12-24')?.wake).toBe('07:00');
    expect(rhythmNight(rhythm, '2026-12-23', free)?.wake).toBe('07:00');
  });
  it('ilman rytmiä edellinen vapaa-aamu, eikä arkipyhä toisin päin täytä arkiaamua', () => {
    const logs = [log('2026-12-20', '22:00', '09:00'), log('2026-12-23', '20:30', '07:00')];
    expect(prefillNight(logs, '2026-12-24', null, undefined, free).wake).toBe('09:00');
    expect(prefillNight([...logs, log('2026-12-24', '22:30', '09:30')], '2026-12-28', null, undefined, free).wake).toBe('07:00');
  });
});
