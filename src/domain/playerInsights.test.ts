// Pelaajan huomiot (2.12.2026).
import { describe, expect, it } from 'vitest';
import { playerInsights, strongLines } from './playerInsights';

describe('pelaajan huomiot', () => {
  it('luonteva linja vahvuuksista; maalivahtipeli ohittaa muut', () => {
    expect(strongLines({ skills: { passing: 'strength', wingPlay: 'strength', speed: 'strength' } }).lines).toEqual(['mid']);
    expect(strongLines({ skills: { speed: 'strength' } }).lines).toEqual(['fwd']);
    expect(strongLines({ skills: { passing: 'develop' } }).lines).toEqual([]);
    expect(strongLines({ skills: { goalkeeping: 'strength', finishing: 'strength' } }).lines).toEqual(['gk']);
  });
  it('kertoo, jos luontevaa linjaa ei ole merkitty pelipaikaksi', () => {
    const i = playerInsights({ skills: { defending: 'strength' }, positions: ['fwd'] });
    expect(i[0]).toMatchObject({ kind: 'line' });
    expect(i[0]!.text).toContain('puolustus');
    expect(i[0]!.text).toContain('ei ole vielä merkitty');
    expect(playerInsights({ skills: { defending: 'strength' }, positions: ['def'] })[0]!.text).not.toContain('ei ole');
  });
  it('vasenjalkainen keskikenttäpelaaja: kummankin laidan vaihtoehto', () => {
    const i = playerInsights({ skills: {}, positions: ['mid'], foot: 'left' });
    expect(i).toHaveLength(1);
    expect(i[0]!.text).toMatch(/^Vasenjalkainen laidassa: vasemmalla .* oikealla laidalla kääntyy sisään/);
  });
  it('puolustaja, molemmat jalat ja pelkkä jalka ilman paikkaa', () => {
    expect(playerInsights({ skills: {}, positions: ['def'], foot: 'right' })[0]!.text).toContain('oikealla puolella');
    expect(playerInsights({ skills: {}, positions: ['fwd'], foot: 'both' })[0]!.text).toContain('molemmilla');
    expect(playerInsights({ skills: {}, positions: [], foot: 'left' })).toEqual([]);
    expect(playerInsights({ skills: {}, positions: ['gk'], foot: 'left' })).toEqual([]);
  });
  it('kehityskohde oman pelipaikan päätaitona', () => {
    const i = playerInsights({ skills: { defending: 'develop', finishing: 'develop' }, positions: ['def'] });
    expect(i).toEqual([{ kind: 'develop', text: expect.stringContaining('puolustaminen') }]);
  });
});

describe('käänteinen laituri', () => {
  it('huomio kertoo vastakkaisen laidan', () => {
    const i = playerInsights({ skills: {}, positions: ['mid'], foot: 'left', inverted: true });
    expect(i[0]!.text).toMatch(/^Käänteinen laituri: pelaa oikealla laidalla/);
  });
});
