// Valmiit taktiikkakuviot tauluun (1.1.266), vaihe kerrallaan animoituna. Koordinaatit kuten taulussa (tacticsBoard):
// x 0–150, hyökkäys oikealle, y 0–78 (kenttäviivat 3–75). Kuviossa on pelimuodon verran omia rooleja ja vastustajia
// (5v5, 1.1.271 myös 7v7 ja 8v8: tacticPlaysBig) ja pallo. Vaihe kertoo, ketkä liikkuvat ja kenellä pallo on vaiheen lopussa.

import type { LineupSegment } from './lineup';
import { BIG_PLAYS } from './tacticPlaysBig';
import { DEFENCE_PLAYS } from './tacticPlaysDefence';
import type { FieldPosition, GameFormat, PlayData, PlayOppId, PlayPoint, PlayRole, PlayTokenId, UUID } from './types';

export type { PlayData, PlayRole, PlayStep, PlayTokenId } from './types';
export type Pt = PlayPoint;

export const PLAY_ROLES: PlayRole[] = ['gk', 'lb', 'def', 'rb', 'left', 'mid', 'right', 'fwd'];
export const OPP_IDS: PlayOppId[] = ['o1', 'o2', 'o3', 'o4', 'o5', 'o6', 'o7', 'o8'];

export const PLAY_FORMATS = ['5v5', '7v7', '8v8'] as const;
export type PlayFormat = (typeof PLAY_FORMATS)[number];
type PlayStart = Pick<PlayData, 'start'>;
/** Kuviossa mukana olevat tehtävät ja vastustajat. */
export const rolesOf = (play: PlayStart): PlayRole[] => PLAY_ROLES.filter((r) => play.start[r]);
export const oppsOf = (play: PlayStart): PlayOppId[] => OPP_IDS.filter((o) => play.start[o]);
export const playFormat = (play: PlayStart): PlayFormat => (play.start.def ? (play.start.lb ? '8v8' : '5v5') : '7v7');
export const isOppId = (id: string): id is PlayOppId => (OPP_IDS as string[]).includes(id);
/** Puolustuskuvio (1.1.272): pallo on aluksi vastustajalla. */
export const isDefence = (play: Pick<PlayData, 'ball'>): boolean => isOppId(play.ball);
/** Vastustajalla on pallo jossain vaiheessa: vastustajia ei voi silloin piilottaa. */
export const oppHasBall = (play: PlayData): boolean => [play.ball, ...play.steps.map((s) => s.ball)].some((b) => typeof b === 'string' && isOppId(b));
/** Joukkueen pelimuotoa lähin kuvioiden pelimuoto. */
export const playFormatFor = (format: GameFormat | undefined): PlayFormat => (format === '7v7' || format === '8v8' ? format : format === '9v9' || format === '11v11' ? '8v8' : '5v5');
export const ROLE_LABEL: Record<PlayRole, string> = { gk: 'Maalivahti', lb: 'Vasen pakki', def: 'Pakki', rb: 'Oikea pakki', left: 'Vasen laituri', mid: 'Keskikenttä', right: 'Oikea laituri', fwd: 'Hyökkääjä' };
export const ROLE_SHORT: Record<PlayRole, string> = { gk: 'MV', lb: 'VP', def: 'P', rb: 'OP', left: 'VL', mid: 'KK', right: 'OL', fwd: 'H' };
/** Roolin linja: merkin väri ja pelaajan valinta pelipaikan mukaan. */
export const ROLE_LINE: Record<PlayRole, FieldPosition> = { gk: 'gk', lb: 'def', def: 'def', rb: 'def', left: 'mid', mid: 'mid', right: 'mid', fwd: 'fwd' };

export interface TacticPlay extends PlayData {
  id: string;
  name: string;
  /** Mihin kuviota käytetään (alkuasetelman teksti); omassa kuviossa ei ole. */
  intro?: string;
}

const SMALL_PLAYS: TacticPlay[] = [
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

/** Kaikki valmiit kuviot; pelimuodon omat `playsFor`, hyökkäyskuviot ensin. */
export const PLAYS: TacticPlay[] = [...SMALL_PLAYS, ...BIG_PLAYS, ...DEFENCE_PLAYS];
export const playsFor = (format: PlayFormat): TacticPlay[] => PLAYS.filter((p) => playFormat(p) === format);

/** Perusasetelma: pelaajien ehdotus taulun paikoista ja uuden kuvion lähtöpaikat (7v7 2-3-1, 8v8 3-3-1). */
const SHAPE: Record<PlayFormat, PlayData['start']> = {
  '5v5': SMALL_PLAYS[0].start,
  '7v7': { gk: [10, 39], lb: [34, 22], rb: [34, 56], left: [64, 12], mid: [58, 39], right: [64, 66], fwd: [92, 39], o1: [140, 39], o2: [114, 26], o3: [114, 52], o4: [84, 16], o5: [80, 30], o6: [84, 62], o7: [48, 30] },
  '8v8': { gk: [10, 39], lb: [34, 14], def: [30, 39], rb: [34, 64], left: [64, 12], mid: [58, 39], right: [64, 66], fwd: [92, 39], o1: [140, 39], o2: [114, 16], o3: [116, 40], o4: [114, 62], o5: [84, 16], o6: [80, 30], o7: [84, 62], o8: [46, 28] },
};

const LINE_SHORT: Record<FieldPosition, string> = { gk: 'MV', def: 'P', mid: 'KK', fwd: 'H' };
const LINE_NAME: Record<FieldPosition, string> = { gk: 'Maalivahti', def: 'Pakki', mid: 'Keskikenttä', fwd: 'Hyökkääjä' };
type PlayLines = Pick<PlayData, 'lines' | 'start'>;

/** Tehtävän linja kuviossa: merkin väri. Peilatussa kuviossa laitojen linjat vaihtuvat. */
export const lineOf = (play: PlayLines, role: PlayRole, mirror = false): FieldPosition => {
  const r = mirror ? swap(role) : role;
  return play.lines?.[r] ?? ROLE_LINE[r];
};
const WINGS: Partial<Record<PlayRole, 'v' | 'o'>> = { lb: 'v', left: 'v', rb: 'o', right: 'o' };
/** Kolmen pakin keskimmäinen on toppari. */
const isStopper = (play: PlayLines, role: PlayRole, line: FieldPosition) => role === 'def' && line === 'def' && !!play.start.lb;
/** Tehtävän nimi ja lyhenne: laidoilla puoli mukana (Vasen pakki, VP). */
export function roleLabel(play: PlayLines, role: PlayRole, mirror = false): string {
  const line = lineOf(play, role, mirror);
  if (isStopper(play, role, line)) return 'Toppari';
  if (!play.lines) return ROLE_LABEL[role];
  const side = WINGS[role];
  if (!side) return LINE_NAME[line];
  return `${side === 'v' ? 'Vasen' : 'Oikea'} ${line === 'mid' ? 'laituri' : LINE_NAME[line].toLowerCase()}`;
}
export function roleShort(play: PlayLines, role: PlayRole, mirror = false): string {
  const line = lineOf(play, role, mirror);
  if (isStopper(play, role, line)) return 'T';
  if (!play.lines) return ROLE_SHORT[role];
  const side = WINGS[role];
  if (!side) return LINE_SHORT[line];
  return `${side === 'v' ? 'V' : 'O'}${line === 'mid' ? 'L' : LINE_SHORT[line]}`;
}

/** Pallo on kuljettajan vierellä hänen hyökkäyssuuntaansa. */
const BALL_AT: Pt = [4.3, 2.9];
const ballBeside = (id: PlayTokenId, [x, y]: Pt): Pt => [x + (isOppId(id) ? -BALL_AT[0] : BALL_AT[0]), y + BALL_AT[1]];
const PITCH_MID = 39;

/** Merkkien paikat; mukana vain kuvion omat merkit (rolesOf, oppsOf). */
export type Frame = Record<PlayTokenId | 'ball', Pt>;

const flip = ([x, y]: Pt): Pt => [x, 2 * PITCH_MID - y];
/** Toinen laita: kuvio peilataan ja laitojen pelaajat vaihtavat tehtäviä, joten vasen laituri pysyy vasemmalla. */
const SWAP: Partial<Record<string, PlayRole>> = { left: 'right', right: 'left', lb: 'rb', rb: 'lb' };
const swap = <T extends string>(id: T): T | PlayRole => SWAP[id] ?? id;

/** Pallon haltija vaiheen lopussa (0 = alkuasetelma), oma tai vastustaja; undefined = maalissa. */
export function carrierAt(play: PlayData, step: number, mirror = false): PlayTokenId | undefined {
  const b = step === 0 ? play.ball : play.steps[step - 1].ball;
  return typeof b === 'object' ? undefined : mirror ? swap(b) : b;
}

/** Kaikkien merkkien paikat vaiheen lopussa (0 = alkuasetelma). */
export function frameAt(play: PlayData, step: number, mirror = false): Frame {
  const at = { ...play.start } as Record<string, Pt>;
  for (const s of play.steps.slice(0, step)) for (const [id, p] of Object.entries(s.move)) if (at[id]) at[id] = p;
  const b = step === 0 ? play.ball : play.steps[step - 1].ball;
  at.ball = typeof b === 'object' ? b.goal : ballBeside(b, at[b]);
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
  /** Vastustajan syöttö tai kuljetus (1.1.272): eri väri. */
  opp?: boolean;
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

/** Vaiheen nuolet kuten taulussa: syöttö yhtenäisenä, omien juoksut ja kuljetus katkoviivana. Vastustajalta vain pallollisen liike. */
export function arrowsFor(play: PlayData, step: number, mirror = false): PlayArrow[] {
  if (step < 1) return [];
  const a = frameAt(play, step - 1, mirror);
  const b = frameAt(play, step, mirror);
  const out: PlayArrow[] = [];
  for (const r of rolesOf(play)) {
    const pts = trimmed(a[r], b[r], 4, 4.2);
    if (pts) out.push({ kind: 'run', pts });
  }
  const from = carrierAt(play, step - 1, mirror);
  const opp = !!from && isOppId(from);
  if (from !== carrierAt(play, step, mirror)) {
    const pts = trimmed(a.ball, b.ball, 2, 2);
    if (pts) out.push({ kind: 'pass', pts, ...(opp ? { opp } : {}) });
  } else if (opp) {
    const pts = trimmed(a[from], b[from], 4, 4.2);
    if (pts) out.push({ kind: 'run', pts, opp });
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
 * takimmainen on pakki, etummainen hyökkääjä ja reunimmaiset laitureita. Isommissa pelimuodoissa pelaajat menevät
 * perusasetelman lähimmille paikoille (1.1.271).
 */
export function rolesFromBoard(placed: readonly PlacedPlayer[], format: PlayFormat = '5v5'): RoleMap {
  if (format !== '5v5') return rolesByStart({ start: SHAPE[format] }, placed);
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
export function assignRoles(players: readonly RolePlayer[], segment?: LineupSegment, play: PlayLines = { start: SHAPE['5v5'] }): RoleMap {
  const roles = rolesOf(play);
  const ids = new Set(players.map((p) => p.id));
  const used = new Set<UUID>();
  const out: RoleMap = {};
  const put = (r: PlayRole, id: UUID | undefined) => {
    if (out[r] || !id || !ids.has(id) || used.has(id)) return;
    out[r] = id;
    used.add(id);
  };
  const line = (l: FieldPosition) => (!segment ? [] : l === 'gk' ? (segment.gk ? [segment.gk] : []) : segment[l]);
  for (const r of roles) put(r, line(lineOf(play, r)).find((id) => ids.has(id) && !used.has(id)));
  for (const r of roles) put(r, players.find((p) => !used.has(p.id) && p.positions.includes(lineOf(play, r)))?.id);
  // Kokoonpanossa olevat ennen vaihtopelaajia, pelkkä maalivahti viimeisenä kenttäpaikoille.
  const inTeam = (id: UUID) => (['gk', 'def', 'mid', 'fwd'] as const).some((l) => line(l).includes(id));
  const rest = [...players].sort((a, b) => Number(inTeam(b.id)) - Number(inTeam(a.id)));
  for (const r of roles) put(r, rest.find((p) => !used.has(p.id))?.id);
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

/**
 * Pelaajat kuvion tehtäviin lähimmän paikan mukaan (1.1.268): kun tehtävät eivät ole oletuksen mukaiset (oma
 * kuvio), taulun pelaajat sijoitetaan kuvion alkupaikoille niin, että matkaa tulee yhteensä vähiten.
 */
export function rolesByStart(play: PlayStart, placed: readonly PlacedPlayer[], taken: RoleMap = {}): RoleMap {
  const roles = rolesOf(play);
  type Best = { n: number; cost: number; roles: RoleMap };
  let best = new Map<number, Best>([[0, { n: 0, cost: 0, roles: {} }]]);
  for (const p of placed) {
    const next = new Map(best);
    for (const [mask, b] of best)
      roles.forEach((r, i) => {
        if (mask & (1 << i) || taken[r]) return;
        const [x, y] = play.start[r]!;
        // Taulun maalivahti maaliin ennen muita, ja muut mieluummin kentälle.
        const keeper = r === 'gk' ? (p.keeper ? -1000 : p.x <= 19 ? 0 : 60) : p.keeper ? 200 : 0;
        const cost = b.cost + Math.hypot(p.x - x, p.y - y) + keeper;
        const old = next.get(mask | (1 << i));
        if (!old || cost < old.cost) next.set(mask | (1 << i), { n: b.n + 1, cost, roles: { ...b.roles, [r]: p.id } });
      });
    best = next;
  }
  return [...best.values()].reduce((a, b) => (b.n > a.n || (b.n === a.n && b.cost < a.cost) ? b : a)).roles;
}

/**
 * Oman kuvion pelaajat (1.1.270): kuvioon tallennetut ensin. Jos joku heistä puuttuu (`has`, esim. poissa pelistä),
 * hänen paikalleen tulee taulun pelaaja, joka ei ole jo kuviossa.
 */
export function savedRoles(play: PlayData, placed: readonly PlacedPlayer[], has: (id: UUID) => boolean): RoleMap {
  const kept: RoleMap = {};
  // Tyhjänä tallennettu tehtävä (esim. MV) pysyy tyhjänä: vain poissa olevan paikka täytetään.
  const closed: RoleMap = {};
  for (const r of PLAY_ROLES) {
    const id = play.players?.[r];
    if (!id) closed[r] = '-';
    else if (has(id)) kept[r] = id;
  }
  const used = new Set(Object.values(kept));
  return { ...rolesByStart(play, placed.filter((p) => !used.has(p.id)), { ...closed, ...kept }), ...kept };
}

/** Tallennettavat pelaajat: poissa olevan alkuperäinen pelaaja säilyy, ellei tehtävään ole juuri valittu toista. */
export function playersToSave(shown: RoleMap, saved: RoleMap | undefined, has: (id: UUID) => boolean, chosen?: PlayRole): RoleMap {
  const out: RoleMap = { ...shown };
  for (const r of PLAY_ROLES) {
    const id = saved?.[r];
    if (id && !has(id) && r !== chosen) out[r] = id;
  }
  return out;
}

// ---------- omat kuviot (1.1.268) ----------

export const MAX_PLAY_STEPS = 8;
export const PLAY_TEXT_MAX = 160;
/** Laukaus maalin keskelle; pallo piirretään maaliin. */
export const GOAL_POINT: Pt = [148.2, 39];

const clampPt = (x: number, y: number): Pt => [Math.round(Math.min(145, Math.max(5, x)) * 10) / 10, Math.round(Math.min(73, Math.max(5, y)) * 10) / 10];

/**
 * Uusi kuvio taulun pelaajista: alkupaikat taululta ja 5v5:ssä tehtävien nimet pelipaikoista (isommissa perusasetelman
 * nimet, jotta kahdella pelaajalla ei ole samaa tehtävää). Puuttuvat tehtävät ja
 * vastustajat tulevat perusasetelman paikoille. Yksi tyhjä vaihe valmiina.
 */
export function newPlay(placed: readonly (PlacedPlayer & { line?: FieldPosition })[], format: PlayFormat = '5v5'): PlayData {
  const roles = rolesFromBoard(placed, format);
  const start = { ...SHAPE[format] };
  const lines = linesOf({ start });
  for (const r of rolesOf({ start })) {
    const p = placed.find((o) => o.id === roles[r]);
    if (!p) continue;
    start[r] = clampPt(p.x, p.y);
    if (format === '5v5' && r !== 'gk' && p.line && p.line !== 'gk') lines[r] = p.line;
  }
  return { start, lines, ball: 'gk', steps: [{ move: {}, ball: 'gk' }] };
}

const linesOf = (play: PlayLines): NonNullable<PlayData['lines']> => Object.fromEntries(rolesOf(play).map((r) => [r, lineOf(play, r)]));

/** Kopio kuviosta muokattavaksi: tehtävien linjat näkyviin, tekstit mukaan. */
export function copyPlay(play: PlayData): PlayData {
  return {
    start: { ...play.start },
    lines: linesOf(play),
    ball: play.ball,
    steps: play.steps.map((s) => ({ ...(s.text ? { text: s.text } : {}), move: { ...s.move }, ball: s.ball })),
    ...(play.noOpp ? { noOpp: true } : {}),
  };
}

const sameBall = (a: PlayData['steps'][number]['ball'], b: PlayData['steps'][number]['ball']) => JSON.stringify(a) === JSON.stringify(b);
const withStep = (play: PlayData, step: number, change: (s: PlayData['steps'][number]) => PlayData['steps'][number]): PlayData => ({ ...play, steps: play.steps.map((s, i) => (i === step - 1 ? change(s) : s)) });

/** Merkin paikka vaiheen lopussa (0 = alkuasetelma). Palautus lähtöpaikkaan poistaa liikkeen. */
export function movePlayToken(play: PlayData, step: number, id: PlayTokenId, x: number, y: number): PlayData {
  const to = clampPt(x, y);
  if (step === 0) return { ...play, start: { ...play.start, [id]: to } };
  const from = frameAt(play, step - 1)[id];
  return withStep(play, step, (s) => {
    const move = { ...s.move, [id]: to };
    if (Math.hypot(to[0] - from[0], to[1] - from[1]) < 1) delete move[id];
    return { ...s, move };
  });
}

/** Vastustaja ei lauko omaan maaliinsa: jos pallo on ennen laukausta vastustajalla, laukaus poistuu. */
function dropOppShot(play: PlayData): PlayData {
  const n = play.steps.length;
  const from = carrierAt(play, n - 1);
  return from && isOppId(from) && carrierAt(play, n) === undefined ? withStep(play, n, (s) => ({ ...s, ball: from })) : play;
}

/** Laukaus viimeisessä vaiheessa, kun pallo on omalla pelaajalla. */
export function canShoot(play: PlayData, step: number): boolean {
  const from = step > 0 && step === play.steps.length ? carrierAt(play, step - 1) : undefined;
  return !!from && !isOppId(from);
}

/** Pallon haltija vaiheen lopussa. Seuraavat vaiheet, joissa pallo oli samalla pelaajalla, muuttuvat mukana. */
export function setPlayBall(play: PlayData, step: number, ball: PlayTokenId | 'goal'): PlayData {
  const next = ball === 'goal' ? { goal: GOAL_POINT } : ball;
  if (ball === 'goal' && !canShoot(play, step)) return play;
  const old = step === 0 ? play.ball : play.steps[step - 1].ball;
  let carry = true;
  const steps = play.steps.map((s, i) => {
    if (i < step - 1) return s;
    if (i === step - 1) return { ...s, ball: next };
    carry = carry && sameBall(s.ball, old);
    return carry ? { ...s, ball: next } : s;
  });
  return dropOppShot({ ...play, ...(step === 0 ? { ball: next as PlayTokenId } : {}), steps });
}

/** Mihin vedetty pallo osuu (1.1.269): lähin pelaaja tai vastustaja, tai viimeisessä vaiheessa maali; muualla ei mihinkään. */
export function ballTarget(play: PlayData, step: number, x: number, y: number): PlayTokenId | 'goal' | undefined {
  if (x >= 143 && Math.abs(y - PITCH_MID) <= 9) return canShoot(play, step) ? 'goal' : undefined;
  const f = frameAt(play, step);
  const near = [...rolesOf(play), ...(play.noOpp ? [] : oppsOf(play))].map((r) => ({ r, d: Math.hypot(f[r][0] - x, f[r][1] - y) })).sort((a, b) => a.d - b.d)[0];
  return near.d <= 9 ? near.r : undefined;
}

/** Uusi vaihe loppuun; laukaus päättää kuvion. */
export const canAddStep = (play: PlayData) => play.steps.length < MAX_PLAY_STEPS && carrierAt(play, play.steps.length) !== undefined;
export const addPlayStep = (play: PlayData): PlayData => (canAddStep(play) ? { ...play, steps: [...play.steps, { move: {}, ball: carrierAt(play, play.steps.length)! }] } : play);
export const removePlayStep = (play: PlayData, step: number): PlayData => (play.steps.length > 1 && step > 0 ? dropOppShot({ ...play, steps: play.steps.filter((_, i) => i !== step - 1) }) : play);
export const setStepText = (play: PlayData, step: number, text: string): PlayData =>
  withStep(play, step, ({ text: _old, ...s }) => (text.trim() ? { ...s, text: text.slice(0, PLAY_TEXT_MAX) } : s));

/** Vaiheen teksti: itse kirjoitettu tai pallon liikkeen mukaan. */
export function stepText(play: PlayData, step: number, mirror = false): string {
  const own = play.steps[step - 1]?.text?.trim();
  if (own) return own;
  const a = carrierAt(play, step - 1, mirror);
  const b = carrierAt(play, step, mirror);
  const low = (r: PlayRole) => roleLabel(play, r, mirror).toLowerCase();
  if (!b) return 'Laukaus maaliin.';
  if (isOppId(b)) {
    if (a && !isOppId(a)) return 'Pallo menee vastustajalle';
    if (a !== b) return 'Vastustaja syöttää';
  } else if (a && isOppId(a)) return `Pallo riistetään: ${low(b)}`;
  else if (a && a !== b) return `Syöttö: ${low(a)} → ${low(b)}`;
  const from = frameAt(play, step - 1, mirror)[b];
  const to = frameAt(play, step, mirror)[b];
  return Math.hypot(to[0] - from[0], to[1] - from[1]) >= 4 ? (isOppId(b) ? 'Vastustaja kuljettaa' : `Kuljetus: ${low(b)}`) : 'Liikkuminen ilman palloa';
}
