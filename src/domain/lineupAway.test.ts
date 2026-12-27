// Mukana vain osassa peleistä (27.12.2026): peliaika on osuus niistä peleistä, joissa pelaaja on.
import { describe, expect, it } from 'vitest';
import { gameSheet } from './gameSheet';
import { computeLineup, fullGamePlayers, inGameOf, limitIssues, LINES, lineupStats, lockCrowding, partGamesText, planLineup, roleIn, type GameAway, type LineupGame, type LineupPlayer } from './lineup';
import { gamePlayedMinutes } from './lineupActual';
import { permuteLineupGames } from './lineupOrder';
import { replanRest } from './lineupReplan';
import { playRows, seasonRows } from './lineupSeason';

const P = (id: string, positions: LineupPlayer['positions'] = ['def', 'mid', 'fwd']): LineupPlayer => ({ id, positions, skills: {} });
const squad = [P('mv', ['gk']), ...['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => P(id))];
const set = { players: squad, games: [24, 24, 24], format: '7v7' as const, develop: false };
const field = (g: LineupGame, id: string) => g.segments.reduce((s, x) => s + (LINES.some((l) => x[l].includes(id)) ? x.minutes : 0), 0);
const sum = (games: LineupGame[], id: string, from = 0) => games.slice(from).reduce((s, g) => s + field(g, id), 0);
const away: GameAway = [['h'], null, null];

describe('pelikohtaiset poissaolot', () => {
  it('ei ole poissa olevassa pelissä kentällä eikä maalissa, ja kentällinen on täysi', () => {
    const r = computeLineup({ ...set, away });
    for (const s of r.games[0].segments) {
      expect(roleIn(s, 'h')).toBeUndefined();
      expect(s.def.length + s.mid.length + s.fwd.length).toBe(6);
    }
    expect(sum(r.games, 'h', 1)).toBeGreaterThan(0);
  });

  it('saa osuuden omista peleistään: muita ei jätetä hänen takiaan, eikä hän pelaa enempää kuin muut', () => {
    for (const intervalMin of [3, 4, 6])
      for (const a of [away, [null, null, ['h']], [null, ['h'], null], [['h'], null, ['h']]] as GameAway[]) {
        const games = planLineup({ ...set, intervalMin, formation: [2, 3, 1], away: a });
        const own = [0, 1, 2].filter((gi) => !a[gi]?.includes('h'));
        const mine = own.reduce((s, gi) => s + field(games[gi], 'h'), 0);
        const others = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => own.reduce((s, gi) => s + field(games[gi], id), 0));
        const avg = others.reduce((x, y) => x + y, 0) / others.length;
        // Jaksot ovat kokonaisia, joten ero keskiarvoon on enintään noin yksi vaihtoväli.
        expect(Math.abs(mine - avg)).toBeLessThanOrEqual(intervalMin + 1);
        const day = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => sum(games, id));
        expect(Math.max(...day) - Math.min(...day)).toBeLessThanOrEqual(intervalMin);
      }
  });

  it('kaksi samassa pelissä poissa ja painotus: osuudet säilyvät', () => {
    const a: GameAway = [['g', 'h'], null, null];
    const games = planLineup({ ...set, intervalMin: 3, formation: [2, 3, 1], away: a, weights: { h: 'less' } });
    expect(sum(games, 'h', 1)).toBeLessThan(sum(games, 'g', 1));
    expect(sum(games, 'g', 1) - sum(games, 'h', 1)).toBeLessThanOrEqual(15);
    expect(lineupStats(games, squad, { h: 'less' }, false, undefined, a).spread).toBeLessThanOrEqual(6);
  });

  it('tyhjät poissaolot eivät muuta laskentaa', () => {
    expect(computeLineup({ ...set, away: [null, [], undefined] })).toEqual(computeLineup(set));
  });

  it('käsin valittu maalivahti, joka ei ole pelissä, korvataan', () => {
    const r = computeLineup({ ...set, away: [['mv'], null, null], keepers: ['mv', 'mv', 'mv'] });
    expect(r.games[0].segments.every((s) => s.gk && s.gk !== 'mv')).toBe(true);
    expect(r.games[1].segments[0].gk).toBe('mv');
  });

  it('puoliajalle valittu poissa oleva maalivahti: ensimmäinen jatkaa', () => {
    const r = computeLineup({ ...set, halves: true, away: [['a'], null, null], keepers2: ['a', undefined, undefined] });
    expect(new Set(r.games[0].segments.map((s) => s.gk))).toEqual(new Set(['mv']));
  });

  it('liian vähän pelaajia yhdessä pelissä: pelataan vajaalla, muut pelit ennallaan täysiä', () => {
    const r = computeLineup({ ...set, away: [['a', 'b', 'c', 'd', 'e'], null, null] });
    expect(r.games[0].segments[0].def.length + r.games[0].segments[0].mid.length + r.games[0].segments[0].fwd.length).toBeLessThanOrEqual(4);
    expect(r.games[1].segments.every((s) => s.def.length + s.mid.length + s.fwd.length === 6)).toBe(true);
    const none = computeLineup({ ...set, away: [squad.map((p) => p.id), null, null] });
    expect(none.games[0].segments.every((s) => !s.gk && !s.def.length && !s.mid.length && !s.fwd.length)).toBe(true);
    expect(sum(none.games, 'a')).toBeGreaterThan(0);
  });

  it('rajat ja Kaikki käyvät vaihdossa toimivat, eikä poissa oltu peli ole vaihtoaikaa', () => {
    const players = [...squad, P('i')];
    const r = computeLineup({ ...set, players, intervalMin: 4, maxStint: 16, maxBench: 8, restEach: true, away });
    expect(limitIssues(r.games, players.map((p) => p.id), 16, 8, away)).toEqual([]);
    expect(limitIssues(r.games, ['h'], undefined, 8).map((x) => x.id)).toEqual(['h']); // ilman tietoa poissaolosta olisi ylitys
    expect(fullGamePlayers(r.games, players.map((p) => p.id), away)).toEqual([]);
  });

  it('lukitut paikat: poissa oleva ei vuorottele linjalla', () => {
    const games = planLineup({ ...set, intervalMin: 4, formation: [2, 3, 1], away });
    const lk = { a: ['fwd' as const], h: ['fwd' as const] };
    expect(lockCrowding(games, [lk, lk, lk], away).map((c) => c.games)).toEqual([[1, 2]]);
  });

  it('ero vertaa osuuksia: osan päivästä mukana ollut ei kasvata eroa', () => {
    const r = computeLineup({ ...set, intervalMin: 3, away });
    const ok = lineupStats(r.games, squad, undefined, false, undefined, away);
    expect(ok.spread).toBeLessThanOrEqual(4);
    expect(ok.totals.get('h')!.bench).toBeLessThan(lineupStats(r.games, squad).totals.get('h')!.bench);
  });
});

describe('poissaolot kesken päivän ja kaudella', () => {
  const plan = computeLineup({ ...set, intervalMin: 4, away });
  it('loppupäivän uudelleenlaskennassa poissa ollut ei saa hyvitystä poissa oltuun peliin', () => {
    const r = replanRest({ plan: plan.games, at: { game: 1, sec: 0 }, players: squad, format: '7v7', intervalMin: 4, formations: plan.formations, away });
    expect(r.games[0]).toEqual(plan.games[0]);
    const others = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => sum(r.games, id, 1));
    expect(Math.abs(sum(r.games, 'h', 1) - others.reduce((x, y) => x + y, 0) / 7)).toBeLessThanOrEqual(5);
  });
  it('kesken pelin lähteneen paikalle ei tule pelistä poissa oleva', () => {
    const on = plan.games[0].segments[1].mid[0];
    const r = replanRest({ plan: plan.games, at: { game: 0, sec: 6 * 60 }, players: squad.filter((p) => p.id !== on), format: '7v7', intervalMin: 4, formations: plan.formations, away });
    for (const s of r.games[0].segments) expect(roleIn(s, 'h')).toBeUndefined();
  });
  it('kauden tasaosuus lasketaan vain omista peleistä', () => {
    const day = { present: squad.map((p) => p.id), games: plan.games, away };
    const h = seasonRows([day]).get('h')!;
    expect(h.fair).toBe(32); // 2 peliä × 24 min × 6 paikkaa / 9 pelaajaa
    expect(h.days).toBe(1);
    expect(seasonRows([{ ...day, away: undefined }]).get('h')!.fair).toBe(48);
    const p = playRows([day]);
    expect(p.get('h')!.fairPlay).toBe(37); // 2 × 24 × 7 / 9
    expect(p.get('a')!.fairPlay).toBe(58); // + 24 × 7 / 8
    // Kaikista peleistä poissa ollut ei ollut mukana.
    expect(seasonRows([{ ...day, away: [['h'], ['h'], ['h']] }]).get('h')?.days ?? 0).toBe(0);
  });
  it('pikakirjaus ei ehdota minuutteja peliin, jossa pelaaja ei ole', () => {
    const ids = squad.map((p) => p.id);
    expect(gamePlayedMinutes(plan.games, undefined, 0, 'h', ids, away)).toBeUndefined();
    expect(gamePlayedMinutes(plan.games, undefined, 1, 'h', ids, away)).toBeDefined();
  });
});

describe('poissaolojen tekstit ja järjestys', () => {
  it('pelit tekstinä', () => {
    const t = (a: GameAway, n: number) => partGamesText(a, n, 'x');
    expect(t([null, null], 2)).toBeUndefined();
    expect(partGamesText(undefined, 3, 'x')).toBeUndefined();
    expect(t([['x'], null], 2)).toBe('peli 2');
    expect(t([['x'], null, null], 3)).toBe('pelit 2 ja 3');
    expect(t([['x'], null, null, null], 4)).toBe('pelit 2–4');
    expect(t([null, ['x'], null, null], 4)).toBe('pelit 1, 3 ja 4');
    expect(t([['x']], 1)).toBe('ei pelejä');
  });
  it('mukana olevat pelissä', () => {
    expect(inGameOf(squad, away, 0)).toHaveLength(8);
    expect(inGameOf(squad, away, 1)).toBe(squad);
  });
  it('siirtyvät pelien mukana, kun järjestys muuttuu', () => {
    const g = (m: number) => ({ segments: [{ minutes: m, def: [], mid: [], fwd: [] }] });
    const l = permuteLineupGames({ games: [g(1), g(2), g(3)], gameLengths: [1, 2, 3], gameAway: [['h'], null, null] }, [2, 0, 1]);
    expect(l.gameAway).toEqual([null, ['h'], null]);
  });
  it('Pelit ja pelaajat -listassa pelaajan pelit', () => {
    const s = gameSheet({ title: 'T', when: 'su', games: [{ name: 'Peli 1', length: '20 min' }, { name: 'Peli 2', length: '20 min' }], players: [{ name: 'Aino', number: 7, games: 'peli 2' }, { name: 'Ella' }] });
    expect(s.players).toEqual(['7 Aino (peli 2)', 'Ella']);
  });
});
