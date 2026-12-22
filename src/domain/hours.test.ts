import { describe, expect, it } from 'vitest';
import { formatHours, hoursBand, HOURS_BANDS, isEstimateConfirmation, weeklyHours } from './hours';
import { dayTotals } from './aggregate';
import { weekPeriod } from './dates';
import { activityTypeId } from './ids';
import { estimate, planned, session, typesMap } from './test-helpers';

const WEEK = weekPeriod('2026-11-11'); // ma 9.11. – su 15.11.
const TRAINING = activityTypeId('football_training');
const RECESS = activityTypeId('school_recess');
const M = { light: 0, moderate: 0, vigorous: 0 };
const recess = estimate({ category: 'school_recess', weekdayMin: 60, weekendMin: 0, validFrom: '2026-01-01' });
const commute = estimate({ category: 'commute', weekdayMin: 20, weekendMin: 0, validFrom: '2026-01-01' });

const base = { period: WEEK, sessions: [], planned: [], estimates: [], flags: [], types: typesMap(), today: '2026-11-15' };

describe('viikon liikuntatunnit', () => {
  it('arvio = suunnitellut + perusarvio; toteuma = kirjatut + perusarvio puuttuville', () => {
    const plans = ['2026-11-10', '2026-11-12', '2026-11-14'].map((date) => planned({ date, activityTypeId: TRAINING, durationMin: 90 }));
    const sessions = [
      session({ date: '2026-11-10', activityTypeId: TRAINING, durationMin: 85, minutes: M }),
      session({ date: '2026-11-12', activityTypeId: TRAINING, durationMin: 90, minutes: M }),
    ];
    const h = weeklyHours({ ...base, planned: plans, sessions, estimates: [recess, commute] });
    // Arvio: 3 × 90 = 270 + välitunnit 5 × 60 = 300 + koulumatka 5 × 20 = 100 → 670
    expect(h.expected).toEqual({ sessions: 270, estimate: 400 });
    expect(h.expectedMin).toBe(670);
    // Toteuma: 85 + 90 = 175 + perusarviot (ei kirjauksia näissä kategorioissa) 400 → 575
    expect(h.actual).toEqual({ sessions: 175, estimate: 400 });
    expect(h.actualMin).toBe(575);
    expect(h.byCategory.map((c) => c.category)).toEqual(['hobby', 'school_recess', 'commute']);
    expect(h.byCategory[0]).toMatchObject({ expected: { sessions: 270, estimate: 0 }, actual: { sessions: 175, estimate: 0 } });
    expect(formatHours(h.expectedMin)).toBe('11,2 h');
  });

  it('korvausperiaate (8.12.2026): kirjattu välituntikerta ei korvaa arviota, vain arkiliikunnan vahvistus korvaa', () => {
    const s = session({ date: '2026-11-11', activityTypeId: RECESS, durationMin: 40, minutes: M });
    const h = weeklyHours({ ...base, sessions: [s], estimates: [recess] });
    const wed = h.days.find((d) => d.date === '2026-11-11')!;
    expect(wed).toMatchObject({ expectedMin: 60, actualMin: 100, actualLoggedMin: 40, pendingEstimateMin: 60 });
    expect(h.actual).toEqual({ sessions: 40, estimate: 300 });
    const conf = session({ date: '2026-11-11', activityTypeId: RECESS, durationMin: 40, minutes: M, estimateConfirmed: true });
    const h2 = weeklyHours({ ...base, sessions: [conf], estimates: [recess] });
    expect(h2.days.find((d) => d.date === '2026-11-11')).toMatchObject({ actualMin: 40, pendingEstimateMin: 0 });
    expect(h2.actual).toEqual({ sessions: 40, estimate: 240 });
  });

  it('suunnitelma ei korvaa saman kategorian perusarviota arviossa (8.12.2026)', () => {
    const hobbyEst = estimate({ category: 'hobby', weekdayMin: 30, weekendMin: 30, validFrom: '2026-01-01' });
    const h = weeklyHours({ ...base, estimates: [hobbyEst], planned: [planned({ date: '2026-11-10', activityTypeId: TRAINING, durationMin: 90 })] });
    expect(h.expected).toEqual({ sessions: 90, estimate: 7 * 30 });
  });

  it('kesken oleva viikko: tulevat päivät eivät kerrytä toteumaa; arvio tähän mennessä', () => {
    const h = weeklyHours({ ...base, today: '2026-11-11', estimates: [recess] });
    expect(h.expectedMin).toBe(300);
    expect(h.expectedToDateMin).toBe(180);
    expect(h.actualMin).toBe(180);
    expect(h.days.filter((d) => d.future)).toHaveLength(4);
  });

  it('sairaspäivänä toteumaan ei lisätä perusarviota, arvio säilyy', () => {
    const flags = [{ id: 'f', profileId: 'p1', date: '2026-11-11', reason: 'sick' as const, updatedAt: 'x', updatedBy: 'd' }];
    const h = weeklyHours({ ...base, estimates: [recess], flags });
    const wed = h.days.find((d) => d.date === '2026-11-11')!;
    expect(wed).toMatchObject({ expectedMin: 60, actualMin: 0, flagged: true });
    expect(h.actualMin).toBe(240);
  });

  it('poistetut kerrat ja suunnitelmat ohitetaan', () => {
    const h = weeklyHours({
      ...base,
      planned: [planned({ date: '2026-11-10', durationMin: 90, deletedAt: 'x' })],
      sessions: [session({ date: '2026-11-10', durationMin: 60, minutes: M, deletedAt: 'x' })],
    });
    expect(h.expectedMin).toBe(0);
    expect(h.actualMin).toBe(0);
    expect(h.byCategory).toEqual([]);
  });
});

describe('arvio koko viikolle (ennuste)', () => {
  // Keskiviikko 11.11.: ma ja ti menneitä, ke tänään, to–su tulevia.
  const today = '2026-11-11';
  it('= toteutunut + avoimet suunnitelmat + loppuviikon perusarvio; ylimääräinen kirjaus mukana', () => {
    const plans = [
      planned({ date: '2026-11-10', activityTypeId: TRAINING, durationMin: 90, status: 'done' }),
      planned({ date: '2026-11-12', activityTypeId: TRAINING, durationMin: 90 }),
      planned({ date: '2026-11-14', activityTypeId: TRAINING, durationMin: 60 }),
    ];
    const sessions = [
      session({ date: '2026-11-10', activityTypeId: TRAINING, durationMin: 90, minutes: M }),
      // suunnittelematon turnaus maanantaina
      session({ date: '2026-11-09', activityTypeId: activityTypeId('football_tournament'), durationMin: 300, minutes: M }),
    ];
    const h = weeklyHours({ ...base, today, planned: plans, sessions, estimates: [recess] });
    // toteutunut: 300 + 90 + välitunnit ma–ke 3 × 60 = 570; avoimet: 90 + 60 = 150; perusarvio to–pe 2 × 60 = 120
    expect(h.forecast).toEqual({ actual: 570, openPlans: 150, estimateAhead: 120 });
    expect(h.forecastMin).toBe(840);
    expect(h.actualMin).toBe(570);
    // suunnitelma (vertailukohta): kolme suunniteltua kertaa + välitunnit 5 × 60, ei turnausta
    expect(h.expectedMin).toBe(90 + 90 + 60 + 300);
    // päiväkohtainen arkiliikunta näkyy myös tulevilla arkipäivillä, ei viikonloppuna (0 min)
    const est = Object.fromEntries(h.days.map((d) => [d.date, d.estimateMin]));
    expect(est).toMatchObject({ '2026-11-09': 60, '2026-11-11': 60, '2026-11-12': 60, '2026-11-13': 60, '2026-11-14': 0 });
    expect(h.days.find((d) => d.date === '2026-11-12')!.estimateCategories).toEqual(['school_recess']);
  });

  it('saman kategorian suunniteltu tai kirjattu kerta ei piilota arkiliikuntariviä (8.12.2026)', () => {
    const play = estimate({ category: 'self_directed', weekdayMin: 30, weekendMin: 120, validFrom: '2026-01-01' });
    // Uinti on omaehtoista: lauantaille suunniteltu uinti tulee ennusteessa arvion rinnalle.
    const swim = planned({ date: '2026-11-14', activityTypeId: activityTypeId('swimming'), durationMin: 60 });
    const h = weeklyHours({ ...base, today, planned: [swim], estimates: [play] });
    const sat = h.days.find((d) => d.date === '2026-11-14')!;
    const sun = h.days.find((d) => d.date === '2026-11-15')!;
    expect(sat.estimateMin).toBe(120);
    expect(sat.forecastMin).toBe(180);
    expect(sat).toMatchObject({ pendingEstimateMin: 120, pendingEstimateCategories: ['self_directed'] });
    expect(sun).toMatchObject({ pendingEstimateMin: 120, estimateMin: 120 });
    // Tänään sama: rivi näyttää arvion, kunnes kerta kirjataan.
    const h2 = weeklyHours({ ...base, today: '2026-11-14', planned: [swim], estimates: [play] });
    expect(h2.days.find((d) => d.date === '2026-11-14')!.pendingEstimateMin).toBe(120);
    const s = session({ date: '2026-11-14', activityTypeId: activityTypeId('swimming'), durationMin: 60, minutes: M });
    const h3 = weeklyHours({ ...base, today: '2026-11-14', planned: [swim], sessions: [s], estimates: [play] });
    expect(h3.days.find((d) => d.date === '2026-11-14')!.pendingEstimateMin).toBe(120);
  });

  it('"Ei tehty" pudottaa kerran pois; kuittaamaton mennyt kerta on mukana, kunnes se merkitään', () => {
    const open = planned({ date: '2026-11-10', activityTypeId: TRAINING, durationMin: 90 });
    const h1 = weeklyHours({ ...base, today, planned: [open] });
    expect(h1.forecast.openPlans).toBe(90);
    const h2 = weeklyHours({ ...base, today, planned: [{ ...open, status: 'skipped' }] });
    expect(h2.forecastMin).toBe(0);
    // kirjattu saman kategorian kerta samana päivänä: kuittaamatonta ei lasketa toiseen kertaan
    const s = session({ date: '2026-11-10', activityTypeId: TRAINING, durationMin: 80, minutes: M });
    const h3 = weeklyHours({ ...base, today, planned: [open], sessions: [s] });
    expect(h3.forecastMin).toBe(80);
  });

  it('kaksi saman kategorian kertaa: toisen kuittaus ei pudota toista ennusteesta (1.1.218)', () => {
    const today = '2026-11-10';
    const a = planned({ id: 'a', date: today, activityTypeId: TRAINING, durationMin: 60 });
    const b = planned({ id: 'b', date: today, activityTypeId: TRAINING, durationMin: 60 });
    expect(weeklyHours({ ...base, today, planned: [a, b] }).forecastMin).toBe(120);
    const done = session({ date: today, activityTypeId: TRAINING, durationMin: 60, minutes: M, plannedSessionId: 'a' });
    const h = weeklyHours({ ...base, today, planned: [{ ...a, status: 'done' }, b], sessions: [done] });
    expect(h.forecastMin).toBe(120);
    expect(h.forecast).toMatchObject({ actual: 60, openPlans: 60 });
    // Verryttely ja arjen vahvistus eivät myöskään pudota avointa kertaa.
    const warm = session({ id: 'w:x', date: today, activityTypeId: TRAINING, durationMin: 15, minutes: M, linkedTo: 'x' });
    expect(weeklyHours({ ...base, today, planned: [b], sessions: [warm] }).forecast.openPlans).toBe(60);
  });

  it('avoimen suunnitelman reipas ja rasittava osuus lajin tehoprofiilista (tuleville päiville kaavioon)', () => {
    const today = '2026-11-12';
    const types = typesMap();
    const shares = types.get(TRAINING)!.shares;
    const open = planned({ date: '2026-11-14', activityTypeId: TRAINING, durationMin: 90 });
    const h = weeklyHours({ ...base, today, planned: [open, { ...open, id: 'x', status: 'skipped' }] });
    const sat = h.days.find((d) => d.date === '2026-11-14')!;
    expect(sat.openPlanMvpa).toBe(Math.round(90 * shares.moderate) + Math.round(90 * shares.vigorous));
    expect(sat.openPlanMvpa).toBeGreaterThan(0);
    expect(sat.openPlanMvpa).toBeLessThanOrEqual(90);
    expect(h.days.find((d) => d.date === '2026-11-13')!.openPlanMvpa).toBe(0);
  });

  it('mennyt viikko: arvio = toteuma', () => {
    const s = session({ date: '2026-11-10', activityTypeId: TRAINING, durationMin: 80, minutes: M });
    const h = weeklyHours({ ...base, sessions: [s], estimates: [recess] });
    expect(h.forecastMin).toBe(h.actualMin);
  });
});

describe('viikon liikuntamäärän luokat', () => {
  it('rajat kuuluvat ylempään luokkaan; 20 h ja yli on ylin', () => {
    const at = (h: number) => hoursBand(h * 60).label;
    expect(at(0)).toBe('Alle suosituksen');
    expect(at(6.99)).toBe('Alle suosituksen');
    expect(at(7)).toBe('Suosituksen mukainen');
    expect(at(10)).toBe('Aktiivinen');
    expect(at(11.9)).toBe('Aktiivinen');
    expect(at(12)).toBe('Erittäin aktiivinen');
    expect(at(15)).toBe('Paljon liikuntaa');
    expect(at(20)).toBe('Erittäin suuri liikuntamäärä');
    expect(at(40)).toBe('Erittäin suuri liikuntamäärä');
    expect(HOURS_BANDS).toHaveLength(6);
  });
});

describe('arkiliikunta päiväkohtaisesti', () => {
  it('vahvistettu (kirjattu) tai "ei tänä päivänä" (0 min) korvaa perusarvion sinä päivänä', async () => {
    const { dayTotals } = await import('./aggregate');
    const types = typesMap();
    const zero = session({ date: '2026-11-11', activityTypeId: RECESS, durationMin: 0, minutes: M, estimateConfirmed: true });
    const h = weeklyHours({ ...base, sessions: [zero], estimates: [recess] });
    expect(h.days.find((d) => d.date === '2026-11-11')).toMatchObject({ actualMin: 0 });
    expect(h.actual.estimate).toBe(4 * 60);
    const t = dayTotals('2026-11-11', [zero], [recess], types);
    expect(t.estimatedCategories).toEqual([]);
  });
});

describe('arkiliikunnan vahvistus', () => {
  const M = { sedentary: 0, light: 30, moderate: 0, vigorous: 0 };
  it('tunnistetaan merkinnästä ja aiemmista muistiinpanoista, ei tavallisesta kirjauksesta', () => {
    expect(isEstimateConfirmation(session({ date: '2026-11-10', minutes: M, estimateConfirmed: true }))).toBe(true);
    expect(isEstimateConfirmation(session({ date: '2026-11-10', minutes: M, effort: 0, muscle: false, bone: false, note: 'Arkiliikunta vahvistettu' }))).toBe(true);
    expect(isEstimateConfirmation(session({ date: '2026-11-10', minutes: M, effort: 0, muscle: false, bone: false }))).toBe(false);
  });
});

describe('treenin verryttely Harrastukseen (17.11.2026)', () => {
  const play = estimate({ category: 'self_directed', weekdayMin: 60, weekendMin: 60, validFrom: '2026-01-01' });
  const training = session({ id: 's1', date: '2026-11-10', activityTypeId: TRAINING, durationMin: 90, minutes: { light: 30, moderate: 40, vigorous: 20 } });
  const warmup = session({ id: 'w:s1', linkedTo: 's1', date: '2026-11-10', activityTypeId: activityTypeId('football_self'), durationMin: 15, minutes: { light: 5, moderate: 10, vigorous: 0 } });
  const own = session({ id: 's2', date: '2026-11-10', activityTypeId: activityTypeId('football_self'), durationMin: 20, minutes: { light: 5, moderate: 15, vigorous: 0 } });

  it('verryttely ei korvaa omaehtoisen arviota, vaan menee treenin kanssa Harrastukseen', () => {
    const t = dayTotals('2026-11-10', [training, warmup], [play], typesMap());
    expect(t.byCategory.hobby).toMatchObject({ source: 'logged', durationMin: 105 });
    expect(t.byCategory.self_directed).toMatchObject({ source: 'estimate', durationMin: 60 });
    const h = weeklyHours({ ...base, sessions: [training, warmup], estimates: [play] });
    expect(h.byCategory.find((c) => c.category === 'hobby')!.actual.sessions).toBe(105);
    expect(h.byCategory.find((c) => c.category === 'self_directed')!.actual).toEqual({ sessions: 0, estimate: 7 * 60 });
  });

  it('erillinen omatoiminen lajiharjoittelu on omaehtoista ja tulee leikkiarvion päälle', () => {
    const t = dayTotals('2026-11-10', [training, own], [play], typesMap());
    expect(t.byCategory.self_directed).toMatchObject({ source: 'logged', durationMin: 20, addedEstimate: { durationMin: 60 } });
    expect(t.estimatedCategories).toEqual(['self_directed']);
    expect(t.movingCombined).toBe(90 + 20 + 60);
    const h = weeklyHours({ ...base, sessions: [training, own], estimates: [play] });
    expect(h.byCategory.find((c) => c.category === 'self_directed')!.actual).toEqual({ sessions: 20, estimate: 7 * 60 });
  });

  it('muu omaehtoinen kerta (leikki, liikuntapuisto) ei enää korvaa arviota (8.12.2026)', () => {
    const leikki = session({ id: 's3', date: '2026-11-10', activityTypeId: activityTypeId('outdoor_play'), durationMin: 30, minutes: { light: 15, moderate: 10, vigorous: 5 } });
    const t = dayTotals('2026-11-10', [own, leikki], [play], typesMap());
    expect(t.byCategory.self_directed).toMatchObject({ source: 'logged', minutes: { light: 20, moderate: 25, vigorous: 5 }, durationMin: 50, addedEstimate: { durationMin: 60 } });
    expect(t.estimatedCategories).toEqual(['self_directed']);
  });

  it('suunniteltu lajiharjoittelu ei korvaa arviota viikon arviossa', () => {
    const p = planned({ date: '2026-11-11', activityTypeId: activityTypeId('football_self'), durationMin: 30 });
    const h = weeklyHours({ ...base, planned: [p], estimates: [play] });
    expect(h.byCategory.find((c) => c.category === 'self_directed')!.expected).toEqual({ sessions: 30, estimate: 7 * 60 });
  });
});

describe('kategorian sisältö (17.11.2026)', () => {
  it('kerrat lajeittain, verryttely, vahvistettu ja arvio; summa täsmää', () => {
    const play = estimate({ label: 'Leikki ja oma liikkuminen', category: 'self_directed', weekdayMin: 60, weekendMin: 60, validFrom: '2026-01-01' });
    const training = session({ id: 's1', date: '2026-11-10', activityTypeId: TRAINING, durationMin: 90, minutes: M });
    const warmup = session({ id: 'w:s1', linkedTo: 's1', date: '2026-11-10', activityTypeId: activityTypeId('football_self'), durationMin: 15, minutes: M });
    const own = session({ id: 's2', date: '2026-11-11', activityTypeId: activityTypeId('football_self'), durationMin: 20, minutes: M });
    const conf = session({ id: 's3', date: '2026-11-12', activityTypeId: activityTypeId('outdoor_play'), durationMin: 45, minutes: M, estimateConfirmed: true, label: 'Leikki ja oma liikkuminen' });
    const h = weeklyHours({ ...base, sessions: [training, warmup, own, conf], estimates: [play] });
    const hobby = h.byCategory.find((c) => c.category === 'hobby')!;
    expect(hobby.items.map((i) => [i.kind, i.count, i.minutes])).toEqual([
      ['session', 1, 90],
      ['warmup', 1, 15],
    ]);
    const self = h.byCategory.find((c) => c.category === 'self_directed')!;
    // Arvio 6 päivältä (12.11. vahvistettu 45), lajiharjoittelu arvion päälle.
    expect(self.items.map((i) => [i.kind, i.label, i.count, i.minutes])).toEqual([
      ['estimate', 'Leikki ja oma liikkuminen', 6, 360],
      ['confirmed', 'Leikki ja oma liikkuminen', 1, 45],
      ['session', 'Jalkapallo – omatoiminen', 1, 20],
    ]);
    for (const c of h.byCategory) expect(c.items.reduce((a, i) => a + i.minutes, 0)).toBe(c.actual.sessions + c.actual.estimate);
  });
});
