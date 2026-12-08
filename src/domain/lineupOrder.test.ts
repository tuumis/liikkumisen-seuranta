import { describe, expect, it } from 'vitest';
import { permuteLineupGames } from './lineupOrder';
import { isIdentityOrder, timeOrder } from './tournamentTime';

const seg = (id: string) => ({ minutes: 10, def: [id], mid: [], fwd: [] });

describe('pelien aikajärjestys (8.12.2026)', () => {
  it('järjestys kellonajan mukaan; kellonajattomat pysyvät paikoillaan', () => {
    expect(timeOrder([{ time: '16:00' }, { time: '17:45' }, { time: '16:40' }])).toEqual([0, 2, 1]);
    expect(timeOrder([{ time: '12:00' }, {}, { time: '09:00' }])).toEqual([2, 1, 0]);
    expect(isIdentityOrder(timeOrder([{ time: '09:00' }, { time: '10:00' }]))).toBe(true);
  });

  it('peluutuksen pelikohtaiset tiedot siirtyvät pelien mukana', () => {
    const l = {
      games: [{ segments: [seg('a')] }, { segments: [seg('b')] }, { segments: [seg('c')] }],
      gameLengths: [20, 25, 30],
      keepers: ['k1', null, 'k3'],
      emphasis: [null, 'attack' as const],
      gameFormations: ['2-3-1', null, '3-2-1'],
      gameLocks: [null, { x: 'gk' as const }, null],
      actual: { '1:1': 300, '2:1': 400 },
      progress: { date: '2026-12-08', game: 2, sec: 60 },
    };
    const p = permuteLineupGames(l, [0, 2, 1]);
    expect(p.games.map((g) => g.segments[0].def[0])).toEqual(['a', 'c', 'b']);
    expect(p.gameLengths).toEqual([20, 30, 25]);
    expect(p.keepers).toEqual(['k1', 'k3', null]);
    expect(p.emphasis).toEqual([null, null, 'attack']);
    expect(p.gameFormations).toEqual(['2-3-1', '3-2-1', null]);
    expect(p.gameLocks).toEqual([null, null, { x: 'gk' }]);
    expect(p.actual).toEqual({ '2:1': 300, '1:1': 400 });
    expect(p.progress).toEqual({ date: '2026-12-08', game: 1, sec: 60 });
  });

  it('eri määrä pelejä: ei muutosta', () => {
    const l = { games: [{ segments: [seg('a')] }], gameLengths: [20] };
    expect(permuteLineupGames(l, [1, 0])).toBe(l);
  });
});
