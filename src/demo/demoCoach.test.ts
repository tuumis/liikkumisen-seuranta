// Esimerkin pelipäivä tänään (2.12.2026).
import { describe, expect, it } from 'vitest';
import { demoGameTimes } from './demoCoach';

describe('esimerkin pelipäivä', () => {
  it('ensimmäinen peli puolen tunnin päästä, väli 1 h 40 min', () => {
    expect(demoGameTimes(10 * 60 + 2, 3)).toEqual(['10:35', '12:15', '13:55']);
  });
  it('myöhään illalla ajat pysyvät saman päivän puolella ja järjestyksessä', () => {
    const t = demoGameTimes(22 * 60 + 50, 3);
    expect(t).toEqual(['23:20', '23:25', '23:30']);
  });
});
