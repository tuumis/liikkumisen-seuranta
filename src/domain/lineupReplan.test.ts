// Muutokset kesken päivän (1.1.153).
import { describe, expect, it } from 'vitest';
import { computeLineup, lineupStats, roleIn, type LineupPlayer } from './lineup';
import { ackAfter, replanRest, splitAt, swapNow } from './lineupReplan';

const P = (id: string, positions: LineupPlayer['positions']): LineupPlayer => ({ id, positions, skills: {} });
const squad = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id, i) => P(id, i === 0 ? ['gk'] : i % 2 ? ['def', 'mid'] : ['mid', 'fwd']));
const base = computeLineup({ players: squad, games: [20, 20, 20], format: '5v5', intervalMin: 5, develop: false });

describe('splitAt', () => {
  it('katkaisee käynnissä olevan jakson täysiin minuutteihin', () => {
    const r = splitAt(base.games, { game: 1, sec: 7 * 60 + 10 });
    expect(r.split).toBe(true);
    expect(r.from).toBe(2);
    expect(r.games[1].segments.map((s) => s.minutes)).toEqual([5, 2, 3, 5, 5]);
    expect(r.games[0]).toBe(base.games[0]);
  });
  it('jakson rajalla ei katkaista; pelin jälkeen ei mitään tulevaa', () => {
    expect(splitAt(base.games, { game: 0, sec: 600 })).toMatchObject({ from: 2, split: false });
    expect(splitAt(base.games, { game: 0, sec: 0 })).toMatchObject({ from: 0, split: false });
    expect(splitAt(base.games, { game: 0, sec: 20 * 60 })).toMatchObject({ from: 4, split: false });
  });
});

describe('replanRest', () => {
  const settings = { format: '5v5' as const, intervalMin: base.intervalMin, formations: base.formations };
  it('pelattu osa pysyy ja poistunut ei pelaa enää', () => {
    const gone = base.games[1].segments[1].fwd[0] ?? base.games[1].segments[1].def[0];
    const left = squad.filter((p) => p.id !== gone);
    const r = replanRest({ plan: base.games, at: { game: 1, sec: 7 * 60 }, players: left, ...settings });
    expect(r.games[0]).toEqual(base.games[0]);
    expect(r.games[1].segments.slice(0, 2)).toEqual([base.games[1].segments[0], { ...base.games[1].segments[1], minutes: 2 }]);
    for (const [gi, g] of r.games.entries())
      g.segments.forEach((s, si) => {
        if (gi > 1 || (gi === 1 && si >= r.from)) expect(roleIn(s, gone)).toBeUndefined();
      });
    // Minuutit pysyvät pelin pituisina.
    expect(r.games.map((g) => g.segments.reduce((a, s) => a + s.minutes, 0))).toEqual([20, 20, 20]);
  });
  it('kenttäaika tasataan koko päivälle, myös myöhään tulleelle', () => {
    const early = squad.slice(0, 6);
    const p0 = computeLineup({ players: early, games: [20, 20, 20], format: '5v5', intervalMin: 5, develop: false });
    const r = replanRest({ plan: p0.games, at: { game: 1, sec: 0 }, players: squad, format: '5v5', intervalMin: 5, formations: p0.formations });
    const st = lineupStats(r.games, squad);
    const late = st.totals.get('h')!.field;
    expect(late).toBeGreaterThan(0);
    // Myöhään tulleet pelaavat tasaväliseen kahden pelin aikana vähintään yhtä paljon kuin keskiarvo niissä peleissä.
    const fieldLater = (id: string) => r.games.slice(1).reduce((a, g) => a + g.segments.reduce((b, s) => b + (roleIn(s, id) && roleIn(s, id) !== 'gk' ? s.minutes : 0), 0), 0);
    expect(fieldLater('h')).toBeGreaterThanOrEqual(Math.min(...early.map((p) => fieldLater(p.id))));
  });
  it('käynnissä olevan pelin maalivahti pysyy', () => {
    const gk = base.games[1].segments[0].gk!;
    const r = replanRest({ plan: base.games, at: { game: 1, sec: 6 * 60 }, players: squad, ...settings });
    for (const s of r.games[1].segments) expect(s.gk).toBe(gk);
  });
});

describe('swapNow', () => {
  it('vaihtaa vain käynnissä olevan jakson loppuosan', () => {
    const s1 = base.games[0].segments[1];
    const onField = s1.def[0];
    const bench = squad.find((p) => !roleIn(s1, p.id))!.id;
    const r = swapNow(base.games, { game: 0, sec: 6 * 60 }, onField, bench);
    expect(r.split).toBe(true);
    expect(roleIn(r.games[0].segments[1], onField)).toBe('def');
    expect(roleIn(r.games[0].segments[2], bench)).toBe('def');
    expect(roleIn(r.games[0].segments[2], onField)).toBeUndefined();
    expect(r.games[0].segments[3]).toEqual(base.games[0].segments[2]);
  });
});

describe('replanRest: käynnissä oleva jakso', () => {
  it('vain poistunut korvataan samalle paikalle, muut pysyvät', () => {
    const s1 = base.games[0].segments[1];
    const gone = s1.mid[0];
    const r = replanRest({ plan: base.games, at: { game: 0, sec: 7 * 60 }, players: squad.filter((p) => p.id !== gone), format: '5v5', intervalMin: 5, formations: base.formations });
    const rest = r.games[0].segments[r.from];
    expect(rest.minutes).toBe(3);
    expect(rest.def).toEqual(s1.def);
    expect(rest.fwd).toEqual(s1.fwd);
    expect(rest.gk).toBe(s1.gk);
    expect(rest.mid).toHaveLength(s1.mid.length);
    expect(rest.mid).not.toContain(gone);
    expect(rest.mid.filter((id) => !s1.mid.includes(id))).toHaveLength(1);
  });
  it('mukaan tullut ei muuta käynnissä olevaa jaksoa', () => {
    const six = squad.slice(0, 7);
    const p0 = computeLineup({ players: six, games: [20, 20], format: '5v5', intervalMin: 5, develop: false });
    const r = replanRest({ plan: p0.games, at: { game: 0, sec: 7 * 60 }, players: squad.slice(0, 8), format: '5v5', intervalMin: 5, formations: p0.formations });
    const { minutes: _m1, ...a } = r.games[0].segments[r.from];
    const { minutes: _m2, ...b } = p0.games[0].segments[1];
    expect(a).toEqual(b);
    expect(r.games.slice(0).flatMap((g) => g.segments).some((s) => roleIn(s, 'h'))).toBe(true);
  });
});

describe('vaihtovälin muutos kesken päivän (M2)', () => {
  const settings = { format: '5v5' as const, intervalMin: base.intervalMin, formations: base.formations };
  it('tulevat pelit ja käynnissä olevan pelin loppuaika jaetaan uudella välillä; pelattu osa pysyy', () => {
    const r = replanRest({ plan: base.games, at: { game: 1, sec: 7 * 60 }, players: squad, ...settings, relength: 10 });
    expect(r.games[0]).toEqual(base.games[0]);
    // Peli 2: pelattu 5 + 2, korjattu loppujakso 3, loput 10 min uudella välillä.
    expect(r.games[1].segments.map((s) => s.minutes)).toEqual([5, 2, 3, 10]);
    expect(r.games[2].segments.map((s) => s.minutes)).toEqual([10, 10]);
    const same = replanRest({ plan: base.games, at: { game: 1, sec: 7 * 60 }, players: squad, ...settings });
    expect(same.games[2].segments.map((s) => s.minutes)).toEqual([5, 5, 5, 5]);
  });
});

describe('ackAfter', () => {
  const clock = { game: 1, elapsed: 420, runningSince: null, acked: 1 };
  it('nopea vaihto kuitataan heti; loppupäivän muutos jää kuitattavaksi', () => {
    expect(ackAfter(clock, { games: [], from: 2, split: true }, true).acked).toBe(2);
    expect(ackAfter(clock, { games: [], from: 2, split: true }, false)).toBe(clock);
    expect(ackAfter(clock, { games: [], from: 1, split: false }, false).acked).toBe(0);
    expect(ackAfter(clock, { games: [], from: 3, split: false }, false)).toBe(clock);
  });
});

describe('maalivahti pois ilman vaihtopelaajaa (L2)', () => {
  it('maaliin siirtyy kenttäpelaaja, mieluiten maalivahdiksi merkitty; kenttä pelaa vajaalla', () => {
    // 5 pelaajaa 5v5:ssä: ei vaihtopelaajia.
    const five = [P('k', ['gk']), P('x', ['def', 'gk']), P('y', ['mid']), P('z', ['fwd']), P('w', ['def'])];
    const p0 = computeLineup({ players: five, games: [20], format: '5v5', intervalMin: 5, develop: false });
    const gk = p0.games[0].segments[0].gk!;
    const rest = five.filter((p) => p.id !== gk);
    const r = replanRest({ plan: p0.games, at: { game: 0, sec: 7 * 60 }, players: rest, format: '5v5', intervalMin: 5, formations: p0.formations });
    expect(r.split).toBe(true);
    const seg = r.games[0].segments[r.from];
    expect(seg.gk).toBeDefined();
    expect(seg.gk).not.toBe(gk);
    expect(r.gkFrom).toBe(seg.gk);
    if (gk !== 'x') expect(seg.gk).toBe('x');
    expect(seg.def.length + seg.mid.length + seg.fwd.length).toBe(3);
    // Loppupelissä maali on aina täytetty.
    for (const s of r.games[0].segments.slice(r.from)) expect(s.gk).toBeDefined();
  });
  it('vaihtopelaaja korvaa maalivahdin ensin, eikä kenttäpelaajaa siirretä', () => {
    const gk = base.games[1].segments[1].gk!;
    const r = replanRest({ plan: base.games, at: { game: 1, sec: 7 * 60 }, players: squad.filter((p) => p.id !== gk), format: '5v5', intervalMin: base.intervalMin, formations: base.formations });
    expect(r.gkFrom).toBeUndefined();
    expect(r.games[1].segments[r.from].gk).toBeDefined();
  });
});
