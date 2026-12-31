// Mikä taktiikkataulu avautuu Jalkapallo-sivun Taulu-painikkeesta (1.1.264): pelipäivänä päivän pelin taulu
// (kokoonpano peluutuksesta), muulloin joukkueen vapaa taulu. Useampi vaihtoehto kysytään käyttäjältä.

import { ownTeams } from './coachSetup';
import type { PlannedSession, Team } from './types';

export type BoardChoice<E> = { kind: 'game'; entry: E } | { kind: 'team'; team: Team };

/**
 * `todays`: tämän päivän pelit ja turnaukset, `planned`: niiden tapahtumien tunnukset, joille on laskettu peluutus.
 * Poistettu tai väliin jäänyt peli ei avaa taulua. Tyhjä tulos: joukkuetta ei ole vielä luotu.
 */
export function boardChoices<E extends { plan: Pick<PlannedSession, 'id' | 'status' | 'deletedAt'> }>(
  todays: readonly E[],
  planned: ReadonlySet<string>,
  teams: readonly Team[],
): BoardChoice<E>[] {
  const games = todays.filter((e) => !e.plan.deletedAt && e.plan.status !== 'skipped' && planned.has(e.plan.id));
  if (games.length) return games.map((entry) => ({ kind: 'game', entry }));
  return ownTeams(teams).map((team) => ({ kind: 'team', team }));
}
