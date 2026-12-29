import { describe, expect, it } from 'vitest';
import { APP_VERSION } from '../../domain/version';
import { CHANGELOG } from './changelog';
import { releaseMonths } from './ReleaseNotes';

const num = (v: string) => v.split('.').reduce((s, x) => s * 1000 + Number(x), 0);

describe('muutosloki', () => {
  it('uusin ensin, versiot eivät toistu, ja uusin on sovelluksen versio', () => {
    expect(CHANGELOG[0].version).toBe(APP_VERSION);
    for (let i = 1; i < CHANGELOG.length; i++) expect(num(CHANGELOG[i - 1].version), CHANGELOG[i].version).toBeGreaterThan(num(CHANGELOG[i].version));
  });
  it('jokaisessa versiossa on päivä ja vähintään yksi muutos, eikä sama teksti toistu versiossa', () => {
    for (const r of CHANGELOG) {
      expect(r.date).toMatch(/^\d{1,2}\.\d{1,2}\.\d{4}$/);
      const all = [...(r.uutta ?? []), ...(r.parannukset ?? []), ...(r.korjaukset ?? [])];
      expect(all.length, r.version).toBeGreaterThan(0);
      expect(new Set(all).size, r.version).toBe(all.length);
    }
  });
  it('kuukausiryhmät: jokainen kuukausi kerran ja kaikki versiot mukana', () => {
    const m = releaseMonths(CHANGELOG);
    expect(new Set(m.map((x) => x.month)).size).toBe(m.length);
    expect(m.flatMap((x) => x.releases)).toEqual(CHANGELOG);
    expect(m[m.length - 1].month).toBe('marraskuu 2026');
  });
});
