import { describe, expect, it } from 'vitest';
import { arrowsFor, assignRoles, between, carrierAt, frameAt, OPP_IDS, pickRole, PLAY_ROLES, PLAYS, rolesFromBoard } from './tacticPlays';
import type { FieldPosition } from './types';

const dist = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const p = (id: string, ...positions: FieldPosition[]) => ({ id, positions });

describe('taktiikkakuviot', () => {
  for (const play of PLAYS)
    for (const mirror of [false, true])
      it(`${play.name}${mirror ? ' (toinen laita)' : ''}: merkit kentällä ja irti toisistaan joka vaiheessa`, () => {
        for (let s = 0; s <= play.steps.length; s++) {
          const f = frameAt(play, s, mirror);
          const ids = [...PLAY_ROLES, ...OPP_IDS];
          for (const id of ids) {
            expect(f[id][0], `${id} x, vaihe ${s}`).toBeGreaterThanOrEqual(6);
            expect(f[id][0], `${id} x, vaihe ${s}`).toBeLessThanOrEqual(145);
            expect(f[id][1], `${id} y, vaihe ${s}`).toBeGreaterThanOrEqual(6);
            expect(f[id][1], `${id} y, vaihe ${s}`).toBeLessThanOrEqual(72);
          }
          ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => expect(dist(f[a], f[b]), `${a}–${b}, vaihe ${s}`).toBeGreaterThanOrEqual(8)));
          // Pallo ei jää vastustajan alle.
          for (const o of OPP_IDS) expect(dist(f.ball, f[o]), `pallo–${o}, vaihe ${s}`).toBeGreaterThanOrEqual(4.8);
        }
      });

  it('syöttö, kuljetus ja laukaus eivät kulje vastustajan läpi, eikä oma pelaaja juokse vastustajan päälle', () => {
    const bad: string[] = [];
    for (const play of PLAYS)
      for (let s = 1; s <= play.steps.length; s++) {
        const a = frameAt(play, s - 1);
        const b = frameAt(play, s);
        for (const o of OPP_IDS) {
          // Piirretty nuoli vastustajan loppupaikan kohdalla.
          for (let k = 0; k <= 40; k++) {
            const q = [a.ball[0] + ((b.ball[0] - a.ball[0]) * k) / 40, a.ball[1] + ((b.ball[1] - a.ball[1]) * k) / 40] as const;
            if (dist(q, b[o]) < 4.8) bad.push(`${play.name} ${s}: nuoli–${o}`);
            const f = between(a, b, k / 40);
            if (dist(f.ball, f[o]) < 4.7) bad.push(`${play.name} ${s}: pallo–${o}`);
            for (const r of PLAY_ROLES) if (dist(f[r], f[o]) < 6.5) bad.push(`${play.name} ${s}: ${r}–${o}`);
          }
        }
      }
    expect([...new Set(bad)]).toEqual([]);
  });

  it('jokainen kuvio päättyy maaliin, ja joka vaiheessa on teksti ja jotain liikkuu', () => {
    for (const play of PLAYS) {
      expect(carrierAt(play, play.steps.length)).toBeUndefined();
      expect(frameAt(play, play.steps.length).ball[0]).toBeGreaterThan(147);
      play.steps.forEach((s, i) => {
        expect(s.text.length).toBeGreaterThan(5);
        expect(arrowsFor(play, i + 1).length, `${play.name} ${i + 1}`).toBeGreaterThan(0);
      });
    }
  });

  it('toinen laita: vasen laituri pysyy vasemmalla ja saa oikean laiturin tehtävän', () => {
    const play = PLAYS[0];
    expect(carrierAt(play, 2)).toBe('right');
    expect(carrierAt(play, 2, true)).toBe('left');
    const [x, y] = frameAt(play, 2).right;
    expect(frameAt(play, 2, true).left).toEqual([x, 78 - y]);
  });

  it('väliasennot alkavat ja päättyvät vaiheisiin', () => {
    const a = frameAt(PLAYS[0], 0);
    const b = frameAt(PLAYS[0], 1);
    expect(between(a, b, 0)).toEqual(a);
    expect(between(a, b, 1)).toEqual(b);
  });
});

describe('pelaajat rooleihin', () => {
  it('kokoonpanon linjat ensin, sitten pelipaikat', () => {
    const seg = { minutes: 0, gk: 'g', def: ['d'], mid: ['m1', 'm2'], fwd: ['f'] };
    const all = [p('x', 'gk'), p('f'), p('m2'), p('m1'), p('d'), p('g')];
    expect(assignRoles(all, seg)).toEqual({ gk: 'g', def: 'd', left: 'm1', right: 'm2', fwd: 'f' });
    expect(assignRoles([p('a', 'fwd'), p('b', 'gk'), p('c')])).toEqual({ gk: 'b', def: 'c', fwd: 'a' });
  });
  const at = (id: string, x: number, y: number, more: { keeper?: boolean; positions?: FieldPosition[] } = {}) => ({ id, x, y, positions: [], ...more });
  it('taulun paikat: neljä kenttäpelaajaa ilman maalivahtia, maalivahdin paikka jää tyhjäksi', () => {
    expect(rolesFromBoard([at('kärki', 90, 38), at('ala', 58, 60), at('ylä', 57, 17), at('taka', 30, 40)])).toEqual({ def: 'taka', left: 'ylä', right: 'ala', fwd: 'kärki' });
  });
  it('taulun paikat: maalivahti merkin, maalin edustan tai viiden pelaajan mukaan', () => {
    const four = [at('p', 30, 40), at('y', 57, 17), at('a', 58, 60), at('h', 90, 38)];
    expect(rolesFromBoard([...four, at('g', 40, 39, { keeper: true })])).toEqual({ gk: 'g', def: 'p', left: 'y', right: 'a', fwd: 'h' });
    expect(rolesFromBoard([...four.slice(1), at('g', 9, 39)])).toEqual({ gk: 'g', def: 'y', right: 'a', fwd: 'h' });
    expect(rolesFromBoard([...four, at('g', 50, 39, { positions: ['gk', 'mid'] })]).gk).toBe('g');
    expect(rolesFromBoard([...four, at('g', 25, 39)]).gk).toBe('g');
  });
  it('taulun paikat: isommassa kokoonpanossa viisi eri pelaajaa, tyhjällä taululla ei ketään', () => {
    const r = rolesFromBoard([at('g', 9, 39, { keeper: true }), at('p1', 38, 25), at('p2', 38, 53), at('m1', 70, 12), at('m2', 70, 66), at('h1', 100, 26), at('h2', 100, 52)]);
    expect(r).toEqual({ gk: 'g', def: 'p1', left: 'm1', right: 'm2', fwd: 'h1' });
    expect(rolesFromBoard([])).toEqual({});
  });
  it('valinta vaihtaa kahden roolin pelaajat', () => {
    expect(pickRole({ gk: 'a', def: 'b' }, 'gk', 'b')).toEqual({ gk: 'b', def: 'a' });
    expect(pickRole({ def: 'b' }, 'gk', 'b')).toEqual({ gk: 'b' });
    expect(pickRole({ gk: 'a' }, 'gk', 'z')).toEqual({ gk: 'z' });
  });
});
