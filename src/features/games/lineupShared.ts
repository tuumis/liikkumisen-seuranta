// Peluutuksen yhteiset apurit, joita myös muut näkymät käyttävät (erillään, jotta itse peluutusnäkymä latautuu
// vasta käynnistyksen jälkeen, 1.1.218).

import { useLiveQuery } from 'dexie-react-hooks';
import { displayTeamName } from '../../domain/opponent';
import type { Profile, UUID } from '../../domain/types';
import { repo, type FixtureEntry } from '../../db/repositories';

/** Pelien määrä ja nimet tapahtumasta: turnauksen otteluohjelma, harjoituspelin vastustajat, muuten yksi peli. */
export function gamesOf(entry: FixtureEntry): { label: string }[] {
  const f = entry.fixture;
  const kind = entry.plan.activityTypeId;
  const rows = f?.games ?? [];
  const count = kind === 't:football_game' ? 1 : Math.max(1, rows.length, f?.gamesCount ?? 0);
  return Array.from({ length: count }, (_, i) => {
    const opp = kind === 't:football_game' ? f?.opponent : rows[i]?.opponent;
    return { label: `Peli ${i + 1}${opp ? ` · ${displayTeamName(opp)}` : ''}` };
  });
}

/** Tapahtumat, joilla on peluutus (vain valmentajalle); muuten tyhjä. */
export function useLineupIds(profile: Profile): Set<UUID> | undefined {
  const coach = profile.coach === true;
  return useLiveQuery(() => (coach ? repo.lineupPlanIds(profile.id) : Promise.resolve(new Set<UUID>())), [coach, profile.id]);
}
