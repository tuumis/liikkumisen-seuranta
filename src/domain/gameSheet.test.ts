import { describe, expect, it } from 'vitest';
import { gameSheet, gameSheetText } from './gameSheet';

const players = [{ name: 'Aino', number: 4 }, { name: 'Eino' }];

describe('pelit ja pelaajat', () => {
  it('turnaus: ajat, kentät ja yhteinen kesto', () => {
    const s = gameSheet({
      title: 'Talviturnaus', when: 'Su 10.1.', team: 'Järvikylä', format: '7v7', start: '09:15', durationMin: 180, location: 'Halli',
      games: [{ name: 'Peli 1 · Kisa', time: '09:30', location: 'Kenttä 2', length: '2 × 12 min' }, { name: 'Peli 2 · Pallo', time: '10:45', homeAway: 'Koti', length: '2 × 12 min' }],
      players,
    });
    expect(gameSheetText(s)).toBe(
      ['Talviturnaus', 'Su 10.1. · Järvikylä', '', 'Klo: 9.15–12.15', 'Paikka: Halli', 'Pelejä: 2', 'Pelien kesto: 2 × 12 min', 'Pelimuoto: 7v7', '', 'Pelit', '9.30 · Peli 1 · Kisa · Kenttä 2', '10.45 · Peli 2 · Pallo · Koti', '', 'Pelaajat (2)', '4 Aino', 'Eino'].join('\n'),
    );
  });
  it('yksi peli: ei pelilistaa; eri kestot pelien riveille; puuttuvat tiedot jäävät pois', () => {
    const one = gameSheet({ title: 'vs X', when: 'La 2.1.', games: [{ name: 'Peli', homeAway: 'Vieras', length: '2 × 25 min' }], players: [] });
    expect(gameSheetText(one)).toBe('vs X\nLa 2.1.\n\nPelin kesto: 2 × 25 min\nKoti/vieras: Vieras');
    const two = gameSheet({ title: 'T', when: 'La', start: '23:30', durationMin: 60, games: [{ name: 'A', length: '20 min' }, { name: 'B', length: '25 min' }], players });
    expect(two.facts).toEqual([['Klo', '23.30–0.30'], ['Pelejä', '2']]);
    expect(two.games.map((g) => g.length)).toEqual(['20 min', '25 min']);
  });
});
