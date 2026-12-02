// Valmentajan pelaajat ilman pelipaikkaa (1.1.174): määrä näkyy Pelaajat-painikkeessa (PC) ja Joukkueet-valinnassa
// (puhelin) eikä enää omalla rivillään kauden kortissa. Peluutus tarvitsee pelipaikat.

import { useLiveQuery } from 'dexie-react-hooks';
import { repo } from '../../db/repositories';
import { missingPositions, ownTeams } from '../../domain/coachSetup';
import type { Profile } from '../../domain/types';

/** Omien joukkueiden pelaajat ilman pelipaikkaa (vain valmentajaprofiilille; muuten 0). */
export function useMissingPositions(profile: Profile | undefined): number {
  const coach = profile?.coach === true;
  return (
    useLiveQuery(async () => {
      if (!coach || !profile) return 0;
      let n = 0;
      for (const t of ownTeams(await repo.listTeams(profile.id))) n += missingPositions(await repo.listPlayers(t.id));
      return n;
    }, [profile?.id, coach]) ?? 0
  );
}

/** Lyhyt selite ruudunlukijalle ja vihjeeksi. */
export const missingLabel = (n: number): string => `${n} ${n === 1 ? 'pelaaja' : 'pelaajaa'} ilman pelipaikkaa`;
