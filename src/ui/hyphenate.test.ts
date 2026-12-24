import { describe, expect, it } from 'vitest';
import { hyphenate } from './hyphenate';

const show = (t: string) => hyphenate(t).replaceAll('\u00ad', '-');

describe('hyphenate', () => {
  it('tavuttaa pitkät lajien nimet', () => {
    expect(show('Koululiikunta')).toBe('Kou-lu-lii-kun-ta');
    expect(show('Temppujumppa')).toBe('Temp-pu-jump-pa');
    expect(show('Omatoiminen')).toBe('Oma-toi-mi-nen');
    expect(show('Metsäretki')).toBe('Met-sä-ret-ki');
    expect(show('Rullaluistelu ja rullalauta')).toBe('Rul-la-luis-te-lu ja rul-la-lau-ta');
  });
  it('ei muuta lyhyitä sanoja eikä numeroita', () => {
    expect(show('Treeni')).toBe('Treeni');
    expect(show('vs HJK 2018')).toBe('vs HJK 2018');
    expect(show('')).toBe('');
  });
  it('ei katkaise alkukonsonanttien välistä', () => {
    expect(show('Streetball')).toBe('Street-ball');
  });
});
