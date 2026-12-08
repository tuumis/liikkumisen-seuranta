// Pelikello (1.12.2026): aika, tauko, vaihdot ja kuittaus.
import { describe, expect, it } from 'vitest';
import { ackChange, changePairs, clockTime, clockView, gameWalkthrough, lineupChange, lineupKeyPlan, mmss, newClock, pauseClock, staleLineupKeys, startClock } from './gameClock';
import type { LineupGame } from './lineup';

const seg = (gk: string, def: string[], mid: string[], fwd: string[], minutes = 5) => ({ minutes, gk, def, mid, fwd });
// 15 min, vaihdot 5:00 ja 10:00. Jakso 2→3 ei muuta kokoonpanoa pelaajien osalta, vain paikkoja.
const game: LineupGame = {
  segments: [seg('g', ['a'], ['b', 'c'], ['d']), seg('g', ['a'], ['b', 'e'], ['f']), seg('g', ['e'], ['b', 'a'], ['f'])],
};

describe('pelikello', () => {
  it('käy, pysähtyy ja jatkaa', () => {
    let s = startClock(newClock(), 0);
    expect(clockTime(s, 10_000)).toBe(10);
    s = pauseClock(s, 10_000);
    expect(clockTime(s, 60_000)).toBe(10);
    s = startClock(s, 60_000);
    expect(clockTime(s, 65_000)).toBe(15);
    expect(mmss(65)).toBe('1:05');
  });

  it('seuraava vaihto, ennakkovaroitus ja erääntyminen', () => {
    const s = startClock(newClock(), 0);
    const v1 = clockView(game, s, 60_000);
    expect(v1.change?.at).toBe(300);
    expect(v1.change?.change.ins.map((x) => x.id)).toEqual(['e', 'f']);
    expect(v1.change?.change.outs).toEqual(['c', 'd']);
    expect(v1.warn).toBe(false);
    expect(clockView(game, s, 275_000).warn).toBe(true);
    const due = clockView(game, s, 310_000);
    expect(due.due).toBe(true);
    expect(due.fieldSeg).toBe(0);
    expect(due.untilChange).toBe(-10);
  });

  it('myöhässä kuitattu vaihto ei siirrä seuraavaa', () => {
    let s = startClock(newClock(), 0);
    s = ackChange(s, clockView(game, s, 340_000).change!.toSeg); // kuitattu 5:40
    const v = clockView(game, s, 341_000);
    expect(v.due).toBe(false);
    expect(v.change?.at).toBe(600); // edelleen 10:00
    expect(v.change?.change.moves).toEqual([
      { id: 'e', from: 'mid', to: 'def' },
      { id: 'a', from: 'def', to: 'mid' },
    ]);
    expect(v.change?.change.ins).toEqual([]);
  });

  it('kuittaamatta jääneet vaihdot yhdistyvät; ennakkoon kuitattu vaihto', () => {
    const s = startClock(newClock(), 0);
    const v = clockView(game, s, 620_000);
    expect(v.due).toBe(true);
    expect(v.change?.fromSeg).toBe(0);
    expect(v.change?.toSeg).toBe(2);
    expect(lineupChange(game.segments[0], game.segments[2]).outs).toEqual(['c', 'd']);
    // 20 s ennen vaihtoa kuitattu: kentällä jo uusi kokoonpano, seuraava vaihto 10:00.
    const early = ackChange(s, 1);
    const e = clockView(game, early, 280_000);
    expect(e.fieldSeg).toBe(1);
    expect(e.change?.at).toBe(600);
  });

  it('peli päättyy', () => {
    const v = clockView(game, startClock(newClock(), 0), 2_000_000);
    expect(v.ended).toBe(true);
    expect(v.t).toBe(900);
  });
});

describe('plannedChanges', () => {
  it('listaa vaihdot minuutteineen ja ohittaa tyhjät', async () => {
    const { plannedChanges } = await import('./gameClock');
    const s = (gk: string, def: string[], mid: string[], fwd: string[], minutes = 5) => ({ minutes, gk, def, mid, fwd });
    const g = { segments: [s('a', ['b'], ['c'], ['d']), s('a', ['b'], ['c'], ['d']), s('a', ['e'], ['c'], ['b'])] };
    const r = plannedChanges(g);
    expect(r).toHaveLength(1);
    expect(r[0].minute).toBe(10);
    expect(r[0].change.ins).toEqual([{ id: 'e', role: 'def' }]);
    expect(r[0].change.outs).toEqual(['d']);
    expect(r[0].change.moves).toEqual([{ id: 'b', from: 'def', to: 'fwd' }]);
  });
});

describe('laitteen muistin siivous (L7)', () => {
  it('tunnistaa pelikellon ja tasausmerkinnän avaimet', () => {
    expect(lineupKeyPlan('gameClock:abc')).toBe('abc');
    expect(lineupKeyPlan('lineupBalanced:abc:2')).toBe('abc');
    expect(lineupKeyPlan('lineupView')).toBeUndefined();
    expect(lineupKeyPlan('lineupBalanced:abc')).toBeUndefined();
  });
  it('poistaa menneiden ja poistettujen tapahtumien avaimet; eilinen ja tuleva säilyvät', () => {
    const dates = new Map([
      ['old', '2026-11-20'],
      ['yday', '2026-12-01'],
      ['today', '2026-12-02'],
      ['next', '2026-12-09'],
    ]);
    const keys = ['gameClock:old', 'lineupBalanced:old:1', 'gameClock:yday', 'gameClock:today', 'lineupBalanced:next:0', 'gameClock:gone', 'theme'];
    expect(staleLineupKeys(keys, dates, '2026-12-01')).toEqual(['gameClock:old', 'lineupBalanced:old:1', 'gameClock:gone']);
  });
});

describe('Pelin kulku (1.1.207)', () => {
  it('aloituskokoonpano, vaihdossa aloittavat, vaihdot ajan kanssa ja loppu', () => {
    const w = gameWalkthrough(game, ['g', 'a', 'b', 'c', 'd', 'e', 'f', 'x']);
    expect(w.start).toEqual({ gk: 'g', def: ['a'], mid: ['b', 'c'], fwd: ['d'] });
    expect(w.bench).toEqual(['e', 'f']);
    expect(w.sitOut).toEqual(['x']);
    expect(w.changes.map((c) => [c.n, c.seg, c.sec])).toEqual([
      [1, 1, 300],
      [2, 2, 600],
    ]);
    // Ensimmäinen vaihto: e keskikentälle c:n tilalle, f hyökkäykseen d:n tilalle.
    expect(w.changes[0].pairs).toEqual([
      { out: 'c', in: { id: 'e', role: 'mid' } },
      { out: 'd', in: { id: 'f', role: 'fwd' } },
    ]);
    // Toinen vaihto on pelkkiä paikanvaihtoja.
    expect(w.changes[1].pairs).toEqual([]);
    expect(w.changes[1].moves).toEqual([
      { id: 'e', from: 'mid', to: 'def' },
      { id: 'a', from: 'def', to: 'mid' },
    ]);
    expect(w.endSec).toBe(900);
  });

  it('vaihtoparit: samalta paikalta pariksi, ylimääräiset omiksi riveikseen', () => {
    const from = seg('g', ['a', 'b'], ['c'], ['d']);
    const pairs = changePairs(from, { ins: [{ id: 'e', role: 'fwd' }, { id: 'f', role: 'def' }], outs: ['b', 'c', 'd'], moves: [] });
    expect(pairs).toEqual([
      { out: 'b', in: { id: 'f', role: 'def' } },
      { out: 'd', in: { id: 'e', role: 'fwd' } },
      { out: 'c' },
    ]);
  });
});
