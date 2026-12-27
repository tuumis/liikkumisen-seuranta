// Toteuma (1.1.153, jatkosuunnitelman vaihe 4b): pelikello kirjaa, milloin vaihto oikeasti tehtiin (Vaihto tehty).
// Jakson todellinen kesto = seuraavan jakson toteutunut alku − oma alku; kirjaamaton alku = suunniteltu.
// Pelatuista peleistä lasketaan todelliset kenttäminuutit, ero suunnitelmaan ja seuraavan pelin tasaus.

import { isAway, LINES, type GameAway, type LineupGame } from './lineup';
import type { ISODate, UUID } from './types';

/** Toteutuneet jaksojen alut: avain "peli:jakso" → pelin sekunti. */
export type ActualStarts = Record<string, number>;

export const actualKey = (game: number, seg: number) => `${game}:${seg}`;

/** Kirjaa kuittauksen: jaksot (kuitattu+1)…toSeg alkoivat hetkellä `sec` (ohitetut jaksot jäävät nollan mittaisiksi). */
export function recordAck(actual: ActualStarts | undefined, game: number, fromAcked: number, toSeg: number, sec: number): ActualStarts {
  const out = { ...(actual ?? {}) };
  for (let k = fromAcked + 1; k <= toSeg; k++) out[actualKey(game, k)] = Math.round(sec);
  return out;
}

/** Jaksojen todelliset kestot sekunteina. */
export function actualDurations(g: LineupGame, game: number, actual: ActualStarts | undefined): number[] {
  const planned: number[] = [];
  let t = 0;
  for (const s of g.segments) {
    planned.push(t);
    t += s.minutes * 60;
  }
  const total = t;
  const starts = planned.map((p, k) => (k === 0 ? 0 : Math.min(total, Math.max(0, actual?.[actualKey(game, k)] ?? p))));
  // Alut eivät voi mennä taaksepäin (myöhäinen kuittaus siirtää myös seuraavaa, jos se ehti jo alkaa).
  for (let k = 1; k < starts.length; k++) starts[k] = Math.max(starts[k], starts[k - 1]);
  return starts.map((st, k) => (k + 1 < starts.length ? starts[k + 1] : total) - st);
}

export interface MinuteRow {
  planned: number;
  actual: number;
}

/** Kenttäminuutit (ilman maalivahtiaikaa) suunnitelman ja toteuman mukaan peleistä `games`. */
export function fieldMinutes(plan: LineupGame[], actual: ActualStarts | undefined, games: number[]): Map<UUID, MinuteRow> {
  const out = new Map<UUID, MinuteRow>();
  const add = (id: UUID, planned: number, act: number) => {
    const r = out.get(id) ?? { planned: 0, actual: 0 };
    r.planned += planned;
    r.actual += act;
    out.set(id, r);
  };
  for (const gi of games) {
    const g = plan[gi];
    if (!g) continue;
    const dur = actualDurations(g, gi, actual);
    g.segments.forEach((s, k) => {
      for (const l of LINES) for (const id of s[l]) add(id, s.minutes, dur[k] / 60);
    });
  }
  for (const r of out.values()) r.actual = Math.round(r.actual * 10) / 10;
  return out;
}

/**
 * Pelaajan peliaika yhdessä pelissä pikakirjauksen ehdotukseksi (8.12.2026): kenttä- ja maalivahtiaika yhteensä
 * täysinä minuutteina. Pelikellon kuittaukset (toteuma) korvaavat suunnitelman jaksojen kestot. `undefined`, kun
 * pelaaja ei ollut pelin suunnitelmassa mukana kentällä eikä vaihdossa.
 */
export function gamePlayedMinutes(plan: LineupGame[], actual: ActualStarts | undefined, game: number, id: UUID, present: UUID[], away?: GameAway): { min: number; fromClock: boolean } | undefined {
  const g = plan[game];
  if (!g || !present.includes(id) || isAway(away, game, id)) return undefined;
  const dur = actualDurations(g, game, actual);
  let sec = 0;
  g.segments.forEach((s, k) => {
    if (s.gk === id || LINES.some((l) => s[l].includes(id))) sec += dur[k];
  });
  const fromClock = g.segments.some((_, k) => k > 0 && actual?.[actualKey(game, k)] !== undefined);
  return { min: Math.round(sec / 60), fromClock };
}

/** Toteuman ero suunnitelmaan pelaajittain (min, +/-); vain vähintään puolen minuutin erot. */
export function minuteAdjust(rows: Map<UUID, MinuteRow>): Record<UUID, number> {
  const out: Record<UUID, number> = {};
  for (const [id, r] of rows) {
    const d = Math.round(r.actual - r.planned);
    if (d !== 0) out[id] = d;
  }
  return out;
}

// ---------- pelipäivän edistyminen (1.1.153, auditoinnin H1) ----------

export interface DayProgress {
  date: ISODate;
  game: number;
  sec: number;
}

type WithProgress = { progress?: DayProgress; actual?: ActualStarts };

/**
 * Edistyminen kulkee vain eteenpäin. Uuden päivän ensimmäinen kirjaus korvaa vanhan (esim. edellisen päivän kokeilu)
 * ja tyhjentää sen toteuman.
 */
export function advanceProgress<L extends WithProgress>(l: L, date: ISODate, game: number, sec: number): L {
  const p = l.progress;
  const next = { date, game, sec: Math.max(0, Math.round(sec)) };
  if (!p || p.date !== date) return { ...l, progress: next, actual: undefined };
  if (game > p.game || (game === p.game && next.sec > p.sec)) return { ...l, progress: next };
  return l;
}

/** Kello alkuun pelissä `game`: jos se on pisimmälle edennyt peli, edistyminen palaa edellisen pelin loppuun ja pelin toteuma poistuu. */
export function rewindProgress<L extends WithProgress>(l: L, date: ISODate, game: number, prevGameSeconds: number): L {
  const p = l.progress;
  if (!p || p.date !== date || p.game !== game) return l;
  const actual = Object.fromEntries(Object.entries(l.actual ?? {}).filter(([k]) => !k.startsWith(`${game}:`)));
  return { ...l, progress: game > 0 ? { date, game: game - 1, sec: prevGameSeconds } : undefined, actual: Object.keys(actual).length ? actual : undefined };
}

/**
 * Pelipäivän kohta suunnitelmassa: undefined, kun päivä ei ole alkanut (ei tämän päivän edistymistä). Kello voi viedä
 * kohtaa eteenpäin (käynnissä tai Seuraava-painikkeella uuteen peliin), ei taaksepäin.
 */
export function dayPoint(plan: LineupGame[], progress: DayProgress | undefined, clock: { game: number; t: number } | undefined, today: ISODate): { game: number; sec: number } | undefined {
  if (!progress || progress.date !== today || !plan.length) return undefined;
  let game = progress.game;
  let sec = progress.sec;
  if (clock && clock.game > game) {
    game = clock.game;
    sec = clock.t;
  } else if (clock && clock.game === game) sec = Math.max(sec, clock.t);
  const g = Math.min(game, plan.length - 1);
  const len = plan[g].segments.reduce((a, s) => a + s.minutes, 0) * 60;
  if (sec >= len) return g + 1 < plan.length ? { game: g + 1, sec: 0 } : { game: g, sec: len };
  return { game: g, sec };
}

/**
 * Toteuman tasaus uuden pelin alussa (auditoinnin H2): tarvitaan vain, kun tänään on pelattu, peliä `game` ei ole vielä
 * aloitettu ja pelatuissa peleissä on eroja suunnitelmaan. Palauttaa erojen tunnisteen; sama tunniste = jo tasattu.
 */
export function rebalanceSignature(plan: LineupGame[], actual: ActualStarts | undefined, progress: DayProgress | undefined, game: number, today: ISODate): string | undefined {
  if (game <= 0 || !progress || progress.date !== today || progress.game >= game) return undefined;
  const adj = minuteAdjust(fieldMinutes(plan, actual, Array.from({ length: game }, (_, i) => i)));
  return Object.keys(adj).length ? JSON.stringify(adj) : undefined;
}

/** Pelipäivä alusta (1.1.162): edistyminen ja toteuma pois; kesken päivän lähteneet jäävät poissaoleviksi. */
export function restartedDay<L extends { present: UUID[]; left?: UUID[]; progress?: unknown; actual?: unknown }>(l: L): L {
  const left = new Set(l.left ?? []);
  return { ...l, present: l.present.filter((id) => !left.has(id)), left: undefined, progress: undefined, actual: undefined };
}
