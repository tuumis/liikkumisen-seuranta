// Valmiit taktiikkakuviot tauluun (1.1.266): 5v5, vaihe kerrallaan animoituna. Koordinaatit kuten taulussa
// (tacticsBoard): x 0–150, hyökkäys oikealle, y 0–78 (kenttäviivat 3–75). Kuviossa on viisi omaa roolia, viisi
// vastustajaa ja pallo. Vaihe kertoo, ketkä liikkuvat ja kenellä pallo on vaiheen lopussa.

import type { LineupSegment } from './lineup';
import type { FieldPosition, UUID } from './types';

export type PlayRole = 'gk' | 'def' | 'left' | 'right' | 'fwd';
type OppId = 'o1' | 'o2' | 'o3' | 'o4' | 'o5';
export type PlayTokenId = PlayRole | OppId;
export type Pt = readonly [number, number];

export const PLAY_ROLES: PlayRole[] = ['gk', 'def', 'left', 'right', 'fwd'];
export const OPP_IDS: OppId[] = ['o1', 'o2', 'o3', 'o4', 'o5'];
export const ROLE_LABEL: Record<PlayRole, string> = { gk: 'Maalivahti', def: 'Pakki', left: 'Vasen laituri', right: 'Oikea laituri', fwd: 'Hyökkääjä' };
export const ROLE_SHORT: Record<PlayRole, string> = { gk: 'MV', def: 'P', left: 'VL', right: 'OL', fwd: 'H' };
/** Roolin linja: merkin väri ja pelaajan valinta pelipaikan mukaan. */
export const ROLE_LINE: Record<PlayRole, FieldPosition> = { gk: 'gk', def: 'def', left: 'mid', right: 'mid', fwd: 'fwd' };

export interface PlayStep {
  text: string;
  move: Partial<Record<PlayTokenId, Pt>>;
  /** Pallo vaiheen lopussa: pelaajalla tai maalissa. */
  ball: PlayRole | { goal: Pt };
}
export interface TacticPlay {
  id: string;
  name: string;
  /** Mihin kuviota käytetään (alkuasetelman teksti). */
  intro: string;
  start: Record<PlayTokenId, Pt>;
  ball: PlayRole;
  steps: PlayStep[];
}

export const PLAYS: TacticPlay[] = [
  {
    id: 'build-wide',
    name: 'Avaus laitaan',
    intro: 'Maalivahdilla on pallo. Pakki on keskellä vartioituna, joten avataan laidan kautta.',
    start: { gk: [10, 39], def: [34, 39], left: [62, 14], right: [62, 64], fwd: [98, 34], o1: [140, 39], o2: [108, 40], o3: [84, 20], o4: [84, 56], o5: [56, 39] },
    ball: 'gk',
    steps: [
      { text: 'Pakki irtoaa laitaan, ja maalivahti syöttää hänelle.', move: { def: [30, 65], o5: [44, 52] }, ball: 'def' },
      { text: 'Laituri tulee vastaan, ja pakki syöttää hänelle.', move: { right: [60, 67], o4: [74, 60], o5: [40, 60] }, ball: 'right' },
      { text: 'Hyökkääjä juoksee tyhjään tilaan laidalle ja saa syötön.', move: { fwd: [112, 63], left: [96, 10], o2: [126, 56], o4: [74, 58] }, ball: 'fwd' },
      { text: 'Toinen laituri juoksee maalin eteen, ja hyökkääjä syöttää hänelle.', move: { left: [128, 30], o2: [129, 60], o3: [108, 24], o1: [141, 43] }, ball: 'left' },
      { text: 'Laukaus maaliin.', move: {}, ball: { goal: [148.2, 36] } },
    ],
  },
  {
    id: 'one-two',
    name: 'Seinäsyöttö',
    intro: 'Laituri ohittaa puolustajan syötöllä ja juoksulla: pallo käy hyökkääjällä ja tulee takaisin.',
    start: { gk: [10, 39], def: [42, 39], left: [70, 14], right: [68, 56], fwd: [102, 40], o1: [140, 39], o2: [115, 40], o3: [92, 18], o4: [80, 63], o5: [62, 34] },
    ball: 'right',
    steps: [
      { text: 'Laituri syöttää hyökkääjälle ja lähtee heti juoksuun.', move: { right: [76, 71], fwd: [100, 43], o2: [111, 40] }, ball: 'fwd' },
      { text: 'Hyökkääjä syöttää heti takaisin laiturin juoksuun.', move: { right: [112, 64], o4: [94, 60] }, ball: 'right' },
      { text: 'Laituri kuljettaa kohti maalia, ja hyökkääjä juoksee keskelle.', move: { right: [126, 54], fwd: [124, 28], left: [100, 9], o2: [121, 43], o4: [108, 62], o1: [141, 40] }, ball: 'right' },
      { text: 'Laukaus maaliin, tai syöttö hyökkääjälle, jos puolustaja tulee eteen.', move: {}, ball: { goal: [148.2, 42.4] } },
    ],
  },
  {
    id: 'short-corner',
    name: 'Lyhyt kulma',
    intro: 'Kulmapotku. Muut vievät vartijat maalin eteen, joten lähelle jää tilaa.',
    start: { gk: [14, 39], def: [96, 42], left: [120, 24], right: [144, 71], fwd: [128, 44], o1: [143, 39], o2: [135, 40], o3: [129, 29], o4: [131, 55], o5: [108, 40] },
    ball: 'right',
    steps: [
      { text: 'Pakki tulee lähelle, ja kulman antaja syöttää hänelle lyhyesti.', move: { def: [122, 66], o4: [128, 57], o5: [110, 44] }, ball: 'def' },
      { text: 'Kulman antaja nousee kentälle ja saa pallon takaisin.', move: { right: [137, 60], o4: [126, 58] }, ball: 'right' },
      { text: 'Hyökkääjä juoksee maalille ja vie puolustajan mukanaan. Syöttö toiselle laiturille.', move: { left: [122, 44], fwd: [134, 32], o2: [142, 32], o3: [124, 31], o1: [143, 44.5] }, ball: 'left' },
      { text: 'Laukaus maaliin.', move: {}, ball: { goal: [148.2, 35.6] } },
    ],
  },
  {
    id: 'counter',
    name: 'Vastahyökkäys',
    intro: 'Pakki on juuri riistänyt pallon. Vastustaja on ylhäällä, joten hyökätään heti.',
    start: { gk: [10, 39], def: [30, 32], left: [42, 14], right: [44, 62], fwd: [70, 40], o1: [138, 39], o2: [90, 42], o3: [54, 24], o4: [54, 52], o5: [40, 42] },
    ball: 'def',
    steps: [
      { text: 'Pakki syöttää heti ylös hyökkääjälle, ja laiturit lähtevät juoksuun.', move: { fwd: [74, 46], left: [66, 10], right: [68, 68] }, ball: 'fwd' },
      { text: 'Hyökkääjä kuljettaa keskeltä, ja laiturit juoksevat leveällä.', move: { fwd: [98, 42], left: [106, 14], right: [104, 66], o2: [112, 50], o3: [74, 24], o4: [76, 56] }, ball: 'fwd' },
      { text: 'Kun puolustaja tulee pallolle, syöttö vapaalle laiturille.', move: { left: [126, 25], fwd: [104, 45], right: [124, 60], o2: [112, 48], o1: [141, 40] }, ball: 'left' },
      { text: 'Laukaus maaliin.', move: {}, ball: { goal: [148.2, 35.4] } },
    ],
  },
];

/** Pallo on kuljettajan vierellä hyökkäyssuuntaan. */
const BALL_AT: Pt = [4.3, 2.9];
const PITCH_MID = 39;

export type Frame = Record<PlayTokenId | 'ball', Pt>;

const flip = ([x, y]: Pt): Pt => [x, 2 * PITCH_MID - y];
/** Toinen laita: kuvio peilataan ja laiturit vaihtavat tehtäviä, joten vasen laituri pysyy vasemmalla. */
const swap = <T extends string>(id: T): T | PlayRole => (id === 'left' ? 'right' : id === 'right' ? 'left' : id);

/** Pallon haltija vaiheen lopussa (0 = alkuasetelma); undefined = maalissa. */
export function carrierAt(play: TacticPlay, step: number, mirror = false): PlayRole | undefined {
  const b = step === 0 ? play.ball : play.steps[step - 1].ball;
  return typeof b === 'object' ? undefined : mirror ? (swap(b) as PlayRole) : b;
}

/** Kaikkien merkkien paikat vaiheen lopussa (0 = alkuasetelma). */
export function frameAt(play: TacticPlay, step: number, mirror = false): Frame {
  const at: Record<string, Pt> = { ...play.start };
  for (const s of play.steps.slice(0, step)) Object.assign(at, s.move);
  const b = step === 0 ? play.ball : play.steps[step - 1].ball;
  at.ball = typeof b === 'object' ? b.goal : [at[b][0] + BALL_AT[0], at[b][1] + BALL_AT[1]];
  if (!mirror) return at as Frame;
  return Object.fromEntries(Object.entries(at).map(([id, p]) => [swap(id), flip(p)])) as Frame;
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

/** Paikat kahden vaiheen välillä, `t` 0–1. */
export function between(a: Frame, b: Frame, t: number): Frame {
  const k = ease(Math.min(1, Math.max(0, t)));
  return Object.fromEntries((Object.keys(b) as (keyof Frame)[]).map((id) => [id, [a[id][0] + (b[id][0] - a[id][0]) * k, a[id][1] + (b[id][1] - a[id][1]) * k]])) as unknown as Frame;
}

export interface PlayArrow {
  kind: 'pass' | 'run';
  pts: [number, number, number, number];
}

/** Viiva lyhennettynä päistään, jotta nuoli ei jää merkkien alle; liian lyhyestä ei nuolta. */
function trimmed(a: Pt, b: Pt, from: number, to: number): PlayArrow['pts'] | undefined {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (d < from + to + 3) return undefined;
  const ux = (b[0] - a[0]) / d;
  const uy = (b[1] - a[1]) / d;
  const r = (v: number) => Math.round(v * 10) / 10;
  return [r(a[0] + ux * from), r(a[1] + uy * from), r(b[0] - ux * to), r(b[1] - uy * to)];
}

/** Vaiheen nuolet kuten taulussa: syöttö yhtenäisenä, omien juoksut ja kuljetus katkoviivana. */
export function arrowsFor(play: TacticPlay, step: number, mirror = false): PlayArrow[] {
  if (step < 1) return [];
  const a = frameAt(play, step - 1, mirror);
  const b = frameAt(play, step, mirror);
  const out: PlayArrow[] = [];
  for (const r of PLAY_ROLES) {
    const pts = trimmed(a[r], b[r], 4, 4.2);
    if (pts) out.push({ kind: 'run', pts });
  }
  if (carrierAt(play, step - 1, mirror) !== carrierAt(play, step, mirror)) {
    const pts = trimmed(a.ball, b.ball, 2, 2);
    if (pts) out.push({ kind: 'pass', pts });
  }
  return out;
}

// ---------- pelaajat rooleihin ----------

export type RoleMap = Partial<Record<PlayRole, UUID>>;
interface RolePlayer {
  id: UUID;
  positions: readonly FieldPosition[];
}

export interface PlacedPlayer extends RolePlayer {
  x: number;
  y: number;
  /** Maalivahti kokoonpanossa tai ainoana merkittynä pelipaikkana (keltainen merkki taulussa). */
  keeper?: boolean;
}

/**
 * Pelaajat rooleihin taulun paikoista (1.1.267): kuviossa ovat ne, jotka ovat kentällä. Maalivahti on taulun maalivahti
 * tai oman rangaistusalueen pelaaja; ilman kumpaakin rooli jää tyhjäksi, ellei kentällä ole vähintään viisi. Muista
 * takimmainen on pakki, etummainen hyökkääjä ja reunimmaiset laitureita.
 */
export function rolesFromBoard(placed: readonly PlacedPlayer[]): RoleMap {
  const out: RoleMap = {};
  let rest = [...placed];
  const take = (r: PlayRole, from: readonly PlacedPlayer[], better: (a: PlacedPlayer, b: PlacedPlayer) => number) => {
    const p = [...from].sort(better)[0];
    if (!p) return;
    out[r] = p.id;
    rest = rest.filter((o) => o.id !== p.id);
  };
  const mid = (p: PlacedPlayer) => Math.abs(p.y - PITCH_MID);
  const back = (a: PlacedPlayer, b: PlacedPlayer) => a.x - b.x || mid(a) - mid(b);
  const groups = [rest.filter((p) => p.keeper), rest.filter((p) => p.x <= 19 && mid(p) <= 17), rest.length >= 5 ? rest.filter((p) => p.positions.includes('gk')) : [], rest.length >= 5 ? rest : []];
  take('gk', groups.find((g) => g.length) ?? [], back);
  take('def', rest, back);
  take('fwd', rest, (a, b) => b.x - a.x || mid(a) - mid(b));
  if (rest.length === 1) take(rest[0].y < PITCH_MID ? 'left' : 'right', rest, back);
  else {
    take('left', rest, (a, b) => a.y - b.y);
    take('right', rest, (a, b) => b.y - a.y);
  }
  return out;
}

/**
 * Ehdotus, kun taululla ei ole omia pelaajia kentällä: ensin kokoonpanon linjat, sitten merkityt pelipaikat ja
 * lopuksi muut järjestyksessä. Sama pelaaja on vain yhdessä roolissa; rooli jää tyhjäksi, jos pelaajat loppuvat.
 */
export function assignRoles(players: readonly RolePlayer[], segment?: LineupSegment): RoleMap {
  const ids = new Set(players.map((p) => p.id));
  const used = new Set<UUID>();
  const out: RoleMap = {};
  const put = (r: PlayRole, id: UUID | undefined) => {
    if (out[r] || !id || !ids.has(id) || used.has(id)) return;
    out[r] = id;
    used.add(id);
  };
  const line = (l: FieldPosition) => (!segment ? [] : l === 'gk' ? (segment.gk ? [segment.gk] : []) : segment[l]);
  for (const r of PLAY_ROLES) put(r, line(ROLE_LINE[r]).find((id) => ids.has(id) && !used.has(id)));
  for (const r of PLAY_ROLES) put(r, players.find((p) => !used.has(p.id) && p.positions.includes(ROLE_LINE[r]))?.id);
  // Kokoonpanossa olevat ennen vaihtopelaajia, pelkkä maalivahti viimeisenä kenttäpaikoille.
  const inTeam = (id: UUID) => (['gk', 'def', 'mid', 'fwd'] as const).some((l) => line(l).includes(id));
  const rest = [...players].sort((a, b) => Number(inTeam(b.id)) - Number(inTeam(a.id)));
  for (const r of PLAY_ROLES) put(r, rest.find((p) => !used.has(p.id))?.id);
  return out;
}

/** Pelaajan valinta rooliin; jos hän oli toisessa roolissa, pelaajat vaihtavat paikkaa. */
export function pickRole(roles: RoleMap, role: PlayRole, id: UUID): RoleMap {
  const other = PLAY_ROLES.find((r) => r !== role && roles[r] === id);
  const next = { ...roles, [role]: id };
  if (other) {
    if (roles[role]) next[other] = roles[role];
    else delete next[other];
  }
  return next;
}
