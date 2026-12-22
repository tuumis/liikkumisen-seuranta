// Unen seuranta (15.12.2026): suositus, kesto ja esitäyttö.

import { describe, expect, it } from 'vitest';
import { ageInMonths, defaultNight, durationShort, durationText, nightMinutes, prefillNight, sleepMinutes, sleepRecommendation, sleepStatus, tracksNaps } from './sleep';
import type { SleepLog } from './types';

const p = (birthYear: number, birthMonth = 1, extra = {}) => ({ birthYear, birthMonth, ...extra });
const log = (date: string, bedtime?: string, wake?: string, over: Partial<SleepLog> = {}): SleepLog => ({ id: `z:p:${date}`, profileId: 'p', date, bedtime, wake, updatedAt: 'x', updatedBy: 'd', ...over });

describe('sleepRecommendation', () => {
  it('ikäryhmät AASM 2016 ja NSF 2015', () => {
    const on = '2026-12-15';
    expect(sleepRecommendation(p(2026, 11), on)).toBeNull(); // alle 4 kk
    expect(sleepRecommendation(p(2026, 5), on)).toMatchObject({ minH: 12, maxH: 16, withNaps: true });
    expect(sleepRecommendation(p(2025, 1), on)).toMatchObject({ minH: 11, maxH: 14, withNaps: true });
    expect(sleepRecommendation(p(2022, 1), on)).toMatchObject({ minH: 10, maxH: 13, withNaps: true });
    expect(sleepRecommendation(p(2017, 1), on)).toMatchObject({ minH: 9, maxH: 12, withNaps: false });
    expect(sleepRecommendation(p(2011, 1), on)).toMatchObject({ minH: 8, maxH: 10 });
    expect(sleepRecommendation(p(1985, 1), on)).toMatchObject({ minH: 7, maxH: 9 });
    expect(sleepRecommendation(p(1950, 1), on)).toMatchObject({ minH: 7, maxH: 8 });
  });
  it('rajat: 6 v täyttänyt on 6–12-ryhmässä, 13 v täyttänyt 13–17-ryhmässä', () => {
    expect(sleepRecommendation(p(2020, 12), '2026-12-15')?.minH).toBe(9);
    expect(sleepRecommendation(p(2020, 12), '2026-12-14')?.minH).toBe(10);
    expect(sleepRecommendation(p(2013, 12), '2026-12-15')?.minH).toBe(8);
  });
  it('ikä kuukausina', () => {
    expect(ageInMonths(2026, 8, '2026-12-15')).toBe(4);
    expect(ageInMonths(2026, 8, '2026-12-14')).toBe(3);
  });
  it('päiväunet alle kouluikäisille', () => {
    expect(tracksNaps(p(2022, 1), '2026-12-15')).toBe(true);
    expect(tracksNaps(p(2017, 1), '2026-12-15')).toBe(false);
  });
});

describe('kesto', () => {
  it('yö yli puolenyön ja puolenyön jälkeen', () => {
    expect(nightMinutes('21:00', '07:00')).toBe(600);
    expect(nightMinutes('00:30', '07:00')).toBe(390);
    expect(nightMinutes('07:00', '07:00')).toBe(1440);
  });
  it('päiväunet vain, kun suositus sisältää ne; yötä ilman ei kestoa', () => {
    const l = log('2026-12-15', '20:00', '06:30', { napMin: 60 });
    expect(sleepMinutes(l, true)).toBe(690);
    expect(sleepMinutes(l, false)).toBe(630);
    expect(sleepMinutes(log('2026-12-15', undefined, undefined, { energy: 2 }), true)).toBeNull();
  });
  it('tila suositukseen nähden ja teksti', () => {
    const rec = { minH: 9, maxH: 12, withNaps: false, label: '', source: '' };
    expect(sleepStatus(539, rec)).toBe('below');
    expect(sleepStatus(540, rec)).toBe('within');
    expect(sleepStatus(721, rec)).toBe('above');
    expect(durationText(630)).toBe('10 h 30 min');
    expect(durationText(540)).toBe('9 h');
    expect(durationShort(770)).toBe('12 h 50');
    expect(durationShort(540)).toBe('9 h');
    expect(durationShort(45)).toBe('45 min');
    expect(durationText(45)).toBe('45 min');
  });
});

describe('esitäyttö', () => {
  const rec = { minH: 9, maxH: 12, withNaps: false, label: '', source: '' };
  it('oletus suositusvälin keskeltä, herätys 7.00', () => {
    expect(defaultNight(rec)).toEqual({ bedtime: '20:30', wake: '07:00' });
    expect(defaultNight({ minH: 10, maxH: 13, withNaps: true, label: '', source: '' })).toEqual({ bedtime: '21:00', wake: '07:00' });
    expect(defaultNight(null)).toEqual({ bedtime: '23:00', wake: '07:00' });
  });
  it('samanlainen aamu ensin (arki / viikonloppu), sitten viimeisin', () => {
    const logs = [log('2026-12-12', '22:00', '09:00'), log('2026-12-14', '20:45', '06:45'), log('2026-12-13', undefined, undefined, { energy: 3 })];
    expect(prefillNight(logs, '2026-12-15', rec)).toEqual({ bedtime: '20:45', wake: '06:45', from: 'same' }); // ti ← ma
    expect(prefillNight(logs, '2026-12-19', rec)).toEqual({ bedtime: '22:00', wake: '09:00', from: 'same' }); // la ← la
    expect(prefillNight([log('2026-12-14', '20:45', '06:45')], '2026-12-19', rec).from).toBe('last');
    expect(prefillNight([log('2026-11-01', '20:45', '06:45')], '2026-12-15', rec).from).toBe('default');
  });
});

describe('clockFi', () => {
  it('piste ja ei etunollaa', async () => {
    const { clockFi } = await import('./sleep');
    expect(clockFi('06:45')).toBe('6.45');
    expect(clockFi('21:30')).toBe('21.30');
    expect(clockFi('00:15')).toBe('0.15');
  });
});

describe('unirytmi ja kuittaamattomat yöt (1.1.213)', () => {
  const rec = { minH: 9, maxH: 12, withNaps: false, label: '', source: '' };
  it('rytmi ensin, aamun viikonpäivän mukaan; päiväunet mukana', async () => {
    const { rhythmFromTwo, rhythmIndex } = await import('./sleep');
    const r = rhythmFromTwo({ bedtime: '20:30', wake: '07:00', napMin: 60 }, { bedtime: '21:30', wake: '08:30' });
    expect(r.days).toHaveLength(7);
    expect(rhythmIndex('2026-12-14')).toBe(0); // ma
    expect(rhythmIndex('2026-12-20')).toBe(6); // su
    const logs = [log('2026-12-14', '22:00', '06:00')];
    expect(prefillNight(logs, '2026-12-15', rec, r)).toEqual({ bedtime: '20:30', wake: '07:00', napMin: 60, from: 'rhythm' });
    expect(prefillNight(logs, '2026-12-19', rec, r)).toEqual({ bedtime: '21:30', wake: '08:30', napMin: undefined, from: 'rhythm' });
    expect(prefillNight(logs, '2026-12-15', rec, undefined).from).toBe('same');
  });
  it('kuittaamatta viikon ajalta, vain ensimmäisen kirjatun yön jälkeen', async () => {
    const { missedNights } = await import('./sleep');
    expect(missedNights([], '2026-12-15')).toEqual([]);
    const logs = [log('2026-12-11', '20:30', '07:00'), log('2026-12-13', '20:30', '07:00'), log('2026-12-14', undefined, undefined, { energy: 2 })];
    expect(missedNights(logs, '2026-12-15')).toEqual(['2026-12-12', '2026-12-14']);
    const old = [log('2026-11-20', '20:30', '07:00')];
    expect(missedNights(old, '2026-12-15')).toEqual([]); // tauko: ei listaa
  });
});

describe('nukkumaanmenosuositus (1.1.213)', () => {
  const rec = { minH: 9, maxH: 12, withNaps: false, label: '', source: '' };
  it('turnaus klo 9: herätys 7.30, nukkumaan tavallisen yön verran aiemmin', async () => {
    const { bedtimeAdvice } = await import('./sleep');
    const a = bedtimeAdvice([{ title: 'Treeni', start: '17:00' }, { title: 'Turnaus', start: '09:00' }], { bedtime: '21:30', wake: '08:30' }, rec)!;
    expect(a.event.title).toBe('Turnaus');
    expect(a).toMatchObject({ wakeBy: '07:30', bedtime: '20:30', nightMin: 660, fromRec: false });
  });
  it('ei suositusta, jos herätys ei aikaistu tai menolla ei ole kellonaikaa', async () => {
    const { bedtimeAdvice } = await import('./sleep');
    expect(bedtimeAdvice([{ title: 'Koulu', start: '08:15' }], { bedtime: '20:30', wake: '06:45' }, rec)).toBeNull();
    expect(bedtimeAdvice([{ title: 'Peli', start: '08:10' }], { bedtime: '20:30', wake: '06:45' }, rec)).toBeNull(); // 6.40: alle vartin
    expect(bedtimeAdvice([{ title: 'Peli', start: '08:00' }], { bedtime: '20:30', wake: '06:45' }, rec)?.wakeBy).toBe('06:30');
    expect(bedtimeAdvice([{ title: 'X', start: '' }], { bedtime: '20:30', wake: '07:00' }, rec)).toBeNull();
    expect(bedtimeAdvice([{ title: 'X', start: '08:00' }], { bedtime: '20:30', wake: '07:00' }, null)).toBeNull();
  });
  it('lyhyt tavallinen yö nostetaan suosituksen alarajaan; päiväunelliset; valmistautumisaika', async () => {
    const { bedtimeAdvice } = await import('./sleep');
    expect(bedtimeAdvice([{ title: 'Peli', start: '08:00' }], { bedtime: '22:30', wake: '07:00' }, rec, 60)).toBeNull(); // 7.00 ei ole aiempi
    const b = bedtimeAdvice([{ title: 'Peli', start: '08:00' }], { bedtime: '22:30', wake: '07:00' }, rec, 90)!;
    expect(b).toMatchObject({ wakeBy: '06:30', bedtime: '21:30', nightMin: 540, fromRec: true });
    const kid = bedtimeAdvice([{ title: 'Uinti', start: '09:00' }], { bedtime: '20:00', wake: '08:00', napMin: 60 }, { minH: 10, maxH: 13, withNaps: true, label: '', source: '' })!;
    expect(kid).toMatchObject({ wakeBy: '07:30', bedtime: '19:30', nightMin: 720 });
  });
});

describe('lähtöaika nukkumaanmenosuosituksessa (1.1.214)', () => {
  const rec = { minH: 9, maxH: 12, withNaps: false, label: '', source: '' };
  it('herätys lähtöajasta miinus aamutoimet; aikaisimman herätyksen vaativa meno', async () => {
    const { bedtimeAdvice } = await import('./sleep');
    const a = bedtimeAdvice([{ title: 'Turnaus', start: '09:00', depart: '07:45' }, { title: 'Muu', start: '08:30' }], { bedtime: '21:00', wake: '08:00' }, rec)!;
    expect(a).toMatchObject({ wakeBy: '06:45', byDepart: true, leadMin: 60 });
    expect(a.event.title).toBe('Turnaus');
    expect(bedtimeAdvice([{ title: 'X', depart: '07:00' }], { bedtime: '21:00', wake: '08:00' }, rec, 90, 30)?.wakeBy).toBe('06:30');
  });
});

describe('tarkennukset (1.1.218)', () => {
  it('näppäilyvirheet: sama aika, hyvin lyhyt ja hyvin pitkä yö', async () => {
    const { nightIssue } = await import('./sleep');
    expect(nightIssue('21:00', '21:00')).toBe('same');
    expect(nightIssue('07:00', '20:30')).toBeNull(); // 13 h 30 min: vielä mahdollinen pienelle lapselle
    expect(nightIssue('07:00', '22:30')).toBe('long');
    expect(nightIssue('05:00', '07:00')).toBe('short');
    expect(nightIssue('20:30', '07:00')).toBeNull();
  });
  it('unirytmin oletus osuu ikäsuositukseen', async () => {
    const { defaultRhythm } = await import('./sleep');
    for (const year of [2022, 2017, 2011, 1985, 1950]) {
      const rec = sleepRecommendation(p(year), '2026-12-15')!;
      for (const d of defaultRhythm(rec).days) expect(sleepStatus(nightMinutes(d.bedtime, d.wake), rec), `${year} ${d.bedtime}`).toBe('within');
    }
    expect(nightMinutes(defaultRhythm(sleepRecommendation(p(2011), '2026-12-15')).days[0].bedtime, '07:00')).toBe(540);
    expect(defaultRhythm(null, true).days[0]).toEqual({ bedtime: '22:30', wake: '06:30' });
  });
  it('suositeltu nukkumaanmeno ohi: illalla ja puolenyön jälkeinen suositus', async () => {
    const { bedtimeLateMin } = await import('./sleep');
    expect(bedtimeLateMin('20:30', 20 * 60)).toBe(0);
    expect(bedtimeLateMin('20:30', 21 * 60 + 15)).toBe(45);
    expect(bedtimeLateMin('00:30', 23 * 60)).toBe(0);
  });
  it('jaksaminen ja saman päivän liikunta: tavallinen määrä (mediaani) tasoittain', async () => {
    const { energyActivity } = await import('./sleep');
    const logs = [log('2026-12-01', undefined, undefined, { energy: 3 }), log('2026-12-02', undefined, undefined, { energy: 3 }), log('2026-12-03', undefined, undefined, { energy: 1 }), log('2026-12-04', undefined, undefined, { energy: 1, deletedAt: 'x' })];
    const min: Record<string, number> = { '2026-12-01': 90, '2026-12-02': 30, '2026-12-04': 60 };
    const a = energyActivity(logs, (d) => min[d] ?? 0, '2026-12-01', '2026-12-05');
    expect(a.days).toHaveLength(5);
    expect(a.rated).toBe(3);
    expect(a.by[3]).toEqual({ days: 2, typicalMin: 60 });
    expect(a.by[1]).toEqual({ days: 1, typicalMin: 0 });
    // Kuluva päivä on vielä kesken: ei mukana tavallisessa määrässä.
    expect(energyActivity(logs, (d) => min[d] ?? 0, '2026-12-01', '2026-12-03', '2026-12-03').by[1].days).toBe(0);
    const three = ['2026-12-01', '2026-12-02', '2026-12-03'].map((d) => log(d, undefined, undefined, { energy: 2 }));
    const m: Record<string, number> = { '2026-12-01': 60, '2026-12-02': 420, '2026-12-03': 75 };
    expect(energyActivity(three, (d) => m[d], '2026-12-01', '2026-12-03').by[2].typicalMin).toBe(75);
    expect(a.days[3]).toEqual({ date: '2026-12-04', minutes: 60 });
  });
});
