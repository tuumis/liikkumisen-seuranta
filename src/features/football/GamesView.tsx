// Pelit ja tulokset (SPEC 8): kaikki pelit yhdessä näkymässä, suodatus ja yhteenvedot samasta listasta.
// Ei sarjataulukoita eikä lapsen henkilökohtaisia pisteitä.

import { Art, JoinNodes } from '../../ui/Art';
import { clockText } from '../../domain/clock';
import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo, type FixtureEntry } from '../../db/repositories';
import { sessionIdFromPlanned } from '../../domain/ids';
import { playerCardSeasonDate } from '../../domain/playerCard';
import { LineupView } from '../games/lazyPanels';
import { useLineupIds } from '../games/lineupShared';
import {
  friendlyRows, gameRows,
  gamesCsv,
  HOME_AWAY_LABEL,
  LEVEL_LABEL,
  normalizeName,
  OUTCOME_LABEL,
  playSummary,
  playShareNote,
  POSITION_LABEL,
  POSITIONS,
  preferredName,
  seasonKey,
  summarizeBy,
  summarizeByPosition,
  summarizeGames,
  type GameRow,
  type GroupedSummary,
} from '../../domain/football';
import type { PlayedState, Profile, Session } from '../../domain/types';
import { FootballPanel } from './FootballPanel';
import { Button, Card, inputClass, EmptyState } from '../../ui/components';
import { dayLabel } from '../../ui/format';
import { num1 } from '../../ui/statusText';
import { goalsLabel } from '../../ui/labels';
import { resultLine } from './FootballSection';
import { useFootball } from './useFootball';
import { IconChevronLeft, IconShare, IconUsers } from '../../ui/icons';
import { InfoLink, SHARE_PILL } from '../../ui/InfoLink';
import { openResultShare } from '../share/ResultShare';
import { PlayerCard } from './PlayerCard';
import { ShowMore } from '../../ui/ShowMore';
import { saveFile } from '../sync/fileIO';

const ALL = '';
/** Pelilistan erä (15.12.2026): peli tai turnaus kerrallaan, uusimmat ensin. */
const GAME_PAGE = 30;

export function GamesView({ profile, onBack }: { profile: Profile; onBack?: () => void }) {
  const data = useFootball(profile.id);
  // Pelattujen päivien peluutukset (1.1.199): valmentaja avaa ne Tulokset-sivulta; avautuvat lukittuina.
  const coach = profile.coach === true;
  const lineupIds = useLineupIds(profile);
  const fixtures = useLiveQuery(() => (coach ? repo.listFixtures(profile.id) : Promise.resolve([] as FixtureEntry[])), [coach, profile.id]);
  const lineupBySession = useMemo(
    () => new Map((fixtures ?? []).filter((f) => !f.plan.deletedAt && lineupIds?.has(f.plan.id)).map((f) => [sessionIdFromPlanned(f.plan.id), f])),
    [fixtures, lineupIds],
  );
  const [lineupOf, setLineupOf] = useState<FixtureEntry | null>(null);
  // Pelin muokkaus suoraan listasta (1.1.200): esim. Osan-merkinnän vaihto tarkoiksi minuuteiksi.
  const [editing, setEditing] = useState<Session | null>(null);
  const editFor = (sessionId: string) => {
    const s = data?.sessions.find((x) => x.id === sessionId && !x.deletedAt);
    return s ? () => setEditing(s) : undefined;
  };
  const openLineup = async (f: FixtureEntry) => {
    try {
      const cur = await repo.getLineup(f.plan.id);
      if (cur && !cur.deletedAt && !cur.locked) await repo.updateLineup(f.plan.id, (c) => ({ ...(c ?? cur), locked: true }));
    } catch {
      // Avautuu silti; lukituksen voi tehdä näkymässä.
    }
    setLineupOf(f);
  };
  const lineupFor = (sessionId: string) => {
    const f = lineupBySession.get(sessionId);
    return f ? () => void openLineup(f) : undefined;
  };
  const [season, setSeason] = useState(ALL);
  const [year, setYear] = useState(ALL);
  const [team, setTeam] = useState(ALL);
  const [opponent, setOpponent] = useState(ALL);
  // Listoissa ensin uusimmat (15.12.2026); tilastot lasketaan aina kaikista valintaan osuvista.
  const [shownGames, setShownGames] = useState(GAME_PAGE);
  const [shownFriendly, setShownFriendly] = useState(GAME_PAGE);

  const all = useMemo(() => (data ? gameRows(data.sessions, data.details, data.types) : []), [data]);
  // Harjoituspelit (17.11.2026): omana listanaan; tilastoissa (V–T–H, pelien määrä, peliaika) vain valittuina (28.11.2026).
  const allFriendly = useMemo(() => (data ? friendlyRows(data.sessions, data.details, data.types) : []), [data]);
  const options = useMemo(() => {
    const uniq = (xs: (string | undefined)[]): [string, string][] => {
      const m = new Map<string, string[]>();
      for (const x of xs) if (x) m.set(normalizeName(x), [...(m.get(normalizeName(x)) ?? []), x]);
      return [...m.entries()].map(([k, v]): [string, string] => [k, preferredName(v)]).sort((a, b) => a[1].localeCompare(b[1], 'fi'));
    };
    return {
      seasons: [...new Set(all.map((r) => seasonKey(r.date)))].reverse(),
      years: [...new Set(all.map((r) => r.date.slice(0, 4)))].reverse(),
      teams: uniq(all.map((r) => r.team)),
      opponents: uniq(all.map((r) => r.opponent)),
    };
  }, [all]);

  const rows = all.filter(
    (r) =>
      (season === ALL || seasonKey(r.date) === season) &&
      (year === ALL || r.date.startsWith(year)) &&
      (team === ALL || normalizeName(r.team) === team) &&
      (opponent === ALL || normalizeName(r.opponent) === opponent),
  );
  const listed = summarizeGames(rows);
  const friendlies = allFriendly.filter(
    (r) =>
      (season === ALL || seasonKey(r.date) === season) &&
      (year === ALL || r.date.startsWith(year)) &&
      (team === ALL || normalizeName(r.team) === team) &&
      (opponent === ALL || normalizeName(r.opponent) === opponent),
  );
  const friendlyGroups: { key: string; rows: GameRow[] }[] = [];
  for (const r of [...friendlies].reverse()) {
    const last = friendlyGroups.at(-1);
    if (last && last.key === r.sessionId) last.rows.push(r);
    else friendlyGroups.push({ key: r.sessionId, rows: [r] });
  }
  for (const g of friendlyGroups) g.rows.sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  // Tilastot: pelit ja tilastoihin valitut harjoituspelit (28.11.2026).
  const statRows = [...rows, ...friendlies.filter((r) => r.inStats)];
  const total = summarizeGames(statRows);
  // Samat pelit kuin pelaajakortissa (29.12.2026): pelit, V–T–H ja omat maalit näkyvät jo siinä.
  const cardSeason = data ? seasonKey(playerCardSeasonDate(data, season || undefined)) : undefined;
  const onCard = year === ALL && team === ALL && opponent === ALL && statRows.every((r) => seasonKey(r.date) === cardSeason);
  const byTeam = summarizeBy(statRows, (r) => r.team);
  const byOpponent = summarizeBy(statRows, (r) => r.opponent);
  const byEvent = summarizeBy(
    rows.filter((r) => r.kind === 'tournament'),
    (r) => r.eventName ?? 'Nimetön turnaus',
  );
  const bySeason = summarizeBy(statRows, (r) => seasonKey(r.date));
  const byLevel = summarizeBy(statRows, (r) => (r.level ? LEVEL_LABEL[r.level] : undefined));
  const byYear = summarizeBy(statRows, (r) => r.date.slice(0, 4));
  const byFormat = summarizeBy(statRows, (r) => r.format).sort((a, b) => parseInt(a.label) - parseInt(b.label));
  const byPosition = summarizeByPosition(statRows);

  // Puhelimella jakovalikko (Tallenna Tiedostoihin), PC:llä lataus; ei awaitia ennen (iOS).
  const exportCsv = () => void saveFile(`pelit-${profile.name.replace(/[^\p{L}\p{N}_-]+/gu, '_')}.csv`, gamesCsv(rows), 'text/csv');

  // Ryhmitellään listaa varten: turnauksen pelit turnauksen nimen alle.
  const groups: { key: string; title?: string; rows: GameRow[] }[] = [];
  for (const r of [...rows].reverse()) {
    const key = r.kind === 'tournament' ? `t:${r.sessionId}` : `g:${r.sessionId}`;
    const last = groups.at(-1);
    if (last && last.key === key) last.rows.push(r);
    else groups.push({ key, title: r.kind === 'tournament' ? `${r.eventName ?? 'Turnaus'} · ${dayLabel(r.date)}` : undefined, rows: [r] });
  }
  for (const g of groups) g.rows.sort((a, b) => (a.index ?? 0) - (b.index ?? 0));

  const select = (label: string, value: string, set: (v: string) => void, opts: [string, string][]) => (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-medium text-slate-600">{label}</span>
      <select
        className={inputClass}
        value={value}
        onChange={(e) => {
          set(e.target.value);
          setShownGames(GAME_PAGE);
          setShownFriendly(GAME_PAGE);
        }}
      >
        <option value={ALL}>Kaikki</option>
        {opts.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="space-y-4">
      {onBack && (
        <div className="flex items-center gap-2">
          <Button variant="ghost" onClick={onBack} className="px-2">
            <IconChevronLeft size="1rem" /> Analyysi
          </Button>
          <h2 className="font-display text-lg font-semibold text-slate-900">Pelit ja tulokset · {profile.name}</h2>
        </div>
      )}

      <div className="space-y-4 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6 lg:space-y-0">
      <Card className="lg:col-span-12">
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
          {select('Kausi', season, setSeason, options.seasons.map((s) => [s, s]))}
          {select('Vuosi', year, setYear, options.years.map((y) => [y, y]))}
          {select('Oma joukkue', team, setTeam, options.teams)}
          {select('Vastustaja', opponent, setOpponent, options.opponents)}
        </div>
      </Card>

      {/* Pelaajakortti (1.12.2026): kausi seuraa Kausi-valintaa. */}
      {data && <PlayerCard profile={profile} data={data} season={season} />}

      <div className="space-y-4 lg:col-span-5 @4xl:col-span-4">
      <Card title={onCard ? 'Maalit ja peliaika' : 'Kokonaisuus'}>
        <SummaryBlock s={total} name={profile.name} brief={onCard} />
      </Card>
      <PlayCard rows={statRows} />
      {byLevel.length > 0 && <GroupCard title="Taso (Elite · Kilpa · Haaste)" groups={byLevel} />}
      {byFormat.length > 0 && <GroupCard title="Pelimuoto" groups={byFormat} />}
      {byPosition.length > 0 && <GroupCard title="Tulokset pelipaikoittain" groups={byPosition} />}
      </div>

      <div className="space-y-4 lg:col-span-7 @4xl:col-span-8">
      <Card title={`Pelit (${listed.games})`} action={rows.length > 0 ? <Button variant="ghost" onClick={exportCsv}>Vie Exceliin</Button> : undefined}>
        {data && groups.length === 0 && (
          <EmptyState art="ball" title="Ei pelejä valinnoilla" compact>
            Pelatut pelit ja turnaukset näkyvät tässä tuloksineen.
          </EmptyState>
        )}
        <ul className="space-y-2">
          {groups.slice(0, shownGames).map((g) => (
            <li key={g.key}>
              {g.title && (
                // Painikkeet rivittyvät otsikon alle kapealla näytöllä (29.11.2026): aiemmin teksti meni niiden alle.
                <div className="mb-1 flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
                  <span className="min-w-[min(100%,14rem)] flex-1 text-xs font-semibold uppercase tracking-wide text-slate-500"><Art name="cup" /> {g.title}</span>
                  {g.rows[0].link && <InfoLink href={g.rows[0].link} compact />}
                  {lineupFor(g.rows[0].sessionId) && <LineupButton onClick={lineupFor(g.rows[0].sessionId)!} />}
                  {g.rows.some((r) => r.outcome) && <ShareButton sessionId={g.rows[0].sessionId} />}
                </div>
              )}
              <ul className={g.title ? 'border-l-2 border-slate-200 pl-2' : ''}>
                {g.rows.map((r) => (
                  <GameLine key={`${r.sessionId}:${r.index ?? 0}`} r={r} showDate={!g.title} onLineup={g.title ? undefined : lineupFor(r.sessionId)} onEdit={editFor(r.sessionId)} />
                ))}
              </ul>
            </li>
          ))}
        </ul>
        {groups.length > shownGames && (
          <div className="mt-3">
            <ShowMore shown={shownGames} total={groups.length} step={GAME_PAGE} unit="tapahtumaa" onMore={() => setShownGames((n) => n + GAME_PAGE)} onAll={() => setShownGames(groups.length)} />
          </div>
        )}
        {rows.length > 0 && <p className="mt-2 text-xs text-slate-500">Vie Exceliin: kaikki valintoihin osuvat pelit, yksi rivi per peli (CSV-tiedosto, avautuu Excelissä). Tiedosto sisältää lapsen tietoja.</p>}
      </Card>

      {friendlyGroups.length > 0 && (
        <Card title={`Harjoituspelit (${friendlyGroups.length})`}>
          <p className="-mt-1 mb-2 text-xs text-slate-500">Harjoituspeli on tilastoissa (pelien määrä, V–T–H, maalit ja peliaika) vain, jos sille on valittu Mukaan tilastoihin.</p>
          <ul className="space-y-2">
            {friendlyGroups.slice(0, shownFriendly).map((g) => (
              <li key={g.key}>
                <div className="mb-1 flex flex-wrap items-center justify-end gap-x-2 gap-y-1">
                  <span className="min-w-[min(100%,14rem)] flex-1 text-xs font-semibold uppercase tracking-wide text-slate-500"><Art name="friendly" /> Harjoituspeli · {dayLabel(g.rows[0].date)}</span>
                  {g.rows[0].inStats && <span className="rounded-full bg-[var(--surface-sunk)] px-2 py-0.5 text-2xs font-semibold text-slate-700 ring-1 ring-slate-200">Tilastoissa</span>}
                  {g.rows.some((r) => r.outcome) && <ShareButton sessionId={g.key} />}
                  {g.rows[0].link && <InfoLink href={g.rows[0].link} compact />}
                </div>
                <ul className="border-l-2 border-slate-200 pl-2">
                  {g.rows.map((r) => (
                    <GameLine key={`${r.sessionId}:${r.index ?? 0}`} r={r} showDate={false} onEdit={editFor(r.sessionId)} />
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          {friendlyGroups.length > shownFriendly && (
            <div className="mt-3">
              <ShowMore shown={shownFriendly} total={friendlyGroups.length} step={GAME_PAGE} unit="harjoituspeliä" onMore={() => setShownFriendly((n) => n + GAME_PAGE)} onAll={() => setShownFriendly(friendlyGroups.length)} />
            </div>
          )}
        </Card>
      )}

      <div className="space-y-4 @4xl:grid @4xl:grid-cols-2 @4xl:items-start @4xl:gap-4 @4xl:space-y-0">
      {byTeam.length > 1 && <GroupCard title="Oma joukkue" groups={byTeam} />}
      {byOpponent.length > 0 && <GroupCard title="Vastustajat" groups={byOpponent} />}
      {byEvent.length > 0 && <GroupCard title="Turnaukset" groups={byEvent} />}
      {(bySeason.length > 1 || byYear.length > 1) && (
        <Card title="Kaudet ja vuodet">
          <div className="grid gap-3 sm:grid-cols-2">
            <GroupList groups={bySeason} />
            {byYear.length > 1 && <GroupList groups={byYear} />}
          </div>
        </Card>
      )}
      </div>
      </div>
      </div>
      {lineupOf && <LineupView profile={profile} entry={lineupOf} onClose={() => setLineupOf(null)} />}
      <FootballPanel session={editing} type={editing ? data?.types.get(editing.activityTypeId) : undefined} onClose={() => setEditing(null)} />
      <p className="text-center text-xs text-slate-500">Tulokset ovat joukkueen tuloksia eivätkä vaikuta lapsen arvioihin tai muihin mittareihin.</p>
    </div>
  );
}

function GameLine({ r, showDate, onLineup, onEdit }: { r: GameRow; showDate: boolean; onLineup?: () => void; onEdit?: () => void }) {
  const friendly = r.kind === 'friendly';
  // Osan ilman minuutteja (1.1.200): peliaika on arvio eikä ole kentällä-prosentissa; merkitään näkyvästi.
  const partNoMin = r.played === 'part' && (r.playedMin === undefined || r.playedEstimate);
  const Row = onEdit ? 'button' : 'div';
  const scored = r.goalsFor !== undefined && r.goalsAgainst !== undefined;
  const res = r.outcome || (r.internal && scored) ? `${r.goalsFor}–${r.goalsAgainst}` : r.internal ? '–' : r.games > 1 ? `${r.games} peliä` : 'ei tulosta';
  return (
    <li className="border-b border-slate-100 py-2 last:border-0">
      <Row
        {...(onEdit ? { type: 'button' as const, onClick: onEdit, title: 'Muokkaa peliä', 'aria-label': `Muokkaa: ${dayLabel(r.date)} vs ${r.opponent ?? 'vastustaja'}` } : {})}
        className={`flex w-full items-center gap-2 text-left ${onEdit ? 'press -mx-1 rounded-lg px-1 hover:bg-[var(--surface-sunk)]' : ''}`}
      >
      <span className="w-14 shrink-0 text-xs text-slate-600">{showDate ? dayLabel(r.date) : r.index ? `Peli ${r.index}` : friendly ? '' : 'Peli'}</span>
      <span className="min-w-0 flex-1">
        {/* Vastustaja ensin: puhelimella pitkä oman joukkueen nimi katkaisi vastustajan kokonaan pois (1.1.181). */}
        <span className={`block truncate text-sm ${r.internal ? 'text-slate-600' : 'text-slate-900'}`}>
          vs {r.opponent ?? 'vastustaja ?'}
          <span className="text-slate-500"> · {r.team ?? 'Oma joukkue'}</span>
        </span>
        {partNoMin && (
          <span className="mt-0.5 block text-xs font-semibold text-amber-800 dark:text-amber-300">Pelasi osan, minuutit puuttuvat{onEdit ? ' · napauta ja lisää' : ''}</span>
        )}
        {(r.internal || r.playedMin !== undefined || r.time || r.format || r.positions || r.playerGoals || r.homeAway || r.series) && (
          <span className="block text-xs text-slate-500">
            <JoinNodes parts={[
              r.internal && 'seuran sisäinen, ei tuloksissa',
              r.time && `klo ${clockText(r.time)}`,
              r.homeAway && HOME_AWAY_LABEL[r.homeAway],
              r.series,
              r.format,
              r.positions?.map((p) => POSITION_LABEL[p].toLowerCase()).join(', '),
              r.playedMin !== undefined && `pelattu ${r.playedEstimate ? '~' : ''}${r.playedMin} min`,
              r.playerGoals ? (
                <>
                  <Art name="ball" /> {r.playerGoals} {r.playerGoals === 1 ? 'maali' : 'maalia'}
                </>
              ) : undefined,
            ]} />
          </span>
        )}
        {r.note && <span className="block text-xs italic text-slate-600">“{r.note}”</span>}
      </span>
      <span className={`shrink-0 text-sm tabular-nums ${r.outcome ? 'font-semibold text-slate-900' : 'text-slate-500'}`}>{res}</span>
      {r.outcome && <span className="w-6 shrink-0 rounded bg-slate-100 text-center text-xs font-semibold text-slate-700">{OUTCOME_LABEL[r.outcome]}</span>}
      </Row>
      {/* Toiminnot omalla rivillään (24.11.2026): tekstipainikkeet eivät mahtuneet tuloksen viereen. */}
      {showDate && (r.link || (r.outcome && !friendly) || onLineup) && (
        <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-16">
          {onLineup && <LineupButton onClick={onLineup} />}
          {r.outcome && !friendly && <ShareButton sessionId={r.sessionId} />}
          {r.link && <InfoLink href={r.link} compact />}
        </div>
      )}
    </li>
  );
}

function LineupButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={SHARE_PILL} title="Avaa pelipäivän peluutus (lukittuna)">
      <IconUsers size="0.9rem" /> Peluutus
    </button>
  );
}

function ShareButton({ sessionId }: { sessionId: string }) {
  return (
    <button
      type="button"
      onClick={() => openResultShare(sessionId)}
      className={SHARE_PILL}
      title="Tulos kuvana tai videona (esim. Instagram)"
    >
      <IconShare size="0.9rem" /> Tuloskuva
    </button>
  );
}

function SummaryBlock({ s, name, brief }: { s: ReturnType<typeof summarizeGames>; name: string; /** Vain se, mitä pelaajakortissa ei ole. */ brief: boolean }) {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
      {!brief && (
        <>
          <dt className="text-slate-600">Pelit</dt>
          <dd className="text-right tabular-nums">{s.games}</dd>
          <dt className="text-slate-600">Voitot–tasapelit–häviöt</dt>
          <dd className="text-right tabular-nums">
            {s.wins}–{s.draws}–{s.losses}
          </dd>
        </>
      )}
      <dt className="text-slate-600">Maalit (tehdyt–päästetyt)</dt>
      <dd className="text-right tabular-nums">
        {s.goalsFor}–{s.goalsAgainst} ({s.goalDiff > 0 ? '+' : s.goalDiff < 0 ? '−' : '±'}
        {Math.abs(s.goalDiff)})
      </dd>
      {s.noResult > 0 && (
        <>
          <dt className="text-slate-600">Ei tulosta</dt>
          <dd className="text-right tabular-nums">{s.noResult}</dd>
        </>
      )}
      {!brief && s.playerGoalsGames > 0 && (
        <>
          <dt className="text-slate-600">{goalsLabel(name)}</dt>
          <dd className="text-right tabular-nums">
            {s.playerGoals}
            <span className="text-slate-500"> ({s.playerGoalsGames} pelissä)</span>
          </dd>
        </>
      )}
      <dt className="text-slate-600">Peliaika</dt>
      <dd className="text-right tabular-nums">
        {s.playedMinTotal} min{s.playedMinAvg !== null && ` · ka. ${num1(Math.round(s.playedMinAvg * 10) / 10)}/peli`}
      </dd>
    </dl>
  );
}

const PLAYED_TEXT: Record<PlayedState, string> = { full: 'Koko pelin', part: 'Osan', none: 'Ei' };

/** Pelipaikat ja peliaika kausittain (uusin ensin): yhden värin palkit ja suorat arvot. */
function PlayCard({ rows }: { rows: GameRow[] }) {
  const seasons = [...new Set(rows.map((r) => seasonKey(r.date)))].reverse();
  const blocks = seasons.map((k) => ({ key: k, s: playSummary(rows.filter((r) => seasonKey(r.date) === k)) })).filter((b) => b.s.positionGames > 0 || b.s.shareGames > 0);
  if (!blocks.length) return null;
  return (
    <Card title="Pelipaikat ja peliaika">
      <div className="space-y-4">
        {blocks.map(({ key, s }) => (
          <section key={key} aria-label={`${key}: pelipaikat ja peliaika`}>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">{key}</h3>
              <span className="text-xs tabular-nums text-slate-500">
                {s.games} {s.games === 1 ? 'peli' : 'peliä'}
              </span>
            </div>
            {s.share !== null && (
              <p className="mt-1 text-sm text-slate-700">
                Kentällä <strong className="tabular-nums">{Math.round(s.share * 100)} %</strong> peliajasta
              </p>
            )}
            {/* Selite (1.1.199): käyttäjä ei ymmärtänyt lyhyitä "7/10 pelistä tiedossa" ja "osan 3". */}
            {playShareNote(s) && (
              <p className="text-xs leading-relaxed text-slate-500">
                {playShareNote(s)}
                {s.partNoMin > 0 && ' Pelit-listassa ne on merkitty tekstillä "Pelasi osan, minuutit puuttuvat"; napauta peliä ja lisää minuutit tai valitse Koko pelin.'}
              </p>
            )}
            {s.played.full + s.played.part + s.played.none > 0 && (
              <p className="text-xs text-slate-500">
                Pelasiko-merkinnät:{' '}
                {(['full', 'part', 'none'] as const)
                  .filter((k) => s.played[k] > 0)
                  .map((k) => `${PLAYED_TEXT[k]} ${s.played[k]} ${s.played[k] === 1 ? 'peli' : 'peliä'}`)
                  .join(' · ')}
              </p>
            )}
            {s.positionGames > 0 && (
              <ul className="mt-2 space-y-1">
                {POSITIONS.map((p) => {
                  const n = s.positions[p];
                  const pct = Math.round((n / s.positionGames) * 100);
                  return (
                    <li key={p} className="grid grid-cols-[6.5rem_1fr_3.5rem] items-center gap-2 text-xs">
                      <span className="text-slate-700">{POSITION_LABEL[p]}</span>
                      <span className="h-2.5 overflow-hidden rounded-full bg-[var(--viz-track)]" aria-hidden>
                        <span className="block h-full rounded-full bg-[var(--viz-logged)]" style={{ width: `${pct}%` }} />
                      </span>
                      <span className="text-right tabular-nums text-slate-700">
                        {n} <span className="text-slate-500">({pct} %)</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
            {s.positionGames > 0 && s.positionGames < s.games && <p className="mt-1 text-2xs text-slate-500">Pelipaikka merkitty {s.positionGames}/{s.games} peliin; peli lasketaan jokaiselle merkitylle paikalle.</p>}
          </section>
        ))}
      </div>
    </Card>
  );
}

function GroupList({ groups }: { groups: GroupedSummary[] }) {
  return (
    <ul className="divide-y divide-slate-100">
      {groups.map((g) => (
        <li key={g.key} className="py-2">
          <div className="text-sm font-medium text-slate-900">{g.label}</div>
          <div className="text-xs text-slate-600">{resultLine(g.summary)}</div>
        </li>
      ))}
    </ul>
  );
}

/** Ryhmäkortin rivit aluksi (15.12.2026): pelatuimmat ensin, loput "Näytä kaikki" -painikkeella. */
const GROUP_LIMIT = 10;

function GroupCard({ title, groups }: { title: string; groups: GroupedSummary[] }) {
  const [all, setAll] = useState(false);
  const cut = !all && groups.length > GROUP_LIMIT;
  return (
    <Card title={title}>
      <GroupList groups={cut ? groups.slice(0, GROUP_LIMIT) : groups} />
      {groups.length > GROUP_LIMIT && (
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-slate-100 pt-2">
          <span className="text-xs text-slate-500">{cut ? `${GROUP_LIMIT} pelatuinta / ${groups.length}` : `Kaikki ${groups.length}`}</span>
          <Button variant="ghost" className="!px-2 text-sm" onClick={() => setAll(!all)} aria-expanded={all}>
            {cut ? `Näytä kaikki (${groups.length})` : 'Näytä vähemmän'}
          </Button>
        </div>
      )}
    </Card>
  );
}
