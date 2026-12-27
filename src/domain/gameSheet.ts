// Pelit ja pelaajat (27.12.2026): yksinkertainen lista jaettavaksi ilman kokoonpanoa, vaihtoja ja arvioita.
// Sama sisältö tulosteena ja tekstinä viestiryhmään.

import { clockText, fromMinutes, toMinutes } from './clock';
import { fieldLabel } from './previewCard';
import { timesOf, type CalKind } from './monthCalendar';
import type { Fixture, PlannedSession } from './types';

export interface GameSheetInput {
  title: string;
  when: string;
  team?: string;
  series?: string;
  format?: string;
  /** Päivän ajat valmiina riveinä (sheetTimes). */
  times?: [string, string][];
  location?: string;
  games: { name: string; time?: string; location?: string; homeAway?: string; length: string }[];
  /** `games`: pelit, joissa pelaaja on, kun hän ei ole mukana kaikissa ("pelit 2–3"). */
  players: { name: string; number?: number; games?: string }[];
}

export interface GameSheet {
  title: string;
  sub: string;
  facts: [string, string][];
  games: { name: string; time?: string; place?: string; length?: string }[];
  players: string[];
}

const clock = (min: number) => clockText(fromMinutes(min % 1440));

/**
 * Päivän ajat (27.12.2026): kerran kesto on liikunnan aika ilman pelien välisiä taukoja, joten turnauksen loppu
 * lasketaan viimeisestä pelistä. Ilman pelien aikoja loppua ei arvata. Harjoituspelin alku ja loppu ovat varattu aika.
 * `games`: pelien alkuajat ja pituudet peluutuksesta.
 */
export function sheetTimes(kind: CalKind, plan: Pick<PlannedSession, 'startTime' | 'durationMin'>, fixture: Fixture | undefined, games: { time?: string; minutes: number }[]): [string, string][] {
  const { time, arrival } = timesOf(kind, plan, fixture);
  const start = plan.startTime;
  if (kind === 'friendly') return start ? [['Klo', `${clockText(start)}–${clock(toMinutes(start) + plan.durationMin)}`]] : [];
  if (kind === 'game') return start ? [['Paikalla', clockText(arrival!)], ['Peli alkaa', clockText(start)]] : [];
  const ends = games.flatMap((g) => (g.time ? [toMinutes(g.time) + g.minutes] : []));
  return [
    ...(arrival ? [['Paikalla', clockText(arrival)] as [string, string]] : time ? [['Alkaa', clockText(time)] as [string, string]] : []),
    ...(ends.length ? [['Päättyy noin', clock(Math.max(...ends))] as [string, string]] : []),
  ];
}

export function gameSheet(i: GameSheetInput): GameSheet {
  const lengths = new Set(i.games.map((g) => g.length));
  const same = lengths.size === 1;
  const single = i.games.length === 1;
  const facts: [string, string][] = [];
  if (i.times) facts.push(...i.times);
  const place = i.location ?? (single ? i.games[0].location : undefined);
  if (place) facts.push(['Paikka', place]);
  if (!single) facts.push(['Pelejä', String(i.games.length)]);
  if (same) facts.push([single ? 'Pelin kesto' : 'Pelien kesto', [...lengths][0]]);
  if (i.format) facts.push(['Pelimuoto', i.format]);
  if (i.series) facts.push(['Sarja', i.series]);
  if (single && i.games[0].homeAway) facts.push(['Koti/vieras', i.games[0].homeAway]);
  return {
    title: i.title,
    sub: [i.when, i.team].filter(Boolean).join(' · '),
    facts,
    games: single
      ? []
      : i.games.map((g) => ({
          name: g.name,
          time: clockText(g.time),
          place: [g.location && fieldLabel(g.location), g.homeAway].filter(Boolean).join(' · ') || undefined,
          length: same ? undefined : g.length,
        })),
    players: i.players.map((p) => `${p.number !== undefined ? `${p.number} ` : ''}${p.name}${p.games ? ` (${p.games})` : ''}`),
  };
}

/** Sama lista tekstinä viestiin. */
export function gameSheetText(s: GameSheet): string {
  const lines = [s.title, s.sub, '', ...s.facts.map(([k, v]) => `${k}: ${v}`)];
  if (s.games.length) lines.push('', 'Pelit', ...s.games.map((g) => [g.time, g.name, g.place, g.length].filter(Boolean).join(' · ')));
  if (s.players.length) lines.push('', `Pelaajat (${s.players.length})`, ...s.players);
  return lines.join('\n');
}
