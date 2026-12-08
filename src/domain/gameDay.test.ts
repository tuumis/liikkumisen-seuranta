import { describe, expect, it } from 'vitest';
import { dayGameStatus, gameDayState, untilLabel } from './gameDay';
import { newClock } from './gameClock';

const games = [
  { time: '09:00', seconds: 20 * 60 },
  { time: '10:30', seconds: 20 * 60 },
  { time: '12:00', seconds: 20 * 60 },
];

describe('gameDayState', () => {
  it('ilman kelloa otteluohjelman mukaan', () => {
    expect(gameDayState(games, undefined, 0, 8 * 60)).toEqual({ current: 0, phase: 'before' });
    expect(gameDayState(games, undefined, 0, 9 * 60 + 25)).toEqual({ current: 1, phase: 'before' });
    expect(gameDayState(games, undefined, 0, 13 * 60)).toEqual({ current: 2, phase: 'done' });
    expect(gameDayState([{ seconds: 600 }], undefined, 0, 13 * 60)).toEqual({ current: 0, phase: 'before' });
  });
  it('kello kertoo käynnissä olevan pelin', () => {
    const run = { ...newClock(1), runningSince: 1000 };
    expect(gameDayState(games, run, 1000 + 60_000, 0)).toEqual({ current: 1, phase: 'live', t: 60 });
    const paused = { ...newClock(1), elapsed: 300 };
    expect(gameDayState(games, paused, 0, 0)).toEqual({ current: 1, phase: 'paused', t: 300 });
    const ended = { ...newClock(1), elapsed: 1200 };
    expect(gameDayState(games, ended, 0, 0)).toEqual({ current: 2, phase: 'between' });
    expect(gameDayState(games, { ...newClock(2), elapsed: 1200 }, 0, 0)).toEqual({ current: 2, phase: 'done' });
  });
  it('avattu mutta käynnistämätön kello ei pidä päivää pelissä 1 (8.12.2026)', () => {
    const opened = newClock(0);
    expect(gameDayState(games, opened, 0, 8 * 60)).toEqual({ current: 0, phase: 'before' });
    expect(gameDayState(games, opened, 0, 10 * 60)).toEqual({ current: 1, phase: 'before' });
    expect(gameDayState(games, opened, 0, 18 * 60)).toEqual({ current: 2, phase: 'done' });
    // Kello odottaa peliä 2, vaikka aikataulu on vasta pelissä 1: kello ratkaisee.
    expect(gameDayState(games, newClock(1), 0, 8 * 60)).toEqual({ current: 1, phase: 'before' });
    // Ilman kellonaikoja kello ratkaisee.
    expect(gameDayState([{ seconds: 600 }, { seconds: 600 }], newClock(1), 0, 18 * 60)).toEqual({ current: 1, phase: 'before' });
  });
  it('pelien tila ja aika alkuun', () => {
    expect([0, 1, 2].map((i) => dayGameStatus(i, { current: 1, phase: 'live' }))).toEqual(['played', 'now', 'later']);
    expect(dayGameStatus(2, { current: 2, phase: 'done' })).toBe('played');
    expect(untilLabel('10:30', 9 * 60 + 45)).toBe('45 min');
    expect(untilLabel('11:00', 9 * 60 + 45)).toBe('1 h 15 min');
    expect(untilLabel('09:00', 9 * 60 + 45)).toBeUndefined();
  });
});
