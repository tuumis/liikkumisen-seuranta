// Treenin ja suunnitelman joukkueen nimi (19.11.2026, siirretty omaksi 27.11.2026): oma valinta, viikkorytmin rivi
// tai ainoa aktiivinen joukkue tai ryhmä (sama kuin kuitattaessa). Käytössä Viikko-näkymässä ja kuukausikalenterissa.

import { isClubFootball } from './football';
import { shortTeamName } from './teamBreakdown';
import type { ActivityType, Team, TemplateItem, UUID } from './types';

export type TeamNameFn = (x: { teamId?: UUID; templateItemId?: UUID }, planned?: boolean) => string | undefined;

export function teamNameResolver(teams: readonly Team[] | undefined, templateItems: readonly TemplateItem[] | undefined): TeamNameFn | undefined {
  if (!teams?.length) return undefined;
  // Lyhyt nimi (1.1.181): pitkä seuran nimi katkaisi rivillä joukkueen erottavan osan ("Sininen 2017") pois.
  const names = new Map(teams.map((t) => [t.id, shortTeamName(t, teams as Team[])]));
  const itemTeam = new Map((templateItems ?? []).filter((i) => i.teamId).map((i) => [i.id, i.teamId!]));
  const active = teams.filter((t) => !t.archived);
  const sole = active.length === 1 ? active[0].id : undefined;
  return (x, planned = false) => names.get(x.teamId ?? (x.templateItemId ? itemTeam.get(x.templateItemId) : undefined) ?? (planned ? sole : undefined) ?? '');
}

/**
 * Kalenterin ja Koko perhe -näkymän rivin joukkue (1.1.179, käyttäjän havainto: päiväkodin jumppatunnilla näkyi
 * jalkapallojoukkue). Joukkueet ovat jalkapallon: seuran jalkapallon kerroille joukkue kuten ennen (oma valinta,
 * viikkorytmin rivi tai ainoa joukkue), muille lajeille vain kerralle itse valittu joukkue.
 */
export function itemTeamName(team: TeamNameFn | undefined, i: { kind: string; teamId?: UUID; templateItemId?: UUID }, type: ActivityType | undefined): string | undefined {
  if (!team) return undefined;
  if (isClubFootball(type)) return team(i, i.kind === 'open');
  return i.teamId ? team({ teamId: i.teamId }) : undefined;
}
