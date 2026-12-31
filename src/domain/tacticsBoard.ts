// Taktiikkataulu (1.1.157): kenttä, oman joukkueen merkit (peluutuksen kokoonpano), vastustajan merkit, pallo ja
// piirrokset (kynä, syöttönuoli, juoksunuoli). Koordinaatit kentän yksiköissä: x 0–150 (hyökkäys oikealle),
// y 0–78 (kenttäviivat 3–75), samat kuin peluutuksen Kenttä-näkymässä. Tila säilyy laitteella tapahtumakohtaisesti.

import { roleOf } from './gameClock';
import { FIELD_COUNT, formationsFor, hasKeeper, type LineupSegment } from './lineup';
import type { FieldPosition, GameFormat, TacticBoard, UUID } from './types';

export type BoardView = 'full' | 'attack' | 'defend';
export type StrokeKind = 'pen' | 'pass' | 'run';
export type StrokeColor = 'white' | 'yellow' | 'red';

export interface BoardToken {
  /** Oma pelaaja: Player.id; vastustaja `opp-n`; pallo `ball`. */
  id: string;
  kind: 'own' | 'opp' | 'ball';
  /** Sijainti kentällä; puuttuu = vaihdossa (vain oma pelaaja). */
  x?: number;
  y?: number;
}

export interface BoardStroke {
  kind: StrokeKind;
  color: StrokeColor;
  /** Pisteet peräkkäin: x0, y0, x1, y1, … */
  pts: number[];
}

export interface BoardState {
  v: 1;
  /** Kokoonpano, josta omat merkit asetettiin (peli, jakso ja pelaajat); muuttuessa omat merkit asetetaan uudelleen. */
  basis: string;
  view: BoardView;
  opp: boolean;
  tokens: BoardToken[];
  strokes: BoardStroke[];
}

export const PITCH_W = 150;
export const PITCH_H = 78;
/** Näkymän rajaus (x, y, leveys, korkeus): koko kenttä tai hyökkäys- / puolustuspää. */
export const VIEW_BOX: Record<BoardView, readonly [number, number, number, number]> = {
  full: [0, 0, 150, 78],
  attack: [66, 0, 84, 78],
  defend: [0, 0, 84, 78],
};
export const BALL_HOME = { x: 75, y: 39 };
export const STROKE_COLOR: Record<StrokeColor, string> = { white: '#ffffff', yellow: '#facc15', red: '#f87171' };
const MAX_STROKES = 200;
const MAX_PTS = 600;

/**
 * Kokoonpanon tunniste: peli, jakso ja kentällä olevat pelaajat paikoittain. Kentällä olevat käänteiset laiturit
 * (1.1.166, auditoinnin B6) kuuluvat tunnisteeseen, joten merkintä siirtää omat merkit uusille paikoille
 * (piirrokset säilyvät). Ilman käänteisiä tunniste on sama kuin ennen, joten aiemmin tallennetut taulut säilyvät.
 */
export function basisKey(game: number, seg: number, s: LineupSegment | undefined, inverted?: ReadonlySet<string>): string {
  if (!s) return `${game}:${seg}:-`;
  const key = `${game}:${seg}:${[s.gk ?? '', s.def.join(','), s.mid.join(','), s.fwd.join(',')].join('|')}`;
  const inv = inverted?.size ? [...s.mid, ...s.fwd].filter((id) => inverted.has(id)) : [];
  // Käsin asetetut laidat (27.12.2026): merkit siirtyvät myös, kun järjestys muuttuu automaattiseksi tai takaisin.
  const fixed = s.fixed?.length ? `|fix:${s.fixed.join(',')}` : '';
  return `${key}${inv.length ? `|inv:${inv.join(',')}` : ''}${fixed}`;
}

export interface OwnStart {
  id: UUID;
  x?: number;
  y?: number;
}

const clampX = (x: number) => Math.min(PITCH_W - 1, Math.max(1, x));
const clampY = (y: number) => Math.min(PITCH_H - 1, Math.max(1, y));
const round = (v: number) => Math.round(v * 10) / 10;

/** Vastustajan aloituspaikat: oman kokoonpanon peilikuva; puuttuvat keskiviivan lähelle ylhäältä alas (ei päällekkäin). */
export function opponentStart(own: OwnStart[], count: number): BoardToken[] {
  const placed = own.filter((o) => o.x !== undefined && o.y !== undefined).slice(0, count);
  const out: BoardToken[] = placed.map((o, i) => ({ id: `opp-${i}`, kind: 'opp', x: round(PITCH_W - o.x!), y: round(o.y!) }));
  const rest = count - out.length;
  for (let i = 0; i < rest; i++) out.push({ id: `opp-${out.length}`, kind: 'opp', x: 90, y: round(10 + ((i * 12) % 60)) });
  return out;
}

export function freshBoard(basis: string, own: OwnStart[], oppCount: number): BoardState {
  return {
    v: 1,
    basis,
    view: 'full',
    opp: false,
    tokens: [...own.map<BoardToken>((o) => ({ id: o.id, kind: 'own', x: o.x, y: o.y })), ...opponentStart(own, oppCount), { id: 'ball', kind: 'ball', ...BALL_HOME }],
    strokes: [],
  };
}

/**
 * Tallennettu taulu nykyiselle kokoonpanolle: sama kokoonpano → tallennettu sellaisenaan (pelaajalista ajan tasalle);
 * eri kokoonpano → omat merkit uusiin paikkoihin, piirrokset, vastustaja, pallo ja näkymä säilyvät.
 */
export function rebase(prev: BoardState | undefined, basis: string, own: OwnStart[], oppCount: number): BoardState {
  if (!prev) return freshBoard(basis, own, oppCount);
  const ids = new Set(own.map((o) => o.id));
  const others = prev.tokens.filter((t) => t.kind !== 'own');
  const ensure = (tokens: BoardToken[]) => (tokens.some((t) => t.kind === 'ball') ? tokens : [...tokens, { id: 'ball', kind: 'ball' as const, ...BALL_HOME }]);
  if (prev.basis === basis) {
    const kept = prev.tokens.filter((t) => t.kind !== 'own' || ids.has(t.id));
    const have = new Set(kept.map((t) => t.id));
    const added = own.filter((o) => !have.has(o.id)).map<BoardToken>((o) => ({ id: o.id, kind: 'own' }));
    return { ...prev, tokens: ensure([...kept, ...added]) };
  }
  const opp = others.some((t) => t.kind === 'opp') ? others : [...others, ...opponentStart(own, oppCount)];
  return { ...prev, basis, tokens: ensure([...own.map<BoardToken>((o) => ({ id: o.id, kind: 'own', x: o.x, y: o.y })), ...opp]) };
}

/** Omat merkit kokoonpanon paikoille (Palauta); piirrokset ja muut merkit pysyvät. */
export function resetOwn(b: BoardState, own: OwnStart[]): BoardState {
  return { ...b, tokens: [...own.map<BoardToken>((o) => ({ id: o.id, kind: 'own', x: o.x, y: o.y })), ...b.tokens.filter((t) => t.kind !== 'own')] };
}

/** Kaikki omat pelaajat vaihtoon (1.1.265); vastustaja, pallo ja piirrokset pysyvät. */
export function clearOwn(b: BoardState): BoardState {
  return { ...b, tokens: b.tokens.map((t) => (t.kind === 'own' && t.x !== undefined ? { id: t.id, kind: t.kind } : t)) };
}

/** Merkin siirto; ilman sijaintia oma pelaaja vaihtoon (muut jäävät paikalleen). */
export function moveToken(b: BoardState, id: string, at: { x: number; y: number } | undefined): BoardState {
  return {
    ...b,
    tokens: b.tokens.map((t) => {
      if (t.id !== id) return t;
      if (!at) return t.kind === 'own' ? { id: t.id, kind: t.kind } : t;
      return { ...t, x: round(clampX(at.x)), y: round(clampY(at.y)) };
    }),
  };
}

/** Lisää pisteen, kun se on vähintään `min` yksikön päässä edellisestä (kevyempi tallennettava viiva). */
export function pushPoint(pts: number[], x: number, y: number, min = 0.6): number[] {
  const n = pts.length;
  if (n >= 2 && Math.hypot(x - pts[n - 2], y - pts[n - 1]) < min) return pts;
  if (n >= MAX_PTS * 2) return pts;
  return [...pts, round(x), round(y)];
}

const pathLength = (pts: number[]) => {
  let len = 0;
  for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
  return len;
};

/** Valmis viiva tauluun; liian lyhyt (napautus) ohitetaan. */
export function addStroke(b: BoardState, s: BoardStroke): BoardState {
  if (s.pts.length < 4 || pathLength(s.pts) < 1.5) return b;
  return { ...b, strokes: [...b.strokes, s].slice(-MAX_STROKES) };
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Etäisyys pisteestä viivaan. */
export function distToStroke(pts: number[], x: number, y: number): number {
  if (pts.length < 2) return Infinity;
  if (pts.length < 4) return Math.hypot(x - pts[0], y - pts[1]);
  let d = Infinity;
  for (let i = 2; i < pts.length; i += 2) d = Math.min(d, distToSegment(x, y, pts[i - 2], pts[i - 1], pts[i], pts[i + 1]));
  return d;
}

/** Kumi: poistaa viivat, jotka kulkevat enintään `r` yksikön päästä. */
export function eraseAt(b: BoardState, x: number, y: number, r = 2.2): BoardState {
  const strokes = b.strokes.filter((s) => distToStroke(s.pts, x, y) > r);
  return strokes.length === b.strokes.length ? b : { ...b, strokes };
}

/** Nuolenkärjen kolmio viivan loppuun (pisteet SVG-polygonille). */
export function arrowHead(pts: number[], size = 2.6): string | undefined {
  const n = pts.length;
  if (n < 4) return undefined;
  const x2 = pts[n - 2];
  const y2 = pts[n - 1];
  // Suunta viimeisestä riittävän kaukana olevasta pisteestä (käsin piirretyn viivan pää heiluu).
  let i = n - 4;
  while (i > 0 && Math.hypot(x2 - pts[i], y2 - pts[i + 1]) < size) i -= 2;
  const a = Math.atan2(y2 - pts[i + 1], x2 - pts[i]);
  const p = (ang: number) => `${round(x2 - size * Math.cos(a + ang))},${round(y2 - size * Math.sin(a + ang))}`;
  return `${round(x2)},${round(y2)} ${p(0.45)} ${p(-0.45)}`;
}

// ---------- tallennetut tilanteet (2.12.2026, vaihe 2) ----------

export type Situation = Pick<TacticBoard, 'view' | 'opp' | 'tokens' | 'strokes'>;

/** Taulun tallennettava osa (kokoonpanon tunniste jää pois: tilanne toimii missä tahansa saman joukkueen pelissä). */
export const situationOf = (b: BoardState): Situation => ({ view: b.view, opp: b.opp, tokens: b.tokens, strokes: b.strokes });

/**
 * Tallennettu tilanne nykyiseen tauluun: merkit, piirrokset, vastustaja ja näkymä tilanteesta. Poissa olevien
 * pelaajien merkit jäävät pois, ja tilanteeseen kuulumattomat paikalla olevat pelaajat ovat vaihdossa.
 */
export function applySituation(cur: BoardState, s: Situation, own: OwnStart[], oppCount: number): BoardState {
  return rebase({ ...cur, view: s.view, opp: s.opp, tokens: s.tokens, strokes: s.strokes }, cur.basis, own, oppCount);
}

/**
 * Vapaan taulun (Joukkueet, ilman peliä) aloituskokoonpano: pelimuodon tavallisin muodostelma, maalivahdiksi MV-
 * pelipaikan merkinnän pelaaja (tai ensimmäinen) ja linjoihin ensin pelaajat, joille linja on merkitty.
 */
export function freeSegment(players: { id: UUID; positions: FieldPosition[] }[], format: GameFormat): LineupSegment {
  const rest = [...players];
  const take = (pos: FieldPosition | undefined) => {
    const i = pos ? rest.findIndex((p) => p.positions.includes(pos)) : -1;
    return rest.splice(i >= 0 ? i : 0, 1)[0]?.id;
  };
  const gk = hasKeeper(format) && rest.length ? take('gk') : undefined;
  const f = formationsFor(format)[0] ?? [FIELD_COUNT[format], 0, 0];
  const lines = { def: [] as UUID[], mid: [] as UUID[], fwd: [] as UUID[] };
  const order = [['def', f[0]], ['mid', f[1]], ['fwd', f[2]]] as const;
  // Ensin linjaan merkityt, sitten loput paikat järjestyksessä.
  for (const [pos, n] of order)
    while (lines[pos].length < n) {
      const i = rest.findIndex((p) => p.positions.includes(pos));
      if (i < 0) break;
      lines[pos].push(rest.splice(i, 1)[0].id);
    }
  for (const [pos, n] of order) while (lines[pos].length < n && rest.length) lines[pos].push(rest.shift()!.id);
  return { minutes: 0, gk, ...lines };
}

/**
 * Merkin väri taulussa (1.1.265): kokoonpanon pelaajalla paikka kokoonpanossa, vaihdosta kentälle tuodulla ensimmäinen
 * hänelle merkitty pelipaikka. MV tarkoittaa "voi pelata maalivahtina", joten se ratkaisee vain ainoana merkintänä.
 * Ilman merkintää undefined = harmaa.
 */
export function tokenRole(segment: LineupSegment | undefined, id: UUID, positions: readonly FieldPosition[] = []): FieldPosition | undefined {
  return (segment && roleOf(segment, id)) ?? positions.find((p) => p !== 'gk') ?? positions[0];
}

// ---------- tallennus laitteelle ----------

export const boardKey = (planId: UUID) => `tacticsBoard:${planId}`;
/** Vapaa taulu joukkueelle (Joukkueet-näkymästä, ei peliä). */
export const teamBoardKey = (teamId: UUID) => `tacticsBoard:team:${teamId}`;

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Tallennetun taulun tarkistus; virheellinen tai vanha muoto → undefined. */
export function parseBoard(raw: string | null): BoardState | undefined {
  if (!raw) return undefined;
  try {
    const v = JSON.parse(raw) as Partial<BoardState>;
    if (v.v !== 1 || typeof v.basis !== 'string' || !Array.isArray(v.tokens) || !Array.isArray(v.strokes)) return undefined;
    const view: BoardView = v.view === 'attack' || v.view === 'defend' ? v.view : 'full';
    const tokens = v.tokens.filter(
      (t): t is BoardToken =>
        !!t && typeof t.id === 'string' && (t.kind === 'own' || t.kind === 'opp' || t.kind === 'ball') && (t.x === undefined || isNum(t.x)) && (t.y === undefined || isNum(t.y)),
    );
    const strokes = v.strokes.filter(
      (s): s is BoardStroke =>
        !!s && (s.kind === 'pen' || s.kind === 'pass' || s.kind === 'run') && (s.color === 'white' || s.color === 'yellow' || s.color === 'red') && Array.isArray(s.pts) && s.pts.every(isNum),
    );
    return { v: 1, basis: v.basis, view, opp: v.opp === true, tokens, strokes };
  } catch {
    return undefined;
  }
}

export function loadBoard(key: string): BoardState | undefined {
  try {
    return parseBoard(localStorage.getItem(key));
  } catch {
    return undefined;
  }
}

export function saveBoard(key: string, b: BoardState): void {
  try {
    localStorage.setItem(key, JSON.stringify(b));
  } catch {
    // Ei muistia: taulu toimii tämän kerran.
  }
}
