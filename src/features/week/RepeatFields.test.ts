import { describe, expect, it } from 'vitest';
import { daysText, firstOccurrence, repeatError, repeatSummary, rhythmMatch } from './RepeatFields';
import type { TemplateItem } from '../../domain/types';

const item = (extra: Partial<TemplateItem>): TemplateItem =>
  ({ id: 'i', profileId: 'p', activityTypeId: 'dance', weekdays: [2], durationMin: 60, validFrom: '2026-11-01', active: true, createdAt: '', updatedAt: '', updatedBy: 'd', ...extra }) as TemplateItem;

describe('Toistuu joka viikko', () => {
  it('yhteenveto: päivät järjestyksessä, kellonaika ja alku', () => {
    expect(repeatSummary([4, 2], '2026-12-08', '17:00')).toBe('ti ja to klo 17.00 alkaen 8.12.');
    expect(repeatSummary([1, 3, 5], '2026-12-07')).toBe('ma, ke ja pe alkaen 7.12.');
    expect(repeatSummary([6], '2026-12-12', '09:30')).toBe('la klo 09.30 alkaen 12.12.');
    // Alkupäivä su 6.12., valittuna la: ensimmäinen kerta la 12.12.
    expect(repeatSummary([6], '2026-12-06')).toBe('la alkaen 12.12.');
  });

  it('on jo viikkorytmissä: sama laji, tarkenne ja viikonpäivä, voimassa', () => {
    const src = { activityTypeId: 'dance', date: '2026-12-08', label: 'Tanssikoulu' }; // ti
    const today = '2026-12-03';
    expect(rhythmMatch([item({ label: 'Tanssikoulu', weekdays: [2, 4] })], src, today)?.id).toBe('i');
    expect(rhythmMatch([item({ label: 'Tanssikoulu', weekdays: [4] })], src, today)).toBeUndefined();
    expect(rhythmMatch([item({})], src, today)).toBeUndefined(); // eri tarkenne
    expect(rhythmMatch([item({ label: 'Tanssikoulu', active: false })], src, today)).toBeUndefined();
    expect(rhythmMatch([item({ label: 'Tanssikoulu', validTo: '2026-12-01' })], src, today)).toBeUndefined();
    expect(rhythmMatch([item({})], { activityTypeId: 'dance', date: '2026-12-08' }, today)?.id).toBe('i');
    expect(daysText([4, 2], '17:00')).toBe('ti ja to klo 17.00');
  });

  it('ensimmäinen toistokerta', () => {
    expect(firstOccurrence('2026-12-06', [6])).toBe('2026-12-12');
    expect(firstOccurrence('2026-12-08', [2, 4])).toBe('2026-12-08');
    expect(firstOccurrence('2026-12-08', [])).toBeUndefined();
  });

  it('tarkistus: vähintään yksi päivä, päättyy alun jälkeen', () => {
    expect(repeatError([], '2026-12-08', '')).toMatch(/viikonpäivä/);
    expect(repeatError([2], '2026-12-08', '2026-12-01')).toMatch(/ennen alkua/);
    expect(repeatError([2], '2026-12-08', '2026-12-08')).toBeUndefined();
    expect(repeatError([2], '2026-12-08', '')).toBeUndefined();
  });
});
