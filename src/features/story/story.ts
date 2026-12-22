// Kauden kooste tarinakortteina (SPEC 16): puhdas koostefunktio raportista ja kerroista. Kortit
// näytetään sekä näkymässä että piirretään kuvaksi samoista tiedoista.

import { formatHours, isEstimateConfirmation } from '../../domain/hours';
import { footballKindOf, statsRows, summarizeGames, typeTotals } from '../../domain/football';
import { isoWeek, startOfIsoWeek } from '../../domain/dates';
import type { PeriodReport } from '../../domain/report';
import { shortTeamName, teamBreakdown } from '../../domain/teamBreakdown';
import type { ActivityType, FocusTag, FootballDetails, Session, Team, UUID } from '../../domain/types';
import { ENJOYMENT_LABEL, focusTagLabel } from '../../ui/labels';
import { formatDate } from '../../ui/format';
import { isOrganized, longestBreak, mainSport, sportDates, sportKey } from '../../domain/sportLoad';

export interface StoryBar {
  label: string;
  icon?: string;
  builtIn?: boolean;
  value: string;
  /** Osuus suurimmasta (0–1). */
  pct: number;
}

export interface StorySlide {
  id: string;
  kicker: string;
  title: string;
  big?: string;
  bigUnit?: string;
  lines: string[];
  bars?: StoryBar[];
  /** Tunnuslukurivi (enintään 3). */
  stats?: { label: string; value: string }[];
}

export interface StoryInput {
  name: string;
  seasonLabel: string;
  report: PeriodReport;
  /** Jakson kerrat (kaikki lajit). */
  sessions: Session[];
  types: Map<UUID, ActivityType>;
  footballDetails: Map<UUID, FootballDetails>;
  /** Jalkapallo-ominaisuus profiilille (SPEC 16); false = ei jalkapallo- eikä harjoitellut asiat -korttia. */
  football?: boolean;
  /** Omat joukkueet ja treeniryhmät (19.11.2026): kortti joukkueittain, kun niitä on vähintään kaksi. */
  teams?: Team[];
  /** Kuormitustiedot (Viikon huomiot vaihe 2): tauot ja vaihtelu -kortti lapsilla; false = ei korttia. */
  load?: boolean;
}

const fi = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export function buildStory(input: StoryInput): StorySlide[] {
  const { name, seasonLabel, report, types } = input;
  // Valmennuskerrat (8.12.2026) eivät ole profiilin omaa liikuntaa; jalkapallon diat käyttävät kaikkia kertoja.
  const sessions = input.sessions.filter((s) => !s.deletedAt && !s.coaching && s.durationMin > 0 && !isEstimateConfirmation(s));
  // Kaikki liikunta kestona kuten tunneissa; treenin verryttely kuuluu treeniin (17.11.2026).
  const totalMin = report.days.reduce((a, d) => a + d.movingCombined, 0);
  const byType = typeTotals(sessions);
  const sessionCount = [...byType.values()].reduce((a, v) => a + v.count, 0);
  const mvpaMin = report.days.reduce((a, d) => a + d.mvpaCombined, 0);
  const slides: StorySlide[] = [
    {
      id: 'cover',
      kicker: `${seasonLabel} · ${name}`,
      title: 'Kauden kooste',
      lines: ['Liikunta, lajit ja kauden parhaat hetket.'],
    },
  ];

  if (totalMin > 0) {
    slides.push({
      id: 'total',
      kicker: 'Liikuntaa yhteensä',
      title: 'Liikettä riitti',
      big: formatHours(totalMin).replace(' h', ''),
      bigUnit: 'tuntia',
      lines: [`josta reipasta ja rasittavaa ≈ ${formatHours(mvpaMin)}`, `${sessionCount} kirjattua liikuntakertaa`],
    });
  }

  // Lajit keston mukaan (kirjatut kerrat).
  const top: [UUID, number][] = [...byType.entries()].map(([id, v]): [UUID, number] => [id, v.minutes]).sort((a, b) => b[1] - a[1]).slice(0, 4);
  if (top.length) {
    const max = top[0][1];
    slides.push({
      id: 'types',
      kicker: 'Eniten aikaa',
      title: types.get(top[0][0])?.name ?? 'Suosikkilaji',
      lines: [`${byType.size} eri ${byType.size === 1 ? 'laji' : 'lajia'} kauden aikana`],
      bars: top.map(([id, min]) => ({ label: types.get(id)?.name ?? 'Laji', icon: types.get(id)?.icon, builtIn: types.get(id)?.builtIn, value: formatHours(min), pct: min / max })),
    });
  }

  // Paras viikko: eniten liikuntaa (kesto) kelvollisina päivinä.
  const weeks = new Map<string, number>();
  for (const d of report.days) {
    const w = startOfIsoWeek(d.date);
    weeks.set(w, (weeks.get(w) ?? 0) + d.movingCombined);
  }
  const best = [...weeks.entries()].sort((a, b) => b[1] - a[1])[0];
  if (best && best[1] > 0 && weeks.size > 1) {
    const avg = [...weeks.values()].reduce((a, b) => a + b, 0) / weeks.size;
    slides.push({
      id: 'best',
      kicker: 'Paras viikko',
      title: `Viikko ${isoWeek(best[0]).week}`,
      big: formatHours(best[1]).replace(' h', ''),
      bigUnit: 'tuntia liikuntaa',
      lines: [`Keskimäärin ${formatHours(avg)} viikossa`],
    });
  }

  // Jalkapallo: treenit, pelit ja pelaajan maalit.
  const football = input.football === false ? [] : input.sessions.filter((s) => !s.deletedAt && types.get(s.activityTypeId)?.sport === 'football');
  if (football.length) {
    // Kaikki jalkapallotreenit, myös omatoiminen jalkapallo (sama kuin pelaajakortissa).
    const trainings = football.filter((s) => footballKindOf(s, types) === 'training' && !s.linkedTo).length;
    const g = summarizeGames(statsRows(football, input.footballDetails, types));
    const stats = [
      { label: 'Treenit', value: fi(trainings) },
      { label: 'Pelit', value: fi(g.games) },
      ...(g.wins + g.draws + g.losses > 0 ? [{ label: 'V–T–H', value: `${g.wins}–${g.draws}–${g.losses}` }] : []),
    ];
    const lines: string[] = [];
    if (g.playerGoalsGames > 0) lines.push(`${name}: maalit ${g.playerGoals}`);
    if (g.playedMinTotal > 0) lines.push(`Peliaikaa kirjattu ${fi(g.playedMinTotal)} min`);
    if (g.goalsFor + g.goalsAgainst > 0) lines.push(`Joukkueen maalit ${g.goalsFor}–${g.goalsAgainst}`);
    slides.push({ id: 'football', kicker: 'Jalkapallo', title: g.games ? 'Kentällä' : 'Treeneissä', stats, lines });

    // Joukkueittain (19.11.2026): treenit ja pelit joukkueittain, treeniryhmät perässä.
    const teams = input.teams ?? [];
    const dates = football.map((s) => s.date).sort();
    const tb = teams.length && dates.length ? teamBreakdown({ sessions: football, details: input.footballDetails, types, planned: [], today: dates.at(-1)! }, { kind: 'season', start: dates[0], end: dates.at(-1)! }, teams) : undefined;
    const rows = tb ? [...tb.teams, ...tb.groups].filter((r) => r.training.count + r.games.games > 0) : [];
    if (tb?.show && rows.length >= 2) {
      const act = (r: (typeof rows)[number]) => r.training.count + r.games.games;
      const shown = rows.slice(0, 4);
      const max = Math.max(...shown.map(act));
      const part = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : '');
      slides.push({
        id: 'teams',
        kicker: 'Jalkapallo',
        title: 'Joukkueittain',
        lines: [[part(tb.teams.filter(act).length, 'joukkue', 'joukkuetta'), part(tb.groups.filter(act).length, 'treeniryhmä', 'treeniryhmää')].filter(Boolean).join(' ja ')],
        bars: shown.map((r) => ({
          label: shortTeamName(r.team, teams),
          value: [part(r.training.count, 'treeni', 'treeniä'), part(r.games.games, 'peli', 'peliä')].filter(Boolean).join(' · '),
          pct: act(r) / max,
        })),
      });
    }

    const tagCount = new Map<FocusTag, number>();
    let enjoySum = 0;
    let enjoyN = 0;
    for (const s of football) {
      const d = input.footballDetails.get(s.id);
      if (!d || d.deletedAt) continue;
      for (const t of d.focusTags) tagCount.set(t, (tagCount.get(t) ?? 0) + 1);
      if (d.enjoyment) {
        enjoySum += d.enjoyment;
        enjoyN++;
      }
    }
    const tags = [...tagCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    if (tags.length || enjoyN) {
      const maxT = tags[0]?.[1] ?? 1;
      slides.push({
        id: 'focus',
        kicker: 'Harjoiteltua',
        title: tags.length ? focusTagLabel(tags[0][0]) : 'Viihtyminen',
        lines: enjoyN ? [`Viihtyminen: ${ENJOYMENT_LABEL[Math.round(enjoySum / enjoyN) as 1 | 2 | 3].toLowerCase()}`] : [],
        bars: tags.map(([t, n]) => ({ label: focusTagLabel(t), value: `${n} ×`, pct: n / maxT })),
      });
    }
  }

  // Tauot ja vaihtelu (24.11.2026, Viikon huomiot vaihe 2): päälajin osuus ja pisin tauko siitä. Vain lapsilla.
  const main = input.load !== false && report.group?.group !== 'adult' ? mainSport(sessions, types) : undefined;
  const mainDates = main ? sportDates(sessions, types, main.key) : [];
  if (main && mainDates.length >= 4) {
    const from = report.period.start > report.trackingStart ? report.period.start : report.trackingStart;
    const brk = longestBreak(mainDates, from, report.period.end);
    const sports = new Set(sessions.filter((s) => isOrganized(s, types)).map((s) => sportKey(types.get(s.activityTypeId)!))).size;
    const days = brk?.days ?? 0;
    slides.push({
      id: 'balance',
      kicker: 'Tauot ja vaihtelu',
      title: days ? `Pisin tauko ${days} ${days === 1 ? 'päivä' : 'päivää'}` : 'Ei taukoa lajista',
      stats: [
        { label: 'Pisin tauko', value: `${days} pv` },
        { label: 'Ohjattuja lajeja', value: String(sports) },
      ],
      lines: [
        `${main.name}: ${Math.round(main.share * 100)} % ohjatun urheilun ajasta`,
        ...(brk && days > 1 ? [`Pisin tauko lajista ${formatDate(brk.start, 'd.M.')}–${formatDate(brk.end, 'd.M.')}${brk.end === report.period.end ? ' (jatkuu)' : ''}`] : []),
        'Lastenlääkärien (AAP) mukaan samasta lajista on hyvä pitää vuodessa yhteensä 2–3 kuukautta taukoa, esimerkiksi kuukauden jaksoina.',
      ],
    });
  }

  slides.push({ id: 'outro', kicker: seasonLabel, title: `Hienoa kautta, ${name}!`, lines: ['Jatketaan samaan malliin.'] });
  return slides;
}
