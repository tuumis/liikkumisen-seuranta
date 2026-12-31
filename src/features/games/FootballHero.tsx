// Jalkapallo-välilehden yläkortti (uusi rakenne 27.11.2026, käyttäjän hyväksymä): seuraava peli juoksevalla
// laskurilla, kaksi seuraavaa tulevaa ja kauden tunnusluvut. Leveällä yksi matala rivi (otsikko | seuraava peli |
// tulevat | luvut); kapeammalla tulevat avautuvat "+n tulevaa" -painikkeesta, ja puhelimella kortti on kompakti.
// Tulokset ovat joukkueen tuloksia; luvut eivät vaikuta liikunta-arvioihin.

import { clockText } from '../../domain/clock';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { HERO_RANGE_LABEL, HERO_RANGES, HOME_AWAY_LABEL, footballKindOf, heroPeriod, statsRows, type HeroRange, summarizeGames } from '../../domain/football';
import {
  FIXTURE_KIND_LABEL,
  countdownOf,
  daysUntilLabel,
  fixtureTitle,
  nextFixtures,
  recentForm,
  splitMs,
} from '../../domain/nextGames';
import { previewCard } from '../../domain/previewCard';
import type { ISODate, Profile, Session } from '../../domain/types';
import { repo, type FixtureEntry } from '../../db/repositories';
import { dayLabel } from '../../ui/format';
import { IconCheck, IconChevronDown, IconExternal, IconEye, IconEyeOff, IconPlus, IconShare, IconSparkle, IconTrophy, IconUsers } from '../../ui/icons';
import { ownTeams } from '../../domain/coachSetup';
import { useLineupIds } from './lineupShared';
import { LineupHost, type LineupOpen } from './GameDayCard';
import { CoachRow } from './CoachRow';
import { linkHost } from '../../domain/link';
import { openPreviewShare } from '../share/PreviewShare';
import { openCoachShare } from '../coach/CoachShare';
import { CountUp } from '../../ui/CountUp';
import { today as todayFn } from '../../ui/today';
import { useFootball } from '../football/useFootball';
import { FootballPanel } from '../football/FootballPanel';
import { goalsLabel } from '../../ui/labels';
import { dispatchCommand } from '../desktop/commands';
import { heroThemeProps } from '../week/HeroThemePicker';
import { useIsDark } from '../../ui/theme';
import { useStoredChoice, useStoredFlag } from '../../ui/storedPref';
import { useToast } from '../../ui/Toast';
import { playSound } from '../../ui/sound';

const OUTCOME_LETTER = { W: 'V', D: 'T', L: 'H' } as const;
const OUTCOME_WORD = { W: 'voitto', D: 'tasapeli', L: 'häviö' } as const;
const clock = (t?: string) => clockText(t);

/** Kellonaika, joka päivittyy annetuin välein (laskuri). */
function useNow(ms: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

// Luvut: puhelimella viisi pientä ruutua rivissä, leveämmällä kolme saraketta kahdella rivillä (container fh).
// PC:llä (27.11.2026) sisältö on ruudun keskellä, ja koko kasvaa lukujen alueen leveyden mukaan (container st).
function Stat({ label, value, i, className = '' }: { label: ReactNode; value: ReactNode; i: number; className?: string }) {
  return (
    <div className={`hero-glass anim-rise min-w-0 rounded-2xl px-1 py-1.5 text-center @max-[17.5rem]/fh:px-0.5 @min-[40rem]/fh:flex @min-[40rem]/fh:flex-col @min-[40rem]/fh:items-center @min-[40rem]/fh:justify-center @min-[40rem]/fh:px-2 @min-[40rem]/fh:py-2 ${className}`} style={{ ['--i' as string]: i }}>
      <dt className="max-w-full truncate text-[9.5px] font-bold uppercase tracking-wide text-[var(--hero-ink-soft)] @min-[15rem]/st:text-[10.5px] @min-[22rem]/st:text-[11.5px] @min-[30rem]/st:text-[12.5px]">{label}</dt>
      <dd className="stat mt-0.5 whitespace-nowrap hero-stat font-semibold @min-[15rem]/st:mt-1">{value}</dd>
    </div>
  );
}

const num = (n: number) => <CountUp value={n} format={(v) => String(Math.round(v))} />;

/** Juokseva laskuri tai tila: käynnissä / kirjaa tulos / päiviä jäljellä (ei kellonaikaa). */
function Countdown({ e, onRecord }: { e: FixtureEntry; onRecord: () => void }) {
  const now = useNow(1000);
  const c = countdownOf(e, now);
  if (c.state === 'live')
    return (
      <span className="inline-flex items-center gap-2 rounded-full bg-[var(--hero-accent)] px-3 py-1.5 text-sm font-bold text-[var(--hero-accent-ink)]">
        <span className="size-2 animate-pulse rounded-full bg-current motion-reduce:animate-none" aria-hidden />
        Peli käynnissä
      </span>
    );
  if (c.state === 'ended')
    return (
      <button
        type="button"
        onClick={onRecord}
        className="press hit inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-[var(--hero-accent)] px-4 text-sm font-bold text-[var(--hero-accent-ink)] shadow-md hover:brightness-105"
      >
        Kirjaa tulos
      </button>
    );
  if (c.state === 'day')
    return (
      <span className="text-right">
        <span className="stat block text-[22px] font-semibold leading-none @min-[40rem]/fh:text-[26px]">{c.days === 0 ? 'Tänään' : c.days === 1 ? 'Huomenna' : `${c.days} pv`}</span>
        <span className="mt-1 block text-[11px] text-[var(--hero-ink-soft)]">kellonaika puuttuu</span>
      </span>
    );
  const p = splitMs(c.ms);
  const parts: [number, string, string][] = [
    [p.days, 'pv', ''],
    [p.hours, 'h', ''],
    [p.minutes, 'min', ''],
    // Sekunnit vain PC:llä, kun Seuraava peli -laatikko on vähintään 18rem (puhelimella rauhallisempi).
    [p.seconds, 's', 'hidden @min-[40rem]/fh:block'],
  ];
  return (
    // PC:llä laskurin koko seuraa Seuraava peli -laatikon leveyttä (cqi, 27.11.2026): leveänä laskuri täyttää tietojen
    // viereisen tilan (tiedoille jätetään noin 11rem), kapeana koko rivin tietojen alla. Toimii kaikilla skaalauksilla.
    // Numerot ovat yksi kokonaisuus ilman laatikoita, viivat välissä (31.12.2026). --w = leveys em-yksikköinä.
    <span
      role="timer"
      aria-label={`Alkuun ${p.days} päivää ${p.hours} tuntia ${p.minutes} minuuttia`}
      style={{ ['--w' as string]: p.days > 99 ? 7.4 : 6.7 }}
      className="flex items-start text-[26px] @min-[40rem]/fh:@max-[26rem]/nx:grid @min-[40rem]/fh:@max-[26rem]/nx:w-full @min-[40rem]/fh:@max-[26rem]/nx:auto-cols-[minmax(min-content,1fr)] @min-[40rem]/fh:@max-[26rem]/nx:grid-flow-col @min-[40rem]/fh:@max-[26rem]/nx:text-[length:clamp(24px,calc(100cqi/var(--w)),46px)] @min-[40rem]/fh:@min-[26rem]/nx:text-[length:clamp(26px,calc((100cqi-12.5rem)/var(--w)),66px)]"
    >
      {parts.map(([v, unit, cls]) => (
        <span key={unit} className={`border-l border-[var(--hero-line)] px-[0.22em] text-center first:border-l-0 @min-[40rem]/fh:@min-[26rem]/nx:last:pr-0 @max-[40rem]/fh:first:pl-0 @min-[40rem]/fh:@min-[26rem]/nx:first:pl-0 ${unit === 'min' ? '@max-[40rem]/fh:pr-0' : ''} ${cls}`} aria-hidden>
          <span className="stat block font-semibold leading-none tabular-nums">
            {unit === 'pv' ? v : String(v).padStart(2, '0')}
          </span>
          <span className="mt-1 block text-[11px] font-semibold leading-none text-[var(--hero-ink-soft)] @min-[40rem]/fh:text-[length:clamp(11px,0.26em,14px)]">{unit}</span>
        </span>
      ))}
    </span>
  );
}

/** Seuraavan pelin painikkeet (31.12.2026): samanlevyiset rivissä kortin alareunassa; PC:n kapeassa laatikossa kuvakkeina, kapealla puhelimella pelkkänä tekstinä. */
const ACTION =
  'press hit inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[12px] font-bold hover:brightness-110 only:justify-self-start only:px-4 @max-[40rem]/fh:@max-[18.5rem]/nx:px-1.5 @max-[40rem]/fh:@max-[18.5rem]/nx:[&>svg]:hidden @min-[40rem]/fh:@max-[26rem]/nx:size-9 @min-[40rem]/fh:@max-[26rem]/nx:gap-0 @min-[40rem]/fh:@max-[26rem]/nx:px-0';
const ACTION_NOW = 'bg-[var(--hero-accent)] text-[var(--hero-accent-ink)]';

/** Tulevan pelin rivi (tulevat-sarake ja "+n tulevaa" -lista); Tiedot-linkki rivin oikeassa reunassa, jos lisätty (28.11.2026). */
function UpcomingRow({ e, today, onOpen }: { e: FixtureEntry; today: ISODate; onOpen?: (e: FixtureEntry) => void }) {
  const card = previewCard(e.plan, e.fixture);
  const home = card.kind === 'game' ? card.games[0]?.homeAway : undefined;
  const meta = [
    dayLabel(e.plan.date),
    card.kickoff ?? e.plan.startTime ? `klo ${clock(card.kickoff ?? e.plan.startTime)}` : undefined,
    card.kind === 'tournament' ? `${card.games.length || e.fixture?.gamesCount || ''} ${card.games.length === 1 ? 'peli' : 'peliä'}`.trim() : home ? HOME_AWAY_LABEL[home] : undefined,
  ].filter(Boolean);
  return (
    <li className="hero-glass flex items-center gap-1 rounded-xl pr-1">
      <button type="button" onClick={() => onOpen?.(e)} className="press flex min-w-0 flex-1 items-center gap-2 rounded-xl py-1.5 pl-2.5 pr-1.5 text-left hover:brightness-110">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold">{fixtureTitle(card)}</span>
          <span className="block truncate text-[11.5px] text-[var(--hero-ink-soft)]">{meta.join(' · ')}</span>
        </span>
        <span className="shrink-0 text-[11.5px] font-semibold text-[var(--hero-ink-soft)]">{daysUntilLabel(e.plan.date, today)}</span>
      </button>
      {e.fixture?.link && (
        <a
          href={e.fixture.link}
          target="_blank"
          rel="noopener noreferrer"
          title={`Avaa ${linkHost(e.fixture.link)}`}
          aria-label={`Tiedot: ${fixtureTitle(card)}, ${linkHost(e.fixture.link)} (uusi välilehti)`}
          className="press hit hero-glass-strong inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold hover:brightness-110"
        >
          <IconExternal size="0.8rem" /> Tiedot
        </a>
      )}
    </li>
  );
}

export function FootballHero({
  profile,
  onOpen,
  onAdd,
  onPlayers,
  onTeams,
}: {
  profile: Profile;
  onOpen?: (e: FixtureEntry) => void;
  onAdd?: () => void;
  /** Valmentajan rivi (2.12.2026): Pelaajat-näkymä ja Joukkueet-näkymä. */
  onPlayers?: () => void;
  onTeams?: () => void;
}) {
  const today = todayFn();
  // Sama teema kuin Viikko-näkymän pääkortissa (profiilin valinta, vaalea / tumma tila; 24.11.2026).
  const theme = heroThemeProps(profile, useIsDark());
  // Lukujen aikaväli (1.1.2027): oletus kuluva kausi; laitekohtainen valinta kortin otsikosta.
  const [range, setRange] = useStoredChoice<HeroRange>('heroRange', HERO_RANGES, 'season');
  const period = heroPeriod(range, today);
  const data = useFootball(profile.id, period.start, period.end);
  const fixtures = useLiveQuery(() => repo.listFixtures(profile.id, today), [profile.id, today]);
  const upcoming = useMemo(() => (fixtures ? nextFixtures(fixtures, today) : undefined), [fixtures, today]);
  const next = upcoming?.[0];
  // Valmentaja: tehty peluutus avautuu suoraan kortista (1.12.2026).
  const lineupIds = useLineupIds(profile);
  // Valmentaja (1.1.174): Tee peluutus seuraavan pelin painikkeissa, kun omia joukkueita on (ei erillistä riviä).
  // Aikuinen, joka vain valmentaa (8.12.2026): ei omia maaleja; ruudussa viimeiset pelit.
  const coachOnly = useLiveQuery(async () => {
    if (profile.kind !== 'adult') return false;
    const own = ownTeams(await repo.listTeams(profile.id));
    return own.length > 0 && own.every((t) => t.coached);
  }, [profile.id, profile.kind]);
  const coachTeams = useLiveQuery(async () => (profile.coach === true ? ownTeams(await repo.listTeams(profile.id)).length : 0), [profile.id, profile.coach]);
  const [lineupOpen, setLineupOpen] = useState<LineupOpen>(null);
  const rest = upcoming?.slice(1) ?? [];
  // Omat maalit piiloon tarvittaessa (junnupeleissä maalintekijöitä on vaikea seurata); laitekohtainen.
  const [showGoals, setShowGoals] = useStoredFlag('heroPlayerGoals', true);
  const [more, setMore] = useState(false);
  const [panel, setPanel] = useState<Session | null>(null);
  const toast = useToast();

  const stats = useMemo(() => {
    if (!data) return null;
    // Kaikki jalkapallotreenit, myös omatoiminen jalkapallo (sama kuin pelaajakortissa).
    const trainings = data.sessions.filter((s) => !s.deletedAt && footballKindOf(s, data.types) === 'training' && !s.linkedTo).length;
    const rows = statsRows(data.sessions, data.details, data.types);
    return { trainings, g: summarizeGames(rows), form: recentForm(rows) };
  }, [data]);

  async function record(e: FixtureEntry) {
    try {
      const r = await repo.confirmPlanned(e.plan.id, today);
      if (r.created) playSound('confirm');
      setPanel(r.session);
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    }
  }

  const nextCard = next ? previewCard(next.plan, next.fixture) : undefined;
  const nextHome = nextCard?.kind === 'game' ? nextCard.games[0]?.homeAway : undefined;
  const nextTime = nextCard?.kickoff ?? next?.plan.startTime;

  return (
    <section className="hero anim-rise @container/fh p-3.5 sm:p-5" data-hero={theme['data-hero']} data-pattern={theme['data-pattern']} style={theme.style} aria-label="Kauden yhteenveto">
      <div className="relative z-10 grid gap-2.5 @min-[40rem]/fh:grid-cols-[11.5rem_minmax(0,1.25fr)_minmax(0,1.1fr)] @min-[40rem]/fh:gap-3.5 @min-[62rem]/fh:grid-cols-[12.5rem_minmax(0,1.3fr)_minmax(0,0.95fr)_minmax(0,1.15fr)] @min-[80rem]/fh:gap-4">
        {/* Otsikko ja painikkeet */}
        <div className="flex min-w-0 items-center justify-between gap-3 @min-[40rem]/fh:flex-col @min-[40rem]/fh:items-start @min-[40rem]/fh:justify-start">
          {/* Otsikko on valikko: läpinäkyvä valinta tekstin päällä, joten puhelimella avautuu laitteen oma valikko. */}
          <div className="relative min-w-0 rounded-lg hover:opacity-90 has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-current" title="Vaihda lukujen aikaväli">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[var(--hero-ink-soft)] sm:text-[11px]">
              {period.note}
              {/* Puhelimella nuoli on pienen otsikon perässä, koska painikkeiden viereen jää vähän tilaa. */}
              <span className="whitespace-nowrap @min-[40rem]/fh:hidden" aria-hidden>
                {'\u00a0'}
                <IconChevronDown size="1em" className="inline-block align-[-0.1em]" />
              </span>
            </div>
            <div className="mt-0.5 font-display text-[17px] font-semibold leading-snug sm:text-xl @min-[80rem]/fh:text-2xl" aria-hidden>
              {HERO_RANGE_LABEL[range].replace('12 kk', '12\u00a0kk')}
              <span className="hidden whitespace-nowrap @min-[40rem]/fh:inline">
                {'\u00a0'}
                <IconChevronDown size="0.8em" className="inline-block align-[-0.08em] text-[var(--hero-ink-soft)]" />
              </span>
            </div>
            <select
              value={range}
              onChange={(e) => setRange(e.target.value as HeroRange)}
              aria-label="Lukujen aikaväli"
              className="absolute -inset-y-1 inset-x-0 h-[calc(100%+0.5rem)] w-full cursor-pointer appearance-none text-base opacity-0"
            >
              {HERO_RANGES.map((r) => (
                <option key={r} value={r} className="bg-white text-slate-900">
                  {r === 'season' || r === 'previous' ? `${HERO_RANGE_LABEL[r]} (${heroPeriod(r, today).note})` : HERO_RANGE_LABEL[r]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1.5 @min-[40rem]/fh:mt-1 @min-[40rem]/fh:flex-col @min-[40rem]/fh:items-start @min-[40rem]/fh:gap-2">
            <button
              type="button"
              onClick={() => dispatchCommand({ kind: 'story' })}
              className="press hit hero-glass-strong inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-bold hover:brightness-110 sm:gap-2 sm:px-3.5"
            >
              <IconSparkle size="0.95rem" /> Kauden kooste
            </button>
            {/* Kokonaiskuormitus valmentajalle (25.11.2026); puhelimella pelkkä kuvake. */}
            <button
              type="button"
              onClick={() => openCoachShare(profile.id)}
              aria-label="Jaa valmentajalle"
              className="press hit hero-glass-strong inline-flex size-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full text-xs font-bold sm:w-auto sm:px-3.5"
            >
              <IconShare size="0.95rem" /> <span className="hidden sm:inline">Jaa valmentajalle</span>
            </button>
          </div>
        </div>

        {/* Seuraava peli ja laskuri */}
        <div className="hero-glass-strong @container/nx flex min-w-0 flex-col justify-between gap-2 rounded-2xl p-2.5 @min-[40rem]/fh:p-3">
          {!fixtures ? (
            <div className="h-16" aria-busy="true" aria-label="Ladataan" />
          ) : next && nextCard ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[var(--hero-ink-soft)]">
                  <IconTrophy size="0.9rem" className="text-[var(--hero-accent)]" /> Seuraava peli
                </span>
                {/* Leveällä laji, taso ja sarja tekstinä (ei painettavia); kapeammalla tilalla "+n tulevaa" (kortti ei kasva korkeutta). */}
                <span className="hidden min-w-0 truncate text-[12px] font-semibold text-[var(--hero-ink-soft)] @min-[62rem]/fh:block">
                  {[FIXTURE_KIND_LABEL[nextCard.kind], nextCard.level, nextCard.series].filter(Boolean).join(' · ')}
                </span>
                {rest.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMore((v) => !v)}
                    aria-expanded={more}
                    className="press hit hero-glass -my-1 shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11.5px] font-bold @min-[62rem]/fh:hidden"
                  >
                    {more ? 'Piilota tulevat' : `+ ${rest.length} ${rest.length === 1 ? 'tuleva' : 'tulevaa'}`}
                  </button>
                )}
              </div>
              {/* Asettelu (27.11.2026): puhelimella tiedot | laskuri ja painikkeet alla; PC:llä leveänä samoin;
                  PC:llä kapeana tiedot | painikkeet kuvakkeina ja alla laskuri koko leveydeltä. */}
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 gap-y-2 [grid-template-areas:'info_timer'_'btns_btns'] @min-[40rem]/fh:@min-[26rem]/nx:items-center @min-[40rem]/fh:@min-[26rem]/nx:gap-y-3 @min-[40rem]/fh:@max-[26rem]/nx:items-start @min-[40rem]/fh:@max-[26rem]/nx:gap-y-2.5 @min-[40rem]/fh:@max-[26rem]/nx:[grid-template-areas:'info_btns'_'timer_timer']">
                <span className="min-w-0 [grid-area:info]">
                <button type="button" onClick={() => onOpen?.(next)} className="press block w-full min-w-0 text-left hover:opacity-90" aria-label={`${fixtureTitle(nextCard)}, muokkaa`}>
                  <span className="block truncate font-display text-base font-semibold leading-tight @min-[40rem]/fh:@max-[26rem]/nx:text-lg @min-[40rem]/fh:@min-[26rem]/nx:line-clamp-2 @min-[40rem]/fh:@min-[26rem]/nx:whitespace-normal @min-[40rem]/fh:@min-[26rem]/nx:text-[length:clamp(18px,4.6cqi,32px)]">{fixtureTitle(nextCard)}</span>
                  {/* Aika selvästi (myös puhelimella): päivä ja kellonaika vahvemmalla tekstillä. */}
                  <span className="mt-0.5 block truncate text-[13px] font-semibold @min-[40rem]/fh:@min-[26rem]/nx:mt-1 @min-[40rem]/fh:@min-[26rem]/nx:text-[length:clamp(13px,2.9cqi,17px)]">
                    {dayLabel(next.plan.date)}
                    {nextTime ? ` klo ${clock(nextTime)}` : ''}
                    {nextHome ? <span className="font-normal text-[var(--hero-ink-soft)]"> · {HOME_AWAY_LABEL[nextHome]}</span> : null}
                  </span>
                  {nextCard.location && <span className="block truncate text-[12px] text-[var(--hero-ink-soft)] @min-[40rem]/fh:@min-[26rem]/nx:text-[length:clamp(12px,2.5cqi,15px)]">{nextCard.location}</span>}
                </button>
                </span>
                {/* Pelin linkki (Tiedot, esim. turnaussivu; vain jos lisätty) ja otteluennakko suoraan kortista (27.11.2026). */}
                <span className="grid auto-cols-[minmax(min-content,1fr)] grid-flow-col gap-1.5 [grid-area:btns] @min-[40rem]/fh:@max-[26rem]/nx:auto-cols-auto @min-[40rem]/fh:@max-[26rem]/nx:justify-end">
                  {next.fixture?.link && (
                  <a
                    href={next.fixture.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`Avaa ${linkHost(next.fixture.link)}`}
                    aria-label={`Tiedot: ${linkHost(next.fixture.link)} (uusi välilehti)`}
                    className={`${ACTION} hero-glass`}>
                    <IconExternal size="0.85rem" /> <span className="@min-[40rem]/fh:@max-[26rem]/nx:sr-only">Tiedot</span>
                  </a>
                  )}
                  {lineupIds && !lineupIds.has(next.plan.id) && !!coachTeams && (
                    <button type="button" onClick={() => setLineupOpen({ entry: next, mode: 'lineup' })} title="Peluutusta ei ole vielä tehty" className={`${ACTION} ${ACTION_NOW}`}>
                      <IconPlus size="0.85rem" /> <span className="@min-[40rem]/fh:@max-[26rem]/nx:sr-only">Tee peluutus</span>
                    </button>
                  )}
                  {lineupIds?.has(next.plan.id) && (
                    <button type="button" onClick={() => setLineupOpen({ entry: next, mode: next.plan.date === todayFn() ? 'clock' : 'lineup' })} title={next.plan.date === todayFn() ? 'Avaa pelikello' : 'Peluutus tehty: avaa suunnitelma'} className={`${ACTION} ${next.plan.date === todayFn() ? ACTION_NOW : 'hero-glass'}`}>
                      {next.plan.date === todayFn() ? <IconUsers size="0.85rem" /> : <IconCheck size="0.85rem" />} <span className="@min-[40rem]/fh:@max-[26rem]/nx:sr-only">{next.plan.date === todayFn() ? 'Pelikello' : 'Peluutus'}</span>
                    </button>
                  )}
                  <button type="button" onClick={() => openPreviewShare(next.plan.id)} title="Ennakko kuvana tai videona (esim. Instagram)" className={`${ACTION} hero-glass`}>
                    <IconShare size="0.85rem" /> <span className="@min-[40rem]/fh:@max-[26rem]/nx:sr-only">Ennakko</span>
                  </button>
                </span>
                <span className="min-w-0 justify-self-end [grid-area:timer] @min-[40rem]/fh:@max-[26rem]/nx:w-full @min-[40rem]/fh:@max-[26rem]/nx:justify-self-start">
                  <Countdown e={next} onRecord={() => void record(next)} />
                </span>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-[var(--hero-ink-soft)]">Ei tulevia pelejä kalenterissa.</p>
              {onAdd && (
                <button type="button" onClick={onAdd} className="press hit hero-glass inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold">
                  <IconPlus size="0.95rem" /> Lisää peli
                </button>
              )}
            </div>
          )}
        </div>

        {/* Tulevat (vain leveällä omana sarakkeenaan) */}
        <div className="hidden min-w-0 @min-[62rem]/fh:block">
          <div className="mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[var(--hero-ink-soft)]">Tulevat</div>
          {rest.length ? (
            <ul className="space-y-1.5">
              {rest.map((e) => (
                <UpcomingRow key={e.plan.id} e={e} today={today} onOpen={onOpen} />
              ))}
            </ul>
          ) : (
            <p className="text-[12.5px] text-[var(--hero-ink-soft)]">{fixtures ? 'Ei muita tulevia pelejä.' : ''}</p>
          )}
        </div>

        {/* Kapeammalla avattava lista tulevista; leveällä riveistä alimpana */}
        {more && rest.length > 0 && (
          <ul className="space-y-1.5 @min-[40rem]/fh:order-last @min-[40rem]/fh:col-span-full @min-[62rem]/fh:hidden">
            {rest.map((e) => (
              <UpcomingRow key={e.plan.id} e={e} today={today} onOpen={onOpen} />
            ))}
          </ul>
        )}

        {/* Kauden luvut */}
        {stats ? (
          <dl
            // V–T–H ja maalit voivat olla pitkiä (16–5–10, 217–159): niiden sarake levenee ja luvut pienenevät tarvittaessa
            // (22.12.2026), ettei tulos mene ruudun yli. --n = merkkien määrä yhteensä (.hero-stat, index.css).
            style={{ ['--n' as string]: `${stats.g.wins}–${stats.g.draws}–${stats.g.losses}${stats.g.goalsFor}–${stats.g.goalsAgainst}`.length }}
            className="grid grid-cols-[repeat(5,minmax(min-content,1fr))] gap-1.5 @max-[17.5rem]/fh:gap-1 @min-[40rem]/fh:@container/st @min-[40rem]/fh:grid-cols-[repeat(3,minmax(min-content,1fr))] @min-[40rem]/fh:gap-2"
          >
            <Stat label="Pelit" value={num(stats.g.games)} i={1} />
            <Stat label="V–T–H" value={`${stats.g.wins}–${stats.g.draws}–${stats.g.losses}`} i={2} />
            <Stat label="Maalit" value={`${stats.g.goalsFor}–${stats.g.goalsAgainst}`} i={3} />
            <Stat label="Treenit" value={num(stats.trainings)} i={4} />
            {/* Viimeiset (PC): pallot mitoitetaan laatikon omasta leveydestä (28.11.2026); kapeassa laatikossa (sisältö < 6,5rem)
                vain kolme viimeisintä, jotta merkit eivät mene laatikon yli. */}
            <Stat
              className={coachOnly ? '@container/vf' : 'hidden @container/vf'}
              label="Viimeiset"
              i={5}
              value={
                stats.form.length ? (
                  <span className="flex max-w-full justify-center gap-[clamp(2px,2cqi,6px)] pt-0.5" aria-label={`Viimeiset pelit: ${stats.form.map((r) => OUTCOME_WORD[r.outcome]).join(', ')}`}>
                    {stats.form.map((r, k) => (
                      <span
                        key={`${r.sessionId}-${r.index ?? 0}`}
                        title={`${dayLabel(r.date)}${r.opponent ? ` vs ${r.opponent}` : ''} ${r.goalsFor}–${r.goalsAgainst}`}
                        className={`${k < stats.form.length - 3 ? 'hidden @min-[6.5rem]/vf:flex' : 'flex'} size-[clamp(1rem,calc((100cqi-1.5rem)/3),1.6rem)] shrink-0 items-center justify-center rounded-full text-[clamp(9px,calc((100cqi-1.5rem)/7),12px)] font-bold not-italic @min-[6.5rem]/vf:size-[clamp(1rem,calc((100cqi-1.75rem)/5),1.9rem)] @min-[6.5rem]/vf:text-[clamp(9px,calc((100cqi-1.75rem)/12),13px)] ${
                          r.outcome === 'W' ? 'bg-[var(--hero-accent)] text-[var(--hero-accent-ink)]' : r.outcome === 'D' ? 'hero-glass-strong' : 'ring-1 ring-inset ring-[var(--hero-line)]'
                        }`}
                        aria-hidden
                      >
                        {OUTCOME_LETTER[r.outcome]}
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="text-[13px] font-normal text-[var(--hero-ink-soft)]">ei vielä</span>
                )
              }
            />
            {/* Omat maalit: napautus piilottaa tai näyttää (muistetaan laitteella). */}
            {!coachOnly && (
            <div className="hero-glass anim-rise relative min-w-0 rounded-2xl" style={{ ['--i' as string]: 6 }}>
              <button
                type="button"
                onClick={() => setShowGoals(!showGoals)}
                aria-pressed={showGoals}
                aria-label={showGoals ? `${goalsLabel(profile.name)}: ${stats.g.playerGoals}. Piilota` : `${goalsLabel(profile.name)} piilotettu. Näytä`}
                title={showGoals ? 'Piilota omat maalit' : 'Näytä omat maalit'}
                className="press block w-full px-1 py-1.5 text-center @min-[40rem]/fh:flex @min-[40rem]/fh:h-full @min-[40rem]/fh:flex-col @min-[40rem]/fh:items-center @min-[40rem]/fh:justify-center @min-[40rem]/fh:px-6 @min-[40rem]/fh:py-2"
              >
                <span className="flex max-w-full items-center justify-center gap-1">
                  {/* Kahdelle riville katkaisun sijaan: PC:llä "Nimi: maalit" ei mahtunut kapeaan ruutuun (1.1.181). */}
                  <span className="line-clamp-2 min-w-0 text-[9.5px] font-bold uppercase leading-tight tracking-wide text-[var(--hero-ink-soft)] [overflow-wrap:anywhere] @min-[15rem]/st:text-[10.5px] @min-[22rem]/st:text-[11.5px] @min-[30rem]/st:text-[12.5px]">
                    <span className="@min-[40rem]/fh:hidden">{profile.name || 'Maalit'}</span>
                    <span className="hidden @min-[40rem]/fh:inline">{goalsLabel(profile.name)}</span>
                  </span>
                  <span className="absolute right-2 top-2 hidden text-[var(--hero-ink-soft)] @min-[40rem]/fh:inline">{showGoals ? <IconEye size="0.95rem" /> : <IconEyeOff size="0.95rem" />}</span>
                </span>
                <span className="flex items-center justify-center gap-1 stat mt-0.5 whitespace-nowrap hero-stat font-semibold @min-[15rem]/st:mt-1">
                  {showGoals ? num(stats.g.playerGoals) : <IconEyeOff size="1.1rem" className="text-[var(--hero-ink-soft)]" />}
                </span>
              </button>
            </div>
            )}
          </dl>
        ) : (
          <div className="h-14" />
        )}

        {/* Valmentajan rivi (2.12.2026): vain valmentajaprofiilille; leveällä koko leveydeltä alimpana. */}
        {profile.coach === true && (
          <CoachRow
            key={profile.id}
            profile={profile}
            next={next}
            lineupIds={lineupIds}
            onLineup={(e) => setLineupOpen({ entry: e, mode: 'lineup' })}
            onPlayers={onPlayers}
            onTeams={onTeams}
            onAdd={onAdd}
          />
        )}
      </div>
      <FootballPanel session={panel} type={panel && data ? data.types.get(panel.activityTypeId) : undefined} onClose={() => setPanel(null)} />
      <LineupHost profile={profile} open={lineupOpen} onChange={setLineupOpen} />
    </section>
  );
}
