// Pelipäivä-kortti (8.12.2026, yksi kortti kaikille): pelipäivänä Jalkapallo-välilehden ylimpänä. Näyttää seuraavan
// tai käynnissä olevan pelin ja ajan alkuun sekä päivän pelit, joista jokaisen tulos kirjataan kortin sisällä
// (lomake aukeaa pelirivin alle; tallennus avaa seuraavan jo pelatun, kirjaamattoman pelin). Valmentajalle, jolla on
// tapahtumaan peluutus, lisäksi Pelikello, Peluutus, Taulu, Paikalla? ja aloituskokoonpano minikentällä (aiemmin
// erillinen valmentajan kortti, 1.1.153). Harjoituspelin pelit, kesto ja tulokset kirjataan samalla tavalla
// (FriendlyEntry). Viikko-näkymässä ei ole enää pikakirjausta; PC:n ilmoitus pelin päättymisestä avaa tämän
// välilehden ja pelin lomakkeen (subscribeGameEntry).
// Paikalla? (1.1.159): ennen päivän ensimmäistä peliä pelaajasirun napautus merkitsee poissa olevaksi (tai takaisin),
// ja suunnitelma lasketaan uudelleen kuten peluutuksessa; Kumoa palauttaa edellisen.

import { GoalMark, JoinNodes } from '../../ui/Art';
import { clockText, toMinutes } from '../../domain/clock';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo, type FixtureEntry } from '../../db/repositories';
import { gameSeconds, halfSeconds, loadClock, mmss } from '../../domain/gameClock';
import { dayGameStatus, gameDayState, untilLabel, type DayState } from '../../domain/gameDay';
import { HOME_AWAY_LABEL, OUTCOME_LABEL, outcomeOf } from '../../domain/football';
import { DEFAULT_PLAY_SHARE } from '../../domain/intensity';
import { gamePlayedMinutes } from '../../domain/lineupActual';
import { displayTeamName } from '../../domain/opponent';
import { opponentHistory } from '../../domain/opponentLibrary';
import { playerName, playerNumber, sortPlayers } from '../../domain/players';
import { defaultGameLength } from '../../domain/tournamentTime';
import type { GameFormat, GameResult, Lineup, Player, Profile, Team, UUID } from '../../domain/types';
import { IconBoard, IconCheck, IconLock, IconPlus, IconUsers } from '../../ui/icons';
import { InfoLink } from '../../ui/InfoLink';
import { logoFor, TeamLogo, useClubLogos } from '../../ui/TeamLogo';
import { today as todayFn } from '../../ui/today';
import { isAway, partGamesText } from '../../domain/lineup';
import { useToast } from '../../ui/Toast';
import { subscribeGameEntry } from '../desktop/settings';
import { FriendlyEntry, useTodayFriendlies, type FriendlyEntryData } from './FriendlyDay';
import { GameClock, LineupView, TacticsBoard } from './lazyPanels';
import { historyLine, useGameRows } from './OpponentHistory';
import { dayPointNow, pruneLineupStorage, savePresent } from './lineupEdit';
import { useLineupIds } from './lineupShared';
import { PitchBoard, positionsFor, type SimPlayer } from './LineupSimulation';
import { GameForm, hasResult, PLAYED_TEXT, useTodayGames, type DayGameEntry } from './TournamentDay';

/** Peluutus tai pelikello auki; vaihto näkymästä toiseen ilman paluuta korttiin. */
export type LineupOpen = { entry: FixtureEntry; mode: 'lineup' | 'clock' | 'board'; game?: number } | null;

export function LineupHost({ profile, open, onChange }: { profile: Profile; open: LineupOpen; onChange: (o: LineupOpen) => void }) {
  if (!open) return null;
  if (open.mode === 'board') return <TacticsBoard profile={profile} entry={open.entry} onClose={() => onChange(null)} />;
  return open.mode === 'clock' ? (
    <GameClock profile={profile} entry={open.entry} startGame={open.game} onClose={() => onChange(null)} onLineup={() => onChange({ entry: open.entry, mode: 'lineup' })} />
  ) : (
    <LineupView profile={profile} entry={open.entry} onClose={() => onChange(null)} />
  );
}

const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};

interface DayItem {
  key: string;
  planId?: UUID;
  entry?: DayGameEntry;
  friendly?: FriendlyEntryData;
  fixture?: FixtureEntry;
}

/** Suljetut pelipäivä-kortit (1.1.199): tämän päivän kohteet tällä laitteella; seuraavana päivänä lista nollautuu. */
const CLOSED_KEY = 'gameDayClosed';
function readClosed(today: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(CLOSED_KEY) ?? 'null') as { date?: string; keys?: string[] } | null;
    return v?.date === today && Array.isArray(v.keys) ? v.keys : [];
  } catch {
    return [];
  }
}
function writeClosed(today: string, keys: string[]): void {
  try {
    if (keys.length) localStorage.setItem(CLOSED_KEY, JSON.stringify({ date: today, keys }));
    else localStorage.removeItem(CLOSED_KEY);
  } catch {
    // Ilman laitteen muistia kortti sulkeutuu vain tämän käynnin ajaksi.
  }
}

const firstTime = (it: DayItem) => it.fixture?.fixture?.games?.[0]?.time ?? it.fixture?.plan.startTime ?? it.entry?.games[0]?.time ?? '99:99';

export function GameDayCard({ profile }: { profile: Profile }) {
  // Päivä luetaan minuutin välein, jotta kortti vaihtuu keskiyöllä, vaikka sovellus olisi auki (auditoinnin L6).
  const [, setMinute] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setMinute((m) => m + 1), 60_000);
    return () => window.clearInterval(id);
  }, []);
  const today = todayFn();
  const coach = profile.coach === true;
  useEffect(() => {
    if (coach) pruneLineupStorage(today);
  }, [coach, today]);
  const ids = useLineupIds(profile);
  const games = useTodayGames(profile.id, today);
  const friendlies = useTodayFriendlies(profile.id, today);
  const fixtures = useLiveQuery(() => repo.listFixtures(profile.id, today, today), [profile.id, today]);
  const [open, setOpen] = useState<LineupOpen>(null);
  const [closed, setClosed] = useState<{ date: string; keys: string[] }>(() => ({ date: today, keys: readClosed(today) }));
  const closedKeys = closed.date === today ? closed.keys : readClosed(today);
  const setClosedKey = (key: string, on: boolean) => {
    const keys = on ? [...new Set([...readClosed(today), key])] : readClosed(today).filter((k) => k !== key);
    writeClosed(today, keys);
    setClosed({ date: today, keys });
  };
  const items = useMemo(() => {
    if (!games || !friendlies || !fixtures) return [];
    const fx = new Map(fixtures.filter((f) => !f.plan.deletedAt).map((f) => [f.plan.id, f]));
    const out: DayItem[] = [
      ...games.map((e) => ({ key: e.key, planId: e.planId, entry: e, fixture: e.planId ? fx.get(e.planId) : undefined })),
      ...friendlies.map((f) => ({ key: f.key, planId: fx.has(f.key) ? f.key : undefined, friendly: f, fixture: fx.get(f.key) })),
    ];
    return out.sort((a, b) => firstTime(a).localeCompare(firstTime(b)));
  }, [games, friendlies, fixtures]);
  return (
    <>
      {items
        .filter((it) => !closedKeys.includes(it.key))
        .map((it) => (
          <DayCard
            key={it.key}
            profile={profile}
            item={it}
            coachLineup={coach && !!it.planId && !!ids?.has(it.planId)}
            onOpen={setOpen}
            toolOpen={open !== null}
            onCloseDay={(on) => setClosedKey(it.key, on)}
          />
        ))}
      <LineupHost profile={profile} open={open} onChange={setOpen} />
    </>
  );
}

function DayCard({
  profile,
  item,
  coachLineup,
  onOpen,
  toolOpen,
  onCloseDay,
}: {
  profile: Profile;
  item: DayItem;
  coachLineup: boolean;
  onOpen: (o: LineupOpen) => void;
  toolOpen: boolean;
  /** Sulje pelipäivä (1.1.199): true piilottaa kortin tältä päivältä, false tuo takaisin (Kumoa). */
  onCloseDay: (closed: boolean) => void;
}) {
  const today = todayFn();
  const toast = useToast();
  const { entry, friendly, planId } = item;
  const fx = item.fixture?.fixture;
  const plan = item.fixture?.plan;
  const lineupRaw = useLiveQuery(() => (planId ? repo.getLineup(planId) : Promise.resolve(undefined)), [planId]);
  const lineup = lineupRaw && !lineupRaw.deletedAt ? lineupRaw : undefined;
  const playersRaw = useLiveQuery(() => (lineup ? repo.listPlayers(lineup.teamId) : Promise.resolve([] as Player[])), [lineup?.teamId]);
  const teams = useLiveQuery(() => (coachLineup ? repo.listTeams(profile.id) : Promise.resolve([] as Team[])), [coachLineup, profile.id]);
  const rows = useGameRows(profile.id);
  const logos = useClubLogos();
  const past = useMemo(() => rows?.filter((r) => r.date < today), [rows, today]);
  const [form, setForm] = useState<number | null>(null);
  const [extra, setExtra] = useState(0);
  const card = useRef<HTMLElement | null>(null);
  // Kellon tila luetaan laitteen muistista: sekunnin välein vain kellon käydessä, muuten puolen minuutin välein,
  // ja aina kellon sulkeutuessa (auditoinnin L6).
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!toolOpen) setTick((t) => t + 1);
  }, [toolOpen]);
  // Ilmoituksen klikkaus: kyseisen pelin lomake auki ja kortti näkyviin.
  const recordable = !!entry;
  useEffect(
    () =>
      subscribeGameEntry(
        (id) => recordable && id === planId,
        (index) => {
          setForm(index);
          window.setTimeout(() => card.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
        },
      ),
    [planId, recordable],
  );

  const tools = coachLineup && lineup && lineup.games.length > 0 && item.fixture ? lineup : undefined;
  const single = entry?.kind === 'game';
  const results: GameResult[] = entry ? [...entry.games, ...Array.from({ length: extra }, () => ({}) as GameResult)] : [];
  // Pelien määrä tilalle: peluutuksesta, kirjattavista peleistä tai otteluohjelmasta.
  const n = tools ? tools.games.length : entry ? entry.games.length : Math.max(fx?.games?.length ?? 0, 1);
  const times = Array.from({ length: Math.max(n, results.length) }, (_, i) => fx?.games?.[i]?.time ?? results[i]?.time ?? (i === 0 ? plan?.startTime : undefined));
  const lengthMin = fx?.gameLengthMin ?? defaultGameLength(fx?.format);
  // Kellon tila vain, kun pelipäivä on tänään alkanut (auditoinnin H1): vanha kokeilu ei näy käynnissä olevana.
  const clock = tools && planId && tools.progress?.date === today ? loadClock(planId) : undefined;
  const byTime = gameDayState(
    Array.from({ length: n }, (_, i) => ({ time: times[i], seconds: tools?.games[i] ? gameSeconds(tools.games[i]) : lengthMin * 60, half: tools?.games[i] ? halfSeconds(tools.games[i]) : undefined })),
    clock,
    Date.now(),
    nowMin(),
  );
  // Kun kaikki tulokset on kirjattu, päivä on valmis kellonajoista riippumatta (paitsi kellon käydessä).
  const allRecorded = !!entry && results.length > 0 && results.every(hasResult);
  const state: DayState = allRecorded && byTime.phase !== 'live' ? { current: n - 1, phase: 'done' } : byTime;
  const fast = state.phase === 'live';
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), fast ? 1000 : 30_000);
    return () => window.clearInterval(id);
  }, [fast]);
  if (!entry && !friendly) return null;

  const timed = !!clock || times.some(Boolean);
  const gi = Math.min(state.current, n - 1);
  // Ilman pelikelloa: alkamisaika on ohi, mutta peli ei ole vielä päättynyt.
  const startedNoClock = state.phase === 'before' && !!times[gi] && toMinutes(times[gi]!) <= nowMin();
  const running = state.phase === 'live' || state.phase === 'paused' || state.phase === 'half' || startedNoClock;
  const oppOf = (i: number) => results[i]?.opponent ?? (single ? fx?.opponent : fx?.games?.[i]?.opponent);
  const label = (i: number) => {
    const o = oppOf(i);
    return single ? (o ? `vs ${displayTeamName(o)}` : 'Ottelu') : `Peli ${i + 1}${o ? ` · ${displayTeamName(o)}` : ''}`;
  };
  const team = tools ? teams?.find((t) => t.id === tools.teamId) : undefined;
  const title = friendly
    ? (fx?.eventName ?? (friendly.opponents.length ? `Harjoituspeli · ${friendly.opponents.map(displayTeamName).join(', ')}` : 'Harjoituspeli'))
    : single
      ? label(0)
      : entry!.name;
  const link = entry?.link ?? friendly?.link;
  const doneCount = results.filter(hasResult).length;
  const r0 = results[0];
  const until = state.phase === 'before' || state.phase === 'between' ? untilLabel(times[gi], nowMin()) : undefined;
  const headline =
    state.phase === 'live'
      ? `Käynnissä ${mmss(state.t ?? 0)}`
      : state.phase === 'half'
        ? 'Puoliaika'
        : state.phase === 'paused'
        ? `Tauko ${mmss(state.t ?? 0)}`
        : state.phase === 'done'
          ? single && r0 && hasResult(r0)
            ? `${r0.goalsFor}–${r0.goalsAgainst}`
            : single
              ? 'Peli pelattu'
              : 'Päivän pelit pelattu'
          : startedNoClock
            ? 'Käynnissä'
            : times[gi]
              ? `Klo ${clockText(times[gi])}`
              : n > 1
                ? `Seuraavana peli ${gi + 1}`
                : 'Tänään';
  const kicker = state.phase === 'done' ? 'Valmis' : running ? 'Nyt' : n > 1 ? 'Seuraava peli' : 'Peli';

  // Ehdotus tarkoiksi minuuteiksi peluutuksesta (8.12.2026): oman lapsen kenttä- ja maalivahtiaika, pelikellon
  // kuittausten mukaan, jos kelloa käytettiin.
  const ownId = playersRaw?.find((p) => p.self && !p.deletedAt)?.id;
  const suggestion = (i: number) => (lineup && ownId ? gamePlayedMinutes(lineup.games, lineup.actual, i, ownId, lineup.present, lineup.gameAway) : undefined);
  const gameLen = (i: number) => lineup?.games[i]?.segments.reduce((a, s) => a + s.minutes, 0);
  const share = `~${Math.round((entry?.playShare ?? DEFAULT_PLAY_SHARE) * 100)} %`;
  /** Pelattu peli (ajan tai kellon mukaan); ilman aikoja kaikki pelit. */
  const played = (i: number) => !timed || (i < n && dayGameStatus(i, state) === 'played');

  const save = async (index: number, result: GameResult) => {
    if (!entry) return;
    const r = single ? await repo.recordGameResult(entry.target, result, today) : await repo.recordTournamentGame(entry.target, index, result, today);
    const after = results.map((g, k) => (k === index ? result : g));
    const next = after.findIndex((g, k) => k > index && !hasResult(g) && played(k));
    setForm(next >= 0 ? next : null);
    if (r.created) {
      toast(`${entry.name} kirjattu · ${single ? 'tulos' : `peli ${index + 1}`} tallennettu`, { label: 'Kumoa', run: () => repo.undoConfirm([r.sessionId]) }, 'success');
    } else toast(single ? 'Tulos tallennettu' : `Peli ${index + 1} tallennettu`, undefined, 'success');
  };

  // Sulje pelipäivä (1.1.199, käyttäjän toive): peluutus lukitaan ja jää talteen; Tulokset-sivulta sen saa auki.
  const closeDay = async () => {
    const lockIt = !!tools && !tools.locked && !!planId;
    try {
      if (lockIt) await repo.updateLineup(planId!, (cur) => ({ ...(cur ?? tools!), locked: true }));
    } catch {
      // Kortti sulkeutuu silti; lukituksen voi tehdä peluutuksessa.
    }
    onCloseDay(true);
    toast(tools ? 'Pelipäivä suljettu. Peluutus on tallessa lukittuna: Tulokset-sivun Peluutus-painike avaa sen.' : 'Pelipäivä suljettu', {
      label: 'Kumoa',
      run: () => {
        onCloseDay(false);
        if (lockIt) void repo.updateLineup(planId!, (cur) => ({ ...(cur ?? tools!), locked: undefined }));
      },
    });
  };

  // Valmentajan työkalut ja aloituskokoonpano.
  const players: SimPlayer[] = tools
    ? (playersRaw ?? [])
        .filter((p) => tools.present.includes(p.id) && !isAway(tools.gameAway, gi, p.id))
        .map((p) => ({ id: p.id, name: playerName(p, profile), number: playerNumber(p, profile), foot: p.foot, inverted: p.inverted, side: tools.sides?.[p.id] }))
    : [];
  const seg = tools?.games[gi]?.segments[0];
  const order = new Map(players.map((p, i) => [p.id, i]));
  const pitch = tools && state.phase !== 'done' && seg ? { pos: positionsFor(seg, players, order), seg } : undefined;

  const list = entry ? (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-2xs font-bold uppercase tracking-[0.16em] text-[#ffffff]/55">
        <span>{single ? 'Tulos' : 'Päivän pelit'}</span>
        {!single && (
          <span className="tabular-nums">
            {doneCount}/{results.length} kirjattu
          </span>
        )}
      </div>
      <ol className="grid gap-1.5" aria-label="Päivän pelit">
        {results.map((g, i) => {
          const st = i < n ? dayGameStatus(i, state) : 'later';
          const rec = hasResult(g);
          const now = st === 'now' && running;
          const o = rec ? outcomeOf(g.goalsFor, g.goalsAgainst) : undefined;
          const opp = oppOf(i);
          const h = !rec && past && opp ? historyLine(opponentHistory(past, opp)) : undefined;
          const sub = rec
            ? [g.playerGoals ? <>{profile.name} <GoalMark n={g.playerGoals} /></> : '', g.played ? PLAYED_TEXT[g.played] : g.playedMin !== undefined ? `pelasi ${g.playedMin} min` : ''].filter(Boolean)
            : [single && fx?.homeAway && HOME_AWAY_LABEL[fx.homeAway], h].filter(Boolean);
          const ask = !rec && (played(i) || now || state.phase === 'done');
          return (
            <li key={i} className={`min-w-0 rounded-xl ${form === i ? 'bg-[#ffffff]/[0.07] ring-1 ring-[#ffffff]/15' : now ? 'bg-[#ffffff]/[0.1] ring-1 ring-[#86efac]/40' : ''}`}>
              <div className="flex min-h-12 items-center gap-2.5 px-2.5 py-1.5">
                {single ? (
                  opp ? <TeamLogo logo={logoFor(logos, opp)} name={opp} size="sm" /> : null
                ) : (
                  <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${rec ? 'bg-[#86efac] text-[#052e16]' : st === 'now' ? 'bg-[#ffffff] text-[#0d2a1c]' : 'bg-[#ffffff]/10 text-[#ffffff]/70'}`}>
                    {rec ? <IconCheck size="0.85rem" /> : i + 1}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className={`truncate text-sm font-semibold ${st === 'played' && !rec ? 'text-[#ffffff]/75' : ''}`}>{single ? (rec ? 'Tulos' : (fx?.location ?? 'Ottelu')) : label(i)}</div>
                  {sub.length > 0 && <div className="art-on-dark truncate text-xs text-[#ffffff]/60"><JoinNodes parts={sub} /></div>}
                </div>
                <span className="shrink-0 text-right tabular-nums">
                  {rec ? (
                    <span className="inline-flex items-baseline gap-1.5">
                      <span className="text-base font-bold">
                        {g.goalsFor}–{g.goalsAgainst}
                      </span>
                      {o && <span className="text-xs font-bold text-[#86efac]">{OUTCOME_LABEL[o]}</span>}
                    </span>
                  ) : now ? (
                    <span className="text-xs font-semibold text-[#86efac]">{state.phase === 'half' ? 'Puoliaika' : state.phase === 'paused' ? 'Tauko' : 'Käynnissä'}</span>
                  ) : single ? null : (
                    <span className="text-xs font-semibold text-[#ffffff]/65">{clockText(times[i]) ?? ''}</span>
                  )}
                </span>
                {form !== i && (
                  <button
                    type="button"
                    onClick={() => setForm(i)}
                    aria-label={`${rec ? 'Muokkaa' : 'Kirjaa'}: ${label(i)}`}
                    className={`press min-h-10 shrink-0 rounded-xl px-3 text-sm font-bold ${
                      rec
                        ? 'text-[#86efac] hover:bg-[#ffffff]/[0.08]'
                        : ask
                          ? 'bg-[#22c55e] font-extrabold text-[#052e16] shadow-[0_8px_20px_-12px_rgb(34_197_94/0.9)]'
                          : 'bg-[#ffffff]/[0.08] ring-1 ring-[#ffffff]/20 hover:bg-[#ffffff]/[0.14]'
                    }`}
                  >
                    {rec ? 'Muokkaa' : single ? 'Kirjaa tulos' : 'Kirjaa'}
                  </button>
                )}
              </div>
              {form === i && (
                // Lomake sovelluksen tummalla teemalla (.dark), jotta se sopii kortin vihreälle pohjalle.
                <div className="dark px-2.5 pb-3 text-slate-900">
                  <GameForm key={i} game={g} profile={profile} share={share} suggestion={suggestion(i)} gameMin={gameLen(i)} onSave={(r) => save(i, r)} onCancel={() => setForm(null)} />
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {!single && (
        <button
          type="button"
          onClick={() => {
            setExtra((x) => x + 1);
            setForm(results.length);
          }}
          className="press mt-1 inline-flex min-h-10 items-center gap-1 rounded-xl px-2.5 text-sm font-semibold text-[#86efac] hover:bg-[#ffffff]/[0.08]"
        >
          <IconPlus size="1rem" /> Lisää peli
        </button>
      )}
    </div>
  ) : friendly ? (
    <div className="dark min-w-0 rounded-2xl bg-[#000000]/20 p-3 text-slate-900 ring-1 ring-[#ffffff]/10">
      <FriendlyEntry entry={friendly} profile={profile} today={today} onDone={() => undefined} bare />
    </div>
  ) : null;

  return (
    <section
      ref={card}
      className="anim-rise scroll-mt-4 overflow-hidden rounded-3xl text-[#f8fafc] shadow-[0_18px_40px_-22px_rgb(6_40_24/0.9)] ring-1 ring-[#ffffff]/10"
      style={{ background: 'radial-gradient(120% 90% at 0% 0%, #1d5a3a 0%, #0d2a1c 55%, #07160f 100%)' }}
      aria-label="Pelipäivä"
    >
      <div className="grid gap-4 p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-6">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-2xs font-bold uppercase tracking-[0.2em] text-[#86efac]">
              <span className={`size-2 rounded-full bg-current ${state.phase === 'live' ? 'live-dot' : ''}`} /> Pelipäivä
              {link && <InfoLink href={link} compact className="ml-auto" />}
            </div>
            <h2 className="mt-1 truncate font-display text-lg font-semibold leading-tight">
              {title}
              {team ? <span className="font-normal text-[#ffffff]/65"> · {displayTeamName(team.name)}</span> : null}
            </h2>
          </div>

          <div className="rounded-2xl bg-[#ffffff]/[0.06] p-3 ring-1 ring-[#ffffff]/10">
            <div className="text-2xs font-bold uppercase tracking-[0.16em] text-[#ffffff]/55">
              {kicker}
              {n > 1 && state.phase !== 'done' ? ` · ${label(gi)}` : ''}
            </div>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3">
              <span className="clock-face text-4xl leading-none">{headline}</span>
              {until && <span className="text-sm font-semibold text-[#ffffff]/70">alkuun {until}</span>}
              {state.phase === 'done' && single && r0 && hasResult(r0) && outcomeOf(r0.goalsFor, r0.goalsAgainst) && (
                <span className="text-sm font-semibold text-[#ffffff]/70">{{ W: 'Voitto', D: 'Tasapeli', L: 'Tappio' }[outcomeOf(r0.goalsFor, r0.goalsAgainst)!]}</span>
              )}
            </div>
          </div>

          {tools && item.fixture && (
            <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-2">
              <button
                type="button"
                onClick={() => onOpen({ entry: item.fixture!, mode: 'clock', game: state.phase === 'done' ? undefined : gi })}
                className="press min-h-14 min-w-0 rounded-2xl bg-[#22c55e] px-2 text-base min-[400px]:px-4 font-extrabold text-[#052e16] shadow-[0_10px_24px_-12px_rgb(34_197_94/0.9)]"
              >
                Pelikello
              </button>
              <button type="button" onClick={() => onOpen({ entry: item.fixture!, mode: 'lineup' })} className="press inline-flex min-h-14 min-w-0 items-center justify-center gap-2 rounded-2xl bg-[#ffffff]/[0.1] px-2 text-base font-bold ring-1 ring-[#ffffff]/20 hover:bg-[#ffffff]/[0.16] min-[400px]:px-4">
                {/* Kapealla puhelimella (alle 400 px) ilman kuvaketta, jotta kolme painiketta mahtuu riville. */}
                <span className="hidden min-[400px]:inline-flex"><IconUsers size="1.15rem" /></span> Peluutus
              </button>
              <button type="button" onClick={() => onOpen({ entry: item.fixture!, mode: 'board' })} className="press inline-flex min-h-14 min-w-0 items-center justify-center gap-2 rounded-2xl bg-[#ffffff]/[0.1] px-2 text-base font-bold ring-1 ring-[#ffffff]/20 hover:bg-[#ffffff]/[0.16] min-[400px]:px-3" aria-label="Taktiikkataulu">
                <span className="hidden min-[400px]:inline-flex"><IconBoard size="1.2rem" /></span> Taulu
              </button>
            </div>
          )}

          {tools && planId && playersRaw && state.phase === 'before' && state.current === 0 && !startedNoClock && !dayPointNow(tools, planId) && (
            <PresentRow profile={profile} lineup={tools} players={playersRaw} format={fx?.format ?? team?.format ?? tools.format} />
          )}

          {pitch && list}

          {state.phase === 'done' && (
            <button
              type="button"
              onClick={() => void closeDay()}
              className="press inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl px-3.5 text-sm font-semibold text-[#ffffff]/85 ring-1 ring-[#ffffff]/20 hover:bg-[#ffffff]/[0.08]"
              title={tools ? 'Piilota kortti tältä päivältä; peluutus lukitaan ja jää talteen' : 'Piilota kortti tältä päivältä'}
            >
              <IconCheck size="1rem" /> Sulje pelipäivä
            </button>
          )}
        </div>

        {pitch ? (
          <figure className="min-w-0 self-center">
            <figcaption className="mb-2 flex items-baseline justify-between gap-2 text-2xs font-bold uppercase tracking-[0.16em] text-[#ffffff]/55">
              <span>Aloituskokoonpano{n === 1 ? '' : ` · peli ${gi + 1}`}</span>
              <span className="tabular-nums">{formationOf(pitch.seg)}</span>
            </figcaption>
            <PitchBoard players={players} pos={pitch.pos} className="mx-auto max-w-[34rem]" />
          </figure>
        ) : (
          list
        )}
      </div>
    </section>
  );
}

/** Paikalla?: kaikki joukkueen pelaajat; poissa olevat yliviivattuina. Napautus laskee päivän uudelleen. */
function PresentRow({ profile, lineup, players, format }: { profile: Profile; lineup: Lineup; players: Player[]; format?: GameFormat }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  // Vain peluutukseen valitut (8.12.2026, käyttäjän toive): mukana olevat ja tästä rivistä pois merkityt.
  const sorted = useMemo(() => {
    const chosen = new Set([...lineup.present, ...(lineup.away ?? [])]);
    return sortPlayers(
      players.filter((p) => chosen.has(p.id) && !p.deletedAt),
      profile,
    );
  }, [players, profile, lineup.present, lineup.away]);
  const present = new Set(lineup.present);
  const inCount = sorted.filter((p) => present.has(p.id)).length;
  const toggle = async (id: UUID) => {
    if (busy || !format) return;
    if (lineup.locked) {
      toast('Peluutus on lukittu. Avaa lukitus Peluutuksessa, jos joku ei tule.');
      return;
    }
    const on = present.has(id);
    const next = on ? lineup.present.filter((x) => x !== id) : [...lineup.present, id];
    const p = sorted.find((x) => x.id === id);
    const nm = p ? playerName(p, profile) : '';
    const prev = lineup;
    setBusy(true);
    try {
      await savePresent(lineup, sorted, format, next);
      toast(on ? `${nm} pois · suunnitelma laskettu uudelleen` : `${nm} mukana · suunnitelma laskettu uudelleen`, { label: 'Kumoa', run: () => void repo.saveLineup(prev) });
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="rounded-2xl bg-[#ffffff]/[0.04] p-3 ring-1 ring-[#ffffff]/12" aria-label="Paikalla?">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-bold">Paikalla?</span>
        <span className="text-xs font-semibold tabular-nums text-[#ffffff]/65">
          {inCount}/{sorted.length} paikalla
        </span>
      </div>
      <p className="mt-0.5 text-xs text-[#ffffff]/55">
        {lineup.locked ? (
          <>
            <IconLock size="0.8rem" className="mr-1 inline -translate-y-px" />
            Peluutus on lukittu. Avaa lukitus Peluutuksessa, jos joku ei tule.
          </>
        ) : (
          'Napauta, jos joku ei tule. Suunnitelma lasketaan uudelleen.'
        )}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {sorted.map((p) => {
          const on = present.has(p.id);
          const n = playerNumber(p, profile);
          const nm = playerName(p, profile);
          const part = on ? partGamesText(lineup.gameAway, lineup.games.length, p.id) : undefined;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => void toggle(p.id)}
              disabled={busy}
              aria-pressed={on}
              aria-label={`${nm}: ${on ? `paikalla${part ? ` (${part})` : ''}, merkitse poissa olevaksi` : 'poissa, merkitse paikalla olevaksi'}`}
              className={`press flex h-9 items-center gap-1.5 rounded-full pl-0.5 pr-2.5 text-sm font-semibold ring-1 disabled:opacity-60 ${
                on ? 'bg-[#ffffff]/[0.08] text-[#f8fafc] ring-[#ffffff]/15' : 'bg-[#f87171]/[0.12] text-[#f8fafc]/55 line-through ring-[#f87171]/45'
              }`}
            >
              <span className={`clock-face grid size-7 place-items-center rounded-full pt-[0.08em] text-base leading-none no-underline ${on ? 'bg-[#e2e8f0] text-[#1e293b]' : 'bg-[#f87171]/30 text-[#fecaca]'}`}>
                {n ?? nm.slice(0, 1)}
              </span>
              {nm}
              {part && <span className="text-xs font-medium text-[#ffffff]/65">{part}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const formationOf = (s: Lineup['games'][number]['segments'][number]) => `${s.def.length}-${s.mid.length}-${s.fwd.length}`;
