// Peluutussuunnitelma (1.12.2026, vaihe 2): pelit jaetaan vaihtojaksoihin, ja jokaiselle jaksolle lasketaan
// kokoonpano. Säännöt ovat näkyviä ja ennustettavia (käyttäjän toive: ei mustaa laatikkoa):
// 1. Maalivahti on sama koko pelin; vuorot kiertävät maalivahdiksi sopivien kesken (vähiten vuoroja ensin,
//    tasatilanteessa maalivahtipelin vahvuus). Maalivahtiaikaa EI lasketa peliajaksi (käyttäjän valinta):
//    kenttäaika tasataan kaikkien kesken koko turnauksen yli.
// 2. Jakson kentälle valitaan ne, joiden kenttäaika on eniten jäljessä omasta tavoitteestaan (tasan, tai
//    painotus Vähemmän ≈ 3/4 / Enemmän ≈ 5/4). Tasatilanteessa vähemmän kenttäaikaa saanut ensin.
// 3. Pelipaikat jaetaan jakson kentällisen kesken niin, että pisteiden summa on suurin: sopiva pelipaikka +3,
//    linjan taidon vahvuus +2 ja kehityskohde −1, sama linja kuin edellisessä jaksossa +1. Kehityskohteet
//    (valinnainen): pelaaja saa kerran turnauksessa linjan, jonka taito on hänen kehityskohteensa (+6).
//    Erikoisvahvuudet (1.12.2026) painottavat päälinjaa (+2) ja sivulinjaa (+1), ks. SKILL_LINES.
// 4. Pelikuvion painotus pelikohtaisesti (1.12.2026): Puolustus / Tasapainoinen / Hyökkääminen. Ehdotettu
//    muodostelma valitaan painotuksen mukaisista (Puolustus: puolustajia enemmän kuin hyökkääjiä), ja painotetun
//    linjan taidot lasketaan sijoittelussa kahteen kertaan, jolloin vahvimmat sijoittuvat sille linjalle.
// 5. Lukitut paikat (1.1.173): valmentaja voi lukita pelaajan pelipaikan koko päiväksi tai pelikohtaisesti.
//    Lukittu pelaaja sijoitetaan vain omalle linjalleen (tai maaliin). Jos linjalle on lukittu useampi kuin
//    linjalla on paikkoja, he vuorottelevat (kentälle vain paikkojen verran kerrallaan); peliaika tasataan muuten
//    samoin. Lukitusta ei rikota kuin pakon edessä (pelaajia ei muuten riitä); rikkeet näytetään ilmoituksena.
// 6. Rajat (27.12.2026, valinnainen): enimmäisaika yhtäjaksoisesti kentällä ja vaihdossa saman pelin aikana. Koko
//    pelin vaihdot suunnitellaan kerralla (planWithLimits): ensin rajat, sitten kenttäajan tasaus, sitten vaihtojen
//    määrä. Mahdoton raja ei estä suunnitelmaa; ylitykset näytetään ilmoituksena (limitIssues).
// 7. Puoliajat (27.12.2026, valinnainen): kumpikin puoliaika jaetaan vaihtojaksoihin erikseen, joten puoliaika on aina
//    jakson raja. Tauko katkaisee yhtäjaksoisen ajan, ja maalivahti voi vaihtua puoliajalla (keepers2).

import type { FieldPosition, GameFormat, PlayerSkill, SkillLevel, UUID } from './types';

export type Line = Exclude<FieldPosition, 'gk'>;
export const LINES: readonly Line[] = ['def', 'mid', 'fwd'];
/** Painotus; puuttuu = tasan. */
export type PlayWeight = 'less' | 'more';
export const WEIGHT_FACTOR: Readonly<Record<PlayWeight | 'even', number>> = Object.freeze({ less: 0.75, even: 1, more: 1.25 });
export const WEIGHT_LABEL: Readonly<Record<PlayWeight | 'even', string>> = Object.freeze({ less: 'Vähemmän', even: 'Tasan', more: 'Enemmän' });

/** Muodostelma: puolustus, keskikenttä, hyökkäys (esim. 1-2-1). */
export type Formation = readonly [number, number, number];

/** Pelikuvion painotus; puuttuu = tasapainoinen. */
export type Emphasis = 'defend' | 'attack';
export const EMPHASIS_LABEL: Readonly<Record<Emphasis | 'balanced', string>> = Object.freeze({ defend: 'Puolustus', balanced: 'Tasapainoinen', attack: 'Hyökkääminen' });
const EMPHASIS_LINE: Readonly<Record<Emphasis, Line>> = Object.freeze({ defend: 'def', attack: 'fwd' });

export interface LineupSegment {
  minutes: number;
  gk?: UUID;
  def: UUID[];
  mid: UUID[];
  fwd: UUID[];
  /** Linjat, joiden laidat on asetettu käsin: järjestys on vasemmalta oikealle (27.12.2026, ks. lineupSides). */
  fixed?: Line[];
}
export interface LineupGame {
  segments: LineupSegment[];
  /** Puoliaika (min pelin alusta), kun peli pelataan kahdessa puoliajassa (27.12.2026); aina jakson raja. */
  half?: number;
}

/** Jakso, josta toinen puoliaika alkaa; undefined, kun peli on yhtä jaksoa (tai merkintä ei osu jakson rajalle). */
export function halfSegment(g: LineupGame | undefined): number | undefined {
  return g ? cutIndex(g.segments.map((s) => s.minutes), g.half) : undefined;
}

function cutIndex(lens: number[], half: number | undefined): number | undefined {
  if (!half) return undefined;
  let t = 0;
  for (let k = 0; k < lens.length; k++) {
    if (k > 0 && t === half) return k;
    t += lens[k];
  }
  return undefined;
}

/** Pelin jaksot puoliajoittain; ilman puoliaikaa yksi osa. */
export function gameParts(g: LineupGame): LineupSegment[][] {
  const h = halfSegment(g);
  return h === undefined ? [g.segments] : [g.segments.slice(0, h), g.segments.slice(h)];
}

/** Ensimmäisen puoliajan pituus (min): pariton pituus → ensimmäinen minuutin pidempi. */
export const halfOf = (gameMin: number): number | undefined => (gameMin >= 2 ? Math.ceil(gameMin / 2) : undefined);

/** Pelin pituus tekstinä: "2 × 25 min" tai "25 min". */
export function gameLengthText(g: LineupGame): string {
  const parts = gameParts(g).map((p) => p.reduce((a, s) => a + s.minutes, 0));
  if (parts.length < 2) return `${parts[0]} min`;
  return parts[0] === parts[1] ? `2 × ${parts[0]} min` : `${parts[0]} + ${parts[1]} min`;
}

export interface LineupPlayer {
  id: UUID;
  positions: FieldPosition[];
  skills: Partial<Record<PlayerSkill, SkillLevel>>;
}

export interface LineupInput {
  players: LineupPlayer[];
  weights?: Partial<Record<UUID, PlayWeight>>;
  /** Pelien pituudet (min). */
  games: number[];
  format: GameFormat;
  /** Vaihtoväli (min); 0 = ei vaihtoja (koko peli). */
  intervalMin: number;
  formation: Formation;
  /** Pelikohtainen maalivahti käsin; puuttuva = automaattinen. */
  keepers?: (UUID | undefined)[];
  /** Puoliaika pelikohtaisesti (min pelin alusta); puuttuva = yksi jakso. */
  halfAt?: (number | undefined)[];
  /** Toisen puoliajan maalivahti: pelaaja, 'auto' = vuorojen mukaan joku muu; puuttuva = sama kuin ensimmäisellä. */
  keepers2?: (UUID | 'auto' | undefined)[];
  develop: boolean;
  /** Pelikohtainen muodostelma (korvaa `formation`-arvon kyseisessä pelissä). */
  formations?: (Formation | undefined)[];
  /** Pelikohtainen painotus; puuttuva = tasapainoinen. */
  emphasis?: (Emphasis | undefined)[];
  /** Pelikohtaiset jaksojen pituudet (korvaa vaihtovälin jaon), loppupäivän uudelleenlaskennassa (1.1.153). */
  segments?: (number[] | undefined)[];
  /** Jo pelatut kenttäminuutit pelaajittain: tasaus jatkuu niistä (1.1.153). */
  prior?: Partial<Record<UUID, number>>;
  /** Jo pelatut maalivahtivuorot pelaajittain. */
  priorGk?: Partial<Record<UUID, number>>;
  /** Poissa yksittäisistä peleistä (27.12.2026). Osuus lasketaan vain niistä peleistä, joissa pelaaja on. */
  away?: GameAway;
  /** Lukitut pelipaikat pelikohtaisesti (1.1.173, ks. resolveLocks). */
  locks?: (PositionLocks | undefined)[];
  /**
   * Kaikki käyvät vaihdossa (8.12.2026): jokainen kenttäpelaaja on vaihdossa vähintään yhden jakson jokaisessa
   * pelissä, kun vaihtopelaajia riittää. Maalivahti on maalissa koko pelin, joten sääntö koskee kenttäpelaajia.
   */
  restEach?: boolean;
  /** Ensimmäisen pelin jo pelatussa osassa vaihdossa olleet (loppupäivän uudelleenlaskenta). */
  rested?: UUID[];
  /** Enintään näin monta minuuttia yhtäjaksoisesti kentällä saman pelin aikana (27.12.2026); puuttuu = ei rajaa. */
  maxStint?: number;
  /** Enintään näin monta minuuttia yhtäjaksoisesti vaihdossa saman pelin aikana; puuttuu = ei rajaa. */
  maxBench?: number;
  /** Ensimmäisen pelin jo pelatun osan lopussa kesken olevat kenttä- ja vaihtoajat (loppupäivän uudelleenlaskenta). */
  running?: RunningTimes;
  /** Laskennan sisäinen muisti: sama peli samoilla lähtötiedoilla lasketaan kerran (muodostelmien vertailu). */
  limitCache?: Map<string, UUID[][]>;
}

/** Pelikohtaiset poissaolot: pelin indeksi → pelaajat, jotka eivät ole mukana juuri siinä pelissä. */
export type GameAway = readonly (readonly UUID[] | null | undefined)[];
export const isAway = (away: GameAway | undefined, game: number, id: UUID): boolean => !!away?.[game]?.includes(id);
/** Pelissä mukana olevat. */
export const inGameOf = <T extends { id: UUID }>(list: T[], away: GameAway | undefined, game: number): T[] => (away?.[game]?.length ? list.filter((p) => !isAway(away, game, p.id)) : list);
/** Pelit, joissa pelaaja on mukana, tekstinä: "peli 2", "pelit 2–3" tai "pelit 1 ja 3"; undefined = kaikki pelit. */
export function partGamesText(away: GameAway | undefined, count: number, id: UUID): string | undefined {
  const on = Array.from({ length: count }, (_, i) => i + 1).filter((n) => !isAway(away, n - 1, id));
  if (on.length === count || !on.length) return on.length ? undefined : 'ei pelejä';
  if (on.length === 1) return `peli ${on[0]}`;
  const row = on.at(-1)! - on[0] === on.length - 1;
  return `pelit ${row && on.length > 2 ? `${on[0]}–${on.at(-1)}` : `${on.slice(0, -1).join(', ')} ja ${on.at(-1)}`}`;
}

/** Yhtäjaksoinen aika (min) kentällä ja vaihdossa pelaajittain; maalissa olo katkaisee molemmat. */
export interface RunningTimes {
  on: Partial<Record<UUID, number>>;
  off: Partial<Record<UUID, number>>;
}

/** Pelaajien sallitut pelipaikat yhdessä pelissä (vähintään yksi; esim. puolustus ja keskikenttä, 27.12.2026). */
export type PositionLocks = Partial<Record<UUID, FieldPosition[]>>;
/** Tallennettu lukitus: pelipaikka tai useampi. */
type StoredLock = string | readonly string[];
const POSITIONS: readonly FieldPosition[] = ['gk', 'def', 'mid', 'fwd'];
/** Tallennettu lukitus paikkojen luettelona (vakiojärjestys; tuntemattomat ja tuplat pois). */
export const lockList = (v: StoredLock | null | undefined): FieldPosition[] => (v ? POSITIONS.filter((p) => (typeof v === 'string' ? v === p : v.includes(p))) : []);

/**
 * Pelikohtaiset lukitukset: kaikkien pelien lukitus (`all`), jota pelikohtainen arvo korvaa ('free' = ei lukitusta).
 * Tuntemattomat arvot ohitetaan; undefined, kun lukituksia ei ole.
 */
export function resolveLocks(
  all: Partial<Record<UUID, StoredLock>> | undefined,
  perGame: (Partial<Record<UUID, StoredLock>> | null | undefined)[] | undefined,
  count: number,
): (PositionLocks | undefined)[] | undefined {
  const out = Array.from({ length: count }, (_, gi) => {
    const m: PositionLocks = {};
    for (const [id, v] of Object.entries(all ?? {})) if (lockList(v).length) m[id] = lockList(v);
    for (const [id, v] of Object.entries(perGame?.[gi] ?? {})) {
      if (v === 'free') delete m[id];
      else if (lockList(v).length) m[id] = lockList(v);
    }
    return Object.keys(m).length ? m : undefined;
  });
  return out.some(Boolean) ? out : undefined;
}

/** Linjojen joukot bitteinä: puolustus 1, keskikenttä 2, hyökkäys 4. */
const LINE_BIT: Record<Line, number> = { def: 1, mid: 2, fwd: 4 };
const ANY_LINE = 7;
const slotsIn = (slots: Record<Line, number>, set: number): number => LINES.reduce((a, l) => a + (set & LINE_BIT[l] ? slots[l] : 0), 0);
/** Sallitut linjat, joilla on paikkoja muodostelmassa. Lukitsematon tai kokonaan ilman paikkoja jäävä: mikä tahansa linja. */
const lineMask = (allowed: FieldPosition[] | undefined, slots: Record<Line, number>): number =>
  (allowed ? LINES.reduce((a, l) => a + (allowed.includes(l) && slots[l] > 0 ? LINE_BIT[l] : 0), 0) : 0) || ANY_LINE;
/**
 * Mahtuuko pelaaja (linjat `mask`) kentälle muiden lisäksi niin, että jokainen saa sallitun paikan? Riittää, ettei
 * mihinkään linjojen joukkoon ole rajattu enempää pelaajia kuin siinä on paikkoja (Hallin ehto).
 */
function lockFits(on: number[], mask: number, slots: Record<Line, number>): boolean {
  for (let set = 1; set < ANY_LINE; set++) if ((mask & ~set) === 0 && on.filter((m) => (m & ~set) === 0).length >= slotsIn(slots, set)) return false;
  return true;
}

/** Miksi lukitus ei toteutunut: maalissa, maalissa on jo toinen, muodostelmassa ei ole linjaa, tai paikkoja on liian vähän. */
export type LockReason = 'keeper' | 'keeperTaken' | 'noSlots' | 'crowded';

export interface LockConflict {
  id: UUID;
  /** Sallitut paikat ja paikat, joilla pelaaja oli niiden sijaan. */
  allowed: FieldPosition[];
  placed: FieldPosition[];
  reason: LockReason;
  /** Jaksot, joissa pelaaja on muualla kuin lukitulla paikallaan (vaihtopenkki ei ole rike). */
  segments: number;
  /** Pelit (indeksit), joissa rikkeitä on. */
  games: number[];
}

/** Lukitusten rikkeet suunnitelmassa (myös käsin muokatussa). `from`: jo pelattua osaa ei lasketa. */
export function lockConflicts(games: LineupGame[], locks: (PositionLocks | undefined)[] | undefined, from?: { game: number; sec: number }): LockConflict[] {
  const out = new Map<string, LockConflict>();
  games.forEach((g, gi) => {
    const lk = locks?.[gi];
    if (!lk || (from && gi < from.game)) return;
    let start = 0;
    for (const s of g.segments) {
      const played = from?.game === gi && start * 60 < from.sec;
      start += s.minutes;
      if (played) continue;
      for (const [id, allowed] of Object.entries(lk) as [UUID, FieldPosition[]][]) {
        const role = roleIn(s, id);
        if (!role || allowed.includes(role)) continue;
        const lines = LINES.filter((l) => allowed.includes(l));
        const reason: LockReason = role === 'gk' ? 'keeper' : !lines.length ? 'keeperTaken' : lines.every((l) => !s[l].length) ? 'noSlots' : 'crowded';
        const key = `${id}|${allowed.join()}|${reason}`;
        const c = out.get(key) ?? { id, allowed, placed: [], reason, segments: 0, games: [] };
        c.segments++;
        if (!c.placed.includes(role)) c.placed.push(role);
        if (!c.games.includes(gi)) c.games.push(gi);
        out.set(key, c);
      }
    }
  });
  return [...out.values()];
}

export interface LockCrowding {
  /** Linjat, joille on rajattu enemmän pelaajia kuin niillä on paikkoja: pelaajat vuorottelevat. */
  lines: Line[];
  slots: number;
  ids: UUID[];
  games: number[];
}

/** Linjat, joilla lukitut joutuvat vuorottelemaan (ei rike, mutta voi viedä peliaikaa); suppein joukko riittää. */
export function lockCrowding(games: LineupGame[], locks: (PositionLocks | undefined)[] | undefined, away?: GameAway): LockCrowding[] {
  const out = new Map<string, LockCrowding>();
  games.forEach((g, gi) => {
    const lk = locks?.[gi];
    if (!lk || !g.segments.length) return;
    const slots = { def: 0, mid: 0, fwd: 0 };
    for (const l of LINES) slots[l] = Math.max(...g.segments.map((s) => s[l].length));
    const masks = (Object.entries(lk) as [UUID, FieldPosition[]][]).filter(([id]) => !isAway(away, gi, id) && !g.segments.every((s) => s.gk === id)).map(([id, a]) => ({ id, mask: lineMask(a, slots) }));
    const found: number[] = [];
    for (const set of [1, 2, 4, 3, 5, 6]) {
      const ids = masks.filter((m) => (m.mask & ~set) === 0).map((m) => m.id);
      const room = slotsIn(slots, set);
      if (ids.length <= room || found.some((f) => (f & ~set) === 0)) continue;
      found.push(set);
      const key = `${set}|${room}|${ids.join()}`;
      const c = out.get(key) ?? { lines: LINES.filter((l) => set & LINE_BIT[l]), slots: room, ids, games: [] };
      c.games.push(gi);
      out.set(key, c);
    }
  });
  return [...out.values()];
}

/** Kenttäpelaajat (ilman maalivahtia) pelimuodon mukaan; 3v3 pelataan ilman maalivahtia. */
export const FIELD_COUNT: Readonly<Record<GameFormat, number>> = Object.freeze({ '3v3': 3, '4v4': 3, '5v5': 4, '7v7': 6, '8v8': 7, '9v9': 8, '11v11': 10 });
export const hasKeeper = (format: GameFormat): boolean => format !== '3v3';

/**
 * Taitojen linjat: päälinjalla vahvuus +2 ja kehityskohde −1, sivulinjalla vahvuus +1. Puolustaminen → puolustus;
 * syöttäminen, pallonhallinta, laitapeli → keskikenttä; maalinteko → hyökkäys; 1v1-hyökkääminen → hyökkäys
 * (keskikenttä/laita); pallonriisto → puolustus (keskikenttä); nopeus → hyökkäys (puolustus); pelinluku →
 * keskikenttä (puolustus); vapaaksi liikkuminen → keskikenttä (hyökkäys) ja kommunikointi → puolustus (keskikenttä)
 * (2.12.2026). Maalivahtipeli vaikuttaa vain maalivahtivuoroihin.
 */
export const SKILL_LINES: Readonly<Partial<Record<PlayerSkill, { primary: Line; secondary?: Line }>>> = Object.freeze({
  defending: { primary: 'def' },
  passing: { primary: 'mid' },
  ballControl: { primary: 'mid' },
  wingPlay: { primary: 'mid' },
  finishing: { primary: 'fwd' },
  oneVsOne: { primary: 'fwd', secondary: 'mid' },
  winningBall: { primary: 'def', secondary: 'mid' },
  speed: { primary: 'fwd', secondary: 'def' },
  gameReading: { primary: 'mid', secondary: 'def' },
  movement: { primary: 'mid', secondary: 'fwd' },
  communication: { primary: 'def', secondary: 'mid' },
});

/** Linjan päätaidot (SKILL_LINES-taulukosta). */
export const LINE_SKILLS: Readonly<Record<Line, readonly PlayerSkill[]>> = Object.freeze(
  Object.fromEntries((['def', 'mid', 'fwd'] as const).map((l) => [l, (Object.keys(SKILL_LINES) as PlayerSkill[]).filter((k) => SKILL_LINES[k]!.primary === l)])) as Record<Line, PlayerSkill[]>,
);

export const formationLabel = (f: Formation): string => f.join('-');
export function parseFormation(s: string | undefined, format: GameFormat): Formation | undefined {
  const m = s?.match(/^(\d+)-(\d+)-(\d+)$/);
  if (!m) return undefined;
  const f: Formation = [Number(m[1]), Number(m[2]), Number(m[3])];
  return f[0] + f[1] + f[2] === FIELD_COUNT[format] ? f : undefined;
}

/** Pelimuodon muodostelmat: vähintään yksi puolustaja ja hyökkääjä; isommissa (6+) myös keskikenttä; linja enintään puolet. */
export function formationsFor(format: GameFormat): Formation[] {
  const n = FIELD_COUNT[format];
  const max = Math.max(2, Math.ceil(n / 2));
  const out: Formation[] = [];
  for (let d = 1; d <= max; d++)
    for (let f = 1; f <= max; f++) {
      const m = n - d - f;
      if (m < (n >= 6 ? 1 : 0) || m > max) continue;
      out.push([d, m, f]);
    }
  // Tavallisimmat ensin: tasaisin jako (pienin linjojen ero), sitten puolustusvoittoinen.
  return out.sort((a, b) => Math.max(...a) - Math.min(...a) - (Math.max(...b) - Math.min(...b)) || b[1] - a[1] || b[0] - a[0]);
}

/** Pelin jaksot puoliajat huomioiden: kumpikin puoliaika jaetaan erikseen. */
export function gameSegmentLengths(gameMin: number, half: number | undefined, intervalMin: number): number[] {
  return half && half < gameMin ? [...segmentLengths(half, intervalMin), ...segmentLengths(gameMin - half, intervalMin)] : segmentLengths(gameMin, intervalMin);
}

/** Pelin jaksot: vaihtoväli tasaisiin kokonaisiin minuutteihin (esim. 15 min / 4 → 5 + 5 + 5). */
export function segmentLengths(gameMin: number, intervalMin: number): number[] {
  if (gameMin <= 0) return [];
  if (!intervalMin || intervalMin >= gameMin) return [gameMin];
  const k = Math.max(1, Math.round(gameMin / intervalMin));
  const base = Math.floor(gameMin / k);
  const rest = gameMin - base * k;
  return Array.from({ length: k }, (_, i) => base + (i < rest ? 1 : 0));
}

export const factor = (w: PlayWeight | undefined) => WEIGHT_FACTOR[w ?? 'even'];

/** Taitojen osuus linjalle (vahvuudet ja kehityskohteet). */
function skillScore(p: LineupPlayer, line: Line): number {
  let s = 0;
  for (const [sk, lv] of Object.entries(p.skills) as [PlayerSkill, string][]) {
    const m = SKILL_LINES[sk];
    if (!m) continue;
    if (m.primary === line) s += lv === 'strength' ? 2 : lv === 'develop' ? -1 : 0;
    else if (m.secondary === line && lv === 'strength') s += 1;
  }
  return s;
}

/** Sopivuus linjalle; painotetulla linjalla taidot lasketaan kahteen kertaan. */
function fitScore(p: LineupPlayer, line: Line, emphasized = false): number {
  const pos = p.positions.length === 0 ? 1 : p.positions.includes(line) ? 3 : 0;
  const sk = skillScore(p, line);
  return pos + sk + (emphasized ? Math.max(0, sk) : 0);
}

const developsOn = (p: LineupPlayer, line: Line) => LINE_SKILLS[line].some((sk) => p.skills[sk] === 'develop');

/** Pelipaikkojen jako (dynaaminen ohjelmointi linjojen jäljellä olevista paikoista): suurin pistesumma. */
function assignLines(on: LineupPlayer[], f: Formation, score: (p: LineupPlayer, line: Line) => number): Record<Line, UUID[]> {
  const memo = new Map<string, { total: number; pick: Line[] }>();
  const go = (i: number, d: number, m: number, w: number): { total: number; pick: Line[] } => {
    if (i === on.length) return { total: 0, pick: [] };
    const key = `${i}|${d}|${m}|${w}`;
    const hit = memo.get(key);
    if (hit) return hit;
    let best: { total: number; pick: Line[] } = { total: -Infinity, pick: [] };
    const left: [Line, number, number, number][] = [
      ['def', d - 1, m, w],
      ['mid', d, m - 1, w],
      ['fwd', d, m, w - 1],
    ];
    for (const [line, nd, nm, nw] of left) {
      if (nd < 0 || nm < 0 || nw < 0) continue;
      const rest = go(i + 1, nd, nm, nw);
      const total = score(on[i], line) + rest.total;
      if (total > best.total) best = { total, pick: [line, ...rest.pick] };
    }
    memo.set(key, best);
    return best;
  };
  const { pick } = go(0, f[0], f[1], f[2]);
  const out: Record<Line, UUID[]> = { def: [], mid: [], fwd: [] };
  pick.forEach((line, i) => out[line].push(on[i].id));
  return out;
}

export interface PlayerTotals {
  field: number;
  gk: number;
  /** Jaksot vaihdossa. */
  bench: number;
  /** Kenttäaika linjoittain. */
  lines: Record<Line, number>;
}

export interface LineupStats {
  totals: Map<UUID, PlayerTotals>;
  /**
   * Kenttäajan ero painotukseen suhteutettuna (min): suurin − pienin. Mukana eivät ole pelaajat, jotka pelasivat
   * kentällä kaiken maalivahtivuoroiltaan vapaan ajan (ero on silloin väistämätön).
   */
  spread: number;
  /** Vaihtoja per peli keskimäärin (kentälle tulevat pelaajat jaksojen välillä). */
  changesPerGame: number;
  /** Pelipaikkojen sopivuus: jaksopaikat, joissa pelaaja sopii linjalle, kaikista kenttäpaikoista. */
  fit: { good: number; all: number };
}

/**
 * Kaikki käyvät vaihdossa -valinnan toteutuminen (8.12.2026): pelaajat, jotka olivat kentällä pelin jokaisessa
 * jaksossa (maalivahti ei kuulu joukkoon). Pelit, joissa on vain yksi jakso tai ei vaihtopelaajia, ohitetaan.
 */
export function fullGamePlayers(games: LineupGame[], everyone: UUID[], away?: GameAway): { id: UUID; games: number[] }[] {
  const out = new Map<UUID, number[]>();
  games.forEach((g, gi) => {
    if (g.segments.length < 2) return;
    const present = everyone.filter((id) => !isAway(away, gi, id));
    const onAll = (id: UUID) => g.segments.every((s) => LINES.some((l) => s[l].includes(id)));
    const fieldIds = new Set(g.segments.flatMap((s) => LINES.flatMap((l) => s[l])));
    const keepers = new Set(g.segments.map((s) => s.gk).filter(Boolean));
    // Maalissa on kerrallaan yksi, vaikka maalivahti vaihtuisi puoliajalla.
    const outfield = present.length - (present.some((id) => keepers.has(id)) ? 1 : 0);
    const slots = Math.max(...g.segments.map((s) => LINES.reduce((a, l) => a + s[l].length, 0)));
    if (outfield <= slots) return;
    for (const id of fieldIds) if (onAll(id)) out.set(id, [...(out.get(id) ?? []), gi]);
  });
  return [...out].map(([id, gs]) => ({ id, games: gs }));
}

/** Pelin jaksojen lopussa kesken olevat yhtäjaksoiset kenttä- ja vaihtoajat. */
export function runningTimes(segments: LineupSegment[], ids: UUID[]): RunningTimes {
  const out: RunningTimes = { on: {}, off: {} };
  for (const s of segments)
    for (const id of ids) {
      const role = roleIn(s, id);
      const field = !!role && role !== 'gk';
      out.on[id] = field ? (out.on[id] ?? 0) + s.minutes : 0;
      out.off[id] = role ? 0 : (out.off[id] ?? 0) + s.minutes;
    }
  return out;
}

export interface LimitIssue {
  id: UUID;
  kind: 'field' | 'bench';
  /** Pisin yhtäjaksoinen aika (min). */
  minutes: number;
  /** Pelit (indeksit), joissa raja ylittyy. */
  games: number[];
}

/** Rajojen ylitykset suunnitelmassa (myös käsin muokatussa). Yhden jakson peleissä rajoja ei voi noudattaa: ohitetaan. */
export function limitIssues(games: LineupGame[], present: UUID[], maxStint: number | undefined, maxBench: number | undefined, away?: GameAway): LimitIssue[] {
  const out: LimitIssue[] = [];
  for (const id of present)
    for (const kind of ['field', 'bench'] as const) {
      const limit = kind === 'field' ? maxStint : maxBench;
      if (!limit) continue;
      let minutes = 0;
      const over: number[] = [];
      games.forEach((g, gi) => {
        if (g.segments.length < 2 || isAway(away, gi, id)) return;
        let run = 0;
        let top = 0;
        const half = halfSegment(g);
        for (const [k, s] of g.segments.entries()) {
          // Puoliaikatauko katkaisee yhtäjaksoisen ajan.
          if (k === half) run = 0;
          const role = roleIn(s, id);
          run = (kind === 'field' ? !!role && role !== 'gk' : !role) ? run + s.minutes : 0;
          top = Math.max(top, run);
        }
        if (top > limit) {
          over.push(gi);
          minutes = Math.max(minutes, top);
        }
      });
      if (over.length) out.push({ id, kind, minutes, games: over });
    }
  return out;
}

/** Rajan vaihtoehdot (min): yhden, kahden, … peräkkäisen vaihtojakson pituus, lyhyempi kuin peli. */
export function limitChoices(gameMin: number, intervalMin: number | undefined): number[] {
  if (!intervalMin) return [5, 10, 15, 20, 30].filter((m) => m < gameMin);
  const out: number[] = [];
  let sum = 0;
  for (const len of segmentLengths(gameMin, intervalMin).slice(0, 5)) {
    sum += len;
    if (sum < gameMin) out.push(sum);
  }
  return out;
}

interface LimitPlan {
  /** Kenttäpelaajat (ei maalivahti). */
  ids: UUID[];
  size: number;
  lens: number[];
  /** Kenttäaika ennen peliä ja tavoite kunkin jakson jälkeen. */
  field: (id: UUID) => number;
  target: (id: UUID, segment: number) => number;
  maxStint: number;
  maxBench: number;
  running?: RunningTimes;
  /** Kaikki käyvät vaihdossa: jo levänneet; puuttuu = sääntö ei ole käytössä. */
  rested?: ReadonlySet<UUID>;
  /** Vaihtopaikkoja myöhemmällä puoliajalla (jaksot × paikat): lepovuorot voivat osua myös sinne. */
  restLater?: number;
  /** Sallitut linjat (lineMask) ja linjojen paikat: linjoille lukittuja on kentällä enintään paikkojen verran. */
  lockOf: (id: UUID) => number;
  slots: Record<Line, number>;
}

/** Säilytettävät vaihtoehdot jaksoa kohden, ja kuinka monta reunatapausta kentän ja vaihdon rajalta kokeillaan. */
const KEEP = 24;
const EDGE = 6;
/** Rajan ylitys painaa enemmän kuin mikään kenttäajan ero (min²). */
const OVER = 1e7;

/**
 * Yhden pelin kentälliset jaksoittain, kun yhtäjaksoisia kenttä- ja vaihtoaikoja rajataan (27.12.2026). Jakso kerrallaan
 * pidetään parhaat osittaiset suunnitelmat: vähiten rajan ylityksiä, sitten tasaisin kenttäaika, sitten vähiten vaihtoja.
 * Ennakointi: jos useampi joutuu vaihtoon (tai kentälle) samaan aikaan kuin paikkoja on, ylitys lasketaan jo nyt.
 */
function planWithLimits(q: LimitPlan): UUID[][] {
  const { ids, size, lens } = q;
  const P = ids.length;
  const bench = P - size;
  const lock = ids.map(q.lockOf);
  interface State {
    on: number[];
    off: number[];
    field: number[];
    rested: boolean[];
    prev?: boolean[];
    over: number;
    changes: number;
    sets: boolean[][];
  }
  let states: State[] = [
    {
      on: ids.map((id) => q.running?.on[id] ?? 0),
      off: ids.map((id) => q.running?.off[id] ?? 0),
      field: ids.map(q.field),
      rested: ids.map((id) => !q.rested || q.rested.has(id)),
      prev: q.running && ids.some((id) => (q.running!.on[id] ?? 0) > 0) ? ids.map((id) => (q.running!.on[id] ?? 0) > 0) : undefined,
      over: 0,
      changes: 0,
      sets: [],
    },
  ];
  const horizon = Math.max(Number.isFinite(q.maxStint) ? q.maxStint : 0, Number.isFinite(q.maxBench) ? q.maxBench : 0);
  /** Tulevat pakolliset ylitykset: j jakson aikana vaihtoon mahtuu j × vaihtopaikat ja kentälle j × kenttäpaikat. */
  const ahead = (s: State, set: boolean[], si: number): number => {
    let worst = 0;
    let sum = 0;
    const len = lens[si];
    for (let j = 1; si + j < lens.length; j++) {
      sum += lens[si + j];
      // Rajaa pidemmällä jokainen on ehtinyt vaihtoon tai kentälle ainakin kerran: kauemmas ei tarvitse katsoa.
      if (sum > horizon) break;
      let rest = 0;
      let enter = 0;
      for (let i = 0; i < P; i++) {
        if ((set[i] ? s.on[i] + len : 0) + sum > q.maxStint) rest++;
        if ((set[i] ? 0 : s.off[i] + len) + sum > q.maxBench) enter++;
      }
      worst = Math.max(worst, rest - j * bench, enter - j * size);
    }
    if (q.rested) {
      let left = 0;
      for (let i = 0; i < P; i++) if (set[i] && !s.rested[i]) left++;
      worst = Math.max(worst, left - (lens.length - si - 1) * bench - (q.restLater ?? 0));
    }
    return worst;
  };
  lens.forEach((len, si) => {
    const goal = ids.map((id) => q.target(id, si));
    const next: { s: State; set: boolean[]; over: number; changes: number; cost: number }[] = [];
    for (const s of states) {
      const order = ids.map((_, i) => i);
      // Pelaajan hinta kentällä ja vaihdossa; ero ratkaisee, kuka valitaan.
      const cost = order.map((i) => {
        const on = OVER * Math.max(0, s.on[i] + len - q.maxStint) + (s.field[i] + len - goal[i]) ** 2 + (s.prev && !s.prev[i] ? 2 : 0);
        const off = OVER * Math.max(0, s.off[i] + len - q.maxBench) + (s.field[i] - goal[i]) ** 2;
        return { on, off, d: on - off };
      });
      order.sort((a, b) => cost[a].d - cost[b].d || a - b);
      const used: number[] = [];
      const first = ids.map(() => false);
      let count = 0;
      for (const pass of [0, 1])
        for (const i of order) {
          if (count >= size) break;
          if (first[i] || (pass === 0 && !lockFits(used, lock[i], q.slots))) continue;
          used.push(lock[i]);
          first[i] = true;
          count++;
        }
      const push = (set: boolean[]) => {
        let sum = 0;
        let changes = s.changes;
        let over = s.over;
        for (let i = 0; i < P; i++) {
          sum += set[i] ? (s.field[i] + len - goal[i]) ** 2 : (s.field[i] - goal[i]) ** 2;
          // Ylitys painaa sitä enemmän, mitä pidempi se on: mahdoton raja jakautuu tasaisesti eikä yhdelle.
          over += Math.max(0, set[i] ? s.on[i] + len - q.maxStint : s.off[i] + len - q.maxBench);
          if (set[i] && s.prev && !s.prev[i]) changes++;
        }
        next.push({ s, set, over, changes, cost: (over + ahead(s, set, si)) * OVER + sum + changes * 2 });
      };
      push(first);
      // Lukitukset ennen rajoja: vaihto ei saa viedä linjalle enempää lukittuja kuin sillä on paikkoja.
      const swapped = (set: boolean[], a: number, b: number): boolean[] | undefined => {
        if (lock[b] !== ANY_LINE && lock[b] !== lock[a])
          for (let sub = 1; sub < ANY_LINE; sub++) {
            // Linjojen joukko, johon b on rajattu mutta a ei: siinä on oltava vielä tilaa.
            if (lock[b] & ~sub || !(lock[a] & ~sub)) continue;
            if (set.filter((x, i) => x && !(lock[i] & ~sub)).length >= slotsIn(q.slots, sub)) return undefined;
          }
        const out = [...set];
        out[a] = false;
        out[b] = true;
        return out;
      };
      const ins = order.filter((i) => first[i]).slice(-EDGE).reverse();
      const outs = order.filter((i) => !first[i]).slice(0, EDGE);
      ins.forEach((a, ai) =>
        outs.forEach((b, bi) => {
          const one = swapped(first, a, b);
          if (!one) return;
          push(one);
          if (ai < 3 && bi < 3)
            for (const a2 of ins.slice(ai + 1, 4))
              for (const b2 of outs.slice(0, 4)) {
                if (b2 === b) continue;
                const two = swapped(one, a2, b2);
                if (two) push(two);
              }
        }),
      );
    }
    next.sort((a, b) => a.cost - b.cost);
    states = next.slice(0, KEEP).map(({ s, set, over, changes }) => ({
      on: s.on.map((x, i) => (set[i] ? x + len : 0)),
      off: s.off.map((x, i) => (set[i] ? 0 : x + len)),
      field: s.field.map((x, i) => (set[i] ? x + len : x)),
      rested: s.rested.map((x, i) => x || !set[i]),
      prev: set,
      over,
      changes,
      sets: [...s.sets, set],
    }));
  });
  return states[0].sets.map((set) => ids.filter((_, i) => set[i]));
}

/** Laskee suunnitelman. Pelaajia vähemmän kuin paikkoja → kaikki pelaavat koko ajan (tyhjät paikat jäävät). */
export function planLineup(input: LineupInput): LineupGame[] {
  const everyone = input.players;
  const byId = new Map(everyone.map((p) => [p.id, p]));
  const keeperOn = hasKeeper(input.format);
  const n = FIELD_COUNT[input.format];
  const field = new Map<UUID, number>(everyone.map((p) => [p.id, input.prior?.[p.id] ?? 0]));
  const gkGames = new Map<UUID, number>(everyone.map((p) => [p.id, input.priorGk?.[p.id] ?? 0]));
  const devDone = new Set<UUID>();
  const weigh = (list: LineupPlayer[]) => list.reduce((s, p) => s + factor(input.weights?.[p.id]), 0);
  const totalW = weigh(everyone) || 1;
  const priorSum = everyone.reduce((s, p) => s + (input.prior?.[p.id] ?? 0), 0);
  // Pelikohtaiset poissaolot (27.12.2026): poissa olevalle lasketaan pelin aikana sama osuus kuin mukana oleville,
  // joten hän ei ole jäljessä eikä edellä palatessaan. Pelin minuutit painavat siksi kertoimella `scales`.
  const scales = input.games.map((_, gi) => {
    const w = weigh(inGameOf(everyone, input.away, gi));
    return w ? totalW / w : 0;
  });
  const gamesAway = (id: UUID) => input.games.filter((_, gi) => isAway(input.away, gi, id)).length;
  const totalField = input.games.reduce((s, g, gi) => s + g * Math.min(n, inGameOf(everyone, input.away, gi).length) * scales[gi], 0) + priorSum;
  let elapsed = priorSum;
  const target = (id: UUID) => (totalField * factor(input.weights?.[id])) / totalW;
  const order = new Map(everyone.map((p, i) => [p.id, i]));

  return input.games.map((gameMin, gi) => {
    const players = inGameOf(everyone, input.away, gi);
    const absent = everyone.filter((p) => isAway(input.away, gi, p.id));
    const scale = scales[gi];
    const here = new Set(players.map((p) => p.id));
    const lk = input.locks?.[gi] ?? {};
    // Vain maaliin lukittu on maalivahti; maalin ja muita paikkoja sallinut on mukana maalivahtivuoroissa.
    const gkLocked = players.filter((p) => lk[p.id]?.join() === 'gk');
    const mayKeep = (p: LineupPlayer) => !lk[p.id] || lk[p.id]!.includes('gk');
    // Maalivahti: käsin valittu, maaliin lukittu tai vuorojen mukaan (kentälle lukittuja ei valita maaliin).
    // `not` = ensimmäisen puoliajan maalivahti, kun toiselle puoliajalle haetaan toinen (jos muita on).
    const pickKeeper = (manual: UUID | undefined, not?: UUID): UUID | undefined => {
      if (manual && here.has(manual)) return manual;
      if (players.length > n) {
        const free = players.filter(mayKeep);
        const pool = free.filter((p) => p.positions.includes('gk') || lk[p.id]);
        const all = gkLocked.length ? gkLocked : pool.length ? pool : free.length ? free : players;
        const others = all.filter((p) => p.id !== not);
        return [...(others.length ? others : all)].sort(
          (a, b) =>
            gkGames.get(a.id)! - gkGames.get(b.id)! ||
            (b.skills.goalkeeping === 'strength' ? 1 : 0) - (a.skills.goalkeeping === 'strength' ? 1 : 0) ||
            // Tasatilanteessa mieluummin se, joka on mukana useammassa pelissä (muuten kenttäaika jäisi vähiin).
            gamesAway(a.id) - gamesAway(b.id) ||
            order.get(a.id)! - order.get(b.id)!,
        )[0].id;
      }
      // Täsmälleen kentällinen + 0: maalivahti on silti yksi pelaajista (vähemmän kenttäpelaajia).
      return gkLocked[0]?.id ?? players.find((p) => mayKeep(p) && (p.positions.includes('gk') || lk[p.id]))?.id ?? players.find((p) => p.positions.includes('gk'))?.id;
    };
    const lens = input.segments?.[gi] ?? gameSegmentLengths(gameMin, input.halfAt?.[gi], input.intervalMin);
    // Puoliaika: toisen puoliajan ensimmäinen jakso (yhden jakson pelissä jaksojen määrä).
    const cut = cutIndex(lens, input.halfAt?.[gi]) ?? lens.length;
    const halves = cut < lens.length;
    const gk1 = keeperOn && players.length ? pickKeeper(input.keepers?.[gi]) : undefined;
    const k2 = input.keepers2?.[gi];
    const gk2 = !halves || !k2 || !gk1 || (k2 !== 'auto' && !here.has(k2)) ? gk1 : k2 === 'auto' ? pickKeeper(undefined, gk1) : k2;
    if (players.length > n) for (const id of new Set([gk1, gk2])) if (id) gkGames.set(id, gkGames.get(id)! + (gk1 === gk2 ? 1 : 0.5));
    let prev: Map<UUID, Line> | undefined;
    // Kaikki käyvät vaihdossa: pelissä vielä vaihdossa olemattomat (pelatun osan vaihdossa olleet pois).
    // Puoliajan maalissa oleva ei tarvitse lepovuoroa.
    const rested = new Set<UUID>([...(gi === 0 ? (input.rested ?? []) : []), ...[gk1, gk2].filter((x): x is UUID => !!x)]);
    // Toisen puoliajan maalivahti saa pelin kenttäaikansa ensimmäisellä puoliajalla: tavoite pelin lopun mukaan.
    const gameEnd = elapsed + lens.reduce((a, b) => a + b, 0) * Math.min(n, players.length - (gk1 ? 1 : 0)) * scale;
    const early = (id: UUID, si: number) => halves && si < cut && id === gk2 && gk2 !== gk1;
    // Rajat (27.12.2026): koko pelin (tai puoliajan) kentälliset kerralla; ilman rajoja jakso kerrallaan kuten ennen.
    const limitPlan = (from: number, avail: LineupPlayer[], gk: UUID | undefined): UUID[][] | undefined => {
      const part = lens.slice(from, halves && from < cut ? cut : lens.length);
      if (!(input.maxStint || input.maxBench) || !(lens.length > 1 || (gi === 0 && input.running && lens.length)) || avail.length <= n) return undefined;
      const f = fitFormation(input.formations?.[gi] ?? input.formation, n);
      const slots: Record<Line, number> = { def: f[0], mid: f[1], fwd: f[2] };
      const ends = part.map((_, i) => part.slice(0, i + 1).reduce((a, b) => a + b, 0) * n * scale);
      const before = elapsed;
      const key = input.limitCache && !Object.keys(lk).length ? JSON.stringify([gi, from, gk, before, part, avail.map((p) => [field.get(p.id), rested.has(p.id)])]) : undefined;
      const limited = (key && input.limitCache?.get(key)) || planWithLimits({
        ids: avail.map((p) => p.id),
        size: n,
        lens: part,
        field: (id) => field.get(id)!,
        target: (id, i) => (totalField ? (target(id) * (early(id, from) ? gameEnd : before + ends[i])) / totalField : 0),
        maxStint: input.maxStint || Infinity,
        maxBench: input.maxBench || Infinity,
        running: gi === 0 && from === 0 ? input.running : undefined,
        rested: input.restEach && lens.length > 1 ? rested : undefined,
        restLater: halves && from < cut ? (lens.length - cut) * (avail.length - n) : 0,
        lockOf: (id) => lineMask(lk[id], slots),
        slots,
      });
      if (key) input.limitCache?.set(key, limited);
      return limited;
    };
    let limited: UUID[][] | undefined;
    let partStart = 0;
    const segments = lens.map((len, si) => {
      const gk = si >= cut ? gk2 : gk1;
      const avail = players.filter((p) => p.id !== gk);
      if (si === 0 || si === cut) {
        partStart = si;
        limited = limitPlan(si, avail, gk);
      }
      const progress = totalField ? (elapsed + len * Math.min(n, avail.length) * scale) / totalField : 1;
      const deficit = (id: UUID) => target(id) * (totalField && early(id, si) ? gameEnd / totalField : progress) - field.get(id)!;
      const size = Math.min(n, avail.length);
      // Pakollinen vaihto: jos vaihdossa olemattomia on enemmän kuin myöhempiin jaksoihin mahtuu vaihtoon, eniten
      // edellä olevat (pienin vaje) ovat vaihdossa jo nyt. Vaihtopaikkoja per jakso = pelaajat − kenttäpaikat.
      const benchSlots = avail.length - size;
      const forced = new Set<UUID>();
      if (input.restEach && benchSlots > 0 && lens.length > 1) {
        const need = avail.filter((p) => !rested.has(p.id));
        const m = Math.min(benchSlots, need.length - (lens.length - si - 1) * benchSlots);
        if (m > 0)
          need
            .sort((a, b) => deficit(a.id) - deficit(b.id) || field.get(b.id)! - field.get(a.id)! || order.get(b.id)! - order.get(a.id)!)
            .slice(0, m)
            .forEach((p) => forced.add(p.id));
      }
      // Vaihtoon ensisijaisesti pelissä vielä vaihdossa olemattomat (ikään kuin jakson verran edellä), jotta pakollisia
      // vaihtoja ei kasaannu pelin loppuun eniten jäljessä oleville.
      const rule = input.restEach && benchSlots > 0 && lens.length > 1;
      const prio = (id: UUID) => deficit(id) - (rule && !rested.has(id) ? len : 0);
      const sorted = [...avail]
        .filter((p) => !forced.has(p.id))
        .sort((a, b) => prio(b.id) - prio(a.id) || field.get(a.id)! - field.get(b.id)! || order.get(a.id)! - order.get(b.id)!);
      const f = fitFormation(input.formations?.[gi] ?? input.formation, size);
      // Lukitut: linjalle kentälle enintään linjan paikkojen verran (muut vuorottelevat); linja ilman paikkoja ei rajoita.
      const slots: Record<Line, number> = { def: f[0], mid: f[1], fwd: f[2] };
      const used: number[] = [];
      const on: LineupPlayer[] = [];
      const wait: LineupPlayer[] = [];
      if (limited) for (const id of limited[si - partStart]) on.push(byId.get(id)!);
      for (const p of sorted) {
        if (on.length >= size) break;
        const mask = lineMask(lk[p.id], slots);
        if (!lockFits(used, mask, slots)) {
          wait.push(p);
          continue;
        }
        used.push(mask);
        on.push(p);
      }
      for (const p of wait) if (on.length < size) on.push(p);
      const last = prev;
      const em = input.emphasis?.[gi];
      const emLine = em ? EMPHASIS_LINE[em] : undefined;
      const lines = assignLines(on, f, (p, line) => {
        let s = fitScore(p, line, line === emLine);
        if (!(lineMask(lk[p.id], slots) & LINE_BIT[line])) s -= 100;
        if (last?.get(p.id) === line) s += 1;
        if (input.develop && !devDone.has(p.id) && developsOn(p, line)) s += 6;
        return s;
      });
      const now = new Map<UUID, Line>();
      for (const line of LINES)
        for (const id of lines[line]) {
          now.set(id, line);
          field.set(id, field.get(id)! + len);
          if (input.develop && developsOn(byId.get(id)!, line)) devDone.add(id);
        }
      prev = now;
      for (const p of avail) if (!now.has(p.id)) rested.add(p.id);
      elapsed += len * on.length * scale;
      for (const p of absent) field.set(p.id, field.get(p.id)! + (len * on.length * scale * factor(input.weights?.[p.id])) / totalW);
      return { minutes: len, ...(gk ? { gk } : {}), ...lines };
    });
    return halves ? { segments, half: input.halfAt![gi] } : { segments };
  });
}

/** Vajaa kentällinen: muodostelmasta poistetaan paikkoja hyökkäyksestä, keskikentältä ja puolustuksesta vuorotellen. */
function fitFormation(f: Formation, count: number): Formation {
  const out = [...f] as [number, number, number];
  let over = out[0] + out[1] + out[2] - count;
  const order = [2, 1, 0];
  let i = 0;
  while (over > 0 && out.some((x) => x > 0)) {
    const k = order[i % 3];
    if (out[k] > 0) {
      out[k]--;
      over--;
    }
    i++;
  }
  return out;
}

/** Suurin mahdollinen kenttäaika (min) pelissä, kun yhtäjaksoista kenttäaikaa on rajattu (27.12.2026). */
export function maxFieldMinutes(lens: number[], maxStint: number | undefined): number {
  const total = lens.reduce((a, b) => a + b, 0);
  if (!maxStint || lens.length < 2 || total <= maxStint) return total;
  // best[i] = eniten kenttäaikaa jaksosta i alkaen, kun pelaaja on juuri levännyt.
  const best = Array.from({ length: lens.length + 2 }, () => 0);
  for (let i = lens.length - 1; i >= 0; i--) {
    best[i] = best[i + 1];
    for (let j = i, sum = lens[i]; j < lens.length && sum <= maxStint; sum += lens[++j] ?? 0) best[i] = Math.max(best[i], sum + best[j + 2]);
  }
  return best[0];
}

/** Tilastot suunnitelmasta (myös käsin muokatusta). */
export function lineupStats(games: LineupGame[], players: LineupPlayer[], weights?: Partial<Record<UUID, PlayWeight>>, restEach?: boolean, maxStint?: number, away?: GameAway): LineupStats {
  const totals = new Map<UUID, PlayerTotals>(players.map((p) => [p.id, { field: 0, gk: 0, bench: 0, lines: { def: 0, mid: 0, fwd: 0 } }]));
  const byId = new Map(players.map((p) => [p.id, p]));
  let changes = 0;
  let good = 0;
  let all = 0;
  games.forEach((g, gi) => {
    let prevOn: Set<UUID> | undefined;
    for (const s of g.segments) {
      const on = new Set<UUID>();
      if (s.gk) {
        const t = totals.get(s.gk);
        if (t) t.gk += s.minutes;
        on.add(s.gk);
      }
      for (const line of LINES)
        for (const id of s[line]) {
          const t = totals.get(id);
          if (!t) continue;
          t.field += s.minutes;
          t.lines[line] += s.minutes;
          on.add(id);
          all++;
          const p = byId.get(id);
          if (p && (p.positions.length === 0 || p.positions.includes(line))) good++;
        }
      for (const [id, t] of totals) if (!on.has(id) && !isAway(away, gi, id)) t.bench++;
      if (prevOn) for (const id of on) if (!prevOn.has(id)) changes++;
      prevOn = on;
    }
  });
  const gameTotal = (id: UUID) => games.reduce((s, g, gi) => s + (isAway(away, gi, id) ? 0 : g.segments.reduce((a, x) => a + x.minutes, 0)), 0);
  // Poissa olevan osuus pelistä: sama kuin mukana olleiden keskimäärin, jotta ero vertaa osuuksia omista peleistä.
  const missed = (id: UUID) =>
    games.reduce((s, g, gi) => {
      if (!isAway(away, gi, id)) return s;
      const w = inGameOf(players, away, gi).reduce((a, p) => a + factor(weights?.[p.id]), 0);
      return s + (w ? g.segments.reduce((a, x) => a + x.minutes * LINES.reduce((b, l) => b + x[l].length, 0), 0) / w : 0);
    }, 0);
  // Ero: suurin kenttäaika – pienin. Pienimmästä jätetään pois pelaajat, jotka pelasivat kentällä kaiken
  // maalivahtivuoroilta vapaan ajan (enempää ei voinut saada).
  // Kaikki käyvät vaihdossa: kenttäpelaajan pelissä enintään pelin pituus − lyhin jakso (8.12.2026).
  // Rajattu yhtäjaksoinen kenttäaika: enintään se, minkä raja sallii (27.12.2026).
  const lostIn = (segs: LineupSegment[], whole: number) => {
    const lens = segs.map((s) => s.minutes);
    return whole < 2 ? 0 : lens.reduce((a, b) => a + b, 0) - maxFieldMinutes(lens, maxStint);
  };
  const shortest = games.map((g) => (restEach && g.segments.length > 1 ? Math.min(...g.segments.map((s) => s.minutes)) : 0));
  // Puoliajat (27.12.2026): raja lasketaan puoliajoittain, eikä maalissa ollut puoliaika vähennä kenttäaikaa toisesta.
  const restLoss = (id: UUID) =>
    games.reduce((a, g, gi) => {
      if (isAway(away, gi, id)) return a;
      const parts = gameParts(g);
      const free = parts.filter((p) => !p.some((s) => s.gk === id));
      const sum = free.reduce((b, p) => b + lostIn(p, g.segments.length), 0);
      return a + (free.length === parts.length ? Math.max(shortest[gi], sum) : sum);
    }, 0);
  const all2 = [...totals].map(([id, t]) => ({ v: t.field / factor(weights?.[id]) + missed(id), capped: t.field >= gameTotal(id) - t.gk - restLoss(id) }));
  const low = all2.filter((x) => !x.capped);
  const spread = all2.length > 1 ? Math.max(0, Math.round(Math.max(...all2.map((x) => x.v)) - Math.min(...(low.length ? low : all2).map((x) => x.v)))) : 0;
  return { totals, spread, changesPerGame: games.length ? changes / games.length : 0, fit: { good, all } };
}

/** Ehdotettavat vaihtovälit (min): vähintään 3 min ja vähintään kaksi jaksoa per peli; lisäksi "ei vaihtoja". */
export function intervalCandidates(gameMin: number): number[] {
  const out = [3, 4, 5, 6, 7, 8, 10, 12, 15, 20].filter((i) => Math.round(gameMin / i) >= 2);
  return [...out, 0];
}

export interface Suggestion<T> {
  value: T;
  reason: string;
}

/** Vaihtovälin ehdotus: pienin kenttäajan ero, tasatilanteessa vähemmän vaihtoja. */
export function suggestInterval(input: Omit<LineupInput, 'intervalMin'>): Suggestion<number> {
  // Puoliajat jaetaan erikseen: vaihtoväli sovitetaan puoliajan pituuteen.
  const longest = Math.max(0, ...input.games.map((g, gi) => (input.halfAt?.[gi] ? Math.max(input.halfAt[gi]!, g - input.halfAt[gi]!) : g)));
  const halves = !!input.halfAt?.some(Boolean);
  let best: { i: number; score: number; spread: number; changes: number } | undefined;
  // Pisimmästä alkaen: tasatilanteessa vähemmän katkoja (esim. kun kaikki mahtuvat kentälle).
  for (const i of [...intervalCandidates(longest)].reverse()) {
    const games = planLineup({ ...input, intervalMin: i });
    const st = lineupStats(games, input.players, input.weights, input.restEach, input.maxStint, input.away);
    // Jokainen vaihto per peli maksaa puoli minuuttia eroa: vähemmän katkoja, jos tasaisuus on lähes sama.
    // Yhtäjaksoisten aikojen rajan ylitys maksaa selvästi enemmän (27.12.2026); ilman vaihtoja raja ei voi toteutua.
    const over = limitIssues(games, input.players.map((p) => p.id), input.maxStint, input.maxBench, input.away).reduce((a, x) => a + (x.minutes - (x.kind === 'field' ? input.maxStint! : input.maxBench!)) * x.games.length, 0);
    const score = st.spread + 0.5 * st.changesPerGame + (over ? 100 + over : 0) + (!i && !halves && (input.maxStint || input.maxBench) ? 1000 : 0);
    if (!best || score < best.score - 1e-9) best = { i, score, spread: st.spread, changes: st.changesPerGame };
  }
  if (!best) return { value: 0, reason: 'Ei pelejä.' };
  const changes = Math.round(best.changes);
  return {
    value: best.i,
    reason: `${best.i ? `${best.i} min` : halves ? 'Vain puoliajalla' : 'Ei vaihtoja'}: kenttäajan ero enintään ${best.spread} min${best.i || (halves && changes) ? `, noin ${changes} ${changes === 1 ? 'vaihto' : 'vaihtoa'} per peli` : ''}.`,
  };
}

/** Painotuksen mukaiset muodostelmat: Puolustus = puolustajia enemmän kuin hyökkääjiä, Hyökkääminen päinvastoin. */
export function formationsForEmphasis(format: GameFormat, em: Emphasis | undefined): Formation[] {
  const all = formationsFor(format);
  if (!em) return all;
  const sub = all.filter((f) => (em === 'defend' ? f[0] > f[2] : f[2] > f[0]));
  return sub.length ? sub : all;
}

/**
 * Lukittujen menetetty kenttäaika (min) muodostelmalla: kun linjalle on lukittu enemmän pelaajia kuin sillä on
 * paikkoja, he vuorottelevat ja voivat jäädä tasaisesta osuudesta jälkeen.
 */
function lockedOverflow(input: Omit<LineupInput, 'formation'>, f: Formation): number {
  if (!input.locks?.some(Boolean)) return 0;
  const n = FIELD_COUNT[input.format];
  let loss = 0;
  input.games.forEach((gameMin, gi) => {
    const lk = input.locks?.[gi];
    if (!lk) return;
    const here = inGameOf(input.players, input.away, gi);
    const ids = new Set(here.map((p) => p.id));
    const field = here.length - (hasKeeper(input.format) && here.length > n ? 1 : 0);
    const fair = field > 0 ? Math.min(1, n / field) : 1;
    const slots: Record<Line, number> = { def: f[0], mid: f[1], fwd: f[2] };
    const masks = Object.entries(lk).filter(([id]) => ids.has(id)).map(([, v]) => lineMask(v, slots));
    const lossIn = (set: number) => {
      const k = masks.filter((m) => (m & ~set) === 0).length;
      const s = slotsIn(slots, set);
      return s > 0 && k > s ? Math.max(0, fair - s / k) * k * gameMin : 0;
    };
    // Linjat erikseen tai kaksi linjaa yhdessä (usealle paikalle lukitut): suurempi menetys ratkaisee.
    loss += Math.max(lossIn(1) + lossIn(2) + lossIn(4), ...[1, 2, 4].map((one) => lossIn(one) + lossIn(ANY_LINE & ~one)));
  });
  return loss;
}

/** Muodostelman ehdotus: eniten pelaajia sopivilla paikoilla ja vahvuuksillaan (valinnaisesti rajatuista vaihtoehdoista). */
export function suggestFormation(input: Omit<LineupInput, 'formation'>, choices?: Formation[]): Suggestion<Formation> {
  const options = choices ?? formationsFor(input.format);
  let best: { f: Formation; score: number; good: number; all: number } | undefined;
  for (const f of options) {
    const games = planLineup({ ...input, formation: f, formations: undefined });
    const byId = new Map(input.players.map((p) => [p.id, p]));
    let score = 0;
    games.forEach((g, gi) => {
      const lk = input.locks?.[gi];
      // Lukittu pelaaja muulla linjalla painaa vahvasti: muodostelmassa on oltava paikat lukituille.
      for (const s of g.segments) for (const line of LINES) for (const id of s[line]) score += (fitScore(byId.get(id)!, line) - (lk?.[id]?.some((x) => x !== 'gk') && !lk[id]!.includes(line) ? 10 : 0)) * s.minutes;
    });
    score -= lockedOverflow(input, f) * 5;
    const st = lineupStats(games, input.players, input.weights, input.restEach, input.maxStint, input.away);
    if (!best || score > best.score) best = { f, score, good: st.fit.good, all: st.fit.all };
  }
  if (!best) return { value: [1, 1, 1], reason: '' };
  return { value: best.f, reason: `${formationLabel(best.f)}: ${best.good}/${best.all} kenttäpaikkaa pelaajille sopivilla paikoilla, ja vahvuudet painottuvat omille linjoilleen.` };
}

/** Kaksi pelaajaa vaihtaa paikkaa jaksossa (kenttä, maali tai vaihto). */
export function swapInSegment(s: LineupSegment, a: UUID, b: UUID): LineupSegment {
  const swap = (id: UUID) => (id === a ? b : id === b ? a : id);
  return { minutes: s.minutes, ...(s.gk ? { gk: swap(s.gk) } : {}), def: s.def.map(swap), mid: s.mid.map(swap), fwd: s.fwd.map(swap), ...(s.fixed ? { fixed: s.fixed } : {}) };
}

/** Pelaajan rooli jaksossa: maalivahti, linja tai vaihto (undefined). */
export function roleIn(s: LineupSegment, id: UUID): FieldPosition | undefined {
  if (s.gk === id) return 'gk';
  for (const line of LINES) if (s[line].includes(id)) return line;
  return undefined;
}

/** Jakson alku- ja loppuminuutti pelin sisällä, esim. "0–5". */
export function segmentRanges(g: LineupGame): string[] {
  let t = 0;
  return g.segments.map((s) => {
    const r = `${t}–${t + s.minutes}`;
    t += s.minutes;
    return r;
  });
}

export interface LineupSettings extends Omit<LineupInput, 'intervalMin' | 'formation'> {
  /** Puuttuu = ehdotus. */
  intervalMin?: number;
  /** Puuttuu = ehdotus. */
  formation?: Formation;
  /** Pelikohtainen muodostelma käsin (1.1.163); korvaa ehdotuksen ja yhteisen valinnan kyseisessä pelissä. */
  gameFormations?: (Formation | undefined)[];
  /** Pelit kahdessa puoliajassa (27.12.2026). */
  halves?: boolean;
}

/** Tallennetut pelikohtaiset muodostelmat (1.1.163); pelimuotoon sopimattomat ohitetaan. */
export const parseGameFormations = (v: (string | null)[] | undefined, format: GameFormat): (Formation | undefined)[] | undefined =>
  v?.some(Boolean) ? v.map((s) => parseFormation(s ?? undefined, format)) : undefined;

export interface LineupResult {
  games: LineupGame[];
  intervalMin: number;
  formation: Formation;
  /** Pelikohtaiset muodostelmat (painotus voi muuttaa ehdotusta). */
  formations: Formation[];
  /** Ehdotuksen perustelu, kun vaihtoväli on sovelluksen ehdotus. */
  intervalReason?: string;
  formationReason?: string;
}

/** Koko laskenta: ehdotukset puuttuville valinnoille (vaihtoväli ensin oletusmuodostelmalla), sitten kokoonpanot. */
export function computeLineup(s: LineupSettings): LineupResult {
  const f0 = s.formation ?? formationsFor(s.format)[0];
  // Ehdotukset arvioidaan ilman kauden lähtöminuutteja (tasaus kasvattaa päivän eroja tarkoituksella).
  const fresh = { ...s, halfAt: s.halfAt ?? (s.halves ? s.games.map(halfOf) : undefined), prior: undefined, priorGk: undefined };
  const interval = s.intervalMin !== undefined ? { value: s.intervalMin, reason: undefined } : suggestInterval({ ...fresh, formation: f0 });
  const base = { ...fresh, intervalMin: interval.value, ...(s.maxStint || s.maxBench ? { limitCache: new Map<string, UUID[][]>() } : {}) };
  let formation: { value: Formation; reason: string | undefined };
  let formations: Formation[];
  if (s.formation) {
    formation = { value: s.formation, reason: undefined };
    formations = s.games.map(() => s.formation!);
  } else {
    // Tasapainoisille peleille paras kaikista, painotetuille paras painotuksen mukaisista.
    const ems = s.games.map((_, gi) => s.emphasis?.[gi]);
    const balanced = suggestFormation(base);
    const byEm = new Map<Emphasis, Suggestion<Formation>>();
    for (const em of ems) if (em && !byEm.has(em)) byEm.set(em, suggestFormation(base, formationsForEmphasis(s.format, em)));
    formations = ems.map((em) => (em ? byEm.get(em)!.value : balanced.value));
    const parts: string[] = [];
    if (ems.some((em) => !em)) parts.push(balanced.reason);
    for (const [em, sg] of byEm) parts.push(`${EMPHASIS_LABEL[em]}-painotteisissa peleissä ${formationLabel(sg.value)}${em === 'defend' ? ' (puolustajia enemmän kuin hyökkääjiä)' : ' (hyökkääjiä enemmän kuin puolustajia)'}.`);
    formation = { value: formations[0] ?? balanced.value, reason: parts.join(' ') };
  }
  if (s.gameFormations?.some(Boolean)) formations = formations.map((f, gi) => s.gameFormations?.[gi] ?? f);
  return {
    games: planLineup({ ...base, prior: s.prior, priorGk: s.priorGk, formation: formation.value, formations }),
    intervalMin: interval.value,
    formation: formation.value,
    formations,
    intervalReason: interval.reason,
    formationReason: formation.reason,
  };
}
