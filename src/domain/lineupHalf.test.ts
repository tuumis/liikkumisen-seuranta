// Puoliaika (27.12.2026): jaksot, maalivahti, rajat, loppupäivän laskenta ja pelikello.
import { describe, expect, it } from 'vitest';
import { clockView, gameTime, gameWalkthrough, halfSeconds, newClock, plannedChanges, startClock, startSecondHalf, toHalfTime } from './gameClock';
import { gameDayState } from './gameDay';
import { computeLineup, fullGamePlayers, gameLengthText, gameParts, halfSegment, limitIssues, lineupStats, LINES, type LineupGame, type LineupPlayer, type LineupSettings } from './lineup';
import { replanRest, splitAt, swapNow } from './lineupReplan';
import { permuteLineupGames } from './lineupOrder';

const players = (n: number, gk = 2): LineupPlayer[] => Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, positions: i < gk ? ['gk', 'def'] : [], skills: {} }));
const base = (over: Partial<LineupSettings> = {}): LineupSettings => ({ players: players(10), games: [50], format: '7v7', intervalMin: 5, develop: false, halves: true, ...over });
const keepersOf = (g: LineupGame) => gameParts(g).map((p) => [...new Set(p.map((s) => s.gk))]);
const okSegments = (g: LineupGame, n = 6) =>
  g.segments.every((s) => {
    const ids = [s.gk, ...LINES.flatMap((l) => s[l])];
    return ids.length === n + 1 && new Set(ids).size === ids.length;
  });

describe('puoliaika suunnitelmassa', () => {
  it('puoliaika on aina jakson raja, myös parittomilla pituuksilla', () => {
    for (const [len, interval] of [[50, 5], [50, 7], [50, 0], [45, 6], [25, 4], [60, 12]] as const) {
      const g = computeLineup(base({ games: [len], intervalMin: interval })).games[0];
      expect(g.half).toBe(Math.ceil(len / 2));
      expect(halfSegment(g)).toBeGreaterThan(0);
      expect(g.segments.reduce((a, s) => a + s.minutes, 0)).toBe(len);
      expect(okSegments(g)).toBe(true);
    }
    expect(gameLengthText(computeLineup(base()).games[0])).toBe('2 × 25 min');
    expect(gameLengthText(computeLineup(base({ games: [25] })).games[0])).toBe('13 + 12 min');
    expect(gameLengthText(computeLineup(base({ halves: false })).games[0])).toBe('50 min');
  });

  it('ilman puoliaikaa tulos on ennallaan eikä merkintää tule', () => {
    const g = computeLineup(base({ halves: false })).games[0];
    expect('half' in g).toBe(false);
    expect(halfSegment(g)).toBeUndefined();
  });

  it('maalivahti: sama, valittu tai vuorotellen toinen', () => {
    expect(keepersOf(computeLineup(base()).games[0])).toEqual([['p1'], ['p1']]);
    expect(keepersOf(computeLineup(base({ keepers: ['p3'], keepers2: ['p5'] })).games[0])).toEqual([['p3'], ['p5']]);
    expect(keepersOf(computeLineup(base({ keepers2: ['auto'] })).games[0])).toEqual([['p1'], ['p2']]);
    // Poissa oleva valinta → sama maalivahti jatkaa.
    expect(keepersOf(computeLineup(base({ keepers2: ['zz'] })).games[0])).toEqual([['p1'], ['p1']]);
    // Yhden jakson pelissä valinnalla ei ole vaikutusta.
    expect(keepersOf(computeLineup(base({ halves: false, keepers2: ['p5'] })).games[0])).toEqual([['p1']]);
    // Kaksi peliä: puolikkaat vuorot tasaavat kierron.
    const two = computeLineup(base({ games: [50, 50], keepers2: ['auto', 'auto'], players: players(10, 4) })).games;
    expect(new Set(two.flatMap((g) => keepersOf(g).flat())).size).toBe(4);
  });

  it('maalivahdin vaihtuessa kenttäaika pysyy tasaisena ja kokoonpanot ehjinä', () => {
    const s = base({ keepers2: ['auto'] });
    const g = computeLineup(s).games[0];
    expect(okSegments(g)).toBe(true);
    const st = lineupStats([g], s.players);
    expect(st.totals.get('p1')!.gk).toBe(25);
    expect(st.totals.get('p2')!.gk).toBe(25);
    expect(st.totals.get('p1')!.field).toBeGreaterThan(0);
    expect(st.spread).toBeLessThanOrEqual(10);
  });

  it('tauko katkaisee yhtäjaksoisen ajan', () => {
    const seg = (gk: string, d: string) => ({ minutes: 10, gk, def: [d], mid: [], fwd: [] });
    const g: LineupGame = { segments: [seg('g', 'a'), seg('g', 'a'), seg('g', 'a'), seg('g', 'a')], half: 20 };
    expect(limitIssues([g], ['a', 'b'], 20, 20)).toEqual([]);
    expect(limitIssues([{ segments: g.segments }], ['a'], 20, undefined)[0].minutes).toBe(40);
  });

  it('rajat ja kaikki käyvät vaihdossa toteutuvat puoliajoittain', () => {
    for (const keepers2 of [undefined, ['auto' as const]]) {
      const s = base({ maxStint: 15, maxBench: 10, restEach: true, keepers2 });
      const { games } = computeLineup(s);
      const ids = s.players.map((p) => p.id);
      expect(okSegments(games[0])).toBe(true);
      expect(limitIssues(games, ids, 15, 10)).toEqual([]);
      expect(fullGamePlayers(games, ids)).toEqual([]);
      expect(lineupStats(games, s.players, undefined, true, 15).spread).toBeLessThanOrEqual(10);
    }
    const plain = computeLineup(base({ restEach: true })).games;
    expect(fullGamePlayers(plain, players(10).map((p) => p.id))).toEqual([]);
  });

  it('ehdotettu vaihtoväli sovitetaan puoliajan pituuteen', () => {
    const r = computeLineup(base({ intervalMin: undefined }));
    expect(r.intervalMin).toBeLessThanOrEqual(12);
    expect(gameParts(r.games[0]).every((p) => p.reduce((a, s) => a + s.minutes, 0) === 25)).toBe(true);
  });
});

describe('puoliaika kesken päivän', () => {
  const s = base({ keepers2: ['auto'] });
  const { games, formations } = computeLineup(s);
  const run = (sec: number, over: Partial<Parameters<typeof replanRest>[0]> = {}) =>
    replanRest({ plan: games, at: { game: 0, sec }, players: s.players.filter((p) => p.id !== 'p7'), format: '7v7', intervalMin: 5, formations, keepers2: ['auto'], ...over });

  it('ensimmäisellä puoliajalla: puoliaika ja sen maalivahti säilyvät', () => {
    const r = run(12 * 60);
    expect(r.games[0].half).toBe(25);
    expect(halfSegment(r.games[0])).toBeGreaterThan(0);
    expect(keepersOf(r.games[0])).toEqual([['p1'], ['p2']]);
    expect(r.games[0].segments.slice(r.from).every((x) => !LINES.some((l) => x[l].includes('p7')))).toBe(true);
  });

  it('puoliajalla: toisen puoliajan maalivahti ei vaihdu takaisin', () => {
    const r = run(25 * 60);
    expect(r.from).toBe(halfSegment(games[0]));
    expect(keepersOf(r.games[0])).toEqual([['p1'], ['p2']]);
    expect(keepersOf(run(25 * 60, { keepers2: ['p5'] }).games[0])).toEqual([['p1'], ['p5']]);
    expect(keepersOf(run(25 * 60, { keepers2: undefined }).games[0])).toEqual([['p1'], ['p1']]);
  });

  it('toisella puoliajalla ja uudella vaihtovälillä', () => {
    const r = run(33 * 60);
    expect(r.games[0].half).toBe(25);
    expect(keepersOf(r.games[0])).toEqual([['p1'], ['p2']]);
    const re = run(12 * 60, { relength: 10 }).games[0];
    expect(halfSegment(re)).toBeGreaterThan(0);
    expect(re.segments.reduce((a, x) => a + x.minutes, 0)).toBe(50);
  });

  it('katkaisu ja nopea vaihto säilyttävät puoliajan', () => {
    expect(splitAt(games, { game: 0, sec: 720 }).games[0].half).toBe(25);
    const h = halfSegment(games[0])!;
    const seg = games[0].segments[h];
    const off = s.players.map((p) => p.id).find((id) => id !== seg.gk && !LINES.some((l) => seg[l].includes(id)))!;
    const r = swapNow(games, { game: 0, sec: 1500 }, seg.def[0], off);
    expect(r.from).toBe(h);
    expect(r.games[0].half).toBe(25);
    expect(r.games[0].segments[h].def).toContain(off);
  });

  it('pelien järjestys siirtää toisen puoliajan maalivahdin', () => {
    const l = { games: [{ segments: [], half: 10 }, { segments: [] }], gameLengths: [20, 25], keepers2: ['auto', null] as ('auto' | null)[] };
    const o = permuteLineupGames(l, [1, 0]);
    expect(o.keepers2).toEqual([null, 'auto']);
    expect(o.games[1].half).toBe(10);
  });
});

describe('puoliaika pelikellossa', () => {
  const seg = (gk: string, def: string, fwd: string) => ({ minutes: 5, gk, def: [def], mid: [], fwd: [fwd] });
  // 2 × 10 min: vaihdot 5:00, puoliajalla (maalivahti vaihtuu) ja 15:00.
  const g: LineupGame = { segments: [seg('g', 'a', 'b'), seg('g', 'c', 'b'), seg('b', 'c', 'g'), seg('b', 'a', 'g')], half: 10 };

  it('pysähtyy puoliaikaan ja jatkuu vasta aloituksesta', () => {
    let s = { ...startClock(newClock(), 0), acked: 1 };
    expect(clockView(g, s, 590_000)).toMatchObject({ period: 1, warn: false, due: false });
    expect(clockView(g, s, 590_000).atHalf).toBeUndefined();
    // Kello jäi käymään 40 s yli: aika pysyy puoliajassa ja tauko lasketaan oikeasta hetkestä.
    const v = clockView(g, s, 640_000);
    expect(v).toMatchObject({ t: 600, atHalf: true, due: false, ended: false, seg: 2, fieldSeg: 2 });
    expect(v.change).toMatchObject({ fromSeg: 1, toSeg: 2, at: 600 });
    s = toHalfTime(g, s, 640_000);
    expect(s).toMatchObject({ elapsed: 600, runningSince: null, breakFrom: 600_000 });
    expect(gameTime(g, s, 900_000)).toBe(600);
    s = startSecondHalf(g, s, 1_000_000);
    expect(s).toEqual({ game: 0, elapsed: 600, runningSince: 1_000_000, acked: 2, second: true });
    const w = clockView(g, s, 1_060_000);
    expect(w).toMatchObject({ t: 660, period: 2, due: false, fieldSeg: 2 });
    expect(w.change?.at).toBe(900);
    expect(clockView(g, s, 1_700_000).ended).toBe(true);
  });

  it('puoliaika voidaan viheltää ennen aikaa, ja kuittaamaton vaihto yhdistyy puoliajan vaihtoon', () => {
    const s = toHalfTime(g, startClock(newClock(), 0), 570_000, true);
    expect(s).toMatchObject({ elapsed: 600, breakFrom: 570_000 });
    const v = clockView(g, s, 580_000);
    expect(v.change?.fromSeg).toBe(0);
    expect(v.change?.change.outs).toEqual(['a']);
  });

  it('ilman puoliaikaa kello toimii ennallaan', () => {
    const one = { segments: g.segments };
    const s = startClock(newClock(), 0);
    expect(halfSeconds(one)).toBeUndefined();
    expect(toHalfTime(one, s, 700_000)).toBe(s);
    expect(clockView(one, s, 700_000)).toMatchObject({ t: 700, due: true });
    expect(clockView(one, s, 700_000).period).toBeUndefined();
  });

  it('pelipäivän tila, vaihtolista ja pelin kulku tietävät puoliajan', () => {
    const run = startClock(newClock(), 0);
    expect(gameDayState([{ seconds: 1200, half: 600 }], run, 700_000, 0)).toEqual({ current: 0, phase: 'half', t: 600 });
    expect(gameDayState([{ seconds: 1200, half: 600 }], startSecondHalf(g, run, 700_000), 760_000, 0)).toEqual({ current: 0, phase: 'live', t: 660 });
    expect(plannedChanges(g).map((c) => [c.minute, !!c.half])).toEqual([[5, false], [10, true], [15, false]]);
    expect(gameWalkthrough(g, ['a', 'b', 'c', 'g']).half).toEqual({ seg: 2, sec: 600 });
  });
});
