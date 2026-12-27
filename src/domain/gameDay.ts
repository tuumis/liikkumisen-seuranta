// Pelipäivän tila (1.1.153): missä mennään päivän peleissä. Ensisijaisesti pelikellon tallennetusta tilasta
// (kello tietää käynnissä olevan pelin), muuten otteluohjelman kellonajoista.

import { toMinutes } from './clock';
import { clockTime, type ClockState } from './gameClock';

export interface DayGame {
  /** Alkamisaika HH:mm, jos tiedossa. */
  time?: string;
  /** Pelin kesto sekunteina suunnitelmasta. */
  seconds: number;
  /** Puoliaika sekunteina, kun peli pelataan kahdessa puoliajassa. */
  half?: number;
}

/** Puoliaikatauon arvio (min) kellonajoista pääteltäessä. */
const HALF_BREAK_MIN = 10;

export type DayPhase = 'before' | 'live' | 'paused' | 'half' | 'between' | 'done';

export interface DayState {
  /** Käynnissä oleva tai seuraava peli. */
  current: number;
  phase: DayPhase;
  /** Pelikellon aika (s), kun peli on käynnissä tai tauolla. */
  t?: number;
}

export function gameDayState(games: DayGame[], clock: ClockState | undefined, nowMs: number, nowMin: number): DayState {
  const n = games.length;
  if (!n) return { current: 0, phase: 'done' };
  if (clock) {
    const g = Math.min(Math.max(0, clock.game), n - 1);
    const t = clockTime(clock, nowMs);
    const half = games[g].half;
    if (half !== undefined && !clock.second && t >= half) return { current: g, phase: 'half', t: half };
    if (t >= games[g].seconds) return g + 1 < n ? { current: g + 1, phase: 'between' } : { current: g, phase: 'done' };
    if (clock.runningSince !== null) return { current: g, phase: 'live', t };
    if (t > 0) return { current: g, phase: 'paused', t };
    // Avattu mutta käynnistämätön kello (8.12.2026, käyttäjän havainto): kellonajat ratkaisevat, jos niiden mukaan
    // ollaan jo myöhemmässä pelissä tai päivä on ohi (muuten PC näytti "Seuraava peli 1" vielä illalla).
    const byTime = timeState(games, nowMin);
    if (byTime && (byTime.phase === 'done' || byTime.current > g)) return byTime;
    return { current: g, phase: 'before' };
  }
  return timeState(games, nowMin) ?? { current: 0, phase: 'before' };
}

/** Tila pelkistä kellonajoista; undefined, jos aikoja ei ole. */
function timeState(games: DayGame[], nowMin: number): DayState | undefined {
  const n = games.length;
  const timed = games.some((g) => g.time);
  if (!timed) return undefined;
  const idx = games.findIndex((g) => g.time && toMinutes(g.time) + g.seconds / 60 + (g.half ? HALF_BREAK_MIN : 0) > nowMin);
  return idx >= 0 ? { current: idx, phase: 'before' } : { current: n - 1, phase: 'done' };
}

/** Pelin tila listassa: pelattu, nyt (käynnissä tai seuraava) vai tulossa. */
export function dayGameStatus(i: number, s: DayState): 'played' | 'now' | 'later' {
  if (i < s.current || (s.phase === 'done' && i === s.current)) return 'played';
  return i === s.current ? 'now' : 'later';
}

/** Minuutit alkuun ("45 min", "1 h 5 min"); undefined, jos aika on ohi tai puuttuu. */
export function untilLabel(time: string | undefined, nowMin: number): string | undefined {
  if (!time) return undefined;
  const d = toMinutes(time) - nowMin;
  if (d <= 0) return undefined;
  return d >= 60 ? `${Math.floor(d / 60)} h${d % 60 ? ` ${d % 60} min` : ''}` : `${d} min`;
}
