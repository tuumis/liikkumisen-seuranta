import { describe, expect, it } from 'vitest';
import { coachSetup, formatSize, minPlayers, missingPositions, ownTeams } from './coachSetup';
import type { Player, Team } from './types';

const team = (id: string, extra: Partial<Team> = {}): Team => ({ id, profileId: 'p', name: id, archived: false, ...extra }) as Team;
const player = (id: string, positions: Player['positions'], extra: Partial<Player> = {}): Player =>
  ({ id, teamId: 't', profileId: 'p', name: id, positions, skills: {}, ...extra }) as Player;

describe('coachSetup', () => {
  it('pelimuodon koko ja vähimmäismäärä', () => {
    expect(formatSize('7v7')).toBe(7);
    expect(formatSize('11v11')).toBe(11);
    expect(formatSize(undefined)).toBeUndefined();
    expect(minPlayers(undefined)).toBe(5);
    expect(minPlayers('3v3')).toBe(3);
  });

  it('ei joukkuetta: kaikki askeleet kesken', () => {
    const s = coachSetup([], new Map(), 0);
    expect(s.steps.map((x) => x.done)).toEqual([false, false, false]);
    expect(s.done).toBe(0);
    expect(s.complete).toBe(false);
    expect(s.team).toBeUndefined();
  });

  it('treeniryhmä, arkistoitu ja poistettu eivät ole omia joukkueita', () => {
    const teams = [team('g', { kind: 'group' }), team('a', { archived: true }), team('d', { deletedAt: '2026-01-01' } as Partial<Team>), team('ok')];
    expect(ownTeams(teams).map((t) => t.id)).toEqual(['ok']);
    expect(coachSetup(teams.slice(0, 3), new Map(), 0).steps[0].done).toBe(false);
  });

  it('pelaajat: oma lapsi lasketaan mukaan, raja pelimuodosta', () => {
    const t = team('t', { format: '7v7' });
    const few = coachSetup([t], new Map([['t', 5]]), 0);
    expect(few.steps[1]).toEqual({ id: 'players', done: false, detail: '6 / vähintään 7' });
    const enough = coachSetup([t], new Map([['t', 6]]), 0);
    expect(enough.steps[1].done).toBe(true);
    expect(enough.done).toBe(2);
  });

  it('valitsee joukkueen, jossa eniten pelaajia', () => {
    const s = coachSetup([team('a'), team('b')], new Map([['b', 9]]), 1);
    expect(s.team?.id).toBe('b');
    expect(s.complete).toBe(true);
  });

  it('pelaajat ilman pelipaikkaa (poistetut pois)', () => {
    const ps = [player('a', []), player('b', ['gk']), player('c', [], { deletedAt: '2026-01-01' } as Partial<Player>), player('d', undefined as unknown as Player['positions'])];
    expect(missingPositions(ps)).toBe(2);
  });
});
