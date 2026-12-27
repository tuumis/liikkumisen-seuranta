// Turnauksen pelien järjestys (8.12.2026): kun otteluohjelma järjestetään kellonajan mukaan, peluutuksen
// pelikohtaiset tiedot siirtyvät pelien mukana (jaksot, pituudet, maalivahdit, painotukset, muodostelmat, lukitukset,
// toteuma ja päivän edistyminen).

import type { Lineup } from './types';

/** `order[k]` = alkuperäinen indeksi, joka siirtyy kohtaan k. Pituuden on oltava sama kuin peluutuksen pelien. */
export function permuteLineupGames<L extends Pick<Lineup, 'games' | 'gameLengths'> & Partial<Pick<Lineup, 'keepers' | 'keepers2' | 'emphasis' | 'gameFormations' | 'gameLocks' | 'gameAway' | 'actual' | 'progress'>>>(
  l: L,
  order: readonly number[],
): L {
  if (order.length !== l.games.length) return l;
  const pick = <T,>(arr: T[] | undefined): T[] | undefined => (arr ? order.map((i) => arr[i]) : arr);
  const out: L = { ...l, games: pick(l.games)!, gameLengths: l.gameLengths.length === order.length ? pick(l.gameLengths)! : l.gameLengths };
  if (l.keepers) out.keepers = order.map((i) => l.keepers![i] ?? null);
  if (l.keepers2) out.keepers2 = order.map((i) => l.keepers2![i] ?? null);
  if (l.emphasis) out.emphasis = order.map((i) => l.emphasis![i] ?? null);
  if (l.gameFormations) out.gameFormations = order.map((i) => l.gameFormations![i] ?? null);
  if (l.gameLocks) out.gameLocks = order.map((i) => l.gameLocks![i] ?? null);
  if (l.gameAway) out.gameAway = order.map((i) => l.gameAway![i] ?? null);
  if (l.actual) {
    const to = new Map(order.map((from, k) => [from, k]));
    const actual: Record<string, number> = {};
    for (const [key, v] of Object.entries(l.actual)) {
      const [g, s] = key.split(':').map(Number);
      const k = to.get(g);
      if (k !== undefined) actual[`${k}:${s}`] = v;
    }
    out.actual = actual;
  }
  if (l.progress) {
    const k = order.indexOf(l.progress.game);
    if (k >= 0) out.progress = { ...l.progress, game: k };
  }
  return out;
}
