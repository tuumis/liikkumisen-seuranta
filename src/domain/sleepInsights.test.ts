// Unihuomiot (15.12.2026).

import { describe, expect, it } from 'vitest';
import { addDays } from './dates';
import { sleepInsights } from './sleepInsights';
import { energyAfterSleep, sleepSummary } from './sleep';
import type { SleepLog } from './types';

const kid = { birthYear: 2017, birthMonth: 1 }; // 9 v: 9–12 h
const WEEK = '2026-12-07'; // ma
const log = (date: string, bedtime: string, wake: string, over: Partial<SleepLog> = {}): SleepLog => ({ id: `z:p:${date}`, profileId: 'p', date, bedtime, wake, updatedAt: 'x', updatedBy: 'd', ...over });
const week = (start: string, bed: string, wake: string, n = 7, over: Partial<SleepLog> = {}) => Array.from({ length: n }, (_, i) => log(addDays(start, i), bed, wake, over));

describe('sleepSummary', () => {
  it('keskiarvo, alle suosituksen ja jaksaminen', () => {
    const rec = { minH: 9, maxH: 12, withNaps: false, label: '', source: '' };
    const logs = [log('2026-12-07', '22:00', '06:30', { energy: 1 }), log('2026-12-08', '20:30', '07:00', { energy: 3 }), log('2026-12-09', '20:00', '07:00')];
    const s = sleepSummary(logs, '2026-12-07', '2026-12-13', rec, false);
    expect(s.nights).toBe(3);
    expect(s.below).toEqual(['2026-12-07']);
    expect(Math.round(s.avgMin!)).toBe(Math.round((510 + 630 + 660) / 3));
    expect(s.energy).toEqual({ 1: 1, 2: 0, 3: 1 });
  });
});

describe('sleepInsights', () => {
  it('ei huomiota alle neljällä yöllä tai suosituksen mukaisella viikolla', () => {
    expect(sleepInsights(week(WEEK, '22:30', '06:45', 3), WEEK, kid)).toEqual([]);
    expect(sleepInsights(week(WEEK, '20:30', '07:00'), WEEK, kid)).toEqual([]);
  });
  it('viikon keskiarvo alle suosituksen', () => {
    const [i] = sleepInsights(week(WEEK, '22:30', '06:45', 5), WEEK, kid);
    expect(i.id).toBe('sleep_short');
    expect(i.tier).toBe('sleep');
    expect(i.title).toContain('8 h 15 min');
    expect(i.text).toContain('5 yötä (ma, ti, ke, to, pe)');
    expect(i.source.url).toContain('jcsm');
  });
  it('keskiarvo kunnossa, mutta kolme lyhyttä yötä', () => {
    const logs = [...week(WEEK, '22:30', '06:45', 3), log(addDays(WEEK, 3), '20:00', '08:00'), log(addDays(WEEK, 4), '20:00', '08:00'), log(addDays(WEEK, 5), '20:00', '08:00')];
    const [i] = sleepInsights(logs, WEEK, kid);
    expect(i.id).toBe('sleep_short');
    expect(i.title).toBe('Unta alle suosituksen 3 yönä, vaikka keskiarvo 10 h 10 min oli suosituksen mukainen');
    expect(sleepInsights(logs.slice(1), WEEK, kid)).toEqual([]); // 2 lyhyttä
  });
  it('aikuisella NSF-lähde', () => {
    const [i] = sleepInsights(week(WEEK, '00:30', '06:30', 5), WEEK, { birthYear: 1985, birthMonth: 1 });
    expect(i.source.url).toContain('sleh');
  });
  it('jaksaminen lyhyiden öiden jälkeen: vähintään 4 + 4 ja ero 30 %-yks.', () => {
    const start = addDays(WEEK, -35);
    const shortTired = Array.from({ length: 4 }, (_, i) => log(addDays(start, i), '22:30', '06:30', { energy: 1 }));
    const normalOk = Array.from({ length: 5 }, (_, i) => log(addDays(start, 10 + i), '20:30', '07:00', { energy: i === 0 ? 1 : 3 }));
    const logs = [...shortTired, ...normalOk];
    expect(energyAfterSleep(logs, start, addDays(WEEK, 6), { minH: 9, maxH: 12, withNaps: false, label: '', source: '' }, false)).toEqual({ shortTired: 4, shortRated: 4, otherTired: 1, otherRated: 5 });
    const ins = sleepInsights(logs, WEEK, kid);
    expect(ins.map((i) => i.id)).toEqual(['sleep_energy']);
    expect(ins[0].text).toContain('4/4');
    expect(sleepInsights(logs.slice(1), WEEK, kid)).toEqual([]); // vain 3 lyhyttä
  });
  it('vauva alle 4 kk: ei huomioita', () => {
    expect(sleepInsights(week(WEEK, '22:30', '04:00'), WEEK, { birthYear: 2026, birthMonth: 11 })).toEqual([]);
  });
});
