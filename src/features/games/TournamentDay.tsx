// Pelipäivän tulosten kirjaus (SPEC 16). 8.12.2026: kirjaus on yhteisessä Pelipäivä-kortissa (GameDayCard.tsx)
// Jalkapallo-välilehden ylimpänä; tässä tiedostossa päivän pelit ja turnaukset (useTodayGames) sekä pelin
// tuloslomake (GameForm). Turnauksessa ensimmäinen tulos kuittaa turnauksen ja myöhemmät päivittävät saman kirjauksen
// pelirivin; yksittäinen peli kuitataan tuloksen tallennuksella.

import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { GameResult, ISODate, PlayedState, Profile, UUID } from '../../domain/types';
import { repo } from '../../db/repositories';
import { Button, inputClass } from '../../ui/components';
import { ExactMinutes, GoalStepper, PlayedChips } from '../football/FootballPanel';

const TOURNAMENT = 't:football_tournament';
const GAME = 't:football_game';
export const PLAYED_TEXT: Record<PlayedState, string> = { none: 'ei pelannut', part: 'osan', full: 'koko pelin' };

type Target = { planId: UUID } | { sessionId: UUID };
export interface DayGameEntry {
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
export function useTodayGames(profileId: UUID, today: ISODate): DayGameEntry[] | undefined {
  return useLiveQuery(async () => {
    const types = await repo.listActivityTypes({ includeArchived: true });
    const kindOf = new Map(types.filter((t) => t.footballKind === 'tournament' || t.footballKind === 'game').map((t) => [t.id, t.footballKind as 'tournament' | 'game']));
    const sessions = (await repo.sessionsInRange(profileId, today, today)).filter((s) => !s.deletedAt && kindOf.has(s.activityTypeId));
    const details = await repo.footballDetailsFor(sessions.map((s) => s.id));
    const out: DayGameEntry[] = sessions.map((s) => {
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

const str = (n?: number) => (n === undefined ? '' : String(n));
const num = (s: string) => (s === '' ? undefined : Number(s));

export function GameForm({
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
