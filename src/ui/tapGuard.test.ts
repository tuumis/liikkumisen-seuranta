import { describe, expect, it } from 'vitest';
import { tapBlocked } from './tapGuard';

describe('tapBlocked', () => {
  it('päästää tavallisen napautuksen läpi', () => {
    expect(tapBlocked({ downAt: 5000, moved: 3, scrolledAt: 0 })).toBe(false);
    expect(tapBlocked({ downAt: 5000, moved: 0, scrolledAt: 4000 })).toBe(false);
  });
  it('ohittaa pyyhkäisyn', () => {
    expect(tapBlocked({ downAt: 5000, moved: 14, scrolledAt: 0 })).toBe(true);
  });
  it('ohittaa vierityksen pysäyttäneen tai sen aikana osuneen kosketuksen', () => {
    expect(tapBlocked({ downAt: 5000, moved: 0, scrolledAt: 4800 })).toBe(true);
    expect(tapBlocked({ downAt: 5000, moved: 0, scrolledAt: 5100 })).toBe(true);
  });
});
