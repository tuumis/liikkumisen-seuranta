// Arkiliikunnan pikavahvistus (25.12.2026): päivän avoimet arviot kerralla, jo tarkistettuihin ei kosketa.

import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { repo } from '../../db/repositories';
import { confirmDayEstimates } from './confirmEstimates';

const DAY = '2026-11-11'; // keskiviikko
const shares = { light: 0.5, moderate: 0.25, vigorous: 0.05 };
const cats = ['school_recess', 'self_directed'] as const;
let n = 0;
let pid = '';

const rows = async (date = DAY) => (await repo.sessionsInRange(pid, date, date)).map((s) => ({ min: s.durationMin, label: s.label, conf: s.estimateConfirmed }));

beforeEach(async () => {
  pid = `p${++n}`;
  await repo.initialize();
  await repo.saveEstimate(pid, { category: 'school_recess', label: 'Välitunnit', weekdayMin: 60, weekendMin: 0, shares }, '2026-11-02');
  await repo.saveEstimate(pid, { category: 'self_directed', label: 'Leikki', weekdayMin: 45, weekendMin: 90, shares }, '2026-11-02');
});

describe('arkiliikunnan pikavahvistus', () => {
  it('vahvistaa kaikki avoimet arviot arvion minuuteilla ja teholla', async () => {
    const ids = await confirmDayEstimates(pid, DAY, [...cats]);
    expect(ids).toHaveLength(2);
    expect((await rows()).sort((a, b) => b.min - a.min)).toEqual([
      { min: 60, label: 'Välitunnit', conf: true },
      { min: 45, label: 'Leikki', conf: true },
    ]);
    const [s] = (await repo.sessionsInRange(pid, DAY, DAY)).filter((x) => x.label === 'Välitunnit');
    expect(s.minutes.moderate).toBe(15);
  });

  it('ei koske jo muutettuun arvioon eikä kirjaa sitä toiseen kertaan', async () => {
    const [first] = (await confirmDayEstimates(pid, DAY, ['self_directed']))!;
    const s = (await repo.sessionsInRange(pid, DAY, DAY)).find((x) => x.id === first)!;
    await repo.updateSession(first, { activityTypeId: s.activityTypeId, date: DAY, effort: 0, muscle: false, bone: false, label: s.label, shares, durationMin: 10 });
    expect(await confirmDayEstimates(pid, DAY, [...cats])).toHaveLength(1);
    expect((await rows()).map((r) => r.min).sort()).toEqual([10, 60]);
  });

  it('kaksoisnapautus kirjaa arviot vain kerran', async () => {
    const r = await Promise.all([confirmDayEstimates(pid, DAY, [...cats]), confirmDayEstimates(pid, DAY, [...cats])]);
    expect(r.filter((x) => x === undefined)).toHaveLength(1);
    expect(await rows()).toHaveLength(2);
  });

  it('viikonloppuna 0 min arviota ei kirjata', async () => {
    expect(await confirmDayEstimates(pid, '2026-11-14', [...cats])).toHaveLength(1);
    expect((await rows('2026-11-14')).map((r) => r.min)).toEqual([90]);
  });

  it('kumoaminen palauttaa arvioksi, ja päivän voi vahvistaa uudelleen', async () => {
    for (const id of (await confirmDayEstimates(pid, DAY, [...cats]))!) await repo.deleteSession(id);
    expect(await rows()).toHaveLength(0);
    expect(await confirmDayEstimates(pid, DAY, [...cats])).toHaveLength(2);
  });
});
