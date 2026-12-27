// Laidat ruutu kerrallaan (27.12.2026, käyttäjän toive): valmentaja asettaa pelaajan laidan jaksossa, ja linjan toinen
// pelaaja siirtyy vastapuolelle. Käsin asetetun linjan järjestys on `segment.fixed`-merkinnällä suoraan taulukon
// järjestys vasemmalta oikealle; muuten järjestys tulee päivän laidasta (Lineup.sides) ja vahvemmasta jalasta.

import { LINES, type Line, type LineupGame, type LineupSegment } from './lineup';
import type { UUID } from './types';

export type SideSpot = 'left' | 'center' | 'right';
/** Linjan pelaajat näytettävässä järjestyksessä vasemmalta oikealle. */
export type ShownOrder = (s: LineupSegment, line: Line) => UUID[];

/** Pelaajan linja jaksossa. */
export const lineOf = (s: LineupSegment, id: UUID): Line | undefined => LINES.find((l) => s[l].includes(id));

export function spotAt(shown: UUID[], id: UUID): SideSpot | undefined {
  const i = shown.indexOf(id);
  if (i < 0 || shown.length < 2) return undefined;
  return i === 0 ? 'left' : i === shown.length - 1 ? 'right' : 'center';
}

const withOrder = (s: LineupSegment, line: Line, ids: UUID[]): LineupSegment => ({ ...s, [line]: ids, fixed: LINES.filter((l) => l === line || s.fixed?.includes(l)) });

const swapped = (ids: UUID[], i: number, j: number): UUID[] => ids.map((x, k) => (k === i ? ids[j] : k === j ? ids[i] : x));

/** Pelaaja linjallaan annettuun kohtaan; siinä ollut siirtyy hänen paikalleen. Ennallaan, jos kohtaa ei ole. */
export function placeSide(s: LineupSegment, id: UUID, spot: SideSpot, order: ShownOrder): LineupSegment {
  const line = lineOf(s, id);
  if (!line) return s;
  const shown = order(s, line);
  const n = shown.length;
  const i = shown.indexOf(id);
  if (n < 2 || i < 0 || (spot === 'center' && n < 3)) return s;
  const j = spot === 'left' ? 0 : spot === 'right' ? n - 1 : i === 0 ? 1 : i === n - 1 ? n - 2 : i;
  return withOrder(s, line, swapped(shown, i, j));
}

/** Kaksi saman linjan pelaajaa vaihtaa kohtaa. */
export function swapSides(s: LineupSegment, a: UUID, b: UUID, order: ShownOrder): LineupSegment {
  const line = lineOf(s, a);
  if (!line || a === b || !s[line].includes(b)) return s;
  const shown = order(s, line);
  return withOrder(s, line, swapped(shown, shown.indexOf(a), shown.indexOf(b)));
}

export interface SideScope {
  /** Puuttuu = kaikki pelit. */
  game?: number;
  /** Puuttuu = koko peli. */
  seg?: number;
}
const inScope = (scope: SideScope, gi: number, si: number) => (scope.game === undefined || scope.game === gi) && (scope.seg === undefined || scope.seg === si);

export const placeSides = (games: LineupGame[], id: UUID, spot: SideSpot, scope: SideScope, order: ShownOrder): LineupGame[] =>
  games.map((g, gi) => ({ ...g, segments: g.segments.map((s, si) => (inScope(scope, gi, si) ? placeSide(s, id, spot, order) : s)) }));

/** Onko pelaaja jo annetussa kohdassa jokaisessa jaksossa, jossa se on mahdollista? */
export const allPlaced = (games: LineupGame[], id: UUID, spot: SideSpot, scope: SideScope, order: ShownOrder): boolean =>
  games.every((g, gi) =>
    g.segments.every((s, si) => {
      const line = inScope(scope, gi, si) ? lineOf(s, id) : undefined;
      if (!line || s[line].length < (spot === 'center' ? 3 : 2)) return true;
      return spotAt(order(s, line), id) === spot;
    }),
  );

export const hasFixedSides = (games: LineupGame[]): boolean => games.some((g) => g.segments.some((s) => s.fixed?.length));

/** Kaikki laidat takaisin automaattisiksi. */
export const clearSides = (games: LineupGame[]): LineupGame[] =>
  games.map((g) => ({
    ...g,
    segments: g.segments.map((s) => {
      const out = { ...s };
      delete out.fixed;
      return out;
    }),
  }));

/**
 * Käsin asetetut laidat uuteen suunnitelmaan: säilyvät jaksoissa, joissa linjalla on samaan aikaan samat pelaajat.
 * `lost` = jokin asetettu linja muuttui, joten sen laidat ovat taas automaattiset.
 */
export function carrySides(prev: LineupGame[], next: LineupGame[]): { games: LineupGame[]; lost: boolean } {
  if (!hasFixedSides(prev)) return { games: next, lost: false };
  let lost = false;
  const games = next.map((g, gi) => {
    let start = 0;
    return {
      ...g,
      segments: g.segments.map((s) => {
        const at = start;
        start += s.minutes;
        let end = 0;
        const old = prev[gi]?.segments.find((x) => (end += x.minutes) > at);
        let out = s;
        for (const line of old?.fixed ?? []) {
          if (s.fixed?.includes(line)) continue;
          if (old![line].length === s[line].length && old![line].every((id) => s[line].includes(id))) out = withOrder(out, line, old![line]);
          else lost = true;
        }
        return out;
      }),
    };
  });
  return { games, lost };
}
