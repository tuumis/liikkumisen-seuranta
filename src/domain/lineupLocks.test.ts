// Useampi lukittu paikka pelaajalle (27.12.2026).
import { describe, expect, it } from 'vitest';
import { computeLineup, lineupStats, LINES, lockConflicts, lockCrowding, lockList, resolveLocks, roleIn, swapInSegment, type LineupPlayer, type LineupSettings } from './lineup';

const players = (n: number): LineupPlayer[] => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, positions: i < 2 ? ['gk'] : [], skills: {} }));
const base = (over: Partial<LineupSettings> = {}): LineupSettings => ({ players: players(10), games: [25, 25, 25], format: '7v7', intervalMin: 5, develop: false, ...over });
const roles = (r: { games: { segments: Parameters<typeof roleIn>[0][] }[] }, gi: number, id: string) => new Set(r.games[gi].segments.map((s) => roleIn(s, id)).filter(Boolean));

describe('useampi lukittu paikka', () => {
  it('luettelo: vakiojärjestys, tuplat ja tuntemattomat pois; vanha yksittäinen arvo toimii', () => {
    expect(lockList(['mid', 'def', 'mid', 'zz'])).toEqual(['def', 'mid']);
    expect(lockList('def')).toEqual(['def']);
    expect(lockList('free')).toEqual([]);
    expect(lockList(undefined)).toEqual([]);
    expect(resolveLocks({ a: ['mid', 'def'] }, [null, { a: 'fwd' }, { a: 'free' }, { a: ['fwd', 'mid'] }], 4)).toEqual([{ a: ['def', 'mid'] }, { a: ['fwd'] }, undefined, { a: ['mid', 'fwd'] }]);
  });

  it('pelaaja pysyy sallituilla paikoilla, myös pelikohtaisesti ja rajojen kanssa', () => {
    for (const limits of [{}, { maxStint: 15, maxBench: 10 }, { restEach: true }, { halves: true }]) {
      const locks = resolveLocks({ p5: ['def', 'mid'], p6: ['mid', 'fwd'] }, [null, { p5: 'fwd' }, null], 3);
      const r = computeLineup(base({ locks, ...limits }));
      expect(lockConflicts(r.games, locks)).toEqual([]);
      for (const gi of [0, 2]) for (const x of roles(r, gi, 'p5')) expect(['def', 'mid']).toContain(x);
      expect([...roles(r, 1, 'p5')]).toEqual(['fwd']);
      expect(r.games.every((g) => g.segments.every((s) => LINES.reduce((a, l) => a + s[l].length, 0) === 6))).toBe(true);
    }
  });

  it('kahdelle linjalle lukittuja on yhtä aikaa kentällä enintään linjojen paikkojen verran', () => {
    // 2-3-1: puolustukseen ja keskikentälle mahtuu 5; seitsemän on rajattu niille.
    const locks = resolveLocks(Object.fromEntries(['p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9'].map((id) => [id, ['def', 'mid']])), undefined, 3);
    for (const limits of [{}, { maxStint: 15, maxBench: 15 }]) {
      const r = computeLineup(base({ locks, formation: [2, 3, 1], ...limits }));
      expect(lockConflicts(r.games, locks)).toEqual([]);
      const c = lockCrowding(r.games, locks);
      expect(c).toHaveLength(1);
      expect(c[0]).toMatchObject({ lines: ['def', 'mid'], slots: 5, games: [0, 1, 2] });
      expect(c[0].ids).toHaveLength(7);
    }
  });

  it('väljä ja tiukka lukitus yhdessä: väljempi antaa tilaa', () => {
    const locks = resolveLocks({ p3: 'def', p4: 'def', p5: ['def', 'mid'] }, undefined, 3);
    const r = computeLineup(base({ locks, formation: [2, 3, 1] }));
    expect(lockConflicts(r.games, locks)).toEqual([]);
    expect(lockCrowding(r.games, locks)).toEqual([]);
    expect(lineupStats(r.games, players(10)).totals.get('p5')!.lines.mid).toBeGreaterThan(0);
  });

  it('maali ja kenttäpaikka: mukana maalivahtivuoroissa ja muuten sallitulla paikalla; vain maali = aina maalissa', () => {
    const locks = resolveLocks({ p5: ['gk', 'def'], p1: ['def'], p2: ['def', 'mid'] }, undefined, 3);
    const r = computeLineup(base({ locks }));
    expect(r.games.every((g) => g.segments[0].gk === 'p5')).toBe(true); // muut maalivahdit on rajattu kentälle
    const rot = resolveLocks({ p5: ['gk', 'def'] }, undefined, 3);
    const r2 = computeLineup(base({ locks: rot }));
    expect(new Set(r2.games.map((g) => g.segments[0].gk))).toEqual(new Set(['p1', 'p2', 'p5']));
    expect(lockConflicts(r2.games, rot)).toEqual([]);
    expect(computeLineup(base({ locks: resolveLocks({ p7: 'gk', p5: ['gk', 'def'] }, undefined, 3) })).games.map((g) => g.segments[0].gk)).toEqual(['p7', 'p7', 'p7']);
  });

  it('ristiriitojen syyt: maalivahti, toinen maalissa, linjaa ei ole, paikat eivät riitä', () => {
    const reasons = (over: Partial<LineupSettings>, l: Parameters<typeof resolveLocks>[0]) => {
      const locks = resolveLocks(l, undefined, 3);
      return lockConflicts(computeLineup(base({ locks, ...over })).games, locks);
    };
    expect(reasons({ keepers: ['p5'] }, { p5: ['def', 'mid'] })).toEqual([{ id: 'p5', allowed: ['def', 'mid'], placed: ['gk'], reason: 'keeper', segments: 5, games: [0] }]);
    expect(reasons({}, { p1: 'gk', p2: 'gk' }).every((c) => c.reason === 'keeperTaken')).toBe(true);
    const seven = Object.fromEntries(players(7).slice(1).map((p) => [p.id, ['def', 'mid'] as const]));
    const c = reasons({ players: players(7), keepers: ['p1', 'p1', 'p1'] }, seven);
    expect(c.length).toBeGreaterThan(0);
    expect(c.every((x) => x.reason === 'crowded' && x.placed.join() === 'fwd')).toBe(true);
    const g = { segments: [{ minutes: 10, def: ['a'], mid: [], fwd: ['b'] }] };
    expect(lockConflicts([g], [{ b: ['mid'] }])[0].reason).toBe('noSlots');
  });

  it('käsin vaihto näkyy ristiriitana, jo pelattu osa ei', () => {
    const locks = resolveLocks({ p5: ['def', 'mid'] }, undefined, 3);
    const { games } = computeLineup(base({ locks }));
    const si = games[1].segments.findIndex((s) => roleIn(s, 'p5'));
    const s = games[1].segments[si];
    games[1] = { ...games[1], segments: games[1].segments.map((x, i) => (i === si ? swapInSegment(s, 'p5', s.fwd[0]) : x)) };
    expect(lockConflicts(games, locks)).toMatchObject([{ id: 'p5', placed: ['fwd'], segments: 1, games: [1] }]);
    expect(lockConflicts(games, locks, { game: 1, sec: si * 300 })).toHaveLength(1);
    expect(lockConflicts(games, locks, { game: 1, sec: si * 300 + 60 })).toEqual([]);
    expect(lockConflicts(games, locks, { game: 2, sec: 0 })).toEqual([]);
  });

  it('muodostelman ehdotus antaa paikat kahdelle linjalle rajatuille', () => {
    const locks = resolveLocks(Object.fromEntries(players(10).slice(3).map((p) => [p.id, ['def', 'mid']])), undefined, 3);
    const r = computeLineup(base({ locks, formation: undefined }));
    expect(r.games[0].segments[0].fwd.length).toBe(1);
  });
});
