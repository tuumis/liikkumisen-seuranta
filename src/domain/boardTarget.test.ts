import { describe, expect, it } from 'vitest';
import { boardChoices } from './boardTarget';
import type { Team } from './types';

const team = (id: string, over: Partial<Team> = {}) => ({ id, name: id, ...over }) as Team;
const game = (id: string, over: object = {}) => ({ plan: { id, status: 'open' as const, ...over } });

describe('boardChoices', () => {
  it('pelipäivänä avautuu päivän peli, jolle on peluutus', () => {
    expect(boardChoices([game('a'), game('b')], new Set(['b']), [team('t')])).toEqual([{ kind: 'game', entry: game('b') }]);
  });
  it('kuitattu peli kelpaa, poistettu ja väliin jäänyt eivät', () => {
    const rows = [game('done', { status: 'done' }), game('skip', { status: 'skipped' }), game('del', { deletedAt: 'x' })];
    const ids = boardChoices(rows, new Set(['done', 'skip', 'del']), []).map((c) => (c.kind === 'game' ? c.entry.plan.id : c.kind));
    expect(ids).toEqual(['done']);
  });
  it('ilman peluutettua peliä joukkueiden vapaat taulut, ei ryhmiä eikä arkistoituja', () => {
    const teams = [team('t'), team('g', { kind: 'group' }), team('old', { archived: true })];
    expect(boardChoices([game('a')], new Set(), teams)).toEqual([{ kind: 'team', team: teams[0] }]);
  });
  it('ilman joukkuetta tyhjä', () => {
    expect(boardChoices([], new Set(), [])).toEqual([]);
  });
});
