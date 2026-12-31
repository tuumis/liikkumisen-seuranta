import { describe, expect, it } from 'vitest';
import { PLAYS, stepText } from '../../domain/tacticPlays';
import { playTimeline } from './playTimeline';

describe('kuviovideon ajoitus', () => {
  const texts = ['Alkuasetelma', 'Lyhyt.', 'x'.repeat(100)];
  it('alkaa alkuasetelmasta ja päättyy viimeisen vaiheen loppuun', () => {
    const { at, total } = playTimeline(texts, 'normal');
    expect(at(0)).toEqual({ step: 0, t: 1, since: 0 });
    expect(at(1.6)).toMatchObject({ step: 1 });
    expect(at(1.6).t).toBeLessThan(0.2);
    expect(at(4)).toMatchObject({ step: 1, t: 1 });
    expect(at(total)).toMatchObject({ step: 2, t: 1 });
    expect(at(total + 5)).toMatchObject({ step: 2, t: 1 });
  });
  it('pitkä teksti pidentää vaihetta, ja tempo muuttaa kestoa', () => {
    const t = (tempo: 'slow' | 'normal' | 'fast') => playTimeline(texts, tempo).total;
    expect(playTimeline(['a', 'b', 'c'], 'normal').total).toBeLessThan(t('normal'));
    expect(t('slow')).toBeGreaterThan(t('normal'));
    expect(t('fast')).toBeLessThan(t('normal'));
  });
  it('valmiiden kuvioiden video kestää normaalilla tempolla 15–35 sekuntia', () => {
    for (const p of PLAYS) {
      const { total } = playTimeline([p.intro!, ...p.steps.map((_, i) => stepText(p, i + 1))], 'normal');
      expect(total, p.id).toBeGreaterThan(15);
      expect(total, p.id).toBeLessThan(35);
    }
  });
});
