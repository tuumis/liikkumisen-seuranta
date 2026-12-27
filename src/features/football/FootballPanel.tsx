// Jalkapallon lisätietopaneeli (SPEC 8). Kaikki valinnaisia; "Myöhemmin" ohittaa, ja kerta on silti tallessa (D3).
// Viihtyminen ennen suoritusarviota: liikkumisen ilo on pysyvien tottumusten perusta.

import { TypeGlyph } from '../../ui/TypeGlyph';
import { clockText } from '../../domain/clock';
import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { ActivityType, FieldPosition, FocusTag, GameFormat, GameLevel, GameResult, HomeAway, IntensityPreset, PlayedState, Session } from '../../domain/types';
import { CONFIRM_INTENSITY } from '../review/ConfirmForm';
import { TermInfo } from '../../ui/glossary';
import { HomeAwayChips } from '../games/HomeAway';
import { DEFAULT_GAME_WARMUP_MIN, DEFAULT_PLAY_SHARE } from '../../domain/intensity';
import { goalsLabel } from '../../ui/labels';
import { GAME_FORMATS, isClubTraining, withTrainingSelf, LEVEL_LABEL, POSITION_LABEL, POSITIONS } from '../../domain/football';
import { parseSelfMin, TrainingSelfFields } from './TrainingSelf';
import { repo, type FootballDetailsInput } from '../../db/repositories';
import { Avatar } from '../../ui/Avatar';
import { Button, Field, inputClass } from '../../ui/components';
import { normalizeLink } from '../../domain/link';
import { fieldLabel } from '../../domain/previewCard';
import { Segmented, ToggleChip } from '../../ui/controls';
import { dayLabel } from '../../ui/format';
import { ENJOYMENT_LABEL, FOCUS_TAG_LABEL, focusTagLabel, RATING_LABEL } from '../../ui/labels';
import { Sheet } from '../../ui/Sheet';
import { useToast } from '../../ui/Toast';
import { TeamNameFields, useTeamNameSuggestions } from '../games/TeamNameFields';
import { openResultShare } from '../share/ResultShare';
import { InStatsCheck } from '../games/InStatsCheck';
import { IconPlus } from '../../ui/icons';
import { TrainingTeamField } from './TrainingTeam';
import { isOwnClub } from '../../domain/opponent';

const PLAYED_PICKS = [10, 15, 20, 30, 40, 50, 60];

type GameDraft = { opponent: string; goalsFor: string; goalsAgainst: string; playedMin: string; played: PlayedState | ''; playerGoals: string; time?: string; location?: string; note: string; homeAway?: HomeAway | ''; internal?: boolean };

/** Pelasiko: Ei / Osan / Koko pelin (uudelleen painallus poistaa valinnan). */
export function PlayedChips({ value, onChange, label, shareText }: { value: PlayedState | ''; onChange: (v: PlayedState | '') => void; label: string; shareText: string }) {
  const opts: { v: PlayedState; l: string }[] = [
    { v: 'none', l: 'Ei pelannut' },
    { v: 'part', l: `Osan (${shareText})` },
    { v: 'full', l: 'Koko pelin' },
  ];
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>
      {opts.map((o) => (
        <ToggleChip key={o.v} on={value === o.v} onChange={() => onChange(value === o.v ? '' : o.v)}>
          {o.l}
        </ToggleChip>
      ))}
    </div>
  );
}

/**
 * Tarkat pelatut minuutit (28.11.2026): vaihtoehto Pelasiko-valinnoille, kun ne eivät osu. Tyhjä = ei kirjattu.
 */
export function ExactMinutes({ value, onChange, label, gameMin }: { value: string; onChange: (v: string) => void; label: string; gameMin?: number }) {
  const n = value.trim() === '' ? undefined : Number(value);
  const bad = n !== undefined && !(Number.isInteger(n) && n >= 0 && n <= 240);
  const over = !bad && n !== undefined && gameMin !== undefined && n > gameMin;
  return (
    <div>
      <div className="mb-1 text-xs font-medium text-slate-600">tai tarkat pelatut minuutit</div>
      <div className="flex items-center gap-2">
        <input
          className={`${inputClass} max-w-24 text-center`}
          inputMode="numeric"
          value={value}
          placeholder="min"
          aria-label={label}
          aria-invalid={bad || undefined}
          onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
        />
        <span className="text-sm text-slate-600">min{gameMin ? ` (peli ${gameMin} min)` : ''}</span>
      </div>
      {bad && <p className="mt-1 text-xs text-red-700">Anna minuutit numerona 0–240.</p>}
      {over && <p className="mt-1 text-xs text-amber-800">Enemmän kuin pelin pituus – tarkista.</p>}
    </div>
  );
}

/** Oman lapsen maalit: nopea − / + -valitsin (tyhjä = ei kirjattu). */
export function GoalStepper({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const n = value === '' ? undefined : Number(value);
  const btn = 'press flex size-11 items-center justify-center rounded-xl bg-[var(--surface-raised)] text-xl font-semibold text-slate-800 shadow-xs ring-1 ring-slate-300 active:bg-slate-100 disabled:opacity-40';
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <button type="button" className={btn} aria-label="Vähemmän" disabled={n === undefined} onClick={() => onChange(n === undefined || n <= 0 ? '' : String(n - 1))}>
        −
      </button>
      <span className="min-w-12 text-center text-2xl font-semibold tabular-nums text-slate-900" aria-live="polite">
        {n === undefined ? <span className="text-base font-normal text-slate-400">–</span> : n}
      </span>
      <button type="button" className={btn} aria-label="Enemmän" onClick={() => onChange(String((n ?? -1) + 1))}>
        +
      </button>
    </div>
  );
}
const toNum = (s: string) => (s.trim() === '' ? undefined : Number.isInteger(Number(s)) && Number(s) >= 0 ? Number(s) : NaN);
const str = (n?: number) => (n === undefined ? '' : String(n));

/** `noteFirst`: kommentti paneelin alkuun (päiväkirjasta avattaessa, 1.1.219). */
/** Useamman lapsen yhteinen kerta (27.12.2026): paneeli avautuu vuorotellen jokaiselle, ettei toisen lapsen tiedot unohdu. */
export interface PanelQueue {
  index: number;
  count: number;
  /** Seuraavan lapsen kerta; puuttuu viimeisellä. */
  next?: Session;
  /** Tallenna tai Myöhemmin: seuraavaan lapseen. Yhteisen kerran sisältö ehdotetaan valmiiksi. */
  onNext: (tags?: FocusTag[]) => void;
  /** Edellisen lapsen kerralle valittu treenin sisältö. */
  tags?: FocusTag[];
}

export function FootballPanel({ session, type, onClose, noteFirst = false, queue }: { session: Session | null; type?: ActivityType; onClose: () => void; noteFirst?: boolean; queue?: PanelQueue }) {
  const toast = useToast();
  const kind = type?.footballKind;
  const names = useLiveQuery(() => (session ? repo.footballNameSuggestions(session.profileId) : undefined), [session?.profileId]);
  const teamNames = useTeamNameSuggestions(session?.profileId);
  const people = useLiveQuery(async () => (session ? repo.listProfiles({ includeArchived: true }) : undefined), [session?.profileId]);
  const player = people?.find((p) => p.id === session?.profileId);
  const playerName = player?.name;
  const nextName = queue?.next && people?.find((p) => p.id === queue.next!.profileId)?.name;

  const [attendance, setAttendance] = useState<'full' | 'partial'>('full');
  const [enjoyment, setEnjoyment] = useState<1 | 2 | 3 | undefined>();
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5 | undefined>();
  const [tags, setTags] = useState<FocusTag[]>([]);
  const [note, setNote] = useState('');
  const [team, setTeam] = useState('');
  const [teamId, setTeamId] = useState('');
  const [level, setLevel] = useState<GameLevel | ''>('');
  const teams = useLiveQuery(() => (session ? repo.listTeams(session.profileId) : undefined), [session?.profileId]);
  const [opponent, setOpponent] = useState('');
  const [gf, setGf] = useState('');
  const [ga, setGa] = useState('');
  // Harjoituspeli tilastoihin (28.11.2026).
  const [inStats, setInStats] = useState(false);
  const [played, setPlayed] = useState('');
  const [gamePlayed, setGamePlayed] = useState<PlayedState | ''>('');
  const [eventName, setEventName] = useState('');
  const [link, setLink] = useState('');
  const [series, setSeries] = useState('');
  const [homeAway, setHomeAway] = useState<HomeAway | ''>('');
  const [gamesCount, setGamesCount] = useState('');
  const [games, setGames] = useState<GameDraft[]>([]);
  const [playerGoals, setPlayerGoals] = useState('');
  const [format, setFormat] = useState<GameFormat | ''>('');
  const [positions, setPositions] = useState<FieldPosition[]>([]);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  // Omatoiminen verryttely (18.11.2026): minuutit tiedetään usein vasta treenin jälkeen, joten ne voi kirjata
  // tässä kuittauksen jälkeen. Esitäytetty jo kirjatulla (viikkorytmin oletus kuittauksessa); null = ei muutettu.
  const [selfBefore, setSelfBefore] = useState<string | null>(null);
  const [selfAfter, setSelfAfter] = useState<string | null>(null);
  const self = useLiveQuery(() => (session ? repo.getTrainingSelf(session.id) : undefined), [session?.id]);
  // Seuran treenin joukkue (19.11.2026) on kerralla, ei lisätiedoissa.
  const [trainingTeam, setTrainingTeam] = useState('');
  useEffect(() => setTrainingTeam(session?.teamId ?? ''), [session?.id, session?.teamId]);
  // Treenin teho (27.11.2026): pikakuittaus kirjaa viikkorytmin tehon; tässä sen näkee ja voi vaihtaa, jos treeni
  // poikkesi tavallisesta. null = käsin annetut minuutit (ei valintaa).
  const tehoOf = (s: Session | null) => (!s ? null : s.intensitySource === 'manual' ? null : (s.intensityPreset ?? 'profile'));
  const [teho, setTeho] = useState<'profile' | IntensityPreset | null>(null);
  useEffect(() => setTeho(tehoOf(session)), [session?.id]);

  // Avattaessa: olemassa olevat tiedot tai oletukset (oma joukkue = viimeksi käytetty).
  const existing = useLiveQuery(async () => (session ? (await repo.getFootballDetails(session.id)) ?? null : undefined), [session?.id]);
  useEffect(() => {
    if (!session || existing === undefined) return;
    const d = existing ?? undefined;
    setAttendance(d?.attendance ?? 'full');
    setEnjoyment(d?.enjoyment);
    setRating(d?.parentRating);
    setTags(d?.focusTags ?? queue?.tags ?? []);
    setNote(d?.ratingNote ?? '');
    setTeam(d?.team ?? '');
    setTeamId(d?.teamId ?? '');
    setLevel(d?.level ?? '');
    setOpponent(d?.opponent ?? '');
    setGf(str(d?.goalsFor));
    setGa(str(d?.goalsAgainst));
    setPlayed(d?.played ? '' : str(session.playedMin));
    setGamePlayed(d?.played ?? '');
    setEventName(d?.eventName ?? '');
    setLink(d?.link ?? '');
    setSeries(d?.series ?? '');
    setHomeAway(d?.homeAway ?? '');
    setInStats(!!d?.inStats);
    setGamesCount(str(d?.games?.length ? undefined : d?.gamesCount));
    // Harjoituspeli: rivit pelien määrään asti (pikakirjauksen tyhjät pelit, 24.11.2026).
    const friendlyPad = type?.footballKind === 'friendly' ? Math.max(0, (d?.gamesCount ?? 0) - (d?.games?.length ?? 0)) : 0;
    setGames(
      [...(d?.games ?? []), ...Array.from({ length: friendlyPad }, () => ({}) as GameResult)].map((g) => ({
        opponent: g.opponent ?? '',
        goalsFor: str(g.goalsFor),
        goalsAgainst: str(g.goalsAgainst),
        playedMin: str(g.playedMin),
        played: g.played ?? '',
        playerGoals: str(g.playerGoals),
        time: g.time,
        location: g.location,
        note: g.note ?? '',
        homeAway: g.homeAway ?? '',
        ...(g.internal !== undefined ? { internal: g.internal } : {}),
      })),
    );
    setPlayerGoals(str(d?.games?.length ? undefined : d?.playerGoals));
    setFormat(d?.format ?? '');
    setPositions(d?.positions ?? []);
    setSelfBefore(null);
    setSelfAfter(null);
    setError(undefined);
  }, [session, existing]);

  // Uudelle kerralle ehdotetaan viimeksi käytettyä omaa joukkuetta.
  useEffect(() => {
    if (existing === null && names?.teams[0] && kind !== 'training') setTeam((t) => t || names.teams[0]);
    // Uudelle kerralle oma joukkue, jos niitä on vain yksi (taso valitaan tapahtumakohtaisesti).
    if (existing === null && teams?.length === 1 && kind !== 'training') {
      setTeamId((t) => t || teams[0].id);
      setFormat((f) => f || teams[0].format || '');
      setSeries((s) => s || teams[0].series || '');
    }
  }, [existing, names, kind, teams]);

  if (!session || !type) return null;
  const warmupMin = session.warmupMin ?? DEFAULT_GAME_WARMUP_MIN;
  const shareText = `~${Math.round((session.playShare ?? DEFAULT_PLAY_SHARE) * 100)} %`;
  const goals = goalsLabel(playerName);
  const showSelf = kind === 'training' && withTrainingSelf(type) && !session.linkedTo;
  const showTeam = kind === 'training' && isClubTraining(type) && !session.linkedTo;
  // Seuran sisäinen peli (25.11.2026): ehdotus, kun vastustajan seura on oman joukkueen seura; käyttäjä voi muuttaa.
  const ownTeam = teams?.find((t) => t.id === teamId);
  const ownNames = ownTeam ? [ownTeam.name] : team.trim() ? [team] : (teams ?? []).filter((t) => t.kind !== 'group').map((t) => t.name);
  // Valmentajan kerta (8.12.2026): valmennettavan joukkueen peli tai Valmennus. Lapsen tiedot (pelasiko, omat maalit,
  // viihtyminen, suoritusarvio) eivät koske valmentajaa.
  const coachView = !!session.coaching || !!ownTeam?.coached;
  const autoInternal = (g: GameDraft) => isOwnClub(g.opponent, ownNames);
  const isInternal = (g: GameDraft) => g.internal ?? autoInternal(g);

  async function save() {
    const nums = { gf: toNum(gf), ga: toNum(ga), played: toNum(played), count: toNum(gamesCount), own: toNum(playerGoals) };
    const rows: GameResult[] = games.map((g) => ({
      opponent: g.opponent,
      goalsFor: toNum(g.goalsFor),
      goalsAgainst: toNum(g.goalsAgainst),
      playedMin: toNum(g.playedMin),
      played: g.played || undefined,
      playerGoals: toNum(g.playerGoals),
      time: g.time,
      location: g.location,
      note: g.note,
      homeAway: g.homeAway || undefined,
      ...(kind === 'tournament' ? { internal: isInternal(g) ? true : autoInternal(g) ? false : undefined } : {}),
    }));
    const bad = [...Object.values(nums), ...rows.flatMap((r) => [r.goalsFor, r.goalsAgainst, r.playedMin, r.playerGoals])].some((n) => Number.isNaN(n));
    if (bad) return setError('Anna luvut kokonaislukuina');
    if (nums.played !== undefined && nums.played > session!.durationMin) return setError('Pelatut minuutit eivät voi ylittää kestoa');
    const cleanLink = kind === 'training' ? undefined : normalizeLink(link);
    if (cleanLink === null) return setError('Tarkista linkki, esim. https://tulospalvelu.fi/…');
    const sb = selfBefore === null ? (self?.before ?? 0) : parseSelfMin(selfBefore);
    const sa = selfAfter === null ? (self?.after ?? 0) : parseSelfMin(selfAfter);
    if (showSelf && (sb === null || sa === null)) return setError('Anna verryttelyn minuutit kokonaislukuina (0–180)');
    // Peli: tarkat minuutit, muuten Ei = 0, Koko pelin = kesto − lämmittely, Osan = peliaika-arvio (ei minuutteja).
    const gamePlayedMin =
      kind !== 'game'
        ? nums.played
        : nums.played !== undefined
          ? nums.played
          : gamePlayed === 'none'
            ? 0
            : gamePlayed === 'full'
              ? Math.max(0, session!.durationMin - warmupMin)
              : undefined;
    const input: FootballDetailsInput = {
      attendance,
      focusTags: tags,
      parentRating: rating,
      enjoyment,
      ratingNote: note,
      team,
      teamId: teamId || undefined,
      level: level || undefined,
      opponent,
      goalsFor: nums.gf,
      goalsAgainst: nums.ga,
      playedMin: gamePlayedMin,
      played: kind === 'game' ? gamePlayed || undefined : undefined,
      eventName,
      link: cleanLink,
      series,
      homeAway: kind === 'game' || kind === 'friendly' ? homeAway || undefined : undefined,
      gamesCount: kind === 'friendly' ? games.length : nums.count,
      games: rows,
      playerGoals: nums.own,
      format: format || undefined,
      positions,
      inStats: kind === 'friendly' ? inStats : undefined,
    };
    setSaving(true);
    try {
      await repo.saveFootballDetails(session!.id, input);
      if (showTeam && trainingTeam !== (session!.teamId ?? '')) await repo.setSessionTeam(session!.id, trainingTeam || undefined);
      if (kind === 'training' && teho !== null && teho !== tehoOf(session)) await repo.setSessionIntensity(session!.id, teho === 'profile' ? undefined : teho);
      if (showSelf && sb !== null && sa !== null && (selfBefore !== null || selfAfter !== null) && (sb !== (self?.before ?? 0) || sa !== (self?.after ?? 0))) {
        await repo.setTrainingSelf(session!.id, { before: sb, after: sa });
      }
      const scored = (a?: number, b?: number) => a !== undefined && b !== undefined;
      const hasResult = kind === 'game' ? scored(nums.gf, nums.ga) : (kind === 'tournament' || kind === 'friendly') && rows.some((r) => scored(r.goalsFor, r.goalsAgainst));
      const id = session!.id;
      toast(queue && playerName ? `Lisätiedot tallennettu: ${playerName}` : 'Lisätiedot tallennettu', hasResult ? { label: 'Jaa tulos', run: () => openResultShare(id) } : undefined, 'success');
      if (queue?.next) queue.onNext(tags);
      else onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  const list = (id: string, values?: string[]) => (
    <datalist id={id}>
      {values?.map((v) => (
        <option key={v} value={v} />
      ))}
    </datalist>
  );

  const noteField = (
    <Field label="Kommentti (päiväkirja)" hint="Lyhyt muistiinpano treenistä tai pelistä; löytyy myöhemmin Jalkapallo → Päiväkirja.">
      <textarea className={`${inputClass} min-h-20 py-2`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={3} />
    </Field>
  );

  return (
    <Sheet open onClose={onClose} icon={<TypeGlyph t={type} />} title={`${type.name} · ${dayLabel(session.date)}`}>
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {queue && player && (
          <div className="flex items-center gap-3 rounded-2xl bg-[var(--surface-sage)] p-3">
            <Avatar name={player.name} photo={player.photo} color={player.color} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-base font-semibold text-slate-900">{player.name}</div>
              <div className="text-xs text-slate-600 [overflow-wrap:anywhere]">
                {nextName ? `Seuraavaksi ${nextName}.` : 'Viimeinen.'}
                {queue.tags?.length ? ' Treenin sisältö on valmiina samana, voit muuttaa sitä.' : ''}
              </div>
            </div>
            <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-600">
              {queue.index + 1}/{queue.count}
            </span>
          </div>
        )}
        <p className="text-xs text-slate-500">{queue ? 'Kaikki tiedot ovat valinnaisia. Kerrat on jo tallennettu kaikille.' : 'Kaikki tiedot ovat valinnaisia. Kerta on jo tallennettu.'}</p>
        {noteFirst && noteField}

        {showTeam && <TrainingTeamField profileId={session.profileId} value={trainingTeam} onChange={setTrainingTeam} inPanel />}

        {kind === 'training' && !coachView && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
              Teho <TermInfo id="intensity" />
            </div>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Teho">
              {CONFIRM_INTENSITY.map((o) => (
                <ToggleChip key={o.value} on={teho === o.value} onChange={() => setTeho(o.value)}>
                  {o.label}
                </ToggleChip>
              ))}
            </div>
            <p className="text-xs text-slate-500">
              {teho === null ? 'Kerran minuutit on annettu käsin. Valinta laskee ne uudelleen.' : 'Kuitattu tällä teholla. Vaihda, jos treeni poikkesi tavallisesta.'}
            </p>
          </div>
        )}

        {!coachView && (
        <>
        <div>
          <div className="mb-1 text-sm font-medium text-slate-700">Viihtyminen</div>
          <Segmented<0 | 1 | 2 | 3>
            label="Viihtyminen"
            value={enjoyment ?? 0}
            onChange={(v) => setEnjoyment(v === 0 || v === enjoyment ? undefined : v)}
            options={([1, 2, 3] as const).map((v) => ({ value: v, label: ENJOYMENT_LABEL[v] }))}
          />
        </div>

        <div>
          <div className="mb-1 text-sm font-medium text-slate-700">Suoritus suhteessa omaan tavalliseen tasoon</div>
          <div className="flex gap-1" role="radiogroup" aria-label="Suoritusarvio">
            {([1, 2, 3, 4, 5] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={rating === v}
                aria-label={`${v}: ${RATING_LABEL[v]}`}
                onClick={() => setRating(rating === v ? undefined : v)}
                className={`flex min-h-11 flex-1 items-center justify-center rounded-xl text-2xl ${rating !== undefined && v <= rating ? 'text-amber-500' : 'text-slate-300'} active:bg-slate-100`}
              >
                ★
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-slate-600">{rating ? `${rating} – ${RATING_LABEL[rating]}` : 'Ei arviota. 3 = tavallinen oma taso.'}</p>
          <p className="text-xs text-slate-500">Vanhemman arvio, ei mittaus. Ei vertailua muihin pelaajiin.</p>
        </div>
        </>
        )}

        {kind === 'training' && (
          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">Treenin sisältö</div>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(FOCUS_TAG_LABEL) as FocusTag[]).map((t) => (
                <ToggleChip key={t} on={tags.includes(t)} onChange={(on) => setTags((cur) => (on ? [...cur, t] : cur.filter((x) => x !== t)))}>
                  {focusTagLabel(t)}
                </ToggleChip>
              ))}
            </div>
          </div>
        )}

        <div>
          <div className="mb-1 text-sm font-medium text-slate-700">Osallistuminen</div>
          <Segmented
            label="Osallistuminen"
            value={attendance}
            onChange={setAttendance}
            options={[
              { value: 'full', label: 'Kokonaan' },
              { value: 'partial', label: 'Osittain' },
            ]}
          />
        </div>

        {(kind === 'game' || kind === 'tournament' || kind === 'friendly') && (
          <>
            {teams && teams.length > 0 ? (
              <Field label="Oma joukkue">
                <select
                  className={inputClass}
                  value={teamId}
                  onChange={(e) => {
                    const t = teams.find((x) => x.id === e.target.value);
                    setTeamId(e.target.value);
                    if (t) {
                      setTeam(t.name);
                      if (t.format) setFormat(t.format);
                      if (t.series) setSeries(t.series);
                    }
                  }}
                >
                  <option value="">– muu joukkue –</option>
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            {!teamId && (
              <Field label={teams && teams.length > 0 ? 'Muu joukkue' : 'Oma joukkue'}>
                <input className={inputClass} value={team} onChange={(e) => setTeam(e.target.value)} list="fb-teams" placeholder="esim. P2018 Valkoinen" maxLength={60} />
                {list('fb-teams', names?.teams)}
              </Field>
            )}
            <div>
              <div className="mb-1 text-sm font-medium text-slate-700">Taso</div>
              <div className="flex flex-wrap gap-2">
                {(['elite', 'kilpa', 'haaste'] as GameLevel[]).map((l) => (
                  <ToggleChip key={l} on={level === l} onChange={() => setLevel(level === l ? '' : l)}>
                    {LEVEL_LABEL[l]}
                  </ToggleChip>
                ))}
              </div>
              <p className="mt-1 text-xs text-slate-500">Taso säätää tehoarviota: Elite = kovempi, Kilpa = tavallinen, Haaste = kevyempi.</p>
            </div>
            <div>
              <div className="mb-1 text-sm font-medium text-slate-700">Pelimuoto</div>
              <div className="flex flex-wrap gap-2">
                {GAME_FORMATS.map((f) => (
                  <ToggleChip key={f} on={format === f} onChange={() => setFormat(format === f ? '' : f)}>
                    {f}
                  </ToggleChip>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1 text-sm font-medium text-slate-700">Pelipaikka</div>
              <div className="flex flex-wrap gap-2">
                {POSITIONS.map((p) => (
                  <ToggleChip key={p} on={positions.includes(p)} onChange={(on) => setPositions((cur) => (on ? [...cur, p] : cur.filter((x) => x !== p)))}>
                    {POSITION_LABEL[p]}
                  </ToggleChip>
                ))}
              </div>
              <p className="mt-1 text-xs text-slate-500">Valitse kaikki paikat, joilla pelasi.</p>
            </div>
          </>
        )}

        {(kind === 'game' || kind === 'friendly') && (
          <Field label="Sarja (valinnainen)" hint="Esim. P9 tai T12. Näkyy ennakko- ja tuloskuvassa.">
            <input className={inputClass} value={series} onChange={(e) => setSeries(e.target.value)} list="fb-series" maxLength={20} placeholder="esim. P9" autoCapitalize="characters" />
            {list('fb-series', names?.series)}
          </Field>
        )}
        {(kind === 'game' || kind === 'friendly') && (
          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">Koti vai vieras</div>
            <HomeAwayChips value={homeAway} onChange={setHomeAway} label="Koti- vai vieraspeli" />
          </div>
        )}

        {kind === 'game' && (
          <>
            {!coachView && (
            <div>
              <div className="mb-1 text-sm font-medium text-slate-700">Pelasiko?</div>
              <PlayedChips
                value={gamePlayed}
                onChange={(v) => {
                  setGamePlayed(v);
                  if (v) setPlayed('');
                }}
                label="Pelasiko"
                shareText={shareText}
              />
              <div className="mb-1 mt-3 text-xs font-medium text-slate-600">tai tarkat pelatut minuutit</div>
              <div className="flex flex-wrap gap-2">
                {PLAYED_PICKS.filter((m) => m <= session.durationMin).map((m) => (
                  <ToggleChip
                    key={m}
                    on={played === String(m)}
                    onChange={(on) => {
                      setPlayed(on ? String(m) : '');
                      if (on) setGamePlayed('');
                    }}
                  >
                    {m}
                  </ToggleChip>
                ))}
                <input
                  className="field-shell min-h-10 w-20 rounded-full border-0 px-3 text-sm"
                  inputMode="numeric"
                  value={played}
                  onChange={(e) => {
                    setPlayed(e.target.value);
                    if (e.target.value) setGamePlayed('');
                  }}
                  aria-label="Pelatut minuutit"
                  placeholder="muu"
                />
              </div>
              <p className="mt-1 text-xs text-slate-500">
                Arvio: lämmittely {warmupMin} min treenin teholla, pelattu aika pelin teholla, vaihtopenkki ei kerrytä liikuntaa. Ilman valintaa käytetään peliaika-arviota ({shareText}).
              </p>
            </div>
            )}
            <div>
              <div className="mb-1 text-sm font-medium text-slate-700">Vastustaja</div>
              <TeamNameFields value={opponent} onChange={setOpponent} suggestions={teamNames} label="Vastustaja" />
            </div>
            <div>
              <div className="mb-1 text-sm font-medium text-slate-700">Tulos (oma joukkue – vastustaja)</div>
              <div className="flex items-center gap-2">
                <input className={`${inputClass} w-20 text-center`} inputMode="numeric" value={gf} onChange={(e) => setGf(e.target.value)} aria-label="Tehdyt maalit" />
                <span className="text-slate-500">–</span>
                <input className={`${inputClass} w-20 text-center`} inputMode="numeric" value={ga} onChange={(e) => setGa(e.target.value)} aria-label="Päästetyt maalit" />
              </div>
            </div>
            {!coachView && (
            <div>
              <div className="mb-1 text-sm font-medium text-slate-700">{goals}</div>
              <GoalStepper value={playerGoals} onChange={setPlayerGoals} label={goals} />
            </div>
            )}
          </>
        )}

        {kind === 'friendly' && (
          <>
            <div className="text-sm font-medium text-slate-700">Vastustajat ja tulokset (valinnainen)</div>
            {games.map((g, i) => (
              <div key={i} className="space-y-2 card-sunk p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-800">Vastustaja {i + 1}</span>
                  <button type="button" className="min-h-9 px-2 text-sm text-red-700" onClick={() => setGames((cur) => cur.filter((_, j) => j !== i))}>
                    Poista
                  </button>
                </div>
                <TeamNameFields
                  compact
                  value={g.opponent}
                  suggestions={teamNames}
                  label={`Vastustaja ${i + 1}`}
                  onChange={(v) => setGames((cur) => cur.map((x, j) => (j === i ? { ...x, opponent: v } : x)))}
                />
                <PlayedChips
                  value={g.played}
                  onChange={(v) => setGames((cur) => cur.map((x, j) => (j === i ? { ...x, played: v, playedMin: v ? '' : x.playedMin } : x)))}
                  label={`Vastustaja ${i + 1}: pelasiko`}
                  shareText={shareText}
                />
                <ExactMinutes
                  value={g.playedMin}
                  label={`Vastustaja ${i + 1}: tarkat pelatut minuutit`}
                  onChange={(v) => setGames((cur) => cur.map((x, j) => (j === i ? { ...x, playedMin: v, played: v ? '' : x.played } : x)))}
                />
                <div className="flex items-center gap-2">
                  {(['goalsFor', 'goalsAgainst'] as const).map((k, idx) => (
                    <span key={k} className="contents">
                      {idx === 1 && <span className="text-slate-500">–</span>}
                      <input
                        className={`${inputClass} w-14 px-1 text-center`}
                        inputMode="numeric"
                        value={g[k]}
                        aria-label={`Vastustaja ${i + 1}: ${k === 'goalsFor' ? 'tehdyt' : 'päästetyt'}`}
                        onChange={(e) => setGames((cur) => cur.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))}
                      />
                    </span>
                  ))}
                  <input
                    className={`${inputClass} ml-auto w-20 px-1 text-center`}
                    inputMode="numeric"
                    value={g.playerGoals}
                    placeholder="maalit"
                    aria-label={`Vastustaja ${i + 1}: ${goals}`}
                    onChange={(e) => setGames((cur) => cur.map((x, j) => (j === i ? { ...x, playerGoals: e.target.value } : x)))}
                  />
                </div>
                <input
                  className={inputClass}
                  value={g.note}
                  maxLength={500}
                  placeholder="Kommentti"
                  aria-label={`Vastustaja ${i + 1}: kommentti`}
                  onChange={(e) => setGames((cur) => cur.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))}
                />
              </div>
            ))}
            <Button variant="secondary" className="w-full" onClick={() => setGames((cur) => [...cur, { opponent: '', goalsFor: '', goalsAgainst: '', playedMin: '', played: '', playerGoals: '', note: '' }])}>
              <IconPlus size="1rem" /> vastustaja
            </Button>
            {games.length === 0 && (
              <div>
                <div className="mb-1 text-sm font-medium text-slate-700">{goals}</div>
                <GoalStepper value={playerGoals} onChange={setPlayerGoals} label={goals} />
              </div>
            )}
            <InStatsCheck value={inStats} onChange={setInStats} />
          </>
        )}

        {kind === 'tournament' && (
          <>
            <Field label="Turnauksen nimi">
              <input className={inputClass} value={eventName} onChange={(e) => setEventName(e.target.value)} list="fb-events" maxLength={60} />
              {list('fb-events', names?.events)}
            </Field>
            <Field label="Sarja (valinnainen)" hint="Esim. P9 tai T12. Näkyy ennakko- ja tuloskuvassa.">
              <input className={inputClass} value={series} onChange={(e) => setSeries(e.target.value)} list="fb-series" maxLength={20} placeholder="esim. P9" autoCapitalize="characters" />
            {list('fb-series', names?.series)}
            </Field>
            {games.length === 0 && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Pelien määrä">
                  <input className={inputClass} inputMode="numeric" value={gamesCount} onChange={(e) => setGamesCount(e.target.value)} />
                </Field>
                <Field label="Pelatut min yhteensä">
                  <input className={inputClass} inputMode="numeric" value={played} onChange={(e) => setPlayed(e.target.value)} />
                </Field>
                <div className="col-span-2">
                  <div className="mb-1 text-sm font-medium text-slate-700">{goals} yhteensä</div>
                  <GoalStepper value={playerGoals} onChange={setPlayerGoals} label={`${goals} yhteensä`} />
                </div>
              </div>
            )}
            {games.map((g, i) => (
              <div key={i} className="space-y-2 card-sunk p-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-800">
                    Peli {i + 1}
                    {g.time && <span className="font-normal text-slate-500"> · klo {clockText(g.time)}</span>}
                    {g.location && <span className="font-normal text-slate-500"> · {fieldLabel(g.location)}</span>}
                  </span>
                  <button type="button" className="min-h-9 px-2 text-sm text-red-700" onClick={() => setGames((cur) => cur.filter((_, j) => j !== i))}>
                    Poista
                  </button>
                </div>
                <TeamNameFields
                  compact
                  value={g.opponent}
                  suggestions={teamNames}
                  label={`Peli ${i + 1}: vastustaja`}
                  onChange={(v) => setGames((cur) => cur.map((x, j) => (j === i ? { ...x, opponent: v } : x)))}
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <HomeAwayChips
                    compact
                    value={g.homeAway ?? ''}
                    label={`Peli ${i + 1}: koti vai vieras`}
                    onChange={(v) => setGames((cur) => cur.map((x, j) => (j === i ? { ...x, homeAway: v } : x)))}
                  />
                  <ToggleChip compact on={isInternal(g)} onChange={(v) => setGames((cur) => cur.map((x, j) => (j === i ? { ...x, internal: v } : x)))}>
                    Seuran sisäinen
                  </ToggleChip>
                  {isInternal(g) && <span className="text-xs text-slate-500">Aika lasketaan, ei tuloksissa eikä tilastoissa</span>}
                </div>
                <PlayedChips
                  value={g.played}
                  onChange={(v) => setGames((cur) => cur.map((x, j) => (j === i ? { ...x, played: v, playedMin: v ? '' : x.playedMin } : x)))}
                  label={`Peli ${i + 1}: pelasiko`}
                  shareText={shareText}
                />
                <div className="flex items-center gap-2">
                  {(['goalsFor', 'goalsAgainst'] as const).map((k, idx) => (
                    <span key={k} className="contents">
                      {idx === 1 && <span className="text-slate-500">–</span>}
                      <input
                        className={`${inputClass} w-14 px-1 text-center`}
                        inputMode="numeric"
                        value={g[k]}
                        aria-label={`Peli ${i + 1}: ${k === 'goalsFor' ? 'tehdyt' : 'päästetyt'}`}
                        onChange={(e) => setGames((cur) => cur.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))}
                      />
                    </span>
                  ))}
                  <input
                    className={`${inputClass} ml-auto w-16 px-1 text-center`}
                    inputMode="numeric"
                    value={g.playerGoals}
                    placeholder="maalit"
                    aria-label={`Peli ${i + 1}: ${goals}`}
                    onChange={(e) => setGames((cur) => cur.map((x, j) => (j === i ? { ...x, playerGoals: e.target.value } : x)))}
                  />
                  <input
                    className={`${inputClass} w-20 px-2`}
                    inputMode="numeric"
                    value={g.playedMin}
                    placeholder="tarkat min"
                    aria-label={`Peli ${i + 1}: tarkat pelatut minuutit`}
                    onChange={(e) => setGames((cur) => cur.map((x, j) => (j === i ? { ...x, playedMin: e.target.value, played: e.target.value ? '' : x.played } : x)))}
                  />
                </div>
                <input
                  className={inputClass}
                  value={g.note}
                  maxLength={500}
                  placeholder="Kommentti pelistä"
                  aria-label={`Peli ${i + 1}: kommentti`}
                  onChange={(e) => setGames((cur) => cur.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))}
                />
              </div>
            ))}
            <Button variant="secondary" className="w-full" onClick={() => setGames((cur) => [...cur, { opponent: '', goalsFor: '', goalsAgainst: '', playedMin: '', played: '', playerGoals: '', note: '' }])}>
              <IconPlus size="1rem" /> peli
            </Button>
            {games.length > 0 && (
              <p className="text-xs text-slate-500">
                Pelien määrä = rivien määrä. Pelattu aika: Koko pelin = pelin pituus, Osan = peliaika-arvio ({shareText}), Ei pelannut = 0; tarkat minuutit ohittavat valinnan ja merkitsemätön peli lasketaan arviolla. Lämmittely ennen jokaista peliä (~15 min) treenin teholla, vaihtopenkki ei kerrytä liikuntaa.
              </p>
            )}
          </>
        )}

        {(kind === 'game' || kind === 'tournament' || kind === 'friendly') && (
          <Field label="Linkki (valinnainen)" hint="Esim. turnauksen sivu, otteluohjelma tai tulospalvelu. Avautuu selaimeen tuloslistasta.">
            <input
              className={inputClass}
              value={link}
              onChange={(e) => setLink(e.target.value)}
              inputMode="url"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              maxLength={500}
              placeholder="https://…"
            />
          </Field>
        )}

        {showSelf && (
          <TrainingSelfFields
            before={selfBefore ?? (self?.before ? String(self.before) : '')}
            after={selfAfter ?? (self?.after ? String(self.after) : '')}
            onBefore={setSelfBefore}
            onAfter={setSelfAfter}
          />
        )}

        {!noteFirst && noteField}

        {/* Tallennus aina näkyvissä kuten kerran kirjauksessa (1.1.219): pitkää paneelia ei tarvitse vierittää loppuun. */}
        <div className="sticky bottom-0 z-10 -mx-5 space-y-2 bg-[linear-gradient(to_top,var(--surface)_75%,transparent)] px-5 pb-1 pt-5 lg:-mx-7 lg:px-7">
          {error && <p className="text-sm text-red-700">{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" disabled={saving} className="min-w-0 flex-1">
              {queue?.next ? 'Tallenna ja seuraava' : 'Tallenna'}
            </Button>
            <Button variant="secondary" onClick={() => (queue?.next ? queue.onNext(queue.tags) : onClose())}>
              Myöhemmin
            </Button>
          </div>
        </div>
      </form>
    </Sheet>
  );
}
