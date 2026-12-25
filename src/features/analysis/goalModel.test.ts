// Analyysin suosituskortti (25.12.2026): rengas, selite ja ruudut ikäryhmittäin.

import { describe, expect, it } from 'vitest';
import { weekPeriod } from '../../domain/dates';
import { DEFAULT_SETTINGS } from '../../domain/recommendations';
import { periodReport, type ReportInput } from '../../domain/report';
import { estimate, profile, session, typesMap } from '../../domain/test-helpers';
import { measure } from '../../domain/aggregate';
import { goalLine, goalModel } from './goalModel';

const leisure = estimate({ category: 'self_directed', weekdayMin: 100, weekendMin: 100, shares: { light: 0.5, moderate: 0.4, vigorous: 0 }, validFrom: '2026-01-01' });
const days = ['2026-11-09', '2026-11-10', '2026-11-11'];
const report = (birthYear: number, over: Partial<ReportInput> = {}) =>
  periodReport({
    profile: profile({ createdAt: '2026-11-01T10:00:00.000Z', birthYear, birthMonth: 5 }),
    period: weekPeriod('2026-11-11'),
    sessions: days.map((date) => session({ date, durationMin: 60, minutes: { light: 10, moderate: 20, vigorous: 25 }, muscle: true })),
    estimates: [leisure],
    flags: [],
    planned: [],
    types: typesMap(),
    settings: { ...DEFAULT_SETTINGS },
    today: '2026-11-15',
    ...over,
  });

describe('suosituskortti', () => {
  it('kouluikäinen: kirjattu ja arvio laskevat yhteen pääluvuksi', () => {
    const r = report(2016);
    const m = goalModel(r, { primaryView: 'logged_plus_estimate' })!;
    const s = r.evaluation.schoolAge!;
    const [logged, est] = m.legend.map((l) => parseInt(l.value.replace('+', ''), 10));
    expect(logged + est).toBe(Math.round(m.value));
    expect(m.value).toBe(s.mvpaAvg.combined.actual);
    expect(m.loggedRatio).toBe(s.mvpaAvg.logged.ratio);
    expect(m.tiles.map((t) => t.kind === 'dots' && [t.label, t.actual, t.target])).toEqual([
      ['Rasittava', 3, 3],
      ['Lihakset', 3, 3],
      ['Luusto', 0, 3],
    ]);
  });

  it('pääluku vain kirjatuista: rengas yksivärinen, arvio selitteessä', () => {
    const r = report(2016);
    const m = goalModel(r, { primaryView: 'logged' })!;
    expect(m.value).toBe(r.evaluation.schoolAge!.mvpaAvg.logged.actual);
    expect(m.loggedRatio).toBeUndefined();
    expect(m.legend).toHaveLength(2);
  });

  it('ilman arkiliikunnan arviota ei selitettä eikä osuutta', () => {
    const m = goalModel(report(2016, { estimates: [] }), { primaryView: 'logged_plus_estimate' })!;
    expect(m.legend).toEqual([]);
    expect(m.loggedRatio).toBeUndefined();
    expect(m.how[0]).toContain('ei ole');
  });

  it('alle kouluikäinen: täyttyneet päivät ja keskiarvot', () => {
    const r = report(2022);
    const m = goalModel(r, { primaryView: 'logged_plus_estimate' })!;
    expect(r.evaluation.earlyYears).toBeDefined();
    expect(m.unit).toBe(`/ ${r.evaluation.n} päivää`);
    expect(m.tiles.map((t) => t.kind === 'amount' && t.target)).toEqual([180, 60]);
  });

  it('aikuinen: reipas ja rasittava muodostavat pääluvun; kesken viikon tavoite tähän mennessä', () => {
    const r = report(1985, { today: '2026-11-11' });
    const m = goalModel(r, { primaryView: 'logged_plus_estimate' })!;
    const amount = (label: string) => m.tiles.flatMap((t) => (t.kind === 'amount' && t.label === label ? [t.value] : []))[0];
    expect(amount('Reipasta') + 2 * amount('Rasittavaa')).toBeCloseTo(m.value, 8);
    expect(m.target).toContain('koko viikolla 150');
    expect(m.tiles[0]).toMatchObject({ kind: 'dots', target: 2 });
  });

  it('ei vertailtavia päiviä: ei mallia', () => {
    expect(goalModel(report(2016, { sessions: [], estimates: [], today: '2026-11-08' }), { primaryView: 'logged_plus_estimate' })).toBeNull();
  });

  it('puute kerrotaan vain lähellä tavoitetta', () => {
    expect(goalLine(measure(55, 60), 'noin 5 min/pv', true)).toBe('Puuttuu noin 5 min/pv');
    expect(goalLine(measure(55, 60), 'noin 5 min/pv', false)).toBe('Puuttui noin 5 min/pv');
    expect(goalLine(measure(20, 60), 'noin 40 min/pv', true)).toBeUndefined();
    expect(goalLine(measure(70, 60), '', false)).toBeUndefined();
  });
});
