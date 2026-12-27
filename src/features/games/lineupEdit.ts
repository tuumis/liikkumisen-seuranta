// Peluutuksen muutokset kesken päivän (1.1.153): yhteinen tallennus peluutukselle ja pelikellolle.

import { repo } from '../../db/repositories';
import { gameTime, lineupKeyPlan, loadClock, staleLineupKeys } from '../../domain/gameClock';
import { addDays } from '../../domain/dates';
import { DEMO } from '../../demo/demoMode';
import { computeLineup, FIELD_COUNT, parseFormation, parseGameFormations, resolveLocks } from '../../domain/lineup';
import { carrySides } from '../../domain/lineupSides';
import { replanRest, swapNow, type PlanPoint, type SplitResult } from '../../domain/lineupReplan';
export { ackAfter } from '../../domain/lineupReplan';
import { advanceProgress, dayPoint, fieldMinutes, minuteAdjust, rebalanceSignature, recordAck, restartedDay, rewindProgress } from '../../domain/lineupActual';
import { dayShare, playRows, seasonPrior, seasonPriorGk, type PlayRow, type SeasonRow } from '../../domain/lineupSeason';
import { today } from '../../ui/today';
import type { GameFormat, ISODate, Lineup, Player, UUID } from '../../domain/types';

/** Pelipäivän kohta nyt (tallennettu edistyminen + pelikello); undefined, kun päivä ei ole alkanut. */
export function dayPointNow(lineup: Lineup | undefined, planId: UUID, now = Date.now()): PlanPoint | undefined {
  if (!lineup?.games.length) return undefined;
  const c = loadClock(planId);
  return dayPoint(lineup.games, lineup.progress, c && lineup.games[c.game] ? { game: c.game, t: gameTime(lineup.games[c.game], c, now) } : undefined, today());
}

type Patch = Partial<Pick<Lineup, 'present' | 'left' | 'gameAway' | 'weights' | 'intervalMin' | 'formation' | 'gameFormations' | 'keepers' | 'keepers2' | 'emphasis' | 'locks' | 'gameLocks' | 'develop' | 'season' | 'restEach' | 'maxStint' | 'maxBench'>>;

/** Kauden aiemmat peluutukset pelaajittain (1.1.153, vaihe 4c); peliaika mukana (1.1.166, B1). */
export async function loadSeasonRows(planId: UUID, teamId: UUID): Promise<Map<UUID, PlayRow>> {
  const rows = await repo.listSeasonLineups(planId, teamId, today());
  return playRows(rows.map((r) => ({ games: r.lineup.games, actual: r.lineup.actual, present: r.lineup.present, left: r.lineup.left, away: r.lineup.gameAway, playedTo: r.lineup.progress?.game })));
}

/** Kauden tasauksen lähtöminuutit ja maalivahtivuorot päivän pelaajille. */
export const seasonPriorOf = (rows: Map<UUID, SeasonRow>, ids: UUID[], gameMinutes: number[], format: GameFormat) => ({
  prior: seasonPrior(rows, ids, dayShare(gameMinutes, FIELD_COUNT[format], ids.length)),
  priorGk: seasonPriorGk(rows, ids),
});

/**
 * Laskee loppupäivän uudelleen kohdasta `at` ja tallentaa. Lasketaan tuoreimmasta tallennetusta peluutuksesta
 * (auditoinnin M1); `lineup` antaa vain tunnisteet. Vaihtovälin muutos jakaa jäljellä olevan ajan uusiin jaksoihin (M2).
 */
export async function saveReplan(lineup: Lineup, players: Player[], format: GameFormat, at: PlanPoint, patch: Patch): Promise<SplitResult> {
  // Kauden rivit luetaan ennen transaktiota (muut tapahtumat eivät muutu tässä).
  const rows = (patch.season ?? lineup.season) ? await loadSeasonRows(lineup.plannedSessionId, lineup.teamId) : undefined;
  let result: SplitResult | undefined;
  await repo.updateLineup(lineup.plannedSessionId, (cur) => {
    const base = cur ?? lineup;
    const next: Lineup = { ...base, ...patch };
    const left = new Set(next.left ?? []);
    const available = players.filter((p) => next.present.includes(p.id) && !left.has(p.id));
    // Suoja: tyhjällä pelaajalistalla (esim. ei vielä latautunut) ei lasketa, ettei suunnitelma tyhjene.
    if (!available.length) throw new Error('Mukana ei ole pelaajia');
    const gameMin = base.games.map((g) => g.segments.reduce((a, s) => a + s.minutes, 0));
    const locks = resolveLocks(next.locks, next.gameLocks, gameMin.length);
    const settings = computeLineup({
      players: available,
      away: next.gameAway,
      weights: next.weights,
      games: gameMin,
      format,
      intervalMin: next.intervalMin,
      formation: parseFormation(next.formation, format),
      gameFormations: parseGameFormations(next.gameFormations, format),
      keepers: next.keepers?.map((k) => k ?? undefined),
      halfAt: base.games.map((g) => g.half),
      keepers2: next.keepers2?.map((k) => k ?? undefined),
      emphasis: next.emphasis?.map((e) => e ?? undefined),
      locks,
      develop: next.develop,
      restEach: next.restEach,
      maxStint: next.maxStint,
      maxBench: next.maxBench,
    });
    // Pelattujen pelien toteuma (pelikellon kuittaukset) tasaa loppupäivää.
    const done = Array.from({ length: at.game }, (_, i) => i);
    const priorAdjust = minuteAdjust(fieldMinutes(base.games, base.actual, done));
    // Kauden tasapuolisuus pysyy voimassa myös loppupäivän uudelleenlaskennassa.
    let priorGkAdjust: Record<UUID, number> | undefined;
    if (next.season && rows) {
      const sp = seasonPriorOf(rows, available.map((p) => p.id), gameMin, format);
      for (const [id, v] of Object.entries(sp.prior)) priorAdjust[id] = (priorAdjust[id] ?? 0) + v;
      priorGkAdjust = sp.priorGk;
    }
    const r = replanRest({
      plan: base.games,
      at,
      priorAdjust,
      priorGkAdjust,
      players: available,
      away: next.gameAway,
      format,
      weights: next.weights,
      intervalMin: settings.intervalMin,
      relength: 'intervalMin' in patch && patch.intervalMin !== base.intervalMin ? settings.intervalMin : undefined,
      formations: settings.formations,
      keepers: next.keepers,
      keepers2: next.keepers2,
      emphasis: next.emphasis,
      locks,
      restEach: next.restEach,
      maxStint: next.maxStint,
      maxBench: next.maxBench,
    });
    result = r;
    // Käsin asetetut laidat säilyvät, kun linjalla on samat pelaajat.
    return { ...advanceProgress(next, today(), at.game, at.sec), games: carrySides(base.games, r.games).games, edited: true };
  });
  return result!;
}

/**
 * Paikalla? (1.1.159, Pelipäivä-kortti): ennen päivän ensimmäistä peliä mukana olevat muuttuvat, ja koko päivä lasketaan
 * uudelleen tallennetuilla valinnoilla samoin kuin peluutuksessa (käsin tehdyt vaihdot korvautuvat; Kumoa palauttaa).
 * `players` samassa järjestyksessä kuin peluutusnäkymässä (sortPlayers), jotta tulos on sama.
 */
export async function savePresent(lineup: Lineup, players: Player[], format: GameFormat, present: UUID[]): Promise<void> {
  const rows = lineup.season ? await loadSeasonRows(lineup.plannedSessionId, lineup.teamId) : undefined;
  await repo.updateLineup(lineup.plannedSessionId, (cur) => {
    const base = cur ?? lineup;
    const ps = players.filter((p) => present.includes(p.id));
    if (!ps.length) throw new Error('Mukana ei ole pelaajia');
    const lengths = base.gameLengths.length ? base.gameLengths : base.games.map((g) => g.segments.reduce((a, s) => a + s.minutes, 0));
    const formation = parseFormation(base.formation, format);
    const r = computeLineup({
      players: ps,
      away: base.gameAway,
      weights: base.weights,
      games: lengths,
      format,
      intervalMin: base.intervalMin,
      formation,
      gameFormations: parseGameFormations(base.gameFormations, format),
      keepers: base.keepers?.map((k) => k ?? undefined),
      halves: base.periods === 2,
      keepers2: base.keepers2?.map((k) => k ?? undefined),
      emphasis: base.emphasis?.map((e) => e ?? undefined),
      locks: resolveLocks(base.locks, base.gameLocks, lengths.length),
      develop: base.develop,
      restEach: base.restEach,
      maxStint: base.maxStint,
      maxBench: base.maxBench,
      ...(base.season && rows ? seasonPriorOf(rows, ps.map((p) => p.id), lengths, format) : {}),
    });
    return {
      ...base,
      present: ps.map((p) => p.id),
      // Pelipäivä-kortista pois merkityt jäävät riville yliviivattuina (8.12.2026); takaisin otettu poistuu listasta.
      away: [...(base.away ?? []), ...base.present.filter((id) => !present.includes(id))],
      left: undefined,
      formation: formation ? base.formation : undefined,
      gameLengths: lengths,
      games: carrySides(base.games, r.games).games,
      edited: false,
      actual: undefined,
      progress: undefined,
    };
  });
}

/** Nopea vaihto pelikellosta: vain käynnissä olevan jakson loppuosa. */
export async function saveSwapNow(lineup: Lineup, at: PlanPoint, a: UUID, b: UUID): Promise<SplitResult> {
  let result: SplitResult | undefined;
  await repo.updateLineup(lineup.plannedSessionId, (cur) => {
    const base = cur ?? lineup;
    const r = swapNow(base.games, at, a, b);
    result = r;
    return { ...advanceProgress(base, today(), at.game, at.sec), games: r.games, edited: true };
  });
  return result!;
}

/** Vaihto tehty: kirjaa toteutuneen alun (toteuma) ja edistymisen. */
export async function saveAck(planId: UUID, game: number, fromAcked: number, toSeg: number, sec: number): Promise<void> {
  await repo.updateLineup(planId, (cur) => {
    if (!cur) throw new Error('Peluutusta ei löydy');
    const a = advanceProgress(cur, today(), game, sec);
    return { ...a, actual: recordAck(a.actual, game, fromAcked, toSeg, sec) };
  });
}

/** Pelikellon käynnistys, tauko tai pelin loppu: päivän edistyminen eteenpäin (H1). Ei kirjoita, jos mikään ei muutu. */
export async function saveProgress(lineup: Lineup, game: number, sec: number): Promise<void> {
  if (advanceProgress(lineup, today(), game, sec) === lineup) return;
  await repo.updateLineup(lineup.plannedSessionId, (cur) => advanceProgress(cur ?? lineup, today(), game, sec));
}

/** Kello alkuun: jos peli oli pisimmälle edennyt, edistyminen palaa edellisen pelin loppuun ja pelin toteuma poistuu. */
export async function saveRewind(lineup: Lineup, game: number): Promise<void> {
  const prevLen = game > 0 ? (lineup.games[game - 1]?.segments.reduce((a, s) => a + s.minutes, 0) ?? 0) * 60 : 0;
  if (rewindProgress(lineup, today(), game, prevLen) === lineup) return;
  await repo.updateLineup(lineup.plannedSessionId, (cur) => rewindProgress(cur ?? lineup, today(), game, prevLen));
}

/** Pelattujen pelien ero suunnitelmaan (min) pelaajittain. */
export const actualAdjust = (lineup: Lineup, upTo: number) => minuteAdjust(fieldMinutes(lineup.games, lineup.actual, Array.from({ length: upTo }, (_, i) => i)));

/**
 * Tasaustarve uuden pelin alussa (H2): vain tänään pelatun päivän peli, jota ei ole vielä aloitettu, ja vain kun
 * pelatuissa peleissä on eroja. Palauttaa erojen tunnisteen (sama tunniste = jo tasattu), muuten undefined.
 */
export function rebalanceNeed(lineup: Lineup, game: number): string | undefined {
  return rebalanceSignature(lineup.games, lineup.actual, lineup.progress, game, today());
}

let prunedFor: string | undefined;
/** Siivoaa laitteen muistista menneiden ja poistettujen tapahtumien pelikellot ja tasausmerkinnät (kerran päivässä). */
export function pruneLineupStorage(day: ISODate): void {
  // Esimerkkitila jakaa laitteen muistin omien tietojen kanssa, mutta lukee eri tietokantaa: siellä ei siivota,
  // ettei käynnissä olevan oikean pelipäivän kello katoa.
  if (DEMO || prunedFor === day) return;
  prunedFor = day;
  let keys: string[];
  try {
    keys = Object.keys(localStorage).filter((k) => lineupKeyPlan(k));
  } catch {
    return;
  }
  if (!keys.length) return;
  const ids = [...new Set(keys.map((k) => lineupKeyPlan(k)!))];
  void repo
    .planDates(ids)
    .then((dates) => {
      for (const k of staleLineupKeys(keys, dates, addDays(day, -1))) localStorage.removeItem(k);
    })
    .catch(() => undefined);
}

/**
 * Pelipäivä alusta (1.1.162): pelikello, tasausmerkinnät, päivän edistyminen ja toteutuneet minuutit pois, jotta
 * uudelleenlaskenta koskee taas koko päivää. Kesken päivän lähteneet jäävät poissaoleviksi. Suunnitelma itse ei muutu.
 * Palauttaa kumoamisen, joka palauttaa rivin ja laitteen kellon.
 */
export async function restartDay(lineup: Lineup): Promise<() => Promise<void>> {
  const planId = lineup.plannedSessionId;
  const saved: [string, string][] = [];
  try {
    for (const k of Object.keys(localStorage)) {
      if (lineupKeyPlan(k) !== planId) continue;
      const v = localStorage.getItem(k);
      if (v !== null) saved.push([k, v]);
      localStorage.removeItem(k);
    }
  } catch {
    // Ei muistia: kelloa ei ollut tallessa.
  }
  let prev: Lineup | undefined;
  await repo.updateLineup(planId, (cur) => {
    const base = cur ?? lineup;
    prev = base;
    return restartedDay(base);
  });
  return async () => {
    try {
      for (const [k, v] of saved) localStorage.setItem(k, v);
    } catch {
      // ohitetaan
    }
    if (prev) await repo.saveLineup(prev);
  };
}
