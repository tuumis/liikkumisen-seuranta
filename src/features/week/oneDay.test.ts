import { describe, expect, it } from 'vitest';
import { arrowDay, openingDay } from './oneDay';

const WEEK = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'];

describe('Päivä kerrallaan -kortti', () => {
  it('avautuu tähän päivään, muulla viikolla ensimmäiseen kuittaamattomaan tai maanantaihin', () => {
    expect(openingDay(WEEK, '2026-12-23', new Set(['2026-12-21']))).toBe('2026-12-23');
    expect(openingDay(WEEK, '2026-12-30', new Set(['2026-12-26', '2026-12-24', '2026-12-29']))).toBe('2026-12-24');
    expect(openingDay(WEEK, '2026-12-30', new Set())).toBe('2026-12-21');
  });

  it('nuolet siirtävät päivää viikon sisällä eivätkä sen yli', () => {
    expect(arrowDay(WEEK, '2026-12-25', 'ArrowRight')).toBe('2026-12-26');
    expect(arrowDay(WEEK, '2026-12-27', 'ArrowRight')).toBeUndefined();
    expect(arrowDay(WEEK, '2026-12-21', 'ArrowLeft')).toBeUndefined();
    expect(arrowDay(WEEK, '2026-12-25', 'Home')).toBe('2026-12-21');
    expect(arrowDay(WEEK, '2026-12-25', 'End')).toBe('2026-12-27');
    expect(arrowDay(WEEK, '2026-12-25', 'a')).toBeUndefined();
  });
});
