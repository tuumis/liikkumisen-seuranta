// Pelipäivän pikakirjaus (SPEC 16): Viikko-näkymässä (ja Jalkapallo-välilehdellä, 24.11.2026) pelipäivänä
// kortti, jolla pelin tulos, oman pelaajan maalit ja peliaika kirjataan isoilla painikkeilla heti pelin
// jälkeen. Turnauksessa ensimmäinen tulos kuittaa turnauksen ja myöhemmät päivittävät saman kirjauksen
// pelirivin; yksittäinen peli (24.11.2026) kuitataan tuloksen tallennuksella. PC:n ilmoitus pelin
// päättymisestä avaa pelin lomakkeen suoraan (requestGameEntry). Valmis-painike (28.11.2026) piilottaa kortin
// siltä päivältä tällä laitteella; yksittäisen pelin kortti piiloutuu itsestään, kun tulos on kirjattu.

import { clockText } from '../../domain/clock';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { HOME_AWAY_LABEL, OUTCOME_LABEL, outcomeOf } from '../../domain/football';
import { DEFAULT_PLAY_SHARE } from '../../domain/intensity';
import { opponentHistory } from '../../domain/opponentLibrary';
import { displayTeamName } from '../../domain/opponent';
import type { GameResult, ISODate, PlayedState, Profile, UUID } from '../../domain/types';
import { repo } from '../../db/repositories';
import { Button, inputClass } from '../../ui/components';
import { InfoLink } from '../../ui/InfoLink';
import { useToast } from '../../ui/Toast';
import { logoFor, TeamLogo, useClubLogos } from '../../ui/TeamLogo';
import { ExactMinutes, GoalStepper, PlayedChips } from '../football/FootballPanel';
import { gamePlayedMinutes } from '../../domain/lineupActual';
import { subscribeGameEntry, watchGameRequests } from '../desktop/settings';
import { FriendlyEntry, useTodayFriendlies } from './FriendlyDay';
import { historyLine, useGameRows } from './OpponentHistory';
import { IconPlus } from '../../ui/icons';
import { DoneButton } from './DoneButton';
import { Sheet } from '../../ui/Sheet';

const TOURNAMENT = 't:football_tournament';
const GAME = 't:football_game';
const PLAYED_TEXT: Record<PlayedState, string> = { none: 'ei pelannut', part: 'osan', full: 'koko pelin' };

type Target = { planId: UUID } | { sessionId: UUID };
interface Entry {
  key: string;
  kind: 'tournament' | 'game';
  /** Kalenterin suunnitelma (ilmoituksen pyyntö osoittaa tähän). */
  planId?: UUID;
  target: Target;
  name: string;
  games: GameResult[];
  playShare?: number;
  link?: string;
}

/** Tämän päivän turnaukset ja pelit: kuittaamattomat suunnitelmat (kalenterista) ja kirjatut kerrat. */
export function useTodayGames(profileId: UUID, today: ISODate): Entry[] | undefined {
  return useLiveQuery(async () => {
    const types = await repo.listActivityTypes({ includeArchived: true });
    const kindOf = new Map(types.filter((t) => t.footballKind === 'tournament' || t.footballKind === 'game').map((t) => [t.id, t.footballKind as 'tournament' | 'game']));
    const sessions = (await repo.sessionsInRange(profileId, today, today)).filter((s) => !s.deletedAt && kindOf.has(s.activityTypeId));
    const details = await repo.footballDetailsFor(sessions.map((s) => s.id));
    const out: Entry[] = sessions.map((s) => {
      const fd = details.get(s.id);
      if (kindOf.get(s.activityTypeId) === 'game') {
        const g: GameResult = {
          ...(fd?.opponent ? { opponent: fd.opponent } : {}),
          ...(fd?.goalsFor !== undefined ? { goalsFor: fd.goalsFor } : {}),
          ...(fd?.goalsAgainst !== undefined ? { goalsAgainst: fd.goalsAgainst } : {}),
          ...(fd?.playerGoals !== undefined ? { playerGoals: fd.playerGoals } : {}),
          ...(fd?.played ? { played: fd.played } : {}),
          // Tarkat minuutit (8.12.2026): vain kun Pelasiko-valintaa ei ole (valinta laskee minuutit itse).
          ...(!fd?.played && s.playedMin !== undefined ? { playedMin: s.playedMin } : {}),
          ...(fd?.homeAway ? { homeAway: fd.homeAway } : {}),
          ...(s.startTime ? { time: s.startTime } : {}),
        };
        return { key: s.plannedSessionId ?? s.id, kind: 'game', planId: s.plannedSessionId, target: { sessionId: s.id }, name: s.label ?? 'Ottelu', games: [g], playShare: s.playShare, link: fd?.link };
      }
      const n = Math.max(fd?.games?.length ?? 0, fd?.gamesCount ?? 0, 1);
      const games = Array.from({ length: n }, (_, i) => fd?.games?.[i] ?? {});
      return { key: s.plannedSessionId ?? s.id, kind: 'tournament', planId: s.plannedSessionId, target: { sessionId: s.id }, name: fd?.eventName ?? s.label ?? 'Turnaus', games, playShare: s.playShare, link: fd?.link };
    });
    for (const { plan, fixture } of await repo.listFixtures(profileId, today, today)) {
      if (plan.status !== 'open') continue;
      if (plan.activityTypeId === TOURNAMENT) {
        const n = Math.max(fixture?.games?.length ?? 0, fixture?.gamesCount ?? 0, 1);
        const games = Array.from({ length: n }, (_, i) => ({ ...(fixture?.games?.[i] ?? {}) }) as GameResult);
        out.push({ key: plan.id, kind: 'tournament', planId: plan.id, target: { planId: plan.id }, name: fixture?.eventName ?? plan.label ?? 'Turnaus', games, link: fixture?.link });
      } else if (plan.activityTypeId === GAME) {
        const g: GameResult = {
          ...(fixture?.opponent ? { opponent: fixture.opponent } : {}),
          ...(plan.startTime ? { time: plan.startTime } : {}),
          ...(fixture?.location ? { location: fixture.location } : {}),
          ...(fixture?.homeAway ? { homeAway: fixture.homeAway } : {}),
        };
        out.push({ key: plan.id, kind: 'game', planId: plan.id, target: { planId: plan.id }, name: plan.label ?? 'Ottelu', games: [g], link: fixture?.link });
      }
    }
    return out;
  }, [profileId, today]);
}

export const hasResult = (g: GameResult) => g.goalsFor !== undefined && g.goalsAgainst !== undefined;

/**
 * Valmiiksi merkityt kortit (28.11.2026): tallentuvat kalenterin tapahtumaan tai kertaan (`quickDoneDate`), joten
 * PC:llä merkitty valmis piilottaa kortin myös puhelimella. Vain tämä päivä.
 */
function useDoneCards(profileId: UUID, today: ISODate) {
  const keys = useLiveQuery(() => repo.quickDoneKeys(profileId, today), [profileId, today]) ?? [];
  const set = (key: string, done: boolean) => {
    void repo.setQuickRecordDone(key, done ? today : null).catch(() => undefined);
  };
  return { keys, set };
}

/**
 * `exclude` (2.12.2026): Jalkapallo-välilehdellä valmentajan Pelipäivä-kortissa näkyvät pelit (peluutus tehty) eivät
 * näy täällä erillisenä korttina; niiden pikakirjaus avautuu Pelipäivä-kortista (`QuickRecordSheet`).
 */
export function GameDayCard({ profile, today, exclude }: { profile: Profile; today: ISODate; exclude?: ReadonlySet<string> }) {
  const entries = useTodayGames(profile.id, today);
  const friendlies = useTodayFriendlies(profile.id, today);
  const toast = useToast();
  const done = useDoneCards(profile.id, today);
  // Ilmoituksen pyytämä peli näkyy, vaikka kortti olisi piilotettu (myös kirjattu yksittäinen peli).
  const [revealed, setRevealed] = useState<string[]>([]);
  const latest = useRef(done);
  latest.current = done;
  useEffect(
    () =>
      watchGameRequests((planId) => {
        setRevealed((r) => (r.includes(planId) ? r : [...r, planId]));
        const d = latest.current;
        if (d.keys.includes(planId)) d.set(planId, false);
      }),
    [],
  );
  const hidden = (key: string, auto = false) => !!exclude?.has(key) || (!revealed.includes(key) && (auto || done.keys.includes(key)));
  const shownGames = entries?.filter((e) => !hidden(e.key, e.kind === 'game' && hasResult(e.games[0])));
  const shownFriendlies = friendlies?.filter((e) => !hidden(e.key));
  if (!shownGames?.length && !shownFriendlies?.length) return null;
  const finish = (key: string, name: string) => {
    done.set(key, true);
    setRevealed((r) => r.filter((k) => k !== key));
    toast(`${name}: pikakirjaus valmis`, { label: 'Kumoa', run: () => done.set(key, false) }, 'success');
  };
  return (
    <>
      {shownGames?.map((e) => (
        <TournamentEntry key={e.key} entry={e} profile={profile} today={today} onDone={() => finish(e.key, e.name)} />
      ))}
      {shownFriendlies?.map((e) => (
        <FriendlyEntry key={e.key} entry={e} profile={profile} today={today} onDone={() => finish(e.key, 'Harjoituspeli')} />
      ))}
    </>
  );
}

/** Pikakirjauksen tila valmentajan Pelipäivä-kortille: kirjatut / kaikki pelit ja tulokset (2.12.2026). */
export function useQuickRecordStatus(profileId: UUID, today: ISODate, planId: UUID): { done: number; total: number; games: GameResult[]; single: boolean } | undefined {
  const games = useTodayGames(profileId, today);
  const friendlies = useTodayFriendlies(profileId, today);
  if (!games || !friendlies) return undefined;
  const g = games.find((e) => e.key === planId);
  if (g) return { done: g.games.filter(hasResult).length, total: g.games.length, games: g.games, single: g.kind === 'game' };
  const f = friendlies.find((e) => e.key === planId);
  if (f) {
    const total = f.gamesCount ?? Math.max(f.games.length, f.opponents.length, 1);
    return { done: f.games.filter(hasResult).length, total, games: f.games, single: false };
  }
  return undefined;
}

/** Pikakirjaus paneelissa valmentajan Pelipäivä-kortista (2.12.2026); sama lomake kuin pikakirjauskortissa. */
export function QuickRecordSheet({ profile, today, planId, open, onClose }: { profile: Profile; today: ISODate; planId: UUID; open: boolean; onClose: () => void }) {
  const games = useTodayGames(profile.id, today);
  const friendlies = useTodayFriendlies(profile.id, today);
  const g = games?.find((e) => e.key === planId);
  const f = g ? undefined : friendlies?.find((e) => e.key === planId);
  return (
    <Sheet open={open && !!(g || f)} onClose={onClose} title={g ? (g.kind === 'game' ? 'Kirjaa tulos' : 'Kirjaa tulokset') : 'Kirjaa harjoituspeli'}>
      {g && <TournamentEntry entry={g} profile={profile} today={today} onDone={onClose} bare />}
      {f && <FriendlyEntry entry={f} profile={profile} today={today} onDone={onClose} bare />}
    </Sheet>
  );
}

function TournamentEntry({ entry, profile, today, onDone, bare, startOpen }: { entry: Entry; profile: Profile; today: ISODate; onDone: () => void; bare?: boolean; startOpen?: number }) {
  const toast = useToast();
  const rows = useGameRows(profile.id);
  const logos = useClubLogos();
  const past = useMemo(() => rows?.filter((r) => r.date < today), [rows, today]);
  const firstOpen = entry.games.findIndex((g) => !hasResult(g));
  // Yksittäinen peli: lomake avataan painikkeesta (tai ilmoituksesta), ettei se ole auki koko päivää.
  const [open, setOpen] = useState<number | null>(startOpen ?? (firstOpen >= 0 && (entry.kind !== 'game' || bare) ? firstOpen : null));
  const card = useRef<HTMLElement | null>(null);
  // Ilmoituksen klikkaus: kyseisen pelin lomake auki ja kortti näkyviin.
  useEffect(
    () =>
      subscribeGameEntry(
        (planId) => planId === entry.planId,
        (index) => {
          setOpen(index);
          window.setTimeout(() => card.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
        },
      ),
    [entry.planId],
  );
  const single = entry.kind === 'game';
  const [extra, setExtra] = useState(0);
  const games = [...entry.games, ...Array.from({ length: extra }, () => ({}) as GameResult)];
  const done = games.filter(hasResult).length;
  const share = `~${Math.round((entry.playShare ?? DEFAULT_PLAY_SHARE) * 100)} %`;
  // Ehdotus tarkoiksi minuuteiksi peluutuksesta (8.12.2026): oman lapsen kenttä- ja maalivahtiaika, pelikellon
  // kuittausten mukaan, jos kelloa käytettiin.
  const lineup = useLiveQuery(() => (entry.planId ? repo.getLineup(entry.planId) : Promise.resolve(undefined)), [entry.planId]);
  const ownId = useLiveQuery(async () => (lineup ? (await repo.listPlayers(lineup.teamId)).find((p) => p.self && !p.deletedAt)?.id : undefined), [lineup?.teamId]);
  const suggestion = (i: number) => (lineup && !lineup.deletedAt && ownId ? gamePlayedMinutes(lineup.games, lineup.actual, i, ownId, lineup.present) : undefined);
  const gameLen = (i: number) => lineup?.games[i]?.segments.reduce((a, s) => a + s.minutes, 0);

  const save = async (index: number, result: GameResult) => {
    const r = single ? await repo.recordGameResult(entry.target, result, today) : await repo.recordTournamentGame(entry.target, index, result, today);
    const next = games.findIndex((g, i) => i > index && !hasResult(g));
    setOpen(next >= 0 ? next : null);
    if (r.created) {
      toast(`${entry.name} kirjattu · peli ${index + 1} tallennettu`, { label: 'Kumoa', run: () => repo.undoConfirm([r.sessionId]) }, 'success');
    } else toast(single ? 'Tulos tallennettu' : `Peli ${index + 1} tallennettu`, undefined, 'success');
  };

  return (
    <section ref={card} className={bare ? 'scroll-mt-4' : 'card anim-rise scroll-mt-4 p-4 sm:p-5'} aria-label={`${single ? 'Pelipäivä' : 'Turnauspäivä'}: ${entry.name}`}>
      {!bare && <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">{single ? 'Pelipäivä' : 'Turnauspäivä'} · pikakirjaus</div>}
      <div className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="font-display text-lg font-semibold leading-tight text-slate-900">{entry.name}</h2>
        <span className="flex items-center gap-2 text-sm tabular-nums text-slate-600">
          {single ? (done ? 'tulos kirjattu' : 'ei tulosta') : `${done}/${games.length} ${games.length === 1 ? 'peli' : 'peliä'} kirjattu`}
          {entry.link && <InfoLink href={entry.link} />}
        </span>
      </div>
      <ol className="mt-3 space-y-2">
        {games.map((g, i) => {
          const h = past && g.opponent ? historyLine(opponentHistory(past, g.opponent)) : undefined;
          return (
            <li key={i} className="rounded-2xl bg-[var(--surface-sunk)] p-3">
              <div className="flex items-center gap-2">
                {g.opponent && <TeamLogo logo={logoFor(logos, g.opponent)} name={g.opponent} size="sm" />}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-slate-900">
                    {single ? (g.opponent ? displayTeamName(g.opponent) : 'Vastustaja ?') : `Peli ${i + 1}`}
                    {!single && g.opponent && ` · ${displayTeamName(g.opponent)}`}
                  </div>
                  <div className="line-clamp-2 text-xs text-slate-500">
                    {[g.time && `klo ${clockText(g.time)}`, g.location, g.homeAway && HOME_AWAY_LABEL[g.homeAway], !hasResult(g) && h].filter(Boolean).join(' · ') || (hasResult(g) || single ? '' : 'Ei otteluohjelmaa')}
                  </div>
                  {hasResult(g) && open !== i && <SavedScore g={g} profile={profile} />}
                </div>
                {open !== i && (
                  <Button variant={hasResult(g) ? 'ghost' : 'secondary'} className="shrink-0 px-3" onClick={() => setOpen(i)}>
                    {hasResult(g) ? 'Muokkaa' : single ? 'Kirjaa tulos' : 'Kirjaa'}
                  </Button>
                )}
              </div>
              {open === i && <GameForm key={i} game={g} profile={profile} share={share} suggestion={suggestion(i)} gameMin={gameLen(i)} onSave={(r) => save(i, r)} onCancel={() => setOpen(null)} />}
            </li>
          );
        })}
      </ol>
      {bare ? (
        !single && (
          <button type="button" onClick={() => {
            setExtra((x) => x + 1);
            setOpen(games.length);
          }} className="mt-2 inline-flex min-h-10 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-green-800 hover:bg-green-50">
            <IconPlus size="1rem" /> Lisää peli
          </button>
        )
      ) : (
      <DoneButton onDone={onDone}>
        {!single && (
          <button type="button" onClick={() => {
            setExtra((x) => x + 1);
            setOpen(games.length);
          }} className="inline-flex min-h-10 items-center gap-1 rounded-xl px-2 text-sm font-semibold text-green-800 hover:bg-green-50">
            <IconPlus size="1rem" /> Lisää peli
          </button>
        )}
      </DoneButton>
      )}
    </section>
  );
}

function SavedScore({ g, profile }: { g: GameResult; profile: Profile }) {
  const o = outcomeOf(g.goalsFor, g.goalsAgainst);
  const extra = [g.playerGoals ? `${profile.name} ⚽ ${g.playerGoals}` : '', g.played ? PLAYED_TEXT[g.played] : g.playedMin !== undefined ? `pelasi ${g.playedMin} min` : ''].filter(Boolean).join(' · ');
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
      <span className="text-base font-semibold tabular-nums text-slate-900">
        {g.goalsFor}–{g.goalsAgainst}
      </span>
      {o && <span className="rounded bg-[var(--surface-raised)] px-1.5 text-xs font-bold text-slate-700 ring-1 ring-slate-200">{OUTCOME_LABEL[o]}</span>}
      {extra && <span className="text-xs text-slate-600">{extra}</span>}
    </div>
  );
}

const str = (n?: number) => (n === undefined ? '' : String(n));
const num = (s: string) => (s === '' ? undefined : Number(s));

function GameForm({
  game,
  profile,
  share,
  suggestion,
  gameMin,
  onSave,
  onCancel,
}: {
  game: GameResult;
  profile: Profile;
  share: string;
  suggestion?: { min: number; fromClock: boolean };
  gameMin?: number;
  onSave: (r: GameResult) => Promise<void>;
  onCancel: () => void;
}) {
  const [gf, setGf] = useState(str(game.goalsFor));
  const [ga, setGa] = useState(str(game.goalsAgainst));
  const [pg, setPg] = useState(str(game.playerGoals));
  const [played, setPlayed] = useState<PlayedState | ''>(game.played ?? '');
  // Tarkat pelatut minuutit (8.12.2026): vaihtoehto Pelasiko-valinnalle, kuten täydessä muokkauksessa.
  const [mins, setMins] = useState(game.played ? '' : str(game.playedMin));
  const [opponent, setOpponent] = useState(game.opponent ?? '');
  const [busy, setBusy] = useState(false);
  const minsBad = mins !== '' && !(Number(mins) >= 0 && Number(mins) <= 240);
  const ready = gf !== '' && ga !== '' && !minsBad;
  const pgTooMany = pg !== '' && gf !== '' && Number(pg) > Number(gf);

  const submit = async () => {
    setBusy(true);
    try {
      await onSave({
        goalsFor: num(gf),
        goalsAgainst: num(ga),
        playerGoals: num(pg),
        played: mins === '' ? played || undefined : undefined,
        playedMin: mins === '' ? undefined : num(mins),
        ...(game.opponent ? {} : { opponent: opponent.trim() || undefined }),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 max-w-md space-y-3">
      {!game.opponent && (
        <input className={inputClass} value={opponent} placeholder="Vastustaja (valinnainen)" maxLength={80} onChange={(e) => setOpponent(e.target.value)} aria-label="Vastustaja" />
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <div className="mb-1 text-xs font-semibold text-slate-600">Omat maalit</div>
          <GoalStepper value={gf} onChange={setGf} label="Omat maalit" />
        </div>
        <div>
          <div className="mb-1 text-xs font-semibold text-slate-600">Vastustajan maalit</div>
          <GoalStepper value={ga} onChange={setGa} label="Vastustajan maalit" />
        </div>
      </div>
      <div>
        <div className="mb-1 text-xs font-semibold text-slate-600">{profile.name}: maalit</div>
        <GoalStepper value={pg} onChange={setPg} label={`${profile.name}: maalit`} />
        {pgTooMany && <p className="mt-1 text-xs text-amber-800">Enemmän kuin joukkueen maalit – tarkista.</p>}
      </div>
      <div>
        <div className="mb-1 text-xs font-semibold text-slate-600">Pelasiko</div>
        <PlayedChips
          value={played}
          onChange={(v) => {
            setPlayed(v);
            if (v) setMins('');
          }}
          label="Pelasiko"
          shareText={share}
        />
      </div>
      <ExactMinutes
        value={mins}
        gameMin={gameMin}
        label="Tarkat pelatut minuutit"
        onChange={(v) => {
          setMins(v);
          if (v) setPlayed('');
        }}
      />
      {suggestion && mins !== String(suggestion.min) && (
        <button
          type="button"
          onClick={() => {
            setMins(String(suggestion.min));
            setPlayed('');
          }}
          className="press -mt-1 inline-flex min-h-9 items-center rounded-full bg-green-50 px-3 text-sm font-semibold text-green-900 ring-1 ring-green-200 hover:bg-green-100 dark:bg-green-950/40 dark:text-green-200 dark:ring-green-900"
        >
          {suggestion.fromClock ? 'Pelikellon mukaan' : 'Peluutuksen mukaan'} {suggestion.min} min
        </button>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => void submit()} disabled={!ready || busy}>
          Tallenna tulos
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Sulje
        </Button>
      </div>
    </div>
  );
}
