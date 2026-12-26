// Tulevan pelin, turnauksen tai harjoituspelin lisäys ja muokkaus (pelikalenteri).
// Harjoituspeli (17.11.2026): yksi tai useampi vastustaja, alku ja loppu, paikka, taso ja muistiinpano;
// tulos kirjataan halutessa kuittauksen jälkeen eikä se tule V–T–H-tilastoon.

import { Art } from '../../ui/Art';
import { clockText, fromMinutes, toMinutes } from '../../domain/clock';
import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { isISODate } from '../../domain/dates';
import { GAME_FORMATS, LEVEL_LABEL } from '../../domain/football';
import { ARRIVAL_LEAD_MIN, DEFAULT_COOLDOWN_MIN, DEFAULT_WARMUP_MIN, defaultGameLength, firstGameMin, gameDaySchedule, sortGamesByTime, tournamentDuration, tournamentEndMin, tournamentStart } from '../../domain/tournamentTime';
import type { GameFormat, GameLevel, HHmm, HomeAway, ISODate, Profile } from '../../domain/types';
import { HomeAwayChips } from './HomeAway';
import { InStatsCheck } from './InStatsCheck';
import { repo, type FixtureEntry, type FixtureInput } from '../../db/repositories';
import { Button, Field, inputClass } from '../../ui/components';
import { normalizeLink } from '../../domain/link';
import { TimeField } from '../../ui/TimeField';
import { DepartField } from '../sleep/DepartField';
import { Segmented, ToggleChip } from '../../ui/controls';
import { Sheet } from '../../ui/Sheet';
import { useToast } from '../../ui/Toast';
import { today as todayFn } from '../../ui/today';
import { TeamNameFields, useTeamNameSuggestions } from './TeamNameFields';
import { isOwnClub } from '../../domain/opponent';
import { OpponentHistoryCard } from './OpponentHistory';
import { DateInput } from '../../ui/DateInput';
import { IconClose, IconPlus, IconUsers } from '../../ui/icons';
import { LineupView } from './lazyPanels';

export type FixtureKind = 'game' | 'tournament' | 'friendly';

export type FixtureDraft = {
  kind: FixtureKind;
  entry?: FixtureEntry;
  /** Uuden tapahtuman päivä (kuukausikalenterista valittu päivä). */
  date?: ISODate;
};

/** Pelit, turnaukset ja harjoituspelit suunnitellaan pelikalenterin lomakkeella (vastustaja, otteluohjelma). */
export const isFixtureType = (activityTypeId: string) => ['t:football_game', 't:football_tournament', 't:football_friendly'].includes(activityTypeId);

/** Suunnitelman laji → kalenterin tyyppi. */
export const fixtureKindOf = (activityTypeId: string): FixtureKind =>
  activityTypeId === 't:football_tournament' ? 'tournament' : activityTypeId === 't:football_friendly' ? 'friendly' : 'game';

const DEFAULT_DURATION: Record<FixtureKind, number> = { game: 60, tournament: 300, friendly: 90 };
const toMin = (t: string) => (/^\d{2}:\d{2}$/.test(t) ? toMinutes(t) : undefined);

const LEVELS: GameLevel[] = ['elite', 'kilpa', 'haaste'];
const KIND_LABEL: Record<FixtureKind, string> = { game: 'Peli', tournament: 'Turnaus', friendly: 'Harjoituspeli' };
const KIND_EDIT: Record<FixtureKind, string> = { game: 'Muokkaa peliä', tournament: 'Muokkaa turnausta', friendly: 'Muokkaa harjoituspeliä' };

/** internal: undefined = ehdotus seuran perusteella (25.11.2026), true/false = käyttäjän valinta. */
// `from` = rivin indeksi tallennetussa ohjelmassa (8.12.2026): peluutus seuraa pelejä, kun järjestys muuttuu.
type ScheduleRow = { time: string; opponent: string; location: string; homeAway: HomeAway | ''; internal?: boolean; from?: number };
const emptyRow = (): ScheduleRow => ({ time: '', opponent: '', location: '', homeAway: '' });

export function FixtureSheet({
  profile,
  draft,
  onClose,
  onAbsence,
}: {
  profile: Profile;
  draft: FixtureDraft | null;
  onClose: () => void;
  /** Viikko-näkymästä avattuna (24.11.2026): poissaolon tai peruuntumisen merkintä kuittauspaneelissa. */
  onAbsence?: () => void;
}) {
  const toast = useToast();
  const teams = useLiveQuery(() => repo.listTeams(profile.id), [profile.id]);
  const names = useLiveQuery(() => repo.footballNameSuggestions(profile.id), [profile.id]);
  const teamNames = useTeamNameSuggestions(profile.id);
  const [kind, setKind] = useState<FixtureKind>('game');
  const [endTime, setEndTime] = useState('');
  const [opponents, setOpponents] = useState<string[]>(['']);
  const [date, setDate] = useState(todayFn());
  const [time, setTime] = useState('');
  const [depart, setDepart] = useState('');
  const [duration, setDuration] = useState('60');
  const [teamId, setTeamId] = useState('');
  const [opponent, setOpponent] = useState('');
  const [eventName, setEventName] = useState('');
  const [gamesCount, setGamesCount] = useState('');
  const [level, setLevel] = useState<GameLevel | ''>('');
  const [format, setFormat] = useState<GameFormat | ''>('');
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');
  const [infoMissing, setInfoMissing] = useState(false);
  const [missingNote, setMissingNote] = useState('');
  const [link, setLink] = useState('');
  const [series, setSeries] = useState('');
  const [seriesTouched, setSeriesTouched] = useState(false);
  const [homeAway, setHomeAway] = useState<HomeAway | ''>('');
  const [inStats, setInStats] = useState(false);
  const [schedule, setSchedule] = useState<ScheduleRow[]>([]);
  // Turnauksen kesto otteluohjelmasta (aktiivinen aika): pelit × (lämmittely + pelin pituus) + loppuverryttely.
  const [auto, setAuto] = useState(true);
  const [gameLen, setGameLen] = useState(''); // tyhjä = pelimuodon oletus
  const [warmup, setWarmup] = useState(String(DEFAULT_WARMUP_MIN));
  const [cooldown, setCooldown] = useState(String(DEFAULT_COOLDOWN_MIN));
  const [error, setError] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lineupOpen, setLineupOpen] = useState(false);

  useEffect(() => {
    if (!draft) return;
    const { plan, fixture: f } = draft.entry ?? {};
    const k = plan ? fixtureKindOf(plan.activityTypeId) : draft.kind;
    setKind(k);
    setDate(plan?.date ?? draft.date ?? todayFn());
    setTime(plan?.startTime ?? '');
    setDepart(plan?.departTime ?? '');
    setDuration(String(plan?.durationMin ?? DEFAULT_DURATION[k]));
    const start = plan?.startTime ? toMin(plan.startTime) : undefined;
    setEndTime(start !== undefined && plan ? fromMinutes(start + plan.durationMin) : '');
    setOpponents(k === 'friendly' && f?.games?.length ? f.games.map((g) => g.opponent ?? '') : ['']);
    setTeamId(f?.teamId ?? '');
    setOpponent(f?.opponent ?? '');
    setEventName(f?.eventName ?? '');
    setGamesCount(f?.gamesCount ? String(f.gamesCount) : '');
    setLevel(f?.level ?? '');
    setFormat(f?.format ?? '');
    setLocation(f?.location ?? '');
    setNote(f?.note ?? '');
    setInfoMissing(!!f?.infoMissing);
    setMissingNote(f?.missingNote ?? '');
    setLink(f?.link ?? '');
    setSeries(f?.series ?? '');
    setSeriesTouched(false);
    setHomeAway(f?.homeAway ?? '');
    setInStats(!!f?.inStats);
    setSchedule(
      sortGamesByTime((f?.games ?? []).map((g, i) => ({ ...g, from: i }))).map((g) => ({
        from: g.from,
        time: g.time ?? '',
        opponent: g.opponent ?? '',
        location: g.location ?? '',
        homeAway: g.homeAway ?? '',
        ...(g.internal !== undefined ? { internal: g.internal } : {}),
      })),
    );
    setAuto(!f?.durationManual);
    setGameLen(f?.gameLengthMin !== undefined ? String(f.gameLengthMin) : '');
    setWarmup(String(f?.warmupMin ?? DEFAULT_WARMUP_MIN));
    setCooldown(String(f?.cooldownMin ?? DEFAULT_COOLDOWN_MIN));
    setError(undefined);
    setConfirmDelete(false);
  }, [draft]);

  // Uudelle tapahtumalle oletusjoukkue, jos joukkueita on vain yksi.
  useEffect(() => {
    if (draft && !draft.entry && teams?.length === 1) setTeamId((t) => t || teams[0].id);
  }, [draft, teams]);

  // Uudelle tapahtumalle joukkueen sarja oletukseksi (24.11.2026), kunnes käyttäjä muuttaa sarjaa itse.
  useEffect(() => {
    if (!draft || draft.entry || seriesTouched) return;
    setSeries(teams?.find((t) => t.id === teamId)?.series ?? '');
  }, [draft, teamId, teams, seriesTouched]);

  if (!draft) return null;
  const team = teams?.find((t) => t.id === teamId);
  const editing = !!draft.entry;
  // Lähtö kotoa (1.1.214), kun unen seuranta on päällä tai tapahtumalla on jo lähtöaika (1.1.218).
  const departOn = !!profile.sleep || !!draft.entry?.plan.departTime;
  // Seuran sisäinen peli (25.11.2026): ehdotus, kun vastustajan seura on sama kuin oman joukkueen seura.
  const ownNames = team ? [team.name] : (teams ?? []).filter((t) => t.kind !== 'group').map((t) => t.name);
  const autoInternal = (g: ScheduleRow) => isOwnClub(g.opponent, ownNames);
  const isInternal = (g: ScheduleRow) => g.internal ?? autoInternal(g);

  const rowsNow = schedule.filter((g) => g.time || g.opponent.trim() || g.location.trim() || g.homeAway).map((g) => ({ ...g, homeAway: g.homeAway || undefined }));
  const gamesN = rowsNow.length || (/^\d+$/.test(gamesCount.trim()) ? Number(gamesCount) : 0);
  const num = (s: string, d: number) => (/^\d{1,3}$/.test(s.trim()) ? Number(s) : d);
  const effFormat = format || team?.format || undefined;
  const timing = {
    games: gamesN,
    gameLengthMin: num(gameLen, defaultGameLength(effFormat)),
    warmupMin: num(warmup, DEFAULT_WARMUP_MIN),
    cooldownMin: num(cooldown, DEFAULT_COOLDOWN_MIN),
  };
  const autoOn = kind === 'tournament' && auto && gamesN > 0;
  const autoDuration = tournamentDuration(timing);
  const autoStart = autoOn ? tournamentStart(rowsNow, timing.warmupMin) : undefined;
  const autoEnd = autoOn ? tournamentEndMin(rowsNow, timing.gameLengthMin, timing.cooldownMin) : undefined;
  // Pelipäivän aikataulu: paikalla 30 min ja lämmittely 15 min ennen (ensimmäistä) peliä.
  const firstMin = autoStart ? firstGameMin(rowsNow) : undefined;
  const kickoff = kind === 'game' ? (/^\d{2}:\d{2}$/.test(time) ? (time as HHmm) : undefined) : firstMin !== undefined ? (fromMinutes(firstMin) as HHmm) : undefined;
  const gameDay = kickoff ? gameDaySchedule(kickoff, timing.warmupMin) : undefined;

  // Harjoituspeli: kesto alusta ja lopusta (yli puolenyön ei sallita).
  const startMin = toMin(time);
  const endMin = toMin(endTime);
  const friendlyDuration = kind === 'friendly' && startMin !== undefined && endMin !== undefined ? endMin - startMin : undefined;

  async function save() {
    if (friendlyDuration !== undefined && friendlyDuration <= 0) return setError('Loppu on ennen alkua');
    const dur = autoOn ? autoDuration : (friendlyDuration ?? Number(duration));
    if (!isISODate(date)) return setError('Valitse päivä');
    if (!Number.isInteger(dur) || dur < 1 || dur > 1440) return setError('Tarkista kesto (min)');
    const rows = schedule.filter((g) => g.time || g.opponent.trim() || g.location.trim() || g.homeAway);
    const gc = rows.length ? rows.length : gamesCount.trim() === '' ? undefined : Number(gamesCount);
    if (gc !== undefined && (!Number.isInteger(gc) || gc < 1 || gc > 20)) return setError('Tarkista pelien määrä');
    const startForDepart = autoStart ?? time;
    if (departOn && depart && startForDepart && depart > startForDepart) return setError('Lähtö kotoa on alkamisajan jälkeen');
    const cleanLink = normalizeLink(link);
    if (cleanLink === null) return setError('Tarkista linkki, esim. https://tulospalvelu.fi/…');
    const input: FixtureInput = {
      kind,
      date,
      startTime: autoStart ?? (time || undefined),
      departTime: ((departOn && depart) || undefined) as HHmm | undefined,
      durationMin: dur,
      gameLengthMin: gameLen.trim() === '' ? undefined : timing.gameLengthMin,
      warmupMin: timing.warmupMin,
      cooldownMin: timing.cooldownMin,
      durationManual: kind === 'tournament' && !auto ? true : undefined,
      teamId: teamId || undefined,
      opponent: kind === 'game' ? opponent : undefined,
      eventName: kind === 'tournament' ? eventName : undefined,
      gamesCount: kind === 'tournament' ? gc : undefined,
      games:
        kind === 'tournament'
          ? rows.map((g) => ({
              time: g.time || undefined,
              opponent: g.opponent,
              location: g.location,
              homeAway: g.homeAway || undefined,
              // Tallennetaan päällä oleva merkintä; false vain, kun käyttäjä poisti ehdotuksen.
              internal: isInternal(g) ? true : autoInternal(g) ? false : undefined,
              from: g.from,
            }))
          : kind === 'friendly'
            ? opponents.map((o) => ({ opponent: o }))
            : undefined,
      level: level || undefined,
      format: format || undefined,
      location,
      note,
      infoMissing,
      missingNote: infoMissing ? missingNote : undefined,
      link: cleanLink,
      series,
      homeAway: kind === 'game' || kind === 'friendly' ? homeAway || undefined : undefined,
      inStats: kind === 'friendly' ? inStats : undefined,
    };
    try {
      if (draft!.entry) await repo.updateFixture(draft!.entry.plan.id, input);
      else await repo.createFixture(profile.id, input);
      toast(editing ? 'Muutokset tallennettu' : `${KIND_LABEL[kind]} lisätty kalenteriin`);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function remove() {
    if (!draft?.entry) return;
    // Ei vahvistuskysymystä: poisto on kumottavissa ilmoituksen "Kumoa"-painikkeella (SPEC 16).
    try {
      const id = draft.entry.plan.id;
      await repo.deleteFixture(id);
      toast('Poistettu kalenterista', { label: 'Kumoa', run: () => repo.restorePlanned(id) });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Sheet open onClose={onClose} title={editing ? KIND_EDIT[kind] : `Uusi ${KIND_LABEL[kind].toLocaleLowerCase('fi')}`}>
      <form
        className="space-y-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <Segmented
          label="Tyyppi"
          value={kind}
          onChange={(k) => {
            setKind(k);
            if (!editing) setDuration(String(DEFAULT_DURATION[k]));
            // Vastustaja siirtyy tyypistä toiseen (peli ↔ harjoituspeli).
            if (k === 'friendly' && opponent.trim() && !opponents.some((o) => o.trim())) setOpponents([opponent]);
            if (k === 'game' && !opponent.trim() && opponents[0]?.trim()) setOpponent(opponents[0]);
          }}
          options={[
            { value: 'game', label: <><Art name="ball" /> Peli</> },
            { value: 'friendly', label: <><Art name="friendly" /> Harjoituspeli</> },
            { value: 'tournament', label: <><Art name="cup" /> Turnaus</> },
          ]}
        />
        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2">
            <Field label="Päivä">
              <DateInput className={inputClass} value={date} onChange={setDate} aria-label="Päivä" />
            </Field>
          </div>
          {kind === 'friendly' ? (
            <>
              <Field label="Alku">
                <TimeField label="Alku" value={time} onChange={setTime} />
              </Field>
              <Field label="Loppu">
                <TimeField label="Loppu" value={endTime} onChange={setEndTime} />
              </Field>
              <div className="col-span-2">
                {friendlyDuration !== undefined ? (
                  <p className={`text-sm tabular-nums ${friendlyDuration > 0 ? 'text-slate-600' : 'text-red-700'}`}>
                    {friendlyDuration > 0 ? `Kesto ${friendlyDuration} min (koko varattu aika lasketaan liikunnaksi)` : 'Loppu on ennen alkua'}
                  </p>
                ) : (
                  <Field label="Kesto (min)" hint="Anna alku ja loppu, niin kesto lasketaan.">
                    <input className={inputClass} inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} />
                  </Field>
                )}
              </div>
            </>
          ) : (
            <>
          <Field label={autoStart ? 'Saapuminen' : kind === 'game' ? 'Pelin alku' : 'Kello'}>
            {autoStart ? (
              <div className="field-shell flex min-h-11 items-center justify-center text-base tabular-nums text-slate-700" title={`1. peli − ${ARRIVAL_LEAD_MIN} min`}>
                {autoStart}
              </div>
            ) : (
              <TimeField label="Kello" value={time} onChange={setTime} />
            )}
          </Field>
          <Field label="Kesto (min)">
            {autoOn ? (
              <div className="field-shell flex min-h-11 items-center justify-center text-base tabular-nums text-slate-700" title="Laskettu otteluohjelmasta">
                {autoDuration}
              </div>
            ) : (
              <input className={inputClass} inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} />
            )}
          </Field>
            </>
          )}
        </div>
        {gameDay && kickoff && (
          <p className="-mt-2 text-sm tabular-nums text-slate-600">
            Paikalla <strong className="text-slate-800">{clockText(gameDay.arrival)}</strong> · lämmittely alkaa {clockText(gameDay.warmup)} · {kind === 'game' ? 'peli' : '1. peli'} {kickoff}
          </p>
        )}
        {departOn && <DepartField value={depart} onChange={setDepart} start={autoStart ?? time} />}

        <Field label="Oma joukkue">
          <select className={inputClass} value={teamId} onChange={(e) => setTeamId(e.target.value)}>
            <option value="">{teams?.length ? '– valitse –' : 'Lisää joukkue Joukkueet-osiossa'}</option>
            {teams?.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </Field>

        {kind === 'friendly' ? (
          <div className="space-y-2">
            <div className="text-sm font-semibold text-slate-700">Vastustajat</div>
            {opponents.map((o, i) => (
              <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                <TeamNameFields
                  compact={opponents.length > 1}
                  value={o}
                  suggestions={teamNames}
                  label={`Vastustaja ${i + 1}`}
                  onChange={(v) => setOpponents((cur) => cur.map((x, j) => (j === i ? v : x)))}
                />
                {opponents.length > 1 && (
                  <button
                    type="button"
                    className="grid min-h-11 min-w-11 place-items-center self-end rounded-xl text-slate-500 ring-1 ring-slate-300"
                    aria-label={`Poista vastustaja ${i + 1}`}
                    onClick={() => setOpponents((cur) => cur.filter((_, j) => j !== i))}
                  >
                    <IconClose size="1.1rem" />
                  </button>
                )}
              </div>
            ))}
            <HomeAwayChips value={homeAway} onChange={setHomeAway} label="Koti- vai vieraspeli" />
            <Button variant="ghost" onClick={() => setOpponents((cur) => [...cur, ''])}>
              <IconPlus size="1rem" /> vastustaja
            </Button>
            <p className="text-xs text-slate-500">Esim. pelitälli kahta joukkuetta vastaan. Tulokset kirjataan halutessa pelin jälkeen.</p>
            <InStatsCheck value={inStats} onChange={setInStats} />
          </div>
        ) : kind === 'game' ? (
          <div>
            <div className="mb-1.5 text-sm font-semibold text-slate-700">Vastustaja</div>
            <TeamNameFields value={opponent} onChange={setOpponent} suggestions={teamNames} label="Vastustaja" />
            <div className="mt-2">
              <HomeAwayChips value={homeAway} onChange={setHomeAway} label="Koti- vai vieraspeli" />
            </div>
            {opponent.trim() && (
              <div className="mt-2">
                <OpponentHistoryCard profile={profile} opponent={opponent} />
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <Field label="Turnauksen nimi">
                <input className={inputClass} value={eventName} onChange={(e) => setEventName(e.target.value)} list="fx-events" maxLength={60} />
                <datalist id="fx-events">
                  {names?.events.map((o) => (
                    <option key={o} value={o} />
                  ))}
                </datalist>
              </Field>
            </div>
            <Field label="Pelejä">
              {schedule.length ? (
                <div className="flex min-h-11 items-center px-1 text-sm tabular-nums text-slate-700">{schedule.length}</div>
              ) : (
                <input className={inputClass} inputMode="numeric" value={gamesCount} onChange={(e) => setGamesCount(e.target.value)} placeholder="esim. 4" />
              )}
            </Field>
          </div>
        )}

        {/* Sarja (18.11.2026): turnauksessa heti nimen alla; näkyy kuvissa merkkinä. */}
        <Field label="Sarja (valinnainen)" hint="Esim. P9 tai T12. Näkyy ennakko- ja tuloskuvassa.">
          <input className={inputClass} value={series} onChange={(e) => { setSeries(e.target.value); setSeriesTouched(true); }} list="fx-series" maxLength={20} placeholder="esim. P9" autoCapitalize="characters" />
          <datalist id="fx-series">
            {names?.series.map((o) => (
              <option key={o} value={o} />
            ))}
          </datalist>
        </Field>

        {kind === 'tournament' && (
          <div className="card-sunk p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium text-slate-800">Otteluohjelma</span>
              <Button
                variant="ghost"
                onClick={() =>
                  setSchedule((cur) => {
                    // Lisätään useita kerralla, jos pelimäärä on jo annettu.
                    const n = cur.length === 0 && Number(gamesCount) > 1 && Number(gamesCount) <= 20 ? Number(gamesCount) : 1;
                    return [...cur, ...Array.from({ length: n }, emptyRow)];
                  })
                }
              >
                <IconPlus size="1rem" /> ottelu
              </Button>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">Valinnainen. Pelit näkyvät valmiina, kun turnaus kuitataan: lisää vain tulokset ja kommentit.</p>
            {schedule.length > 0 && (
              <ul className="mt-2 space-y-2">
                {schedule.map((g, i) => (
                  // Pelin kortti (26.12.2026): ylhäällä numero ja valinnat, sitten aika ja kenttä, alla vastustaja koko leveydellä.
                  <li key={i} className="@container rounded-2xl bg-[var(--surface-raised)] p-2.5 shadow-[inset_0_0_0_1px_var(--line)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="pl-1 text-sm font-semibold text-slate-900">Peli {i + 1}</span>
                      <HomeAwayChips
                        compact
                        value={g.homeAway}
                        label={`Ottelu ${i + 1}: koti vai vieras`}
                        onChange={(v) => setSchedule((cur) => cur.map((x, j) => (j === i ? { ...x, homeAway: v } : x)))}
                      />
                      {/* Kapeassa kortissa viimeisenä, leveässä samalla rivillä koti/vieras-valinnan kanssa. */}
                      <div className="order-last @md:order-none">
                        <ToggleChip compact on={isInternal(g)} onChange={(v) => setSchedule((cur) => cur.map((x, j) => (j === i ? { ...x, internal: v } : x)))}>
                          Seuran sisäinen
                        </ToggleChip>
                      </div>
                      <button
                        type="button"
                        className="press hit ml-auto grid size-9 place-items-center rounded-full text-slate-500 hover:bg-[var(--surface-sunk)] hover:text-slate-900"
                        aria-label={`Poista ottelu ${i + 1}`}
                        title="Poista ottelu"
                        onClick={() => setSchedule((cur) => cur.filter((_, j) => j !== i))}
                      >
                        <IconClose size="1.1rem" />
                      </button>
                      <div className="flex min-w-0 basis-full gap-2">
                        <TimeField
                          className="w-36 shrink-0"
                          label={`Ottelu ${i + 1}: kello`}
                          value={g.time}
                          onChange={(t) => setSchedule((cur) => cur.map((x, j) => (j === i ? { ...x, time: t } : x)))}
                        />
                        <input
                          className={`${inputClass} min-w-0`}
                          value={g.location}
                          maxLength={40}
                          placeholder="Kenttä"
                          aria-label={`Ottelu ${i + 1}: kenttä`}
                          onChange={(e) => setSchedule((cur) => cur.map((x, j) => (j === i ? { ...x, location: e.target.value } : x)))}
                        />
                      </div>
                      <div className="min-w-0 basis-full">
                        <TeamNameFields
                          compact
                          value={g.opponent}
                          suggestions={teamNames}
                          label={`Ottelu ${i + 1}: vastustaja`}
                          onChange={(v) => setSchedule((cur) => cur.map((x, j) => (j === i ? { ...x, opponent: v } : x)))}
                        />
                      </div>
                      {isInternal(g) && <span className="order-last pl-1 text-xs text-slate-500">Aika lasketaan, ei tuloksissa{g.internal === undefined ? ' · ehdotettu seuran perusteella' : ''}</span>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <datalist id="fx-opponents">
              {names?.opponents.map((o) => (
                <option key={o} value={o} />
              ))}
            </datalist>
          </div>
        )}

        {kind === 'tournament' && (
          <div className="card-sunk p-3">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
              <input type="checkbox" className="size-4 accent-green-700" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
              Laske kesto otteluohjelmasta
            </label>
            {auto && (
              <>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  <Field label="Peli (min)">
                    <input
                      className={inputClass}
                      inputMode="numeric"
                      value={gameLen}
                      placeholder={String(defaultGameLength(effFormat))}
                      onChange={(e) => setGameLen(e.target.value)}
                      aria-describedby="fx-timing"
                    />
                  </Field>
                  <Field label="Lämmittely">
                    <input className={inputClass} inputMode="numeric" value={warmup} onChange={(e) => setWarmup(e.target.value)} aria-describedby="fx-timing" />
                  </Field>
                  <Field label="Verryttely">
                    <input className={inputClass} inputMode="numeric" value={cooldown} onChange={(e) => setCooldown(e.target.value)} aria-describedby="fx-timing" />
                  </Field>
                </div>
                <p id="fx-timing" className="mt-2 text-xs leading-snug text-slate-600">
                  {gamesN > 0 ? (
                    <>
                      <strong className="tabular-nums text-slate-800">
                        {gamesN} × ({timing.warmupMin} + {timing.gameLengthMin}){timing.cooldownMin ? ` + ${timing.cooldownMin}` : ''} = {autoDuration} min
                      </strong>{' '}
                      aktiivista aikaa (lämmittely {timing.warmupMin} min ennen jokaista peliä, verryttely lopuksi){autoStart && autoEnd !== undefined ? ` · paikalla ${autoStart}–${fromMinutes(autoEnd)} (${ARRIVAL_LEAD_MIN} min ennen 1. peliä)` : ''}. Pelien väliset odotukset eivät kasvata kestoa (eivätkä tehoarviota).
                      {gameLen.trim() === '' && (effFormat ? ` Pelin pituus on pelimuodon ${effFormat} oletus.` : ' Pelin pituus on oletus; valitse pelimuoto tai anna pituus.')}
                    </>
                  ) : (
                    'Lisää otteluohjelma tai pelien määrä, niin kesto lasketaan.'
                  )}
                </p>
              </>
            )}
          </div>
        )}

        <div>
          <div className="mb-1 text-sm font-medium text-slate-700">Taso</div>
          <div className="flex flex-wrap gap-2">
            <ToggleChip on={level === ''} onChange={() => setLevel('')}>
              Ei tasoa
            </ToggleChip>
            {LEVELS.map((l) => (
              <ToggleChip key={l} on={level === l} onChange={() => setLevel(l)}>
                {LEVEL_LABEL[l]}
              </ToggleChip>
            ))}
          </div>
          <p className="mt-1 text-xs text-slate-500">Taso säätää tehoarviota: Elite = kovempi, Kilpa = tavallinen, Haaste = kevyempi.</p>
        </div>

        <div>
          <div className="mb-1 text-sm font-medium text-slate-700">Pelimuoto</div>
          <div className="flex flex-wrap gap-2">
            <ToggleChip on={format === ''} onChange={() => setFormat('')}>
              {team?.format ? `Joukkueen (${team.format})` : 'Ei valittu'}
            </ToggleChip>
            {GAME_FORMATS.map((f) => (
              <ToggleChip key={f} on={format === f} onChange={() => setFormat(f)}>
                {f}
              </ToggleChip>
            ))}
          </div>
        </div>

        <Field label="Paikka (valinnainen)">
          <input className={inputClass} value={location} onChange={(e) => setLocation(e.target.value)} maxLength={80} placeholder="esim. Kenttä 2" />
        </Field>
        <Field label="Linkki (valinnainen)" hint="Esim. turnauksen sivu, otteluohjelma tai tulospalvelu. Avautuu selaimeen pelin kohdalta.">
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
        <Field label="Muistiinpano">
          <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} />
        </Field>

        {/* Tietoja puuttuu (17.11.2026): esim. kellonaika tai paikka vielä vahvistamatta; näkyy kalenterissa. */}
        <div className="card-sunk space-y-2 p-3">
          <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
            <input type="checkbox" className="size-4 accent-green-700" checked={infoMissing} onChange={(e) => setInfoMissing(e.target.checked)} />
            Tietoja puuttuu
          </label>
          {infoMissing && (
            <input
              className={inputClass}
              value={missingNote}
              onChange={(e) => setMissingNote(e.target.value)}
              maxLength={120}
              placeholder="Mitä puuttuu? esim. kellonaika, otteluohjelma (valinnainen)"
              aria-label="Mitä tietoja puuttuu"
            />
          )}
          <p className="text-xs text-slate-500">Merkki näkyy kalenterissa, kunnes poistat ruksin.</p>
        </div>

        {editing && profile.coach && draft.entry?.plan.status === 'open' && (
          <button
            type="button"
            onClick={() => setLineupOpen(true)}
            className="press flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--surface-raised)] px-3 text-sm font-semibold text-green-800 ring-1 ring-[var(--line)]"
          >
            <IconUsers size="1.1rem" />
            Peluutus
          </button>
        )}
        {error && <p className="text-sm text-red-700">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit" className="flex-1">
            {editing ? 'Tallenna' : 'Lisää kalenteriin'}
          </Button>
          {editing && (
            <button
              type="button"
              onClick={remove}
              className={`min-h-11 rounded-xl px-3 text-sm font-medium ring-1 ${confirmDelete ? 'bg-red-700 text-white ring-red-700' : 'bg-[var(--surface-raised)] text-red-700 ring-red-200'}`}
            >
              {confirmDelete ? 'Vahvista' : 'Poista'}
            </button>
          )}
        </div>
        {editing && onAbsence && draft.entry?.plan.status === 'open' && (
          <button type="button" onClick={onAbsence} className="w-full text-center text-sm font-medium text-green-800 hover:underline">
            Ei osallistu tai peruttu: merkitse poissaolo
          </button>
        )}
      </form>
      {lineupOpen && draft.entry && <LineupView profile={profile} entry={draft.entry} onClose={() => setLineupOpen(false)} />}
    </Sheet>
  );
}
