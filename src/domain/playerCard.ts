// Pelaajakortti (1.12.2026): kauden luvut yhdeltä kortilta Jalkapallo-sivun Tulokset-näkymään.
// Kaikki luvut lasketaan olemassa olevista tiedoista; uusi tieto on vain pelinumero (Profile.shirtNumber).

import { seasonPeriod } from './dates';
import {
  footballKindOf,
  footballPeriodSummary,
  isTrainingSelf,
  playSummary,
  POSITIONS,
  seasonKey,
  statsRows,
  summarizeGames,
  type FootballInput,
  type GameRow,
} from './football';
import type { FieldPosition, FocusTag, ISODate } from './types';

export interface PlayerCardStats {
  /** Kauden nimi, esim. "Syksy 2026". */
  season: string;
  /** Kauden viimeisin oma joukkue (pelistä). */
  team?: string;
  teamId?: string;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  /** Oman pelaajan maalit ja montako peliä ne kattavat. */
  goals: number;
  goalsGames: number;
  /** Joukkueen tehdyt ja päästetyt (kun omat maalit on piilotettu). */
  teamGoals: { for: number; against: number };
  /** Kentällä vietetty osuus peliajasta (0–1) tai null, jos ei tiedossa. */
  playShare: number | null;
  /** Pelipaikat osuuksina (0–1) suurimmasta pienimpään; vain merkityt. */
  positions: { position: FieldPosition; share: number }[];
  /** Seuran treenit (ei omatoimista jalkapalloa eikä treeniin liitettyä verryttelyä). */
  trainings: number;
  /** Erilliset omatoimiset jalkapallokerrat kaudella (1.12.2026; eivät kuulu Treenit- eikä Mukana-lukuun). */
  selfTrainings: number;
  /** Osallistumisaste suunnitelluista seuran jalkapallokerroista (peruttu ei ole poissaolo); null, jos ei yhtään. */
  participation: number | null;
  /** Koko ura: kaudet, pelit ja omat maalit. */
  career: { seasons: number; games: number; goals: number };
  /**
   * Harjoitusmuodot kauden treeneistä (1.12.2026): montako treeniä kutakin muotoa, osuus muodoin merkityistä
   * treeneistä (0–1), suurimmasta pienimpään; tagged = treenit, joille muoto on merkitty; total = seuran treenit
   * ja omatoiminen jalkapallo yhteensä (kerrat, joille muodon voi merkitä).
   */
  focus: { tagged: number; total: number; tags: { tag: FocusTag; count: number; share: number }[] };
}

/**
 * Kortin kausi: valittu kausi (Tulokset-näkymän suodatin), muuten kuluva kausi; jos kuluvalta kaudelta ei ole vielä
 * pelejä eikä treenejä, viimeisin kausi, jolla on pelejä.
 */
export function playerCardSeasonDate(input: FootballInput, chosen: string | undefined): ISODate {
  const rows = statsRows(input.sessions, input.details, input.types);
  if (chosen) {
    const r = rows.find((x) => seasonKey(x.date) === chosen) ?? input.sessions.find((s) => !s.deletedAt && seasonKey(s.date) === chosen);
    if (r) return r.date;
  }
  const now = seasonPeriod(input.today);
  const active = input.sessions.some((s) => !s.deletedAt && s.date >= now.start && s.date <= now.end && footballKindOf(s, input.types));
  if (active || !rows.length) return input.today;
  return rows[rows.length - 1].date;
}

export function playerCard(input: FootballInput, seasonDate: ISODate): PlayerCardStats {
  const period = seasonPeriod(seasonDate);
  const all = statsRows(input.sessions, input.details, input.types);
  const rows = all.filter((r) => r.date >= period.start && r.date <= period.end);
  const g = summarizeGames(rows);
  const play = playSummary(rows);
  const positions = POSITIONS.filter((p) => play.positions[p] > 0)
    .map((p) => ({ position: p, share: play.positionGames ? play.positions[p] / play.positionGames : 0 }))
    .sort((a, b) => b.share - a.share);
  const summary = footballPeriodSummary(input, period);
  const team = latestTeam(rows);
  const seasons = new Set(all.map((r) => seasonKey(r.date)));
  const career = summarizeGames(all);
  return {
    season: seasonKey(seasonDate),
    ...(team ? { team: team.team, ...(team.teamId ? { teamId: team.teamId } : {}) } : {}),
    games: g.games,
    wins: g.wins,
    draws: g.draws,
    losses: g.losses,
    goals: g.playerGoals,
    goalsGames: g.playerGoalsGames,
    teamGoals: { for: g.goalsFor, against: g.goalsAgainst },
    playShare: play.share,
    positions,
    trainings: summary.training.count,
    selfTrainings: summary.selfTraining.count,
    participation: summary.participation.adherenceRate,
    career: { seasons: seasons.size, games: career.games, goals: career.playerGoals },
    focus: trainingFocus(input, period),
  };
}

/** Kauden treenien harjoitusmuodot (vain treenit; omatoiminen lisäosa ja pelit eivät kuulu). */
function trainingFocus(input: FootballInput, period: { start: ISODate; end: ISODate }): PlayerCardStats['focus'] {
  const counts = new Map<FocusTag, number>();
  let tagged = 0;
  let total = 0;
  for (const s of input.sessions) {
    if (s.deletedAt || isTrainingSelf(s) || s.date < period.start || s.date > period.end) continue;
    if (footballKindOf(s, input.types) !== 'training') continue;
    total++;
    const d = input.details.get(s.id);
    if (!d || d.deletedAt || !d.focusTags.length) continue;
    tagged++;
    for (const t of new Set(d.focusTags)) counts.set(t, (counts.get(t) ?? 0) + 1);
  }
  const tags = [...counts].map(([tag, count]) => ({ tag, count, share: count / tagged })).sort((a, b) => b.count - a.count);
  return { tagged, total, tags };
}

function latestTeam(rows: GameRow[]): GameRow | undefined {
  for (let i = rows.length - 1; i >= 0; i--) if (rows[i].team) return rows[i];
  return undefined;
}

const pct = (x: number | null) => (x === null ? '–' : `${Math.round(x * 100)} %`);

/** Kortin ja jakokuvan kuusi lukua; omat maalit piilossa → maaliero (kausikortin valinta). */
export function playerCardTiles(c: PlayerCardStats, showGoals: boolean): [string, string][] {
  return [
    ['Pelit', String(c.games)],
    showGoals ? ['Maalit', c.goalsGames ? String(c.goals) : '–'] : ['Maaliero', `${c.teamGoals.for}–${c.teamGoals.against}`],
    ['V–T–H', `${c.wins}–${c.draws}–${c.losses}`],
    ['Peliaika', pct(c.playShare)],
    ['Treenit', String(c.trainings)],
    ['Mukana', pct(c.participation)],
  ];
}

/** Uran rivi ("Ura: 2 kautta · 4 peliä · 4 maalia"); tyhjä, jos pelejä ei ole. */
export function playerCardCareer(c: PlayerCardStats, showGoals: boolean): string {
  const k = c.career;
  if (!k.games) return '';
  return `Ura: ${k.seasons} ${k.seasons === 1 ? 'kausi' : 'kautta'} · ${k.games} ${k.games === 1 ? 'peli' : 'peliä'}${showGoals ? ` · ${k.goals} ${k.goals === 1 ? 'maali' : 'maalia'}` : ''}`;
}
