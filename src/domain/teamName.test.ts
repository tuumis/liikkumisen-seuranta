import { describe, expect, it } from 'vitest';
import { itemTeamName, teamNameResolver } from './teamName';
import type { ActivityType, Team } from './types';

const team = { id: 't1', name: 'Järvikylän Pallo P15', kind: 'team', archived: false } as unknown as Team;
const football = { id: 'f', sport: 'football', category: 'organized', footballKind: 'training' } as unknown as ActivityType;
const gym = { id: 'g', category: 'organized' } as unknown as ActivityType;

describe('itemTeamName', () => {
  const resolve = teamNameResolver([team], []);
  it('seuran jalkapallotreeni saa ainoan joukkueen', () => {
    expect(itemTeamName(resolve, { kind: 'open' }, football)).toBeTruthy();
  });
  it('muu laji ei saa joukkuetta ilman omaa valintaa', () => {
    expect(itemTeamName(resolve, { kind: 'open' }, gym)).toBeUndefined();
    expect(itemTeamName(resolve, { kind: 'done' }, undefined)).toBeUndefined();
  });
  it('itse valittu joukkue näkyy', () => {
    expect(itemTeamName(resolve, { kind: 'open', teamId: 't1' }, gym)).toBeTruthy();
  });
});
