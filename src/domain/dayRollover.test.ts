// Päivän vaihtuminen sovelluksen ollessa auki (1.1.218).
import { describe, expect, it } from 'vitest';
import { dayAfterRollover, monthAfterRollover, weekAfterRollover } from './dayRollover';

describe('päivän vaihtuminen', () => {
  it('kuluva viikko: valinta siirtyy uuteen päivään, viikko pysyy viikon sisällä', () => {
    expect(weekAfterRollover('2026-12-21', '2026-12-22', '2026-12-23')).toBe('2026-12-21');
    expect(dayAfterRollover('2026-12-22', '2026-12-21', '2026-12-22', '2026-12-23')).toBe('2026-12-23');
  });
  it('viikon ja vuoden vaihde; useita päiviä auki', () => {
    expect(weekAfterRollover('2026-12-21', '2026-12-27', '2026-12-28')).toBe('2026-12-28');
    expect(weekAfterRollover('2026-12-28', '2026-12-31', '2027-01-04')).toBe('2027-01-04');
    expect(monthAfterRollover('2026-12', '2026-12-31', '2027-01-01')).toBe('2027-01');
  });
  it('kuluvan viikon toinen päivä (esim. eilen illalla katsottu) vaihtuu tähän päivään', () => {
    expect(dayAfterRollover('2026-12-21', '2026-12-21', '2026-12-22', '2026-12-23')).toBe('2026-12-23');
  });
  it('selattu muu viikko ja kuukausi pysyvät', () => {
    expect(weekAfterRollover('2026-12-07', '2026-12-27', '2026-12-28')).toBe('2026-12-07');
    expect(dayAfterRollover('2026-12-09', '2026-12-07', '2026-12-27', '2026-12-28')).toBe('2026-12-09');
    expect(monthAfterRollover('2026-10', '2026-12-31', '2027-01-01')).toBe('2026-10');
  });
});
