// Pelikello kentän laidalle (1.12.2026, peluutuksen vaihe 3). Käyttäjän päätökset: kellon voi pysäyttää ja
// jatkaa, vaihto kuitataan napilla, eikä myöhässä kuitattu vaihto siirrä seuraavia (aikataulu pysyy
// suunnitelman mukaisena). Tila on laitekohtainen (localStorage), joten kello säilyy, vaikka sovellus
// suljettaisiin pelin aikana: aika lasketaan tallennetusta käynnistyshetkestä.

import { LINES, type LineupGame, type LineupSegment } from './lineup';
import type { FieldPosition, ISODate, UUID } from './types';

export interface ClockState {
  /** Pelin järjestysnumero suunnitelmassa. */
  game: number;
  /** Peliaika (s) ennen nykyistä käyntijaksoa. */
  elapsed: number;
  /** Käynnistyshetki (epoch ms), kun kello käy; null = pysäytetty. */
  runningSince: number | null;
  /** Jakso, jonka kokoonpano on kentällä (vaihdot kuitattu tähän asti). */
  acked: number;
}

export const newClock = (game = 0): ClockState => ({ game, elapsed: 0, runningSince: null, acked: 0 });

/** Ennakkovaroitus ennen vaihtoa (s). */
export const WARN_SEC = 30;

export const clockTime = (s: ClockState, now: number): number => s.elapsed + (s.runningSince === null ? 0 : Math.max(0, now - s.runningSince) / 1000);

export const startClock = (s: ClockState, now: number): ClockState => (s.runningSince === null ? { ...s, runningSince: now } : s);
export const pauseClock = (s: ClockState, now: number): ClockState => (s.runningSince === null ? s : { ...s, elapsed: clockTime(s, now), runningSince: null });

/** Jaksojen alkuajat sekunteina. */
export function segmentStarts(g: LineupGame): number[] {
  let acc = 0;
  return g.segments.map((s) => {
    const st = acc;
    acc += s.minutes * 60;
    return st;
  });
}

export const gameSeconds = (g: LineupGame): number => g.segments.reduce((a, s) => a + s.minutes * 60, 0);

export function roleOf(s: LineupSegment, id: UUID): FieldPosition | undefined {
  if (s.gk === id) return 'gk';
  for (const line of LINES) if (s[line].includes(id)) return line;
  return undefined;
}

const onField = (s: LineupSegment): UUID[] => [...(s.gk ? [s.gk] : []), ...s.def, ...s.mid, ...s.fwd];

export interface LineupChange {
  ins: { id: UUID; role: FieldPosition }[];
  outs: UUID[];
  /** Kentällä pysyvät, joiden paikka vaihtuu. */
  moves: { id: UUID; from: FieldPosition; to: FieldPosition }[];
}

/** Muutos kokoonpanosta toiseen: sisään, ulos ja paikanvaihdot. */
export function lineupChange(from: LineupSegment, to: LineupSegment): LineupChange {
  const a = new Set(onField(from));
  const b = onField(to);
  const ins = b.filter((id) => !a.has(id)).map((id) => ({ id, role: roleOf(to, id)! }));
  const outs = [...a].filter((id) => !roleOf(to, id));
  const moves = b
    .filter((id) => a.has(id))
    .map((id) => ({ id, from: roleOf(from, id)!, to: roleOf(to, id)! }))
    .filter((m) => m.from !== m.to);
  return { ins, outs, moves };
}

export const isEmptyChange = (c: LineupChange): boolean => !c.ins.length && !c.outs.length && !c.moves.length;

export interface PlannedChange {
  /** Pelin minuutti, jolloin vaihto tehdään. */
  minute: number;
  change: LineupChange;
}

/** Suunnitelman vaihdot järjestyksessä (PDF ja jakokuva, 1.1.153); tyhjät jaksonvaihdot ohitetaan. */
export function plannedChanges(g: LineupGame): PlannedChange[] {
  const starts = segmentStarts(g);
  const out: PlannedChange[] = [];
  for (let k = 1; k < g.segments.length; k++) {
    const change = lineupChange(g.segments[k - 1], g.segments[k]);
    if (!isEmptyChange(change)) out.push({ minute: Math.round(starts[k] / 60), change });
  }
  return out;
}

export interface ChangePair {
  out?: UUID;
  in?: { id: UUID; role: FieldPosition };
}

/**
 * Vaihtoparit: ulos lähtevä ja hänen paikalleen tuleva samalta pelipaikalta, loput järjestyksessä; parit maalista
 * hyökkäykseen. Pelikello ja Pelin kulku (1.1.207) näyttävät samat parit.
 */
export function changePairs(from: LineupSegment, change: LineupChange): ChangePair[] {
  const pairs: ChangePair[] = [];
  const outs = change.outs.map((id) => ({ id, role: roleOf(from, id) }));
  const ins = [...change.ins];
  const order: FieldPosition[] = ['gk', 'def', 'mid', 'fwd'];
  for (const o of outs) {
    const j = ins.findIndex((x) => x.role === o.role);
    if (j >= 0) {
      pairs.push({ out: o.id, in: ins[j] });
      ins.splice(j, 1);
    } else pairs.push({ out: o.id });
  }
  for (const p of pairs) if (!p.in && ins.length) p.in = ins.shift();
  for (const x of ins) pairs.push({ in: x });
  // Pelkät ulos lähtevät viimeisinä.
  const rank = (p: ChangePair) => (p.in ? order.indexOf(p.in.role) : order.length);
  return pairs.sort((a, b) => rank(a) - rank(b));
}

/** Pelin kulku selkokielellä (1.1.207): aloituskokoonpano, vaihdossa aloittavat ja vaihdot pareina ajan kanssa. */
export interface GameWalkthrough {
  start: { gk?: UUID; def: UUID[]; mid: UUID[]; fwd: UUID[] };
  /** Mukana olevat, jotka aloittavat vaihdossa ja pelaavat myöhemmin. */
  bench: UUID[];
  /** Mukana olevat, jotka eivät pelaa tässä pelissä lainkaan. */
  sitOut: UUID[];
  /** Vaihdot: järjestysnumero, jakso, johon vaihdetaan, ja aika sekunteina. */
  changes: { n: number; seg: number; sec: number; pairs: ChangePair[]; moves: LineupChange['moves'] }[];
  /** Pelin pituus sekunteina. */
  endSec: number;
}

export function gameWalkthrough(g: LineupGame, present: readonly UUID[]): GameWalkthrough {
  const first = g.segments[0] ?? { minutes: 0, def: [], mid: [], fwd: [] };
  const starters = new Set(onField(first));
  const inGame = new Set(g.segments.flatMap(onField));
  const starts = segmentStarts(g);
  const changes: GameWalkthrough['changes'] = [];
  for (let k = 1; k < g.segments.length; k++) {
    const change = lineupChange(g.segments[k - 1], g.segments[k]);
    if (isEmptyChange(change)) continue;
    changes.push({ n: changes.length + 1, seg: k, sec: starts[k], pairs: changePairs(g.segments[k - 1], change), moves: change.moves });
  }
  return {
    start: { gk: first.gk, def: [...first.def], mid: [...first.mid], fwd: [...first.fwd] },
    bench: present.filter((id) => inGame.has(id) && !starters.has(id)),
    sitOut: present.filter((id) => !inGame.has(id)),
    changes,
    endSec: gameSeconds(g),
  };
}

export interface ClockView {
  t: number;
  total: number;
  /** Jakso, joka suunnitelman mukaan on nyt käynnissä. */
  seg: number;
  ended: boolean;
  /** Vaihto on erääntynyt eikä sitä ole kuitattu. */
  due: boolean;
  /** Seuraava (tai erääntynyt) vaihto: aika, jaksot ja muutos. */
  change?: { at: number; fromSeg: number; toSeg: number; change: LineupChange };
  /** Sekunteja seuraavaan vaihtoon (negatiivinen = myöhässä). */
  untilChange?: number;
  /** Ennakkovaroituksen aika (≤ 30 s). */
  warn: boolean;
  /** Jakso, jonka kokoonpano on kentällä nyt (erääntynyt vaihto: vielä vanha). */
  fieldSeg: number;
}

/** Kellon näkymä hetkellä `now`. Erääntyneet vaihdot yhdistetään (kuitattu jakso → nykyinen jakso). */
export function clockView(g: LineupGame, s: ClockState, now: number): ClockView {
  const starts = segmentStarts(g);
  const total = gameSeconds(g);
  const t = Math.min(total, clockTime(s, now));
  let seg = 0;
  for (let i = 0; i < starts.length; i++) if (starts[i] <= t) seg = i;
  const ended = t >= total && total > 0;
  const acked = Math.min(s.acked, g.segments.length - 1);
  // Erääntynyt: suunnitelman jakso on edennyt kuitatun ohi (ja kokoonpano oikeasti muuttuu).
  if (seg > acked) {
    const c = lineupChange(g.segments[acked], g.segments[seg]);
    if (!isEmptyChange(c)) return { t, total, seg, ended, due: true, change: { at: starts[acked + 1], fromSeg: acked, toSeg: seg, change: c }, untilChange: starts[acked + 1] - t, warn: false, fieldSeg: acked };
  }
  // Seuraava muuttava vaihto kuitatun jakson jälkeen.
  const base = Math.max(acked, seg);
  for (let k = base + 1; k < g.segments.length; k++) {
    const c = lineupChange(g.segments[base], g.segments[k]);
    if (isEmptyChange(c)) continue;
    const until = starts[k] - t;
    return { t, total, seg, ended, due: false, change: { at: starts[k], fromSeg: base, toSeg: k, change: c }, untilChange: until, warn: until <= WARN_SEC, fieldSeg: base };
  }
  return { t, total, seg, ended, due: false, warn: false, fieldSeg: base };
}

/** Kuittaa vaihdon: kentällä on nyt jakson `toSeg` kokoonpano. Ei muuta aikataulua. */
export const ackChange = (s: ClockState, toSeg: number): ClockState => ({ ...s, acked: Math.max(s.acked, toSeg) });

// ---------- tallennus laitteelle ----------

const key = (planId: UUID) => `gameClock:${planId}`;

/** Peluutuksen laitekohtaiset avaimet: pelikello ja tasausmerkinnät (`lineupBalanced:<plan>:<peli>`). */
export function lineupKeyPlan(k: string): UUID | undefined {
  const m = /^gameClock:([^:]+)$/.exec(k) ?? /^lineupBalanced:([^:]+):\d+$/.exec(k);
  return m?.[1];
}

/**
 * Vanhentuneet avaimet (auditoinnin L7): tapahtuma on poistettu tai sen päivä on ennen eilistä (eilinen säilyy, jos
 * turnaus jatkuu yli keskiyön). `dates` = olemassa olevien tapahtumien päivät.
 */
export function staleLineupKeys(keys: string[], dates: Map<UUID, ISODate>, yesterday: ISODate): string[] {
  return keys.filter((k) => {
    const id = lineupKeyPlan(k);
    if (!id) return false;
    const d = dates.get(id);
    return !d || d < yesterday;
  });
}

export function loadClock(planId: UUID): ClockState | undefined {
  try {
    const raw = localStorage.getItem(key(planId));
    if (!raw) return undefined;
    const v = JSON.parse(raw) as Partial<ClockState>;
    if (typeof v.game !== 'number' || typeof v.elapsed !== 'number' || typeof v.acked !== 'number') return undefined;
    return { game: v.game, elapsed: v.elapsed, acked: v.acked, runningSince: typeof v.runningSince === 'number' ? v.runningSince : null };
  } catch {
    return undefined;
  }
}

export function saveClock(planId: UUID, s: ClockState): void {
  try {
    localStorage.setItem(key(planId), JSON.stringify(s));
  } catch {
    // Ei muistia: kello toimii tämän istunnon ajan.
  }
}

export const mmss = (sec: number): string => {
  const v = Math.max(0, Math.floor(sec));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
};
