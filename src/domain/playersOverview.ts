// Pelaajat-näkymän koosteet (2.12.2026, vaihe 2): tapahtumasuodatin, kauden luvut ja pelimuistiinpanot
// joukkueen peluutuksista. Kauden luvut lasketaan samoin kuin peluutuksen Kausi-osiossa (lineupSeason):
// vain pelatuiksi tiedetyt tapahtumat tältä kaudelta tähän päivään asti, kesken päivän lähteneet pois.
// Tasaosuus lasketaan koko peliajasta (kenttä + maali, lineupSeason.playRows), samoin kuin peluutuksen
// Kausi-osiossa; peluutuksen tasaus käyttää edelleen kenttäaikaa.

import { seasonPeriod } from './dates';
import { playPercent, playRows, type PlayRow } from './lineupSeason';
import type { ISODate, Lineup, UUID } from './types';

export interface OverviewEvent {
  planId: UUID;
  date: ISODate;
  eventName?: string;
  opponent?: string;
  skipped: boolean;
  played: boolean;
  lineup: Pick<Lineup, 'games' | 'actual' | 'present' | 'left' | 'gameAway' | 'progress' | 'notes'>;
}

export interface OverviewNote {
  playerId: UUID;
  date: ISODate;
  eventName?: string;
  opponent?: string;
  note: string;
}

export type OverviewSeasonRow = PlayRow;

/** Kauden (tämän päivän kausi) pelatut tapahtumat pelaajittain. */
export function teamSeason(events: OverviewEvent[], today: ISODate): Map<UUID, OverviewSeasonRow> {
  const from = seasonPeriod(today).start;
  return playRows(
    events
      .filter((e) => e.played && !e.skipped && e.date >= from && e.date <= today)
      .map((e) => ({ games: e.lineup.games, actual: e.lineup.actual, present: e.lineup.present, left: e.lineup.left, away: e.lineup.gameAway, playedTo: e.lineup.progress?.game })),
  );
}

/** Kaikkien pelaajien muistiinpanot peleistä, uusin ensin. */
export function teamNotes(events: OverviewEvent[]): Map<UUID, OverviewNote[]> {
  const out = new Map<UUID, OverviewNote[]>();
  for (const e of [...events].sort((a, b) => b.date.localeCompare(a.date)))
    for (const [id, note] of Object.entries(e.lineup.notes ?? {}))
      if (note) out.set(id, [...(out.get(id) ?? []), { playerId: id, date: e.date, eventName: e.eventName, opponent: e.opponent, note }]);
  return out;
}

/** Suodattimen pelaajat: tapahtumaan merkityt (mukana tai kesken lähteneet). */
export function eventPlayers(e: OverviewEvent | undefined): Set<UUID> | undefined {
  return e ? new Set([...e.lineup.present, ...(e.lineup.left ?? [])]) : undefined;
}

/** Peliaika (kenttä + maali) prosentteina tasaosuudesta (100 = tasan); undefined ilman vertailua. */
export const fairPercent = playPercent;
