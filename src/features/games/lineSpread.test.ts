// Laiturit leveydessä (1.1.164–1.1.165): linjan reunimmaiset lähellä sivurajaa, kahden keskikenttä laitureina.
import { describe, expect, it } from 'vitest';
import { lineSpread } from './LineupSimulation';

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
