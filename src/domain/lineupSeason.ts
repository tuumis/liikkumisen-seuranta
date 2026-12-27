// Kauden tasapuolisuus (1.1.153, jatkosuunnitelman vaihe 4c): saman joukkueen kauden aiemmat peluutukset
// (toteuman mukaan, kun pelikello on kirjannut vaihdot). Tasaosuus = päivän kenttäminuutit jaettuna mukana
// olleiden määrällä, joten eri kokoiset ryhmät ovat vertailukelpoisia. Maalivahtiaikaa ei lasketa kenttäaikaan.
// Tasaus on maltillinen: kauden aikana eniten pelannut aloittaa päivän enintään 30 % tasaosuudesta "edellä".

import { isAway, type GameAway, type LineupGame } from './lineup';
import { actualDurations, fieldMinutes, type ActualStarts } from './lineupActual';
import type { UUID } from './types';

export interface SeasonDay {
  games: LineupGame[];
  actual?: ActualStarts;
  present: UUID[];
  /** Kesken päivän lähteneet: päivä ei ole heille vertailukelpoinen, joten se jätetään pois (auditoinnin M4). */
  left?: UUID[];
  /** Poissa yksittäisistä peleistä (27.12.2026): tasaosuus vain niistä peleistä, joissa pelaaja oli. */
  away?: GameAway;
  /** Pisimmälle pelattu peli pelikellon mukaan; myöhemmät (pelaamatta jääneet) pelit eivät tule mukaan. */
  playedTo?: number;
}

export interface SeasonRow {
  /** Päivät (pelit/turnaukset), joina pelaaja oli mukana. */
  days: number;
  /** Kenttäminuutit (toteuma, kun kirjattu). */
  field: number;
  /** Maalivahtiminuutit. */
  gk: number;
  /** Pelit, joissa pelaaja oli maalivahtina. */
  gkGames: number;
  /** Tasaosuus: päivän kenttäminuutit / mukana olleet, summattuna. */
  fair: number;
}

/**
 * Päivän tasaosuus pelaajittain: kaikki päivän pelit tasan, tai pelikohtaisten poissaolojen kanssa peli kerrallaan
 * mukana olleiden kesken. Kaikista peleistä poissa ollut ei ollut mukana.
 */
function fairShares(d: Pick<SeasonDay, 'games' | 'present' | 'away'>, inGame: (gi: number) => number, total: number): Map<UUID, number> {
  const out = new Map<UUID, number>();
  if (!d.away?.some((a) => a?.length)) {
    for (const id of d.present) out.set(id, total / d.present.length);
    return out;
  }
  d.games.forEach((_, gi) => {
    const here = d.present.filter((id) => !isAway(d.away, gi, id));
    const share = here.length ? inGame(gi) / here.length : 0;
    for (const id of here) out.set(id, (out.get(id) ?? 0) + share);
  });
  return out;
}

/** Kauden rivit pelaajittain. */
export function seasonRows(days: SeasonDay[]): Map<UUID, SeasonRow> {
  const out = new Map<UUID, SeasonRow>();
  const row = (id: UUID) => {
    let r = out.get(id);
    if (!r) out.set(id, (r = { days: 0, field: 0, gk: 0, gkGames: 0, fair: 0 }));
    return r;
  };
  for (const d0 of days) {
    const gone = new Set(d0.left ?? []);
    const d = { ...d0, games: d0.playedTo === undefined ? d0.games : d0.games.slice(0, d0.playedTo + 1), present: d0.present.filter((id) => !gone.has(id)) };
    if (!d.present.length || !d.games.length) continue;
    const mins = fieldMinutes(
      d.games,
      d.actual,
      d.games.map((_, i) => i),
    );
    let total = 0;
    for (const [id, m] of mins) {
      if (gone.has(id)) continue;
      row(id).field += m.actual;
      total += m.actual;
    }
    d.games.forEach((g, gi) => {
      const dur = actualDurations(g, gi, d.actual);
      const keepers = new Set<UUID>();
      g.segments.forEach((s, k) => {
        if (s.gk && !gone.has(s.gk)) {
          row(s.gk).gk += dur[k] / 60;
          keepers.add(s.gk);
        }
      });
      // Puoliajalla vaihtunut maalivahti: puolikas vuoro kummallekin.
      for (const id of keepers) row(id).gkGames += g.half ? 1 / keepers.size : 1;
    });
    const shares = fairShares(d, (gi) => {
      let sum = 0;
      for (const [id, m] of fieldMinutes(d.games, d.actual, [gi])) if (!gone.has(id)) sum += m.actual;
      return sum;
    }, total);
    for (const [id, share] of shares) {
      const r = row(id);
      r.days++;
      r.fair += share;
    }
  }
  for (const r of out.values()) {
    r.field = Math.round(r.field);
    r.gk = Math.round(r.gk);
    r.fair = Math.round(r.fair);
  }
  return out;
}

export interface PlayRow extends SeasonRow {
  /** Peliaika yhteensä (kenttä + maali, min). */
  play: number;
  /** Peliajan tasaosuus: päivän peliaika jaettuna mukana olleille, summattuna. */
  fairPlay: number;
}

/**
 * Kauden rivit ja peliaika (kenttä + maali) suhteessa tasaosuuteen (1.1.166, auditoinnin B1): sama luku näkyy
 * Pelaajat-näkymässä ja peluutuksen Kausi-osiossa, joten maalivahtina pelannut ei näytä pelanneen vähän.
 * Peluutuksen tasaus käyttää edelleen kenttäaikaa (seasonRatio), ja maalivuorot kiertävät erikseen.
 */
export function playRows(days: SeasonDay[]): Map<UUID, PlayRow> {
  const out = new Map<UUID, PlayRow>();
  for (const [id, r] of seasonRows(days)) out.set(id, { ...r, play: 0, fairPlay: 0 });
  for (const d of days) {
    const counted = [...seasonRows([d]).entries()].filter(([, r]) => r.days > 0);
    if (!counted.length) continue;
    const games = d.playedTo === undefined ? d.games : d.games.slice(0, d.playedTo + 1);
    const ids = new Set(counted.map(([id]) => id));
    const shares = fairShares({ games, present: [...ids], away: d.away }, (gi) => {
      let sum = 0;
      const dur = actualDurations(games[gi], gi, d.actual);
      games[gi].segments.forEach((s, k) => {
        sum += ([s.gk, ...s.def, ...s.mid, ...s.fwd].filter((id) => id && ids.has(id)).length * dur[k]) / 60;
      });
      return sum;
    }, counted.reduce((a, [, r]) => a + r.field + r.gk, 0));
    for (const [id, r] of counted) {
      const o = out.get(id);
      if (!o) continue;
      o.play += r.field + r.gk;
      o.fairPlay += shares.get(id) ?? 0;
    }
  }
  for (const o of out.values()) o.fairPlay = Math.round(o.fairPlay);
  return out;
}

/** Peliaika (kenttä + maali) prosentteina tasaosuudesta (100 = tasan); undefined ilman vertailua. */
export const playPercent = (r: PlayRow | undefined): number | undefined => (r && r.fairPlay > 0 ? Math.round((100 * r.play) / r.fairPlay) : undefined);

/** Kenttäaika suhteessa tasaosuuteen (1 = tasan); undefined, jos pelaaja ei ole ollut mukana. */
export const seasonRatio = (r: SeasonRow | undefined): number | undefined => (r && r.fair > 0 ? r.field / r.fair : undefined);

/**
 * Lähtöminuutit päivän laskentaan (planLineup `prior`): kauden aikana enemmän pelanneet aloittavat "edellä", joten
 * vähemmän pelanneet saavat päivän aikana hieman enemmän. Ero rajataan 30 %:iin päivän tasaosuudesta.
 * Pelaaja ilman kautta saa keskiarvon (ei suosita eikä jätetä). Alle kaksi vertailukelpoista → ei tasausta.
 */
export function seasonPrior(rows: Map<UUID, SeasonRow>, ids: UUID[], dayShare: number): Record<UUID, number> {
  const ratios = new Map<UUID, number>();
  for (const id of ids) {
    const r = seasonRatio(rows.get(id));
    if (r !== undefined) ratios.set(id, r);
  }
  if (ratios.size < 2 || dayShare <= 0) return {};
  const min = Math.min(...ratios.values());
  const out: Record<UUID, number> = {};
  let sum = 0;
  for (const [id, r] of ratios) {
    const v = Math.round(Math.min(0.3, (r - min) * 0.5) * dayShare);
    out[id] = v;
    sum += v;
  }
  if (!sum) return {};
  const avg = Math.round(sum / ratios.size);
  for (const id of ids) if (!ratios.has(id)) out[id] = avg;
  return out;
}

/** Maalivahtivuorojen kierto kauden yli (planLineup `priorGk`): vuorot suhteessa vähiten maalissa olleeseen. */
export function seasonPriorGk(rows: Map<UUID, SeasonRow>, ids: UUID[]): Record<UUID, number> {
  const seen = ids.filter((id) => rows.get(id)?.days);
  if (seen.length < 2) return {};
  const min = Math.min(...seen.map((id) => rows.get(id)!.gkGames));
  const out: Record<UUID, number> = {};
  for (const id of seen) {
    const v = rows.get(id)!.gkGames - min;
    if (v) out[id] = v;
  }
  return out;
}

/** Päivän tasaosuus kenttäminuutteina pelaajaa kohden. */
export const dayShare = (gameMinutes: number[], fieldCount: number, players: number) =>
  players ? (gameMinutes.reduce((a, b) => a + b, 0) * Math.min(fieldCount, players)) / players : 0;
