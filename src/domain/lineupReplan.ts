// Muutokset kesken peli- tai turnauspäivän (1.1.153, jatkosuunnitelman vaihe 4a). Pelattu osa pysyy sellaisenaan;
// käynnissä oleva jakso katkaistaan nykyhetkeen (täysinä minuutteina), ja loppupäivä lasketaan uudelleen
// jäljellä olevilla pelaajilla niin, että jo pelatut minuutit otetaan tasauksessa huomioon. Nopea vaihto
// vaihtaa kaksi pelaajaa vain käynnissä olevan jakson loppuosaan.

import type { ClockState } from './gameClock';
import { factor, gameSegmentLengths, halfSegment, inGameOf, isAway, LINES, planLineup, runningTimes, swapInSegment, type Emphasis, type Formation, type GameAway, type LineupGame, type LineupPlayer, type LineupSegment, type PlayWeight, type PositionLocks } from './lineup';
import type { GameFormat, UUID } from './types';

export interface PlanPoint {
  game: number;
  /** Pelin sekunnit. */
  sec: number;
}

export interface SplitResult {
  games: LineupGame[];
  /** Ensimmäinen tuleva jakso pelissä `at.game` (katkaistussa: loppuosa). */
  from: number;
  /** Jakso katkaistiin kahtia. */
  split: boolean;
  /** Kenttäpelaaja, joka siirrettiin maaliin, kun maalivahdille ei ollut vaihtopelaajaa (auditoinnin L2). */
  gkFrom?: UUID;
}

/** Katkaisee käynnissä olevan jakson kohdasta `sec` (pyöristys täysiin minuutteihin). */
export function splitAt(plan: LineupGame[], at: PlanPoint): SplitResult {
  const g = plan[at.game];
  if (!g) return { games: plan, from: 0, split: false };
  const m = Math.max(0, Math.round(at.sec / 60));
  let start = 0;
  for (let k = 0; k < g.segments.length; k++) {
    const s = g.segments[k];
    const end = start + s.minutes;
    if (m < end) {
      if (m <= start) return { games: plan, from: k, split: false };
      const played: LineupSegment = { ...s, minutes: m - start };
      const rest: LineupSegment = { ...s, minutes: end - m };
      const segs = [...g.segments.slice(0, k), played, rest, ...g.segments.slice(k + 1)];
      return { games: plan.map((x, i) => (i === at.game ? { ...x, segments: segs } : x)), from: k + 1, split: true };
    }
    start = end;
  }
  return { games: plan, from: g.segments.length, split: false };
}

export interface ReplanInput {
  plan: LineupGame[];
  at: PlanPoint;
  /** Loppupäivän pelaajat (mukana, ei poistuneita). */
  players: LineupPlayer[];
  format: GameFormat;
  weights?: Partial<Record<UUID, PlayWeight>>;
  /** Vaihtoväli myöhemmille peleille, joiden jaksoja ei vielä ole (normaalisti jaksot säilyvät). */
  intervalMin: number;
  /**
   * Uusi vaihtoväli (1.1.153, auditoinnin M2): tulevat pelit ja käynnissä olevan pelin jäljellä oleva aika jaetaan
   * tämän välein; puuttuu = jaksojen pituudet säilyvät.
   */
  relength?: number;
  /** Pelikohtaiset muodostelmat (koko päivälle). */
  formations: Formation[];
  /** Käsin valitut maalivahdit (koko päivälle). */
  keepers?: (UUID | null | undefined)[];
  /** Toisen puoliajan maalivahdit (koko päivälle, 27.12.2026): pelaaja, 'auto' tai puuttuva = sama. */
  keepers2?: (UUID | 'auto' | null | undefined)[];
  emphasis?: (Emphasis | null | undefined)[];
  /** Lukitut pelipaikat pelikohtaisesti (koko päivälle, 1.1.173). */
  locks?: (PositionLocks | undefined)[];
  /** Kaikki käyvät vaihdossa (8.12.2026). */
  restEach?: boolean;
  /** Enintään yhtäjaksoisesti kentällä / vaihdossa (min, 27.12.2026). */
  maxStint?: number;
  maxBench?: number;
  /** Poissa yksittäisistä peleistä (koko päivälle, 27.12.2026). */
  away?: GameAway;
  /** Toteuman ero suunnitelmaan pelatuista peleistä (min); lisätään pelattuihin minuutteihin tasauksessa. */
  priorAdjust?: Partial<Record<UUID, number>>;
  /** Maalivahtivuorojen lisä (kauden kierto, 1.1.153). */
  priorGkAdjust?: Partial<Record<UUID, number>>;
}

/**
 * Pelatut kenttäminuutit ja maalivahtivuorot ennen kohtaa `from` pelissä `game`. Pelistä poissa olleelle (`away`)
 * lasketaan mukana olleiden osuus, jottei hän ole palatessaan muita jäljessä.
 */
function playedBefore(games: LineupGame[], game: number, from: number, input: Pick<ReplanInput, 'players' | 'weights' | 'away'>) {
  const prior: Record<UUID, number> = {};
  const priorGk: Record<UUID, number> = {};
  games.forEach((g, gi) => {
    if (gi > game) return;
    const segs = gi < game ? g.segments : g.segments.slice(0, from);
    const keepers = new Set<UUID>();
    for (const s of segs) {
      if (s.gk) keepers.add(s.gk);
      for (const l of LINES) for (const id of s[l]) prior[id] = (prior[id] ?? 0) + s.minutes;
    }
    if (input.away?.[gi]?.length) {
      const total = segs.reduce((a, s) => a + s.minutes * LINES.reduce((b, l) => b + s[l].length, 0), 0);
      const here = new Set([...inGameOf(input.players, input.away, gi).map((p) => p.id), ...segs.flatMap((s) => [s.gk, ...s.def, ...s.mid, ...s.fwd].filter((x): x is UUID => !!x))]);
      const w = [...here].reduce((a, id) => a + factor(input.weights?.[id]), 0);
      if (w) for (const p of input.players) if (isAway(input.away, gi, p.id)) prior[p.id] = (prior[p.id] ?? 0) + (total * factor(input.weights?.[p.id])) / w;
    }
    if (gi < game) for (const id of keepers) priorGk[id] = (priorGk[id] ?? 0) + (g.half ? 1 / keepers.size : 1);
  });
  return { prior, priorGk };
}

/**
 * Käynnissä olevan jakson loppuosa: sama kentällinen, vain poistuneet korvataan samalle paikalle vaihtopelaajalla,
 * jolla on vähiten kenttäaikaa (maalivahdiksi mieluiten maalivahdiksi merkitty). Ei korvaajaa → kenttäpaikka jää
 * tyhjäksi (pelataan vajaalla), mutta maali ei: maaliin siirretään kenttäpelaaja, mieluiten maalivahdiksi merkitty,
 * muuten eniten kenttäaikaa saanut (auditoinnin L2).
 */
function repairSegment(s: LineupSegment, players: LineupPlayer[], prior: Record<UUID, number>): { seg: LineupSegment; gkFrom?: UUID } {
  const ids = new Set(players.map((p) => p.id));
  const used = new Set([s.gk, ...s.def, ...s.mid, ...s.fwd].filter((x): x is UUID => !!x && ids.has(x)));
  const bench = players.filter((p) => !used.has(p.id)).sort((a, b) => (prior[a.id] ?? 0) - (prior[b.id] ?? 0));
  const take = (gk: boolean): UUID | undefined => {
    const i = gk ? Math.max(0, bench.findIndex((p) => p.positions.includes('gk'))) : 0;
    return bench.splice(i, 1)[0]?.id;
  };
  const fix = (id: UUID | undefined, gk = false) => (id && ids.has(id) ? id : take(gk));
  const out: LineupSegment = { minutes: s.minutes, def: [], mid: [], fwd: [], ...(s.fixed ? { fixed: s.fixed } : {}) };
  if (s.gk) {
    const gk = fix(s.gk, true);
    if (gk) out.gk = gk;
  }
  for (const l of LINES) out[l] = s[l].map((id) => fix(id)).filter((x): x is UUID => !!x);
  if (s.gk && !out.gk) {
    const byId = new Map(players.map((p) => [p.id, p]));
    const field = LINES.flatMap((l) => out[l].map((id) => ({ id, l })));
    const pick = [...field].sort(
      (a, b) =>
        Number(!!byId.get(b.id)?.positions.includes('gk')) - Number(!!byId.get(a.id)?.positions.includes('gk')) ||
        (prior[b.id] ?? 0) - (prior[a.id] ?? 0),
    )[0];
    if (pick) {
      out[pick.l] = out[pick.l].filter((id) => id !== pick.id);
      out.gk = pick.id;
      return { seg: out, gkFrom: pick.id };
    }
  }
  return { seg: out };
}

/** Laskee loppupäivän uudelleen kohdasta `at`; pelattu osa ei muutu. Käynnissä olevaan jaksoon vain korvaukset. */
export function replanRest(input: ReplanInput): SplitResult {
  const r0 = splitAt(input.plan, input.at);
  const { from, split } = r0;
  let games = r0.games;
  const gi0 = input.at.game;
  const ids = new Set(input.players.map((p) => p.id));
  if (!games[gi0]) return r0;
  // Katkaistun jakson loppuosa korjataan, ja uudelleenlaskenta alkaa seuraavasta vaihdosta.
  let fixedFrom = from;
  let gkFrom: UUID | undefined;
  if (split && games[gi0].segments[from]) {
    const before = playedBefore(games, gi0, from, input).prior;
    const fixed = repairSegment(games[gi0].segments[from], inGameOf(input.players, input.away, gi0), before);
    const seg = fixed.seg;
    gkFrom = fixed.gkFrom;
    games = games.map((g, gi) => (gi === gi0 ? { ...g, segments: g.segments.map((s, si) => (si === from ? seg : s)) } : g));
    fixedFrom = from + 1;
  }
  const { prior, priorGk } = playedBefore(games, gi0, fixedFrom, input);
  for (const [id, d] of Object.entries(input.priorAdjust ?? {})) if (d) prior[id] = Math.max(0, (prior[id] ?? 0) + d);
  for (const [id, d] of Object.entries(input.priorGkAdjust ?? {})) if (d) priorGk[id] = (priorGk[id] ?? 0) + d;
  const cur = games[gi0];
  // Käynnissä olevan pelin maalivahti pysyy, jos hän on yhä mukana.
  const curGk = cur.segments[Math.max(0, fixedFrom - 1)]?.gk ?? cur.segments[0]?.gk;
  // Puoliaika (27.12.2026): jos toinen puoliaika on vasta alkamassa, maalissa on sille valittu maalivahti.
  const half0 = halfSegment(cur);
  const atHalf = half0 !== undefined && fixedFrom === half0;
  const playedMin = cur.segments.slice(0, fixedFrom).reduce((a, s) => a + s.minutes, 0);
  const halfAt = games.slice(gi0).map((g, i) => (i > 0 ? g.half : half0 !== undefined && fixedFrom < half0 ? g.half! - playedMin : undefined));
  const restGames = games.slice(gi0);
  const segLens = restGames.map((g, i) => {
    const lens = (i === 0 ? g.segments.slice(fixedFrom) : g.segments).map((s) => s.minutes);
    if (input.relength === undefined) return lens;
    const total = lens.reduce((a, b) => a + b, 0);
    return total > 0 ? gameSegmentLengths(total, halfAt[i], input.relength) : lens;
  });
  const valid = (id: UUID | null | undefined) => (id && ids.has(id) ? id : undefined);
  const second = input.keepers2?.[gi0];
  const firstKeeper = !atHalf ? valid(curGk) : second === 'auto' ? (valid(cur.segments[fixedFrom]?.gk) ?? valid(curGk)) : (valid(second) ?? valid(curGk));
  const planned = planLineup({
    players: input.players,
    weights: input.weights,
    games: segLens.map((l) => l.reduce((a, b) => a + b, 0)),
    segments: segLens,
    format: input.format,
    intervalMin: input.intervalMin,
    formation: input.formations[gi0] ?? input.formations[0],
    formations: input.formations.slice(gi0),
    keepers: restGames.map((_, i) => (i === 0 && fixedFrom > 0 ? firstKeeper : valid(input.keepers?.[gi0 + i]))),
    halfAt,
    keepers2: restGames.map((_, i) => (input.keepers2?.[gi0 + i] === 'auto' ? 'auto' : valid(input.keepers2?.[gi0 + i]))),
    emphasis: input.emphasis?.slice(gi0).map((e) => e ?? undefined),
    locks: input.locks?.slice(gi0),
    away: input.away?.slice(gi0),
    develop: false,
    restEach: input.restEach,
    // Käynnissä olevan pelin pelatussa osassa vaihdossa olleet ovat jo levänneet.
    rested: input.players
      .filter((p) => cur.segments.slice(0, fixedFrom).some((s) => s.gk !== p.id && !LINES.some((l) => s[l].includes(p.id))))
      .map((p) => p.id),
    maxStint: input.maxStint,
    maxBench: input.maxBench,
    // Käynnissä olevan pelin pelattu osa jatkuu: kesken olevat kenttä- ja vaihtoajat lasketaan rajoihin.
    // Puoliaikatauko katkaisee ne.
    running: runningTimes(cur.segments.slice(half0 !== undefined && fixedFrom >= half0 ? half0 : 0, fixedFrom), input.players.map((p) => p.id)),
    prior,
    priorGk,
  });
  const out = games.map((g, gi) => {
    if (gi < gi0) return g;
    const fresh = planned[gi - gi0]?.segments ?? [];
    return { ...g, segments: gi === gi0 ? [...g.segments.slice(0, fixedFrom), ...fresh] : fresh };
  });
  return gkFrom ? { games: out, from, split, gkFrom } : { games: out, from, split };
}

/** Nopea vaihto: kaksi pelaajaa vaihtaa paikkaa nykyhetkestä käynnissä olevan jakson loppuun. */
export function swapNow(plan: LineupGame[], at: PlanPoint, a: UUID, b: UUID): SplitResult {
  const r = splitAt(plan, at);
  const g = r.games[at.game];
  if (!g || r.from >= g.segments.length) return r;
  const segs = g.segments.map((s, i) => (i === r.from ? swapInSegment(s, a, b) : s));
  return { ...r, games: r.games.map((x, i) => (i === at.game ? { ...x, segments: segs } : x)) };
}

/** Kellon kuittaus muutoksen jälkeen: nopea vaihto on jo tehty kentällä; loppupäivän muutos kuitataan erikseen. */
export function ackAfter(clock: ClockState, r: SplitResult, done: boolean): ClockState {
  if (done) return { ...clock, acked: Math.max(clock.acked + (r.split ? 1 : 0), r.from) };
  if (r.split) return clock;
  return r.from > 0 && clock.acked >= r.from ? { ...clock, acked: r.from - 1 } : clock;
}

/** Muodostelma jakson kentällisestä. */
export const formationOfSegment = (s: LineupSegment | undefined): Formation | undefined => (s ? [s.def.length, s.mid.length, s.fwd.length] : undefined);
