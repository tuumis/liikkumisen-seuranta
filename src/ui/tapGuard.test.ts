import { describe, expect, it } from 'vitest';
import { decideTap, retryAllowed, scrollSpeed, tapBlocked } from './tapGuard';

describe('tapBlocked', () => {
  it('päästää tavallisen napautuksen läpi', () => {
    expect(tapBlocked({ downAt: 5000, moved: 3, scrolledAt: 0 })).toBe(false);
    expect(tapBlocked({ downAt: 5000, moved: 0, scrolledAt: 4000 })).toBe(false);
  });
  it('ohittaa pyyhkäisyn', () => {
    expect(tapBlocked({ downAt: 5000, moved: 14, scrolledAt: 0 })).toBe(true);
  });
  it('ohittaa vierityksen pysäyttäneen kosketuksen', () => {
    expect(tapBlocked({ downAt: 5000, moved: 0, scrolledAt: 4800 })).toBe(true);
    expect(tapBlocked({ downAt: 5000, moved: 0, scrolledAt: 5100 })).toBe(true); // viimeinen tapahtuma heti painalluksen jälkeen
  });
  it('ei ohita, kun vieritys tapahtuu vasta painalluksen aikana sormen pysyessä paikallaan (1.1.206)', () => {
    expect(tapBlocked({ downAt: 5000, moved: 0, scrolledAt: 5300 })).toBe(false);
  });
});

describe('retryAllowed', () => {
  it('toinen napautus samaan kohtaan pian estetyn jälkeen menee läpi', () => {
    expect(retryAllowed({ x: 100, y: 100, at: 1000 }, { x: 110, y: 95, at: 1800 })).toBe(true);
    expect(retryAllowed({ x: 100, y: 100, at: 1000 }, { x: 200, y: 100, at: 1800 })).toBe(false);
    expect(retryAllowed({ x: 100, y: 100, at: 1000 }, { x: 100, y: 100, at: 3000 })).toBe(false);
    expect(retryAllowed(null, { x: 100, y: 100, at: 1000 })).toBe(false);
  });
});

describe('decideTap', () => {
  const tap = (x: number, downAt: number, scrolledAt: number, moved = 0) => ({ x, y: 100, downAt, moved, scrolledAt });
  it('vierityksen pysäyttävä napautus estetään, toinen samaan kohtaan menee läpi', () => {
    const first = decideTap(tap(100, 10_000, 9_900), null);
    expect(first.block).toBe(true);
    const second = decideTap(tap(105, 10_400, 10_300), first.blocked);
    expect(second.block).toBe(false);
    expect(second.blocked).toBeNull();
  });
  it('jatkuva vieritys ei estä kaikkia napautuksia', () => {
    let blocked = null;
    let passed = 0;
    for (let i = 0; i < 6; i++) {
      const d = decideTap(tap(100, 10_000 + i * 500, 10_000 + i * 500 - 50), blocked);
      blocked = d.blocked;
      if (!d.block) passed++;
    }
    expect(passed).toBeGreaterThanOrEqual(3);
  });
  it('pyyhkäisy estetään aina, eikä se avaa varaventtiiliä', () => {
    const swipe = decideTap(tap(100, 10_000, 0, 30), null);
    expect(swipe).toEqual({ block: true, blocked: null });
    expect(decideTap(tap(100, 10_300, 0, 30), swipe.blocked).block).toBe(true);
  });
});

describe('scrollSpeed (1.1.207)', () => {
  it('näkyvä liukuma on nopea, hiipuva loppuliuku ja yksittäinen siirtymä eivät', () => {
    // 20 px ruudussa (16 ms) = 1,25 px/ms: näkyvä vieritys.
    expect(scrollSpeed({ t: 1000, x: 0, y: 100 }, { t: 1016, x: 0, y: 120 })).toBeGreaterThan(0.3);
    // Loppuliuku: 1 px ruudussa = 0,06 px/ms.
    expect(scrollSpeed({ t: 1000, x: 0, y: 100 }, { t: 1016, x: 0, y: 101 })).toBeLessThan(0.3);
    // Yksittäinen hyppy ilman lähellä olevaa edeltäjää (ankkurointi, ohjelman siirto).
    expect(scrollSpeed({ t: 1000, x: 0, y: 100 }, { t: 1500, x: 0, y: 400 })).toBe(0);
    expect(scrollSpeed(undefined, { t: 1500, x: 0, y: 400 })).toBe(0);
    // Sivuttainen vieritys lasketaan myös.
    expect(scrollSpeed({ t: 1000, x: 0, y: 0 }, { t: 1016, x: 30, y: 0 })).toBeGreaterThan(0.3);
  });
});
