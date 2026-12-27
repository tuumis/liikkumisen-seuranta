import { describe, expect, it } from 'vitest';
import type { Fixture } from './types';
import { gameSheet, gameSheetText, sheetTimes } from './gameSheet';

const players = [{ name: 'Aino', number: 4 }, { name: 'Eino' }];

describe('listan ajat', () => {
  const fx = (f: object) => f as Fixture;
  it('turnaus: loppu viimeisestä pelistä, ei liikuntaminuuteista (käyttäjän havainto 27.12.2026)', () => {
    const times = ['10:30', '13:00', '15:00', '16:00'];
    const f = fx({ games: times.map((time) => ({ time })) });
    const games = times.map((time) => ({ time, minutes: 25 }));
    expect(sheetTimes('tournament', { startTime: '10:00', durationMin: 160 }, f, games)).toEqual([['Paikalla', '10.00'], ['Päättyy noin', '16.25']]);
    // Käsin annettu kesto: alku ei ole paikalla-aika, loppu silti peleistä.
    expect(sheetTimes('tournament', { startTime: '10:15', durationMin: 90 }, { ...f, durationManual: true }, games)).toEqual([['Alkaa', '10.15'], ['Päättyy noin', '16.25']]);
  });
  it('turnaus ilman pelien aikoja: loppua ei arvata', () => {
    expect(sheetTimes('tournament', { startTime: '09:00', durationMin: 120 }, undefined, [{ minutes: 20 }])).toEqual([['Alkaa', '9.00']]);
    expect(sheetTimes('tournament', { durationMin: 120 }, undefined, [{ minutes: 20 }])).toEqual([]);
  });
  it('peli: paikalla ja alku; harjoituspeli: varattu aika', () => {
    expect(sheetTimes('game', { startTime: '10:00', durationMin: 65 }, undefined, [{ minutes: 50 }])).toEqual([['Paikalla', '9.30'], ['Peli alkaa', '10.00']]);
    expect(sheetTimes('friendly', { startTime: '23:30', durationMin: 60 }, undefined, [])).toEqual([['Klo', '23.30–0.30']]);
    expect(sheetTimes('game', { durationMin: 65 }, undefined, [])).toEqual([]);
  });
});

describe('pelit ja pelaajat', () => {
  it('turnaus: ajat, kentät ja yhteinen kesto', () => {
    const s = gameSheet({
      title: 'Talviturnaus', when: 'Su 10.1.', team: 'Järvikylä', format: '7v7', times: [['Paikalla', '9.00'], ['Päättyy noin', '11.09']], location: 'Halli',
      games: [{ name: 'Peli 1 · Kisa', time: '09:30', location: 'Kenttä 2', length: '2 × 12 min' }, { name: 'Peli 2 · Pallo', time: '10:45', location: 'C A2', homeAway: 'Koti', length: '2 × 12 min' }],
      players,
    });
    expect(gameSheetText(s)).toBe(
      ['Talviturnaus', 'Su 10.1. · Järvikylä', '', 'Paikalla: 9.00', 'Päättyy noin: 11.09', 'Paikka: Halli', 'Pelejä: 2', 'Pelien kesto: 2 × 12 min', 'Pelimuoto: 7v7', '', 'Pelit', '9.30 · Peli 1 · Kisa · Kenttä 2', '10.45 · Peli 2 · Pallo · Kenttä: C A2 · Koti', '', 'Pelaajat (2)', '4 Aino', 'Eino'].join('\n'),
    );
  });
  it('yksi peli: ei pelilistaa; eri kestot pelien riveille; puuttuvat tiedot jäävät pois', () => {
    const one = gameSheet({ title: 'vs X', when: 'La 2.1.', games: [{ name: 'Peli', homeAway: 'Vieras', length: '2 × 25 min' }], players: [] });
    expect(gameSheetText(one)).toBe('vs X\nLa 2.1.\n\nPelin kesto: 2 × 25 min\nKoti/vieras: Vieras');
    const two = gameSheet({ title: 'T', when: 'La', times: [['Klo', '23.30–0.30']], games: [{ name: 'A', length: '20 min' }, { name: 'B', length: '25 min' }], players });
    expect(two.facts).toEqual([['Klo', '23.30–0.30'], ['Pelejä', '2']]);
    expect(two.games.map((g) => g.length)).toEqual(['20 min', '25 min']);
  });
});
