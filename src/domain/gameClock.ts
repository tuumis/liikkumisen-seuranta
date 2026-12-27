// Pelikello kentän laidalle (1.12.2026, peluutuksen vaihe 3). Käyttäjän päätökset: kellon voi pysäyttää ja
// jatkaa, vaihto kuitataan napilla, eikä myöhässä kuitattu vaihto siirrä seuraavia (aikataulu pysyy
// suunnitelman mukaisena). Tila on laitekohtainen (localStorage), joten kello säilyy, vaikka sovellus
// suljettaisiin pelin aikana: aika lasketaan tallennetusta käynnistyshetkestä.

import { halfSegment, LINES, type LineupGame, type LineupSegment } from './lineup';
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
  /** Toinen puoliaika on aloitettu (27.12.2026); ennen sitä kello ei mene puoliajan yli. */
  second?: true;
  /** Puoliaikatauon alku (epoch ms). */
  breakFrom?: number;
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

/** Puoliajan hetki (s), kun pelissä on kaksi puoliaikaa. */
export const halfSeconds = (g: LineupGame): number | undefined => (halfSegment(g) === undefined ? undefined : g.half! * 60);

/** Peliaika suunnitelman pelissä: pysähtyy puoliaikaan, kunnes toinen puoliaika aloitetaan, ja pelin loppuun. */
export function gameTime(g: LineupGame, s: ClockState, now: number): number {
  const h = s.second ? undefined : halfSeconds(g);
  return Math.min(gameSeconds(g), h ?? Infinity, clockTime(s, now));
}

/** Kello puoliaikaan: aika puoliajan hetkeen ja tauko alkaa (`early` = puoliaika vihellettiin ennen kellon täyttymistä). */
export function toHalfTime(g: LineupGame, s: ClockState, now: number, early = false): ClockState {
  const h = halfSeconds(g);
  if (h === undefined || s.second) return s;
  const over = early ? 0 : Math.max(0, clockTime(s, now) - h);
  return { ...s, elapsed: h, runningSince: null, breakFrom: s.breakFrom ?? now - over * 1000 };
}

/** Toinen puoliaika käyntiin: puoliajan vaihdot on tehty. */
export function startSecondHalf(g: LineupGame, s: ClockState, now: number): ClockState {
  const h = halfSeconds(g);
  if (h === undefined) return startClock(s, now);
  return { game: s.game, elapsed: h, runningSince: now, acked: Math.max(s.acked, halfSegment(g)!), second: true };
}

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
  /** Vaihto tehdään puoliajalla. */
  half?: true;
}

/** Suunnitelman vaihdot järjestyksessä (PDF ja jakokuva, 1.1.153); tyhjät jaksonvaihdot ohitetaan. */
export function plannedChanges(g: LineupGame): PlannedChange[] {
  const starts = segmentStarts(g);
  const out: PlannedChange[] = [];
  const half = halfSegment(g);
  for (let k = 1; k < g.segments.length; k++) {
    const change = lineupChange(g.segments[k - 1], g.segments[k]);
    if (!isEmptyChange(change)) out.push({ minute: Math.round(starts[k] / 60), change, ...(k === half ? { half: true as const } : {}) });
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
  /** Puoliaika: jakso, josta toinen puoliaika alkaa, ja hetki sekunteina. */
  half?: { seg: number; sec: number };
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
    ...(halfSegment(g) !== undefined ? { half: { seg: halfSegment(g)!, sec: halfSeconds(g)! } } : {}),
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
  /** Jakso, jonka kokoonpano on kentällä nyt (erääntynyt vaihto: vielä vanha; puoliaikatauolla toisen puoliajan aloitus). */
  fieldSeg: number;
  /** Puoliaika 1 tai 2; puuttuu, kun peli on yhtä jaksoa. */
  period?: 1 | 2;
  /** Puoliaikatauko: toista puoliaikaa ei ole vielä aloitettu. `change` = puoliajalla tehtävä muutos. */
  atHalf?: true;
}

/** Kellon näkymä hetkellä `now`. Erääntyneet vaihdot yhdistetään (kuitattu jakso → nykyinen jakso). */
export function clockView(g: LineupGame, s: ClockState, now: number): ClockView {
  const starts = segmentStarts(g);
  const total = gameSeconds(g);
  const t = gameTime(g, s, now);
  const hs = halfSegment(g);
  const h = halfSeconds(g);
  const period = h === undefined ? {} : { period: s.second ? (2 as const) : (1 as const) };
  let seg = 0;
  for (let i = 0; i < starts.length; i++) if (starts[i] <= t) seg = i;
  const ended = t >= total && total > 0;
  const acked = Math.min(s.acked, g.segments.length - 1);
  if (hs !== undefined && h !== undefined && !s.second && t >= h) {
    const fromSeg = Math.min(acked, hs - 1);
    const c = lineupChange(g.segments[fromSeg], g.segments[hs]);
    return { t, total, seg: hs, ended: false, due: false, warn: false, fieldSeg: hs, period: 1, atHalf: true, ...(isEmptyChange(c) ? {} : { change: { at: h, fromSeg, toSeg: hs, change: c } }) };
  }
  // Erääntynyt: suunnitelman jakso on edennyt kuitatun ohi (ja kokoonpano oikeasti muuttuu).
  if (seg > acked) {
    const c = lineupChange(g.segments[acked], g.segments[seg]);
    if (!isEmptyChange(c)) return { t, total, seg, ended, due: true, change: { at: starts[acked + 1], fromSeg: acked, toSeg: seg, change: c }, untilChange: starts[acked + 1] - t, warn: false, fieldSeg: acked, ...period };
  }
  // Seuraava muuttava vaihto kuitatun jakson jälkeen.
  const base = Math.max(acked, seg);
  for (let k = base + 1; k < g.segments.length; k++) {
    const c = lineupChange(g.segments[base], g.segments[k]);
    if (isEmptyChange(c)) continue;
    const until = starts[k] - t;
    return { t, total, seg, ended, due: false, change: { at: starts[k], fromSeg: base, toSeg: k, change: c }, untilChange: until, warn: until <= WARN_SEC && !(k === hs && !s.second), fieldSeg: base, ...period };
  }
  return { t, total, seg, ended, due: false, warn: false, fieldSeg: base, ...period };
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
    return { game: v.game, elapsed: v.elapsed, acked: v.acked, runningSince: typeof v.runningSince === 'number' ? v.runningSince : null, ...(v.second === true ? { second: true as const } : {}), ...(typeof v.breakFrom === 'number' ? { breakFrom: v.breakFrom } : {}) };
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
