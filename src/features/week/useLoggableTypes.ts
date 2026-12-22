// Lajivalikoiden lajit profiilille: profiilikohtaisesti piilotetut lajit (Profile.hiddenTypeIds,
// 14.11.2026) jätetään pois. Muokattavan kerran nykyinen laji pysyy aina valittavana.

import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ActivityType, UUID } from '../../domain/types';
import { activityTypeId } from '../../domain/ids';
import { COACHING_TYPE_KEY } from '../../domain/football';
import { repo } from '../../db/repositories';

/** Valmennus-laji (8.12.2026) näkyy vain aikuisen valmentajan valikoissa. */
const COACHING_TYPE_ID = activityTypeId(COACHING_TYPE_KEY);

const EMPTY: ReadonlySet<UUID> = new Set();

/** Profiilin valikoista piilotetut lajit; Valmennus vain aikuiselle, jolla valmentaja on päällä. */
export function useHiddenTypes(profileId: UUID | undefined): ReadonlySet<UUID> {
  const ids = useLiveQuery(async () => {
    if (!profileId) return [];
    const p = (await repo.listProfiles({ includeArchived: true })).find((x) => x.id === profileId);
    const hidden = p?.hiddenTypeIds ?? [];
    return p?.kind === 'adult' && p.coach ? hidden : [...hidden, COACHING_TYPE_ID];
  }, [profileId]);
  return useMemo(() => (ids?.length ? new Set(ids) : EMPTY), [ids]);
}

/** Suosikkilajit ensin (24.11.2026), muuten järjestys säilyy. */
export function favoritesFirst<T extends ActivityType>(types: T[]): T[] {
  return [...types.filter((t) => t.favorite), ...types.filter((t) => !t.favorite)];
}

/** Lajin nimi valikkoon: suosikilla tähti. */
/** Pudotusvalikon teksti: valikkoon ei voi piirtää omaa kuvaa, joten vain käyttäjän lisäämän lajin emoji näkyy (1.1.219). */
export const typeOptionName = (t: Pick<ActivityType, 'icon' | 'name' | 'builtIn'>) => (t.builtIn ? t.name : `${t.icon} ${t.name}`);
export const typeOptionLabel = (t: ActivityType) => `${typeOptionName(t)}${t.favorite ? ' ★' : ''}`;

/** Suodattaa piilotetut lajit (suosikit ensin); `keepId` (esim. muokattavan kerran nykyinen laji) jää aina näkyviin. */
export function visibleTypes<T extends ActivityType>(types: T[] | undefined, hidden: ReadonlySet<UUID>, keepId?: string): T[] | undefined {
  return types && favoritesFirst(types.filter((t) => !hidden.has(t.id) || t.id === keepId));
}
