// Laiturit leveydessä (1.1.164–1.1.165): linjan reunimmaiset lähellä sivurajaa, kahden keskikenttä laitureina.
import { describe, expect, it } from 'vitest';
import { lineSpread, sideRank, sideSpot, type SimPlayer } from './LineupSimulation';

describe('linjan leveys', () => {
  it('kolmen ja neljän linjan laiturit lähellä sivurajaa, keskimmäinen keskellä', () => {
    expect([0, 1, 2].map((i) => lineSpread(3, i))).toEqual([0.11, 0.5, 0.89]);
    expect(lineSpread(4, 0)).toBeCloseTo(0.1);
    expect(lineSpread(4, 3)).toBeCloseTo(0.9);
    expect(lineSpread(1, 0)).toBe(0.5);
  });
  it('kahden keskikenttä (esim. 1-2-1) laitureina, kaksi puolustajaa keskemmällä', () => {
    expect(lineSpread(2, 0, 'mid')).toBe(0.13);
    expect(lineSpread(2, 1, 'mid')).toBeCloseTo(0.87);
    expect(lineSpread(2, 0, 'def')).toBe(0.3);
  });
});

describe('laita jalan mukaan', () => {
  it('vasenjalkainen vasemmalle, käänteinen laituri oikealle; puolustuksessa ei käännetä', async () => {
    const { sideRank } = await import('./LineupSimulation');
    expect(sideRank({ foot: 'left' }, 'mid')).toBe(0);
    expect(sideRank({ foot: 'left', inverted: true }, 'mid')).toBe(2);
    expect(sideRank({ foot: 'right', inverted: true }, 'fwd')).toBe(0);
    expect(sideRank({ foot: 'left', inverted: true }, 'def')).toBe(0);
    expect(sideRank({ foot: 'both', inverted: true }, 'mid')).toBe(1);
    expect(sideRank(undefined, 'mid')).toBe(1);
  });
});

// Koko sijoittelu (1.1.166, auditoinnin puuttuva testi): käänteinen laituri päätyy vastakkaiselle laidalle.
describe('sijoittelu jalan mukaan', () => {
  it('vasenjalkainen keskikentän vasemmalle (pieni y), käänteisenä oikealle; puolustuksessa ei käännetä', async () => {
    const { positionsFor } = await import('./LineupSimulation');
    const s = { minutes: 10, gk: 'g', def: ['d1', 'L'], mid: ['m1', 'V', 'm2'], fwd: ['f'] };
    const order = new Map(['g', 'd1', 'L', 'm1', 'V', 'm2', 'f'].map((id, i) => [id, i]));
    const ps = (inverted: boolean) => [
      { id: 'V', name: 'V', foot: 'left' as const, inverted },
      { id: 'L', name: 'L', foot: 'left' as const, inverted: true },
      ...['g', 'd1', 'm1', 'm2', 'f'].map((id) => ({ id, name: id })),
    ];
    const plain = positionsFor(s, ps(false), order);
    const inv = positionsFor(s, ps(true), order);
    const ys = (m: typeof plain, ids: string[]) => ids.map((id) => m.get(id)!.y);
    expect(Math.min(...ys(plain, ['m1', 'V', 'm2']))).toBe(plain.get('V')!.y);
    expect(Math.max(...ys(inv, ['m1', 'V', 'm2']))).toBe(inv.get('V')!.y);
    // Puolustaja L (vasen jalka, käänteinen) pysyy vasemmalla.
    expect(inv.get('L')!.y).toBeLessThan(inv.get('d1')!.y);
  });
});

describe('laita käsin (8.12.2026)', () => {
  const players: SimPlayer[] = [
    { id: 'a', name: 'Aino', foot: 'left' },
    { id: 'b', name: 'Eino', foot: 'right' },
    { id: 'c', name: 'Ella' },
  ];
  const seg = { minutes: 5, def: ['c'], mid: ['a', 'b'], fwd: [] };
  const order = new Map(players.map((p, i) => [p.id, i]));
  const byId = (ps: SimPlayer[]) => new Map(ps.map((p) => [p.id, p]));
  it('oletuksena jalan mukaan; yksin linjalla ei laitaa', () => {
    expect(sideSpot(seg, 'a', byId(players), order)).toBe('left');
    expect(sideSpot(seg, 'b', byId(players), order)).toBe('right');
    expect(sideSpot(seg, 'c', byId(players), order)).toBeUndefined();
  });
  it('käsin valittu laita ohittaa jalan', () => {
    const ps = players.map((p) => (p.id === 'a' ? { ...p, side: 'right' as const } : p));
    expect(sideSpot(seg, 'a', byId(ps), order)).toBe('right');
    expect(sideSpot(seg, 'b', byId(ps), order)).toBe('left');
  });
  it('tuntematon arvo ei vaikuta', () => {
    expect(sideRank({ foot: 'left', side: 'x' as never }, 'mid')).toBe(0);
  });
});
