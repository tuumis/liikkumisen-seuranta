// Pelit ja pelaajat (27.12.2026): yksinkertainen lista jaettavaksi ilman kokoonpanoa, vaihtoja ja arvioita.
// Sama sisältö tulosteena ja tekstinä viestiryhmään.

import { clockText } from './clock';

export interface GameSheetInput {
  title: string;
  when: string;
  team?: string;
  series?: string;
  format?: string;
  /** Koko päivän alku "HH:mm" ja kesto minuutteina. */
  start?: string;
  durationMin?: number;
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

const plus = (t: string, min: number) => {
  const [h, m] = t.split(':').map(Number);
  const x = (h * 60 + m + min) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};

export function gameSheet(i: GameSheetInput): GameSheet {
  const lengths = new Set(i.games.map((g) => g.length));
  const same = lengths.size === 1;
  const single = i.games.length === 1;
  const facts: [string, string][] = [];
  if (i.start) facts.push(['Klo', `${clockText(i.start)}${i.durationMin ? `–${clockText(plus(i.start, i.durationMin))}` : ''}`]);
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
          place: [g.location, g.homeAway].filter(Boolean).join(' · ') || undefined,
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
