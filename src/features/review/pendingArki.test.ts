// Kuittaa kerrat -lista (25.12.2026): arkiliikunnan päivät, ryhmittely päivittäin ja seuraava henkilö.

import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import type { PlannedSession, Profile } from '../../domain/types';
import { BUILT_IN_ACTIVITY_TYPES } from '../../seed/activityTypes';
import { repo } from '../../db/repositories';
import { confirmDayEstimates } from '../week/confirmEstimates';
import { loadPendingArki, nextToReview, quickPlans, reviewDays } from './pendingArki';

const TODAY = '2026-11-13'; // perjantai
const shares = { light: 0.5, moderate: 0.25, vigorous: 0.05 };
const profile = (id: string, trackingStart = '2026-10-01') => ({ id, name: 'X', trackingStart, createdAt: '2026-10-01T08:00:00.000Z' }) as unknown as Profile;
const plan = (id: string, date: string) => ({ id, date }) as unknown as PlannedSession;
let n = 0;
let pid = '';

beforeEach(async () => {
  pid = `a${++n}`;
  await repo.initialize();
  await repo.saveEstimate(pid, { category: 'school_recess', label: 'Välitunnit', weekdayMin: 60, weekendMin: 0, shares }, '2026-10-01');
  await repo.saveEstimate(pid, { category: 'self_directed', label: 'Leikki', weekdayMin: 30, weekendMin: 90, shares }, '2026-10-01');
});

describe('kuitattava arkiliikunta', () => {
  it('viimeiset 7 päivää eiliseen asti; tämä päivä vasta illalla', async () => {
    const noon = await loadPendingArki(profile(pid), TODAY, 12 * 60);
    expect(noon.map((d) => d.date)).toEqual(['2026-11-06', '2026-11-07', '2026-11-08', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12']);
    expect(noon[1]).toEqual({ date: '2026-11-07', min: 90, categories: ['self_directed'] });
    expect(noon[0].min).toBe(90);
    expect((await loadPendingArki(profile(pid), TODAY, 18 * 60)).at(-1)!.date).toBe(TODAY);
  });

  it('vahvistettu, poissaolopäivä ja seurannan alkua edeltävä päivä puuttuvat', async () => {
    await confirmDayEstimates(pid, '2026-11-10', ['school_recess', 'self_directed']);
    await confirmDayEstimates(pid, '2026-11-11', ['school_recess']);
    await repo.setDayFlag(pid, '2026-11-12', 'sick');
    const r = await loadPendingArki(profile(pid, '2026-11-09'), TODAY, 0);
    expect(r).toEqual([
      { date: '2026-11-09', min: 90, categories: expect.arrayContaining(['school_recess', 'self_directed']) },
      { date: '2026-11-11', min: 30, categories: ['self_directed'] },
    ]);
  });
});

describe('lista', () => {
  const arki = (date: string) => ({ date, min: 60, categories: ['school_recess' as const] });

  it('kerrat ja arkiliikunta samalle päivälle, vanhin ensin', () => {
    const r = reviewDays([plan('b', '2026-11-12'), plan('a', '2026-11-02')], [arki('2026-11-11'), arki('2026-11-12')]);
    expect(r.map((d) => [d.date, d.plans.length, !!d.arki])).toEqual([
      ['2026-11-02', 1, false],
      ['2026-11-11', 0, true],
      ['2026-11-12', 1, true],
    ]);
  });

  it('ilmoituksen kerta ja sen päivä ensimmäisenä', () => {
    const r = reviewDays([plan('a', '2026-11-11'), plan('b', '2026-11-12'), plan('c', '2026-11-12')], [], 'c');
    expect(r.map((d) => d.plans.map((p) => p.id))).toEqual([['c', 'b'], ['a']]);
  });

  it('koko päivä ei kuittaa pelejä, turnauksia eikä harjoituspelejä', () => {
    const types = new Map(BUILT_IN_ACTIVITY_TYPES.map((t) => [t.id, t]));
    const ids = ['t:football_training', 't:football_game', 't:football_tournament', 't:football_friendly', 't:school_pe'];
    expect(ids.every((id) => types.has(id))).toBe(true);
    const r = quickPlans(ids.map((id) => ({ ...plan(id, TODAY), activityTypeId: id })), types);
    expect(r.map((p) => p.id)).toEqual(['t:football_training', 't:school_pe']);
  });

  it('seuraava henkilö nykyisen jälkeen, vain jos kuitattavaa on', () => {
    const ps = [{ id: '1' }, { id: '2' }, { id: '3' }];
    expect(nextToReview(ps, '1', new Map([['3', 2]]))?.id).toBe('3');
    expect(nextToReview(ps, '3', new Map([['1', 1], ['2', 1]]))?.id).toBe('1');
    expect(nextToReview(ps, '2', new Map([['2', 4]]))).toBeUndefined();
  });
});
