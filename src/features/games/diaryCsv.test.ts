// Päiväkirjan Excel-vienti (15.12.2026).

import { describe, expect, it } from 'vitest';
import { activityTypeId } from '../../domain/ids';
import { session, typesMap } from '../../domain/test-helpers';
import type { FootballDetails } from '../../domain/types';
import { DIARY_CSV_HEADER, diaryCsv, diaryCsvName } from './diaryCsv';

const types = typesMap();
const t = (key: string) => types.get(activityTypeId(key));
const M = { light: 0, moderate: 0, vigorous: 0 };
const fd = (sessionId: string, over: Partial<FootballDetails> = {}): FootballDetails => ({ sessionId, attendance: 'full', focusTags: [], updatedAt: 'x', updatedBy: 'd', ...over });
const lines = (csv: string) => csv.replace(/^\uFEFF/, '').trimEnd().split('\r\n');
const col = (name: string) => DIARY_CSV_HEADER.indexOf(name);

describe('diaryCsv', () => {
  it('alkaa BOM:lla ja otsikkorivillä, puolipiste-erotin', () => {
    const csv = diaryCsv([]);
    expect(csv.startsWith('\uFEFFPäivä;Tyyppi;')).toBe(true);
    expect(lines(csv)).toHaveLength(1);
  });

  it('treeni: kesto, tagit, kommentti ja muistiinpano; ei tulosta', () => {
    const s = session({ id: 'a', date: '2026-12-03', activityTypeId: activityTypeId('football_training'), minutes: M, durationMin: 75, note: 'Kylmä' });
    const [, row] = lines(diaryCsv([{ s, t: t('football_training'), d: fd('a', { focusTags: ['passing'], ratingNote: 'Hyvä; "syöttö"', goalsFor: 3 }) }]));
    const cells = row.split(';');
    expect(cells[0]).toBe('3.12.2026');
    expect(cells[1]).toBe('Treeni');
    expect(cells[col('Kesto min')]).toBe('75');
    expect(cells[col('Tehdyt')]).toBe('');
    expect(row).toContain('"Hyvä; ""syöttö"""');
    expect(row.endsWith(';Kylmä')).toBe(true);
  });

  it('peli: tulos V/T/H ja pelaajan maalit', () => {
    const s = session({ id: 'g', date: '2026-11-01', activityTypeId: activityTypeId('football_game'), minutes: M, playedMin: 30 });
    const cells = lines(diaryCsv([{ s, t: t('football_game'), d: fd('g', { opponent: 'FC Testi', goalsFor: 2, goalsAgainst: 1, playerGoals: 1, positions: ['mid'] }) }]))[1].split(';');
    expect(cells[col('Vastustaja')]).toBe('FC Testi');
    expect(cells[col('Tulos')]).toBe('V');
    expect(cells[col('Pelatut min')]).toBe('30');
    expect(cells[col('Pelaajan maalit')]).toBe('1');
    expect(cells[col('Pelipaikka')]).toBe('Keskikenttä');
  });

  it('turnaus: rivi per peli, kesto ja arvio vain ensimmäisellä', () => {
    const s = session({ id: 't', date: '2026-10-10', activityTypeId: activityTypeId('football_tournament'), minutes: M, durationMin: 120 });
    const d = fd('t', { eventName: 'Syyscup', parentRating: 4, games: [{ opponent: 'A', goalsFor: 1, goalsAgainst: 1 }, { opponent: 'B', goalsFor: 0, goalsAgainst: 2, note: 'Väsytti' }] });
    const [, r1, r2] = lines(diaryCsv([{ s, t: t('football_tournament'), d }])).map((l) => l.split(';'));
    expect(r1[col('Tapahtuma')]).toBe('Syyscup');
    expect(r1[col('Peli nro')]).toBe('1');
    expect(r1[col('Tulos')]).toBe('T');
    expect(r1[col('Kesto min')]).toBe('120');
    expect(r1[col('Arvio (1–5)')]).toBe('4');
    expect(r2[col('Peli nro')]).toBe('2');
    expect(r2[col('Tulos')]).toBe('H');
    expect(r2[col('Kesto min')]).toBe('');
    expect(r2[col('Pelin kommentti')]).toBe('Väsytti');
  });

  it('harjoituspeli: tulos näkyy, mutta ilman V/T/H-merkkiä', () => {
    const s = session({ id: 'f', date: '2026-10-11', activityTypeId: activityTypeId('football_friendly'), minutes: M });
    const cells = lines(diaryCsv([{ s, t: t('football_friendly'), d: fd('f', { games: [{ opponent: 'C', goalsFor: 3, goalsAgainst: 0 }] }) }]))[1].split(';');
    expect(cells[col('Tehdyt')]).toBe('3');
    expect(cells[col('Tulos')]).toBe('');
  });

  it('tiedostonimi ilman erikoismerkkejä', () => {
    expect(diaryCsvName('Aino K.', '2026-12-15')).toBe('paivakirja-Aino_K_-2026-12-15.csv');
  });
});
