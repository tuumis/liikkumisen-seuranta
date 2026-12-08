// Valmentajan aloitus ja tila kauden kortissa (2.12.2026): ei uutta korttia, vaan kauden kortin alareunaan yksi
// rivi, jossa on vain tehtävää vaativat asiat. Aloitusopas (joukkue → pelaajat → ensimmäinen peluutus) kuittautuu
// tiedoista itsestään; uutta tallennettavaa tietoa ei ole.

import type { GameFormat, Player, Team, UUID } from './types';

/** Kentällisen koko pelimuodosta, esim. 7v7 → 7. */
export function formatSize(f?: GameFormat): number | undefined {
  if (!f) return undefined;
  const n = parseInt(f, 10);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

/** Pelaajia vähintään (kentällinen; pelimuoto puuttuu → 5). */
export const minPlayers = (f?: GameFormat): number => formatSize(f) ?? 5;

export type SetupStepId = 'team' | 'players' | 'lineup';

export interface SetupStep {
  id: SetupStepId;
  done: boolean;
  /** Lyhyt tila, esim. "3 / vähintään 7". */
  detail?: string;
}

export interface CoachSetup {
  steps: SetupStep[];
  done: number;
  complete: boolean;
  /** Joukkue, jota opas koskee (oma joukkue, jossa eniten pelaajia). */
  team?: Team;
}

/** Omat joukkueet: ei treeniryhmiä, ei arkistoituja tai poistettuja. */
export const ownTeams = (teams: readonly Team[]): Team[] => teams.filter((t) => t.kind !== 'group' && !t.archived && !t.deletedAt);

/**
 * Aloitusoppaan askeleet. `playerCounts`: muut pelaajat joukkueittain (ilman omaa lasta, `repo.playerCounts`);
 * oma lapsi lasketaan mukaan. `lineups`: tehtyjen peluutusten määrä.
 */
export function coachSetup(teams: readonly Team[], playerCounts: ReadonlyMap<UUID, number>, lineups: number): CoachSetup {
  const own = ownTeams(teams);
  const team = [...own].sort((a, b) => (playerCounts.get(b.id) ?? 0) - (playerCounts.get(a.id) ?? 0))[0];
  // Oma lapsi lasketaan mukaan; valmennettavalla joukkueella (aikuinen valmentaja) omaa riviä ei ole.
  const players = team ? (playerCounts.get(team.id) ?? 0) + (team.coached ? 0 : 1) : 0;
  const need = minPlayers(team?.format);
  const steps: SetupStep[] = [
    { id: 'team', done: !!team, detail: team ? undefined : 'Ei vielä joukkuetta' },
    { id: 'players', done: !!team && players >= need, detail: team ? `${players} / vähintään ${need}` : undefined },
    { id: 'lineup', done: lineups > 0 },
  ];
  const done = steps.filter((s) => s.done).length;
  return { steps, done, complete: done === steps.length, team };
}

/** Pelaajat, joilta puuttuu pelipaikka (peluutus tarvitsee sen). */
export const missingPositions = (players: readonly Player[]): number => players.filter((p) => !p.deletedAt && !(p.positions?.length)).length;
