import { describe, expect, it } from 'vitest';
import { lineOrder, sideSpot, type SimPlayer } from '../features/games/LineupSimulation';
import { swapInSegment, type LineupGame, type LineupSegment } from './lineup';
import { replanRest, splitAt } from './lineupReplan';
import { allPlaced, carrySides, clearSides, hasFixedSides, placeSide, placeSides, swapSides, type ShownOrder } from './lineupSides';
import { basisKey } from './tacticsBoard';

const players: SimPlayer[] = [
  { id: 'a', name: 'Aino', foot: 'left' },
  { id: 'b', name: 'Eino', foot: 'right' },
  { id: 'c', name: 'Ella', foot: 'right' },
  { id: 'd', name: 'Lumi' },
];
const roster = new Map(players.map((p, i) => [p.id, i]));
const by = (sides: Record<string, 'left' | 'right'> = {}) => new Map(players.map((p) => [p.id, { ...p, side: sides[p.id] }]));
const shown = (sides?: Record<string, 'left' | 'right'>): ShownOrder => (s, line) => lineOrder(s, line, by(sides), roster);
const seg = (mid: string[], fwd: string[] = []): LineupSegment => ({ minutes: 5, def: [], mid, fwd });
const spot = (s: LineupSegment, id: string, sides?: Record<string, 'left' | 'right'>) => sideSpot(s, id, by(sides), roster);

describe('laidat ruutu kerrallaan', () => {
  it('käyttäjän tapaus: kahdelle valittu oikea laita, ja yhteisen jakson voi silti asettaa', () => {
    const sides = { b: 'right', c: 'right' } as const;
    const s = seg(['b', 'c']);
    expect(spot(s, 'b', sides)).toBe('left'); // ennen: jompikumpi jää aina vasemmalle
    const fixed = placeSide(s, 'b', 'right', shown(sides));
    expect(spot(fixed, 'b', sides)).toBe('right');
    expect(spot(fixed, 'c', sides)).toBe('left');
    expect(fixed.fixed).toEqual(['mid']);
    expect(s).toEqual(seg(['b', 'c'])); // alkuperäinen ei muutu
  });

  it('kolmen linja: keskelle ja laidalle, muut pysyvät', () => {
    const s = seg(['a', 'd', 'b']);
    expect(lineOrder(placeSide(s, 'a', 'right', shown()), 'mid', by(), roster)).toEqual(['b', 'd', 'a']);
    expect(lineOrder(placeSide(s, 'a', 'center', shown()), 'mid', by(), roster)).toEqual(['d', 'a', 'b']);
    expect(placeSide(seg(['a', 'b']), 'a', 'center', shown())).toEqual(seg(['a', 'b']));
    expect(placeSide(seg(['a'], ['b']), 'a', 'left', shown())).toEqual(seg(['a'], ['b']));
    expect(placeSide(s, 'zz', 'left', shown())).toBe(s);
  });

  it('koko peli ja kaikki pelit; viimeisin valinta pätee', () => {
    const games: LineupGame[] = [{ segments: [seg(['a', 'b']), seg(['a', 'c']), seg(['b', 'c'])], half: 5 }, { segments: [seg(['a', 'b'])] }];
    const one = placeSides(games, 'a', 'right', { game: 0 }, shown());
    expect(one[0].half).toBe(5);
    expect(allPlaced(one, 'a', 'right', { game: 0 }, shown())).toBe(true);
    expect(allPlaced(one, 'a', 'right', {}, shown())).toBe(false);
    expect(one[0].segments[2].fixed).toBeUndefined();
    const all = placeSides(one, 'a', 'right', {}, shown());
    expect(allPlaced(all, 'a', 'right', {}, shown())).toBe(true);
    const last = placeSides(all, 'b', 'right', {}, shown());
    expect(spot(last[1].segments[0], 'a')).toBe('left');
    expect(hasFixedSides(last)).toBe(true);
    const auto = clearSides(last);
    expect(hasFixedSides(auto)).toBe(false);
    expect(auto.map((g) => g.segments.map((s) => lineOrder(s, 'mid', by(), roster)))).toEqual(games.map((g) => g.segments.map((s) => lineOrder(s, 'mid', by(), roster))));
  });

  it('saman linjan pelaajat vaihtavat laitaa; vaihto penkiltä perii laidan', () => {
    expect(spot(swapSides(seg(['a', 'b']), 'a', 'b', shown()), 'a')).toBe('right');
    const s = placeSide(seg(['a', 'b']), 'a', 'right', shown());
    const x = swapInSegment(s, 'a', 'c');
    expect(spot(x, 'c')).toBe('right');
    expect('fixed' in swapInSegment(seg(['a', 'b']), 'a', 'c')).toBe(false);
  });

  it('uudelleenlaskenta säilyttää laidan, kun linjalla on samat pelaajat', () => {
    const prev: LineupGame[] = [{ segments: [placeSide(seg(['a', 'b'], ['c']), 'a', 'right', shown()), placeSide(seg(['b', 'c']), 'b', 'right', shown())] }];
    const same = carrySides(prev, [{ segments: [seg(['b', 'a'], ['d']), seg(['c', 'b'])] }]);
    expect(same.lost).toBe(false);
    expect(same.games[0].segments.map((s) => spot(s, s.mid.includes('a') ? 'a' : 'b'))).toEqual(['right', 'right']);
    const other = carrySides(prev, [{ segments: [seg(['a', 'c']), seg(['c', 'b'])] }]);
    expect(other.lost).toBe(true);
    expect(other.games[0].segments.map((s) => !!s.fixed)).toEqual([false, true]);
    // Jaksojako muuttui: verrataan ajan mukaan.
    const long = carrySides(prev, [{ segments: [{ ...seg(['a', 'b']), minutes: 3 }, { ...seg(['a', 'b']), minutes: 2 }, seg(['b', 'c'])] }]);
    expect(long.games[0].segments.every((s) => s.fixed?.includes('mid'))).toBe(true);
    const plain = [{ segments: [seg(['a', 'b'])] }];
    expect(carrySides(plain, plain)).toEqual({ games: plain, lost: false });
  });

  it('kesken päivän: katkaistu ja korjattu jakso säilyttää laidat', () => {
    const s: LineupSegment = { ...placeSide(seg(['a', 'b']), 'a', 'right', shown()), minutes: 10 };
    const plan = [{ segments: [s, s] }];
    expect(splitAt(plan, { game: 0, sec: 240 }).games[0].segments.every((x) => x.fixed?.includes('mid'))).toBe(true);
    const squad = ['a', 'b', 'c', 'd'].map((id) => ({ id, positions: [], skills: {} }));
    const r = replanRest({ plan, at: { game: 0, sec: 240 }, players: squad.filter((p) => p.id !== 'b'), format: '3v3', intervalMin: 10, formations: [[0, 2, 1]] });
    expect(spot(r.games[0].segments[1], 'a')).toBe('right');
  });

  it('taktiikkataulu huomaa laidan muutoksen', () => {
    const s = seg(['a', 'b']);
    expect(basisKey(0, 0, { ...s, fixed: ['mid'] })).not.toBe(basisKey(0, 0, s));
  });
});
