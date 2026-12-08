// Pelipäivä-kortti (1.1.153, jatkosuunnitelman vaihe 2): valmentajan peli- tai turnauspäivänä Jalkapallo-välilehden
// ylimpänä. Näyttää käynnissä olevan tai seuraavan pelin ajan ja aloituskokoonpanon minikentällä, isot Pelikello- ja
// Peluutus-painikkeet sekä päivän pelit ja missä mennään (pelikellon tallennetusta tilasta tai otteluohjelmasta).
// Paikalla? (1.1.159): ennen päivän ensimmäistä peliä pelaajasirun napautus merkitsee poissa olevaksi (tai takaisin),
// ja suunnitelma lasketaan uudelleen kuten peluutuksessa; Kumoa palauttaa edellisen.

import { clockText } from '../../domain/clock';
import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo, type FixtureEntry } from '../../db/repositories';
import { gameSeconds, loadClock, mmss } from '../../domain/gameClock';
import { dayGameStatus, gameDayState, untilLabel, type DayState } from '../../domain/gameDay';
import { displayTeamName } from '../../domain/opponent';
import { playerName, playerNumber, sortPlayers } from '../../domain/players';
import type { GameFormat, Lineup, Player, Profile, UUID } from '../../domain/types';
import { IconBoard, IconCheck, IconPencil, IconUsers } from '../../ui/icons';
import { today as todayFn } from '../../ui/today';
import { useToast } from '../../ui/Toast';
import { GameClock } from './GameClock';
import { TacticsBoard } from './TacticsBoard';
import { dayPointNow, pruneLineupStorage, savePresent } from './lineupEdit';
import { gamesOf, LineupView, useLineupIds } from './LineupView';
import { PitchBoard, positionsFor, type SimPlayer } from './LineupSimulation';
import { QuickRecordSheet, useQuickRecordStatus } from './TournamentDay';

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
const timeLabel = (t?: string) => clockText(t);

export function CoachDayCard({ profile }: { profile: Profile }) {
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
  const fixtures = useLiveQuery(() => (coach ? repo.listFixtures(profile.id, today, today) : Promise.resolve([] as FixtureEntry[])), [coach, profile.id, today]);
  const entries = useMemo(() => (fixtures ?? []).filter((e) => !e.plan.deletedAt && ids?.has(e.plan.id)), [fixtures, ids]);
  const [open, setOpen] = useState<LineupOpen>(null);
  if (!coach || !entries.length) return <LineupHost profile={profile} open={open} onChange={setOpen} />;
  return (
    <>
      {entries.map((e) => (
        <DayEntry key={e.plan.id} profile={profile} entry={e} onOpen={setOpen} clockOpen={open !== null} />
      ))}
      <LineupHost profile={profile} open={open} onChange={setOpen} />
    </>
  );
}

function DayEntry({ profile, entry, onOpen, clockOpen }: { profile: Profile; entry: FixtureEntry; onOpen: (o: LineupOpen) => void; clockOpen: boolean }) {
  const planId = entry.plan.id;
  const today = todayFn();
  const lineup = useLiveQuery(() => repo.getLineup(planId), [planId]);
  const playersRaw = useLiveQuery(() => (lineup ? repo.listPlayers(lineup.teamId) : Promise.resolve([] as Player[])), [lineup?.teamId]);
  const teams = useLiveQuery(() => repo.listTeams(profile.id), [profile.id]);
  // Pikakirjaus tästä kortista (2.12.2026): Jalkapallo-välilehdellä ei erillistä pikakirjauskorttia samalle pelille.
  const record = useQuickRecordStatus(profile.id, today, planId);
  const [recordOpen, setRecordOpen] = useState(false);
  // Kellon tila luetaan laitteen muistista: sekunnin välein vain kellon käydessä, muuten puolen minuutin välein,
  // ja aina kellon sulkeutuessa (auditoinnin L6).
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!clockOpen) setTick((t) => t + 1);
  }, [clockOpen]);

  const labels = gamesOf(entry).map((g) => g.label);
  const plan = lineup?.games;
  const times = labels.map((_, i) => entry.fixture?.games?.[i]?.time ?? (i === 0 ? entry.plan.startTime : undefined));
  const state: DayState | undefined = useMemo(
    // Kellon tila vain, kun pelipäivä on tänään alkanut (auditoinnin H1): vanha kokeilu ei näy käynnissä olevana.
    () =>
      plan
        ? gameDayState(
            plan.map((g, i) => ({ time: times[i], seconds: gameSeconds(g) })),
            lineup?.progress?.date === today ? loadClock(planId) : undefined,
            Date.now(),
            nowMin(),
          )
        : undefined,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [plan, planId, tick, times.join(), lineup?.progress?.date],
  );
  const fast = state?.phase === 'live';
  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), fast ? 1000 : 30_000);
    return () => window.clearInterval(id);
  }, [fast]);
  if (!lineup || !plan?.length || !playersRaw || !state) return null;

  const team = teams?.find((t) => t.id === lineup.teamId);
  const players: SimPlayer[] = playersRaw
    .filter((p) => lineup.present.includes(p.id))
    .map((p) => ({ id: p.id, name: playerName(p, profile), number: playerNumber(p, profile), foot: p.foot, inverted: p.inverted, side: lineup.sides?.[p.id] }));
  const gi = Math.min(state.current, plan.length - 1);
  const game = plan[gi];
  const seg = game.segments[0];
  const order = new Map(players.map((p, i) => [p.id, i]));
  const pos = seg ? positionsFor(seg, players, order) : new Map();
  const title = entry.fixture?.eventName ?? (entry.fixture?.opponent ? `vs ${displayTeamName(entry.fixture.opponent)}` : 'Peli');
  const until = state.phase === 'before' || state.phase === 'between' ? untilLabel(times[gi], nowMin()) : undefined;
  const headline =
    state.phase === 'live'
      ? `Käynnissä ${mmss(state.t ?? 0)}`
      : state.phase === 'paused'
        ? `Tauko ${mmss(state.t ?? 0)}`
        : state.phase === 'done'
          ? 'Päivän pelit pelattu'
          : times[gi]
            ? `Klo ${timeLabel(times[gi])}`
            : plan.length > 1
              ? `Seuraavana peli ${gi + 1}`
              : 'Tänään';
  const single = plan.length === 1;

  return (
    <section
      className="anim-rise overflow-hidden rounded-3xl text-[#f8fafc] shadow-[0_18px_40px_-22px_rgb(6_40_24/0.9)] ring-1 ring-[#ffffff]/10"
      style={{ background: 'radial-gradient(120% 90% at 0% 0%, #1d5a3a 0%, #0d2a1c 55%, #07160f 100%)' }}
      aria-label="Pelipäivä"
    >
      <div className="grid gap-4 p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-6">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#86efac]">
              <span className={`size-2 rounded-full bg-current ${state.phase === 'live' ? 'live-dot' : ''}`} /> Pelipäivä
            </div>
            <h2 className="mt-1 truncate font-display text-lg font-semibold leading-tight">
              {title}
              {team ? <span className="font-normal text-[#ffffff]/65"> · {displayTeamName(team.name)}</span> : null}
            </h2>
          </div>

          <div className="rounded-2xl bg-[#ffffff]/[0.06] p-3 ring-1 ring-[#ffffff]/10">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#ffffff]/55">
              {state.phase === 'done' ? 'Valmis' : state.phase === 'live' || state.phase === 'paused' ? 'Nyt' : 'Seuraava peli'}
              {!single && state.phase !== 'done' ? ` · ${labels[gi]}` : ''}
            </div>
            <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3">
              <span className="clock-face text-[2.6rem] leading-none">{headline}</span>
              {until && <span className="text-sm font-semibold text-[#ffffff]/70">alkuun {until}</span>}
            </div>
          </div>

          <div className="grid grid-cols-[1.2fr_1fr_1fr] gap-2">
            <button
              type="button"
              onClick={() => onOpen({ entry, mode: 'clock', game: state.phase === 'done' ? undefined : gi })}
              className="press min-h-14 min-w-0 rounded-2xl bg-[#22c55e] px-2 text-base min-[400px]:px-4 font-extrabold text-[#052e16] shadow-[0_10px_24px_-12px_rgb(34_197_94/0.9)]"
            >
              Pelikello
            </button>
            <button type="button" onClick={() => onOpen({ entry, mode: 'lineup' })} className="press inline-flex min-h-14 min-w-0 items-center justify-center gap-2 rounded-2xl bg-[#ffffff]/[0.1] px-2 text-base font-bold ring-1 ring-[#ffffff]/20 hover:bg-[#ffffff]/[0.16] min-[400px]:px-4">
              {/* Kapealla puhelimella (alle 400 px) ilman kuvaketta, jotta kolme painiketta mahtuu riville. */}
              <span className="hidden min-[400px]:inline-flex"><IconUsers size="1.15rem" /></span> Peluutus
            </button>
            <button type="button" onClick={() => onOpen({ entry, mode: 'board' })} className="press inline-flex min-h-14 min-w-0 items-center justify-center gap-2 rounded-2xl bg-[#ffffff]/[0.1] px-2 text-base font-bold ring-1 ring-[#ffffff]/20 hover:bg-[#ffffff]/[0.16] min-[400px]:px-3" aria-label="Taktiikkataulu">
              <span className="hidden min-[400px]:inline-flex"><IconBoard size="1.2rem" /></span> Taulu
            </button>
          </div>

          {record && (record.done > 0 || !(state.phase === 'before' && state.current === 0)) && (
            <button
              type="button"
              onClick={() => setRecordOpen(true)}
              className="press inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-[#ffffff]/[0.06] px-3 text-sm font-bold ring-1 ring-[#ffffff]/15 hover:bg-[#ffffff]/[0.12]"
            >
              <IconPencil size="1rem" />
              {record.single
                ? record.done
                  ? `Tulos ${record.games[0]?.goalsFor}–${record.games[0]?.goalsAgainst} · Muokkaa`
                  : 'Kirjaa tulos'
                : `Kirjaa tulokset · ${record.done}/${record.total}`}
            </button>
          )}

          {state.phase === 'before' && state.current === 0 && !dayPointNow(lineup, planId) && (
            <PresentRow profile={profile} lineup={lineup} players={playersRaw} format={entry.fixture?.format ?? team?.format ?? lineup.format} />
          )}

          {!single && (
            <ol className="grid gap-1.5" aria-label="Päivän pelit">
              {plan.map((_, i) => {
                const st = dayGameStatus(i, state);
                return (
                  <li key={i} className={`flex min-h-10 items-center gap-2.5 rounded-xl px-2.5 text-sm ${st === 'now' ? 'bg-[#ffffff]/[0.1] ring-1 ring-[#86efac]/40' : ''}`}>
                    <span className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${st === 'played' ? 'bg-[#86efac] text-[#052e16]' : st === 'now' ? 'bg-[#ffffff] text-[#0d2a1c]' : 'bg-[#ffffff]/10 text-[#ffffff]/70'}`}>
                      {st === 'played' ? <IconCheck size="0.85rem" /> : i + 1}
                    </span>
                    <span className={`min-w-0 flex-1 truncate ${st === 'played' ? 'text-[#ffffff]/55' : 'font-semibold'}`}>{labels[i]}</span>
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-[#ffffff]/65">
                      {st === 'played' ? (record?.games[i]?.goalsFor !== undefined && record.games[i]?.goalsAgainst !== undefined ? `${record.games[i].goalsFor}–${record.games[i].goalsAgainst}` : 'Pelattu') : st === 'now' && (state.phase === 'live' || state.phase === 'paused') ? (state.phase === 'live' ? 'Käynnissä' : 'Tauko') : (timeLabel(times[i]) ?? '')}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {state.phase !== 'done' && seg && (
          <figure className="min-w-0 self-center">
            <figcaption className="mb-2 flex items-baseline justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-[#ffffff]/55">
              <span>Aloituskokoonpano{single ? '' : ` · peli ${gi + 1}`}</span>
              <span className="tabular-nums">{formationOf(seg)}</span>
            </figcaption>
            <PitchBoard players={players} pos={pos} className="mx-auto max-w-[34rem]" />
          </figure>
        )}
      </div>
      <QuickRecordSheet profile={profile} today={today} planId={planId} open={recordOpen} onClose={() => setRecordOpen(false)} />
    </section>
  );
}

/** Paikalla?: kaikki joukkueen pelaajat; poissa olevat yliviivattuina. Napautus laskee päivän uudelleen. */
function PresentRow({ profile, lineup, players, format }: { profile: Profile; lineup: Lineup; players: Player[]; format?: GameFormat }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const sorted = useMemo(() => sortPlayers(players, profile), [players, profile]);
  const present = new Set(lineup.present);
  const inCount = sorted.filter((p) => present.has(p.id)).length;
  const toggle = async (id: UUID) => {
    if (busy || !format) return;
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
      <p className="mt-0.5 text-xs text-[#ffffff]/55">Napauta, jos joku ei tule. Suunnitelma lasketaan uudelleen.</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {sorted.map((p) => {
          const on = present.has(p.id);
          const n = playerNumber(p, profile);
          const nm = playerName(p, profile);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => void toggle(p.id)}
              disabled={busy}
              aria-pressed={on}
              aria-label={`${nm}: ${on ? 'paikalla, merkitse poissa olevaksi' : 'poissa, merkitse paikalla olevaksi'}`}
              className={`press flex h-9 items-center gap-1.5 rounded-full pl-0.5 pr-2.5 text-[13px] font-semibold ring-1 disabled:opacity-60 ${
                on ? 'bg-[#ffffff]/[0.08] text-[#f8fafc] ring-[#ffffff]/15' : 'bg-[#f87171]/[0.12] text-[#f8fafc]/55 line-through ring-[#f87171]/45'
              }`}
            >
              <span className={`clock-face grid size-7 place-items-center rounded-full pt-[0.08em] text-base leading-none no-underline ${on ? 'bg-[#e2e8f0] text-[#1e293b]' : 'bg-[#f87171]/30 text-[#fecaca]'}`}>
                {n ?? nm.slice(0, 1)}
              </span>
              {nm}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const formationOf = (s: Lineup['games'][number]['segments'][number]) => `${s.def.length}-${s.mid.length}-${s.fwd.length}`;
