import { describe, expect, it } from 'vitest';
import { CHAR_EM, fitColumns, fitNumber } from './fitNumber';

describe('fitNumber', () => {
  it('pienentää pitkää tulosta laatikon leveyden mukaan ja rajaa koon enimmäiskokoon', () => {
    expect(fitNumber('16–5–10', '1.75rem')).toBe(`min(1.75rem, calc(100cqi / ${(7 * CHAR_EM).toFixed(2)}))`);
  });
  it('tyhjä arvo ei jaa nollalla', () => {
    expect(fitNumber('', '1rem')).toBe('min(1rem, calc(100cqi / 0.62))');
  });
});

describe('fitColumns', () => {
  it('tasaleveät, kun kaikki mahtuvat', () => {
    expect(fitColumns([50, 80, 60], 300)).toEqual([100, 100, 100]);
  });
  it('leveä ruutu saa tarvitsemansa, muut jakavat loput', () => {
    expect(fitColumns([50, 50, 160], 300)).toEqual([70, 70, 160]);
  });
  it('null, kun sisältö ei mahdu', () => {
    expect(fitColumns([150, 100, 100], 300)).toBeNull();
  });
});
