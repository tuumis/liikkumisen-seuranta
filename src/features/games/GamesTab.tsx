// Pelit-välilehti: pelikalenteri (tulevat pelit ja turnaukset), tulosta odottavat, tulokset ja
// analyysi sekä omat joukkueet. Tulokset ovat joukkueen tuloksia eivätkä vaikuta lapsen arvioihin.

import { Art } from '../../ui/Art';
import { clockText, departText, fromMinutes, toMinutes } from '../../domain/clock';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Sheet } from '../../ui/Sheet';
import { useLiveQuery } from 'dexie-react-hooks';
import { GAME_FORMATS, HOME_AWAY_LABEL, LEVEL_LABEL } from '../../domain/football';
import type { ActivityType, GameFormat, GameLevel, ISODate, Profile, Session, Team } from '../../domain/types';
import { fieldLabel } from '../../domain/previewCard';
import { gameDaySchedule } from '../../domain/tournamentTime';
import { repo, type FixtureEntry } from '../../db/repositories';
import { clubKey, displayTeamName, parseTeamName } from '../../domain/opponent';
import { opponentHistory } from '../../domain/opponentLibrary';
import { historyLine, useGameRows } from './OpponentHistory';
import { Flag, OriginFields } from '../../ui/Flag';
import { clubFor, clubNameOf, LogoPicker, TeamLogo, useClubLogos, useClubs } from '../../ui/TeamLogo';
import { Button, Card, EmptyState, Field, inputClass } from '../../ui/components';
import { Segmented, ToggleChip } from '../../ui/controls';
import { dayLabel, formatDate } from '../../ui/format';
import { SKIP_REASON_LABEL } from '../../ui/labels';
import { useToast } from '../../ui/Toast';
import { today as todayFn, useDayRollover } from '../../ui/today';
import { monthAfterRollover } from '../../domain/dayRollover';
import { FootballPanel } from '../football/FootballPanel';
import { GamesView } from '../football/GamesView';
import { SkipReasons } from '../review/SkipReasons';
import { usePlanActions } from '../review/usePlanActions';
import { GameClock, LineupView, PlayersPanel, TacticsBoard } from './lazyPanels';
import { useLineupIds } from './lineupShared';
import { FixtureSheet, fixtureKindOf, type FixtureDraft, type FixtureKind } from './FixtureSheet';
import { MonthCalendar } from './MonthCalendar';
import { CalendarPrint } from './CalendarPrint';
import { IcsExport } from './IcsExport';
import { monthKeyOf, type MonthKey } from '../../domain/monthCalendar';
import { useStoredChoice } from '../../ui/storedPref';
import { DiaryView } from './DiaryView';
import { OpponentLibrary } from './TeamLibrary';
import { TeamNameFields, useTeamNameSuggestions } from './TeamNameFields';
import { FootballHero } from './FootballHero';
import { GameDayCard } from './GameDayCard';
import { FootballTabs, PositionsBadge } from './FootballTabs';
import { useBoard } from './useBoard';
import { missingLabel, useMissingPositions } from './useMissingPositions';
import { TeamBreakdownCard } from '../football/TeamBreakdownCard';
import { UnassignedTrainings } from '../football/TrainingTeam';
import { PlayersSheet } from './PlayersSheet';
import { subscribeCommands } from '../desktop/commands';
import { DEMO } from '../../demo/demoMode';
import { DemoCoachCard } from '../../demo/DemoCoachCard';
import { IconBoard, IconCalendarClock, IconPencil, IconPlus, IconReport, IconShare, IconUsers, IconWarning } from '../../ui/icons';
import { InfoLink, SHARE_PILL } from '../../ui/InfoLink';
import { openPreviewShare } from '../share/PreviewShare';
import { playSound } from '../../ui/sound';
import { holdHeader } from '../../ui/useCompactHeader';

type View = 'diary' | 'calendar' | 'results' | 'teams';

const LEVEL_CLASS: Record<GameLevel, string> = {
  elite: 'bg-green-700 text-white ring-green-700',
  kilpa: 'bg-amber-100 text-amber-900 ring-amber-200',
  haaste: 'bg-green-100 text-green-900 ring-green-200',
};

export function LevelBadge({ level }: { level?: GameLevel }) {
  if (!level) return null;
  return <span className={`rounded-full px-2 py-0.5 text-2xs font-semibold ring-1 ${LEVEL_CLASS[level]}`}>{LEVEL_LABEL[level]}</span>;
}

export function GamesTab({ profile }: { profile?: Profile }) {
  const [view, setViewState] = useState<View>('diary');
  // Kerran avatut näkymät pysyvät taustalla valmiina: vaihto ei näytä latautumista (sivu ei hetkeksi lyhene).
  const [visited, setVisited] = useState<ReadonlySet<View>>(() => new Set(['diary']));
  // Puhelimella ja tabletilla välilehdet ovat sivun ylimpänä ja kiinnittyvät yläpalkin alle (19.11. / 26.11.2026).
  // Välilehden valinta vierittää sivun niin, että näkymän alku on heti välilehtien alla (kausikortin ja pelipäivän
  // kortin ohi); ne näkyvät vierittämällä ylös.
  const tabsRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  // PC:llä välilehdet kiinnittyvät sivun yläreunaan vieritettäessä (27.11.2026); sivua siirretään vain, kun ne ovat jo
  // kiinni (kausikortti jää näkyviin, kun välilehteä vaihdetaan sivun alussa).
  const setView = (v: View) => {
    const el = tabsRef.current;
    const content = contentRef.current;
    const stickTop = el ? parseFloat(getComputedStyle(el).top) || 0 : 0;
    const pc = typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 64rem)').matches;
    if (el && content && getComputedStyle(el).position === 'sticky' && (!pc || el.getBoundingClientRect().top <= stickTop + 1)) {
      const target = content.getBoundingClientRect().top + window.scrollY - stickTop - el.offsetHeight - 8;
      holdHeader();
      window.scrollTo({ top: Math.max(0, target) });
      // Tarkennus piirron jälkeen: näkymän alku tarkalleen välilehtien alle.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const d = content.getBoundingClientRect().top - el.getBoundingClientRect().bottom - 8;
          if (Math.abs(d) > 1 && window.scrollY > 0) {
            holdHeader();
            window.scrollBy({ top: d });
          }
        }),
      );
    }
    setVisited((s) => (s.has(v) ? s : new Set([...s, v])));
    setViewState(v);
  };
  const [draft, setDraft] = useState<FixtureDraft | null>(null);
  const [adding, setAdding] = useState(false);
  // Pelaajat-näkymä (2.12.2026): välilehtien rivistä, Joukkueet-näkymästä ja komentovalikosta.
  const [playersPanel, setPlayersPanel] = useState(false);
  const coach = profile?.coach === true;
  const missing = useMissingPositions(profile);
  useEffect(() => subscribeCommands(['players'], () => (coach ? setPlayersPanel(true) : false)), [coach]);
  // Taktiikkataulu suoraan sivulta (1.1.264): puhelimella Lisää kalenteriin -painikkeen vieressä, PC:llä välilehtien rivissä.
  const board = useBoard(coach ? profile : undefined, () => setView('teams'));
  const openBoard = useRef(board.open);
  openBoard.current = board.open;
  useEffect(() => subscribeCommands(['board'], () => (coach ? openBoard.current() : false)), [coach]);
  if (!profile) return <Card>Lisää profiili Asetukset-välilehdellä.</Card>;
  return (
    <div className="flex flex-col gap-5">
      {/* Pelipäivä-kortti ylimpänä kaikille (8.12.2026): seuraava peli, tulosten kirjaus ja valmentajan työkalut. */}
      <GameDayCard profile={profile} />
      {/* Esimerkkitilassa opas valmentajan työkaluihin (2.12.2026). */}
      {DEMO && coach && profile.kind !== 'adult' && <DemoCoachCard name={profile.name} onPlayers={() => setPlayersPanel(true)} />}
      <FootballHero
        profile={profile}
        onOpen={(entry) => setDraft({ kind: 'game', entry })}
        onAdd={() => setDraft({ kind: 'game' })}
        onPlayers={coach ? () => setPlayersPanel(true) : undefined}
        onTeams={() => setView('teams')}
      />

      {/* Lisää kalenteriin -painike avaa valinnat (peli, harjoituspeli, turnaus). PC:llä painike on välilehtien rivillä
          (27.11.2026; aiemmin oma kortti), puhelimella ja tabletilla tässä. */}
      <div className="flex gap-2 lg:hidden">
        <Button className="min-w-0 flex-1 shadow-md" onClick={() => setAdding(true)}>
          <IconPlus size="1.05rem" /> Lisää kalenteriin
        </Button>
        {coach && (
          <Button variant="secondary" className="shrink-0" onClick={board.open} aria-label="Taktiikkataulu">
            <IconBoard size="1.2rem" /> Taulu
          </Button>
        )}
      </div>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Lisää kalenteriin">
        <AddChoices
          className="grid gap-2"
          onPick={(kind) => {
            setAdding(false);
            setDraft({ kind });
          }}
        />
        <p className="mt-3 text-sm leading-relaxed text-slate-500">{ADD_HINT} Tulevat pelit näkyvät myös Viikko-näkymässä.</p>
      </Sheet>

      <div
        ref={tabsRef}
        className="sticky top-[var(--mobile-header-h,0px)] z-10 order-first lg:top-[var(--titlebar-h,0px)] -mx-4 lg:order-none bg-[color-mix(in_oklab,var(--bg)_82%,transparent)] px-4 py-2 backdrop-blur-xl lg:-mx-3 lg:rounded-b-2xl lg:px-3 lg:pb-1 lg:pt-1.5"
      >
        <div className="hidden lg:block">
          <FootballTabs profile={profile} value={view} onChange={setView} onAdd={() => setAdding(true)} onPlayers={coach ? () => setPlayersPanel(true) : undefined} onBoard={coach ? board.open : undefined} missing={missing} />
        </div>
        <div className="lg:hidden">
        <Segmented<View>
          label="Jalkapallon näkymä"
          value={view}
          onChange={setView}
          options={[
            { value: 'diary', label: 'Päiväkirja' },
            { value: 'calendar', label: 'Kalenteri' },
            { value: 'results', label: 'Tulokset' },
            {
              value: 'teams',
              // Puhelimella Pelaajat on Joukkueet-näkymässä: pelaajat ilman pelipaikkaa merkitään pisteellä (1.1.174).
              label: missing ? (
                <span className="relative">
                  Joukkueet
                  <span className="absolute -top-1.5 right-0 size-2 rounded-full bg-amber-500" aria-hidden />
                  <span className="sr-only">, {missingLabel(missing)}</span>
                </span>
              ) : (
                'Joukkueet'
              ),
            },
          ]}
        />
        </div>
      </div>

      {/* Vähintään näytön korkuinen: lyhyempi näkymä ei vedä vierityskohtaa ylös, joten valitsin pysyy paikallaan. */}
      <div ref={contentRef} className="min-h-screen">
        {visited.has('diary') && (
          <div hidden={view !== 'diary'}>
            <DiaryView profile={profile} />
          </div>
        )}
        {visited.has('calendar') && (
          <div hidden={view !== 'calendar'}>
            <CalendarView profile={profile} onEdit={(entry) => setDraft({ kind: 'game', entry })} onAdd={(kind, date) => setDraft({ kind, date })} />
          </div>
        )}
        {visited.has('results') && (
          <div hidden={view !== 'results'}>
            <GamesView profile={profile} />
          </div>
        )}
        {visited.has('teams') && (
          <div hidden={view !== 'teams'} className="space-y-5">
            <TeamsView profile={profile} onPlayers={() => setPlayersPanel(true)} />
            <TeamBreakdownCard profile={profile} />
            <OpponentLibrary profile={profile} />
          </div>
        )}
      </div>

      <FixtureSheet profile={profile} draft={draft} onClose={() => setDraft(null)} />
      {playersPanel && coach && <PlayersPanel profile={profile} onClose={() => setPlayersPanel(false)} />}
      {board.node}
    </div>
  );
}

const ADD_HINT = 'Jo pelatun pelin tai treenin kirjaat Viikko-näkymän +‑painikkeella. Kalenterin pelille tulos kirjataan Kalenteri-kohdan "Kirjaa tulos" -painikkeella.';

/** Tulevan pelin, harjoituspelin ja turnauksen lisäysvalinnat (PC:llä sivulla, puhelimella valikossa). */
function AddChoices({ className, onPick }: { className: string; onPick: (kind: FixtureKind) => void }) {
  return (
    <div className={className}>
      {(
        [
          ['game', 'ball', 'Tuleva peli', 'Yksi ottelu: päivä, kellonaika, vastustaja ja taso.'],
          ['friendly', 'friendly', 'Tuleva harjoituspeli', 'Pelitälli yhtä tai useampaa joukkuetta vastaan; tulos ei tilastoihin.'],
          ['tournament', 'cup', 'Tuleva turnaus', 'Useita pelejä: otteluohjelma valmiiksi, tulokset pelien jälkeen.'],
        ] as const
      ).map(([kind, icon, title, text]) => (
        <button
          key={kind}
          type="button"
          onClick={() => onPick(kind)}
          className={`press card-interactive flex items-center gap-3 rounded-[1.25rem] p-3 text-left ${kind === 'game' ? 'bg-green-700 text-white shadow-md' : 'card-sunk'}`}
        >
          <span className={`art-tile flex size-11 shrink-0 items-center justify-center rounded-2xl text-xl ${kind === 'game' ? 'bg-white/15' : 'art-ink bg-[var(--surface-raised)] shadow-xs'}`} aria-hidden>
            <Art name={icon} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1 font-semibold">
              <IconPlus size="0.95rem" /> {title}
            </span>
            <span className={`block text-xs leading-snug ${kind === 'game' ? 'text-white/80' : 'text-slate-500'}`}>{text}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function CalendarView({ profile, onEdit, onAdd }: { profile: Profile; onEdit: (e: FixtureEntry) => void; onAdd: (kind: FixtureKind, date: ISODate) => void }) {
  const today = todayFn();
  // Lista | Kuukausi (18.11.2026): valinta muistetaan laitteella; lista on oletus.
  const [mode, setMode] = useStoredChoice<'list' | 'month'>('calendarMode', ['list', 'month'], 'list');
  // Kuukausinäkymän kuukausi; myös tulosteen ja kalenteriviennin alkukuukausi (19.11.2026).
  const [month, setMonth] = useState<MonthKey>(() => monthKeyOf(today));
  useDayRollover(today, (prev) => setMonth(monthAfterRollover(month, prev, today)));
  const [printing, setPrinting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();
  const entries = useLiveQuery(() => repo.listFixtures(profile.id), [profile.id]);
  const teams = useLiveQuery(() => repo.listTeams(profile.id, { includeArchived: true }), [profile.id]);
  const types = useLiveQuery(() => repo.listActivityTypes({ includeArchived: true }), []);
  const [panel, setPanel] = useState<Session | null>(null);
  const [skipping, setSkipping] = useState<string | null>(null);
  const lineupIds = useLineupIds(profile);
  const [lineupOf, setLineupOf] = useState<FixtureEntry | null>(null);
  const [clockOf, setClockOf] = useState<FixtureEntry | null>(null);
  const { remove: removePlan } = usePlanActions(setPanel);
  const teamById = useMemo(() => new Map((teams ?? []).map((t) => [t.id, t])), [teams]);
  const typeMap = useMemo(() => new Map<string, ActivityType>((types ?? []).map((t) => [t.id, t])), [types]);
  const gameHistory = useGameRows(profile.id);
  const history = (opponent: string | undefined) => (gameHistory ? historyLine(opponentHistory(gameHistory, opponent)) : undefined);

  const upcoming = (entries ?? []).filter((e) => e.plan.status === 'open' && e.plan.date >= today);
  const pending = (entries ?? []).filter((e) => e.plan.status === 'open' && e.plan.date < today);
  const skipped = (entries ?? []).filter((e) => e.plan.status === 'skipped').slice(-5).reverse();

  // Kuukausittain ryhmitelty kalenteri.
  const byMonth = new Map<string, FixtureEntry[]>();
  for (const e of upcoming) {
    const k = e.plan.date.slice(0, 7);
    byMonth.set(k, [...(byMonth.get(k) ?? []), e]);
  }

  async function record(e: FixtureEntry) {
    try {
      const r = await repo.confirmPlanned(e.plan.id, today);
      if (r.created) playSound('confirm');
      setPanel(r.session);
    } catch (err) {
      toast(err instanceof Error ? err.message : String(err));
    }
  }

  // Odottaa tulosta ja väliin jääneet (27.11.2026): kuukausinäkymässä leveänä kalenterin sivusarakkeessa
  // valitun päivän alla (side), muuten omina kortteinaan kalenterin alla. Leveysraja sama säiliö (fcal) kuin kalenterissa.
  const resultCards = (side: boolean) => (
      <>
        <ResultBox side={side} title={`Odottaa tulosta (${pending.length})`}>
          {!entries ? (
            <div className="skeleton h-24 rounded-2xl" aria-busy="true" aria-label="Ladataan" />
          ) : pending.length === 0 ? (
            <EmptyState art="scoreboard" title="Kaikki tulokset kirjattu" compact>
              Pelatut pelit, joilta tulos puuttuu, tulevat tähän pelipäivän jälkeen.
            </EmptyState>
          ) : (
            <ul className="space-y-2">
              {pending.map((e) => (
                <li key={e.plan.id} className="card-sunk p-3">
                  <FixtureSummary e={e} team={e.fixture?.teamId ? teamById.get(e.fixture.teamId) : undefined} />
                  {skipping === e.plan.id ? (
                    <div className="mt-2">
                      <SkipReasons
                        onPick={async (r, note) => {
                          await repo.skipPlanned(e.plan.id, r, note);
                          setSkipping(null);
                          toast('Merkitty pelaamattomaksi');
                        }}
                        onCancel={() => setSkipping(null)}
                        onRemove={() => void removePlan(e.plan, e.plan.label ?? typeMap.get(e.plan.activityTypeId)?.name ?? 'peli').then(() => setSkipping(null))}
                        removeHint="Poistettu peli häviää kokonaan myös pelikalenterista eikä vaikuta toteutumaan."
                      />
                    </div>
                  ) : (
                    <div className="mt-2 flex items-center gap-2">
                      <Button className="flex-1" onClick={() => record(e)}>
                        Kirjaa tulos
                      </Button>
                      {e.fixture?.link && <InfoLink href={e.fixture.link} compact />}
                      <Button variant="secondary" onClick={() => setSkipping(e.plan.id)}>
                        Ei pelattu
                      </Button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </ResultBox>
        {skipped.length > 0 && (
          <ResultBox side={side} title="Viimeksi väliin jääneet">
            <ul className="divide-y divide-slate-100 text-sm">
              {skipped.map((e) => (
                <li key={e.plan.id} className="py-2">
                  <div className="flex justify-between gap-2">
                    <span className="truncate text-slate-700">
                      {dayLabel(e.plan.date)} ·{' '}
                      {e.fixture?.opponent ??
                        e.fixture?.eventName ??
                        (fixtureKindOf(e.plan.activityTypeId) === 'tournament' ? 'Turnaus' : fixtureKindOf(e.plan.activityTypeId) === 'friendly' ? 'Harjoituspeli' : 'Peli')}
                    </span>
                    <span className="shrink-0 text-slate-500">{e.plan.skipReason ? SKIP_REASON_LABEL[e.plan.skipReason] : 'ei syytä'}</span>
                  </div>
                  {e.plan.skipNote && <span className="block text-xs italic text-slate-600">“{e.plan.skipNote}”</span>}
                </li>
              ))}
            </ul>
          </ResultBox>
        )}
      </>
  );

  return (
    <div className="@container/fcal space-y-4">
      {/* Puhelimessa yksi rivi (26.11.2026): valitsin täyttää rivin ja toiminnot ovat kuvakepainikkeina; leveämmällä tekstein. */}
      <div className="flex items-center gap-2 sm:flex-wrap">
        <div className="min-w-0 flex-1 sm:w-full sm:max-w-xs sm:basis-56">
          <Segmented<'list' | 'month'>
            label="Kalenterin esitystapa"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'list', label: 'Lista' },
              { value: 'month', label: 'Kuukausi' },
            ]}
          />
        </div>
        <div className="ml-auto flex shrink-0 gap-2">
          <Button variant="secondary" className="w-11 !px-0 sm:w-auto sm:!px-4" aria-label="Tulosta" title="Tulosta" onClick={() => setPrinting(true)}>
            <IconReport size="1.1rem" /> <span className="hidden sm:inline">Tulosta</span>
          </Button>
          <Button variant="secondary" className="w-11 !px-0 sm:w-auto sm:!px-4" aria-label="Vie kalenteriin" title="Vie kalenteriin" onClick={() => setExporting(true)}>
            <IconCalendarClock size="1.1rem" /> <span className="hidden sm:inline">Vie kalenteriin</span>
          </Button>
        </div>
      </div>
      {mode === 'month' && <MonthCalendar profile={profile} today={today} month={month} onMonth={setMonth} onEdit={onEdit} onAdd={onAdd} onOpenSession={setPanel} side={resultCards(true)} />}
      {printing && <CalendarPrint profile={profile} today={today} startMonth={mode === 'month' ? month : monthKeyOf(today)} onClose={() => setPrinting(false)} />}
      {lineupOf && <LineupView profile={profile} entry={lineupOf} onClose={() => setLineupOf(null)} />}
      {clockOf && (
        <GameClock
          profile={profile}
          entry={clockOf}
          onClose={() => setClockOf(null)}
          onLineup={() => {
            setLineupOf(clockOf);
            setClockOf(null);
          }}
        />
      )}
      <IcsExport profile={profile} today={today} startMonth={mode === 'month' ? month : monthKeyOf(today)} open={exporting} onClose={() => setExporting(false)} />
    {/* Lista saa kaksi kolmasosaa, kun mikään ei odota tulosta (29.12.2026). */}
    <div className={`space-y-4 lg:grid ${mode === 'list' && entries && pending.length === 0 ? 'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : 'lg:grid-cols-2'} lg:items-start lg:gap-6 lg:space-y-0`}>
      {mode === 'list' && (
      <Card title={`Tulevat pelit ja turnaukset (${upcoming.length})`}>
        {!entries ? (
          <div className="skeleton h-24 rounded-2xl" aria-busy="true" aria-label="Ladataan" />
        ) : upcoming.length === 0 ? (
          <EmptyState art="calendar" title="Kalenteri on tyhjä" compact>
            Lisää tuleva peli tai turnaus yläreunan painikkeista.
          </EmptyState>
        ) : (
          <div className="space-y-4">
            {[...byMonth.entries()].map(([month, list]) => (
              <div key={month}>
                <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{formatDate(`${month}-01`, 'LLLL yyyy')}</h3>
                <ul className="space-y-2">
                  {list.map((e) => (
                    <FixtureRow
                      key={e.plan.id}
                      e={e}
                      team={e.fixture?.teamId ? teamById.get(e.fixture.teamId) : undefined}
                      today={today}
                      history={history}
                      onClick={() => onEdit(e)}
                      onLineup={lineupIds?.has(e.plan.id) ? () => (e.plan.date === today ? setClockOf(e) : setLineupOf(e)) : undefined}
                      lineupLabel={e.plan.date === today ? 'Pelikello' : 'Peluutus'}
                    />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
        <p className="mt-3 text-xs text-slate-500">Tulevat pelit näkyvät myös Viikko-näkymässä suunnitelmina. Pelin jälkeen kirjaa tulos.</p>
      </Card>
      )}

      <div className={`space-y-4 ${mode === 'month' ? '@min-[67rem]/fcal:hidden' : ''}`}>
        {resultCards(false)}
      </div>

      <FootballPanel session={panel} type={panel ? typeMap.get(panel.activityTypeId) : undefined} onClose={() => setPanel(null)} />
    </div>
    </div>
  );
}

/** Kortti tai (kalenterin sivusarakkeessa) otsikoitu osio ilman korttikehystä. */
function ResultBox({ side, title, children }: { side: boolean; title: string; children: ReactNode }) {
  if (!side) return <Card title={title}>{children}</Card>;
  return (
    <section className="mt-5 border-t border-slate-100 pt-3" aria-label={title}>
      <h3 className="mb-2 text-sm font-semibold text-slate-900">{title}</h3>
      {children}
    </section>
  );
}

/** Loppuaika alusta ja kestosta (harjoituspeli). */
const endOf = (start: string, durationMin: number): string => fromMinutes(toMinutes(start) + durationMin);

/** "Tietoja puuttuu" -merkki (17.11.2026); kuvaus näkyy merkissä ja vihjeenä. */
export function MissingBadge({ f }: { f?: { infoMissing?: boolean; missingNote?: string } }) {
  if (!f?.infoMissing) return null;
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-2xs font-semibold text-amber-900 ring-1 ring-amber-200" title={f.missingNote}>
      <IconWarning size="0.8rem" className="shrink-0" />
      <span className="truncate">Tietoja puuttuu{f.missingNote ? `: ${f.missingNote}` : ''}</span>
    </span>
  );
}

function FixtureSummary({ e, team, history }: { e: FixtureEntry; team?: Team; history?: (opponent: string | undefined) => string | undefined }) {
  const kind = fixtureKindOf(e.plan.activityTypeId);
  const tournament = kind === 'tournament';
  const friendly = kind === 'friendly';
  const f = e.fixture;
  const level = f?.level;
  const opponentsText = (f?.games ?? []).map((g) => g.opponent).filter(Boolean).join(', ');
  const endText = e.plan.startTime ? endOf(e.plan.startTime, e.plan.durationMin) : undefined;
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {/* Kuvake ja vastustaja samalla rivillä, oma joukkue omallaan (29.12.2026): pitkä nimi siirsi vastustajan
            kuvakkeen alle ja katkesi. */}
        <span className="flex min-w-0 max-w-full items-start gap-2">
          <span aria-hidden className="shrink-0"><Art name={tournament ? 'cup' : friendly ? 'friendly' : 'ball'} /></span>
          <span className="min-w-0 break-words font-medium text-slate-900">
            {tournament ? (f?.eventName ?? 'Turnaus') : `vs ${(friendly ? opponentsText : f?.opponent) || 'vastustaja ?'}`}
          </span>
        </span>
        {friendly && <span className="rounded-full bg-sky-50 px-2 py-0.5 text-2xs font-bold uppercase tracking-wide text-sky-950 ring-1 ring-sky-200">Harjoituspeli</span>}
        <LevelBadge level={level} />
        <MissingBadge f={f} />
      </div>
      <div className="text-sm leading-snug text-slate-500">{team ? displayTeamName(team.name) : 'Oma joukkue'}</div>
      <div className="mt-0.5 text-xs text-slate-600">
        {dayLabel(e.plan.date)}
        {e.plan.startTime &&
          (tournament
            ? f?.games?.some((g) => g.time) && !f.durationManual
              ? ` · paikalla ${clockText(e.plan.startTime)}`
              : ` klo ${clockText(e.plan.startTime)}`
            : friendly
              ? ` klo ${clockText(e.plan.startTime)}–${clockText(endText)}`
              : ` klo ${clockText(e.plan.startTime)} (paikalla ${clockText(gameDaySchedule(e.plan.startTime, f?.warmupMin).arrival)})`)}
        {e.plan.departTime && ` · ${departText(e.plan.departTime)}`}{' '}
        · {e.plan.durationMin} min
        {tournament && f?.gamesCount && ` · ${f.gamesCount} peliä`}
        {f?.series && ` · ${f.series}`}
        {(f?.format ?? team?.format) && ` · ${f?.format ?? team?.format}`}
        {f?.homeAway && ` · ${HOME_AWAY_LABEL[f.homeAway]}`}
        {f?.location && ` · ${f.location}`}
      </div>
      {!tournament && !friendly && history?.(f?.opponent) && <div className="mt-0.5 text-xs text-slate-500">{history(f?.opponent)}</div>}
      {tournament && f?.games && f.games.length > 0 && (
        <ol className="mt-1 space-y-0.5 text-xs text-slate-600">
          {f.games.map((g, i) => (
            <li key={i}>
              {i + 1}. {g.time && `klo ${clockText(g.time)} · `}
              {g.opponent ?? 'vastustaja ?'}
              {g.location && ` · ${fieldLabel(g.location)}`}
              {g.homeAway && ` · ${HOME_AWAY_LABEL[g.homeAway]}`}
              {history?.(g.opponent) && <span className="block pl-3 text-slate-500">{history(g.opponent)}</span>}
            </li>
          ))}
        </ol>
      )}
      {f?.note && <div className="mt-0.5 text-xs text-slate-500">{f.note}</div>}
    </div>
  );
}

function FixtureRow({
  e,
  team,
  today,
  history,
  onClick,
  onLineup,
  lineupLabel = 'Peluutus',
}: {
  e: FixtureEntry;
  team?: Team;
  today: string;
  history?: (opponent: string | undefined) => string | undefined;
  onClick: () => void;
  /** Peluutus on tehty: suora avaus (valmentaja, 1.12.2026); pelipäivänä pelikello. */
  onLineup?: () => void;
  lineupLabel?: string;
}) {
  const days = Math.round((Date.parse(e.plan.date) - Date.parse(today)) / 86_400_000);
  return (
    <li className="relative">
      <button type="button" onClick={onClick} className="press card-sunk flex w-full items-center gap-2 p-3 pb-12 text-left hover:bg-slate-100 sm:gap-3">
        <div className="w-8 shrink-0 text-center sm:w-12">
          <div className="text-lg font-semibold leading-none text-slate-900">{Number(e.plan.date.slice(8, 10))}</div>
          <div className="text-2xs uppercase text-slate-500">{formatDate(e.plan.date, 'EEEEEE')}</div>
        </div>
        <div className="min-w-0 flex-1">
          <FixtureSummary e={e} team={team} history={history} />
        </div>
        <span className="shrink-0 self-start text-xs text-slate-500">{days === 0 ? 'tänään' : days === 1 ? 'huomenna' : `${days} pv`}</span>
      </button>
      <div className="absolute bottom-2 right-2 flex items-center gap-2">
        {onLineup && (
          <button type="button" onClick={onLineup} className={lineupLabel === 'Pelikello' ? 'press hit inline-flex min-h-9 items-center gap-1.5 rounded-full bg-green-700 px-3 text-xs font-semibold text-white' : `${SHARE_PILL} min-h-9`} title={lineupLabel === 'Pelikello' ? 'Avaa pelikello' : 'Avaa peluutussuunnitelma'}>
            <IconUsers size="0.9rem" /> {lineupLabel}
          </button>
        )}
        {e.fixture?.link && <InfoLink href={e.fixture.link} />}
        <button
          type="button"
          onClick={() => openPreviewShare(e.plan.id)}
          className={`${SHARE_PILL} min-h-9`}
          title="Ennakko kuvana tai videona (esim. Instagram)"
        >
          <IconShare size="0.9rem" /> Ennakko
        </button>
      </div>
    </li>
  );
}

function TeamsView({ profile, onPlayers }: { profile: Profile; onPlayers: () => void }) {
  const toast = useToast();
  const teams = useLiveQuery(() => repo.listTeams(profile.id, { includeArchived: true, groups: true }), [profile.id]);
  const [editing, setEditing] = useState<Team | 'new' | null>(null);
  // Valmentaja (1.12.2026): joukkueen pelaajat; oma lapsi lasketaan aina mukaan.
  const coach = profile.coach === true;
  const missing = useMissingPositions(profile);
  const counts = useLiveQuery(() => (coach ? repo.playerCounts(profile.id) : undefined), [coach, profile.id]);
  const [playersOf, setPlayersOf] = useState<Team | null>(null);
  // Vapaa taktiikkataulu joukkueelle ilman peliä (2.12.2026).
  const [boardOf, setBoardOf] = useState<Team | null>(null);
  // Joukkue (pelit ja treenit) vai treeniryhmä (vain treenit, oma nimi), 19.11.2026.
  const [kind, setKind] = useState<'team' | 'group'>('team');
  const group = kind === 'group';
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState<string | undefined>();
  const [format, setFormat] = useState<GameFormat | ''>('');
  const [series, setSeries] = useState('');
  const [share, setShare] = useState(70); // peliaika-arvio %
  // Aikuisen joukkue (8.12.2026): valmennettava (oletus) tai oma pelijoukkue.
  const adult = profile.kind === 'adult';
  const [coached, setCoached] = useState(adult);
  const logos = useClubLogos();
  const clubs = useClubs();
  const [country, setCountry] = useState<string | undefined>();
  const [city, setCity] = useState('');
  const logoFor = (n: string) => {
    const c = parseTeamName(n).club;
    return c && /[/·|]/.test(n) ? logos.get(clubKey(c)) : undefined;
  };
  const suggestions = useTeamNameSuggestions(profile.id);
  const club = parseTeamName(name).club.trim();
  // Seuran logo, kun seura on annettu; muuten joukkueen oma kuva.
  const [logo, setLogo] = useState<string | undefined>();
  const [logoTouched, setLogoTouched] = useState(false);
  const shownLogo = logoTouched ? logo : (club && /[/·|]/.test(name) ? logos.get(clubKey(club)) : undefined) ?? photo;

  const open = (t: Team | 'new') => {
    setEditing(t);
    setKind(t !== 'new' && t.kind === 'group' ? 'group' : 'team');
    setName(t === 'new' ? '' : t.name);
    setPhoto(t === 'new' ? undefined : t.photo);
    setLogo(undefined);
    setLogoTouched(false);
    setFormat(t === 'new' ? '' : (t.format ?? ''));
    setSeries(t === 'new' ? '' : (t.series ?? ''));
    setShare(Math.round((t === 'new' ? 0.7 : (t.playShare ?? 0.7)) * 100));
    setCoached(t === 'new' ? adult : !!t.coached);
    const info = t === 'new' ? undefined : clubFor(clubs, t.name);
    setCountry(info?.country);
    setCity(info?.city ?? '');
  };

  async function save() {
    try {
      const hasClub = !group && !!club && /[/·|]/.test(name);
      // Logo seuralle (näkyy kaikissa seuran joukkueissa ja peleissä); ilman seuraa joukkueen kuvaksi.
      if (logoTouched && hasClub) await repo.saveClubLogo(club, logo);
      // Maa ja kotipaikkakunta seuralle (ilman erotettua seuraa koko nimelle).
      const info = clubFor(clubs, name);
      if (!group && ((country ?? '') !== (info?.country ?? '') || city.trim() !== (info?.city ?? ''))) await repo.saveClub(clubNameOf(name), { country, city });
      const teamPhoto = logoTouched && !hasClub ? logo : logoTouched && hasClub ? undefined : photo;
      await repo.saveTeam(
        profile.id,
        {
          ...(group ? { name, photo: teamPhoto, kind } : { name, photo: teamPhoto, format: format || undefined, series, playShare: share === 70 || (adult && coached) ? undefined : share / 100, kind }),
          ...(adult ? { coached } : {}),
        },
        editing && editing !== 'new' ? editing.id : undefined,
      );
      toast(group ? 'Ryhmä tallennettu' : 'Joukkue tallennettu');
      setEditing(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <Card
      // Puhelimella (2.12.2026): profiilin nimi yläotsikkona ja Pelaajat pelkkänä kuvakkeena, jotta otsikko ei jakaudu
      // neljälle riville.
      eyebrow={profile.name}
      title="Omat joukkueet ja ryhmät"
      action={
        <span className="flex shrink-0 items-center gap-1">
          {coach && (
            <Button variant="ghost" className="px-2.5 sm:px-4" onClick={onPlayers} aria-label={missing ? `Pelaajat, ${missingLabel(missing)}` : 'Pelaajat'} title={missing ? missingLabel(missing) : undefined}>
              <IconUsers size="1rem" /> <span className="hidden sm:inline">Pelaajat</span>
              {missing > 0 && <PositionsBadge n={missing} />}
            </Button>
          )}
          <Button variant="ghost" onClick={() => open('new')}>
            <IconPlus size="1rem" /> Lisää
          </Button>
        </span>
      }
    >
      {editing && (
        <form
          className="mb-4 space-y-3 card-sunk p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <Segmented<'team' | 'group'>
            label="Tyyppi"
            value={kind}
            onChange={setKind}
            options={[
              { value: 'team', label: 'Joukkue' },
              { value: 'group', label: 'Treeniryhmä' },
            ]}
          />
          <p className="text-xs text-slate-500">
            {group
              ? 'Treeniryhmä on vain treenejä varten, esim. pienryhmävalmennus, taitokoulu tai futsal-koulu. Anna sille nimi, jolla tunnistat treenit. Ryhmä ei näy pelien joukkuevalinnassa.'
              : 'Joukkue pelaa pelejä ja treenaa. Treenit voi merkitä joukkueelle viikkorytmissä tai treenin lisätiedoissa.'}
          </p>
          {adult && (
            <>
              <Segmented<'coach' | 'play'>
                label="Rooli"
                value={coached ? 'coach' : 'play'}
                onChange={(v) => setCoached(v === 'coach')}
                options={[
                  { value: 'coach', label: 'Valmennan' },
                  { value: 'play', label: 'Pelaan itse' },
                ]}
              />
              <p className="text-xs text-slate-500">
                {coached
                  ? `Joukkueen ${group ? 'treenit ja Valmennus-kerrat' : 'pelit, turnaukset, treenit ja Valmennus-kerrat'} näkyvät kalenterissa, mutta niitä ei lasketa omaksi liikunnaksesi.`
                  : 'Joukkueen pelit ja treenit lasketaan omaksi liikunnaksesi.'}
              </p>
            </>
          )}
          {group ? (
            <Field label="Ryhmän nimi">
              <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="esim. Pienryhmävalmennus, Taitokoulu" />
            </Field>
          ) : (
            <TeamNameFields own value={name} onChange={setName} suggestions={suggestions} label="Oma joukkue" />
          )}
          {!group && (
          <>
          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">Pelimuoto (oletus peleille)</div>
            <div className="flex flex-wrap gap-2">
              {GAME_FORMATS.map((f) => (
                <ToggleChip key={f} on={format === f} onChange={() => setFormat(format === f ? '' : f)}>
                  {f}
                </ToggleChip>
              ))}
            </div>
          </div>
          <Field label="Sarja (oletus peleille ja turnauksille)" hint="Esim. P9 tai T12. Esitäytetään uusiin peleihin ja turnauksiin; tapahtumakohtaisesti voi muuttaa.">
            <input className={inputClass} value={series} onChange={(e) => setSeries(e.target.value)} maxLength={20} placeholder="esim. P9" autoCapitalize="characters" />
          </Field>
          {!(adult && coached) && (
          <div>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm font-medium text-slate-700">
              <label htmlFor="team-share">Peliaika-arvio</label>
              <span className="tabular-nums text-slate-900">{share} %</span>
            </div>
            <input id="team-share" type="range" min={30} max={100} step={5} value={share} onChange={(e) => setShare(Number(e.target.value))} className="w-full accent-green-700" />
            <p className="mt-1 text-xs text-slate-500">
              Kuinka suuren osan peliajasta pelaaja on tavallisesti kentällä, kun pelattuja minuutteja ei kirjata. Oletus 70 % (esim. 5v5 ja 7 pelaajan ryhmä: 5/7). Arvio tarkentuu, kun pelin jälkeen merkitset Ei / Osan / Koko pelin.
            </p>
          </div>
          )}
          <OriginFields country={country} city={city} onCountry={setCountry} onCity={setCity} />
          </>
          )}
          <LogoPicker
            label={group ? 'Kuva (valinnainen)' : club && /[/·|]/.test(name) ? `Seuran logo (${club})` : 'Logo tai joukkuekuva'}
            name={name}
            value={shownLogo}
            onChange={(v) => {
              setLogo(v);
              setLogoTouched(true);
            }}
          />
          <div className="flex gap-2">
            <Button type="submit" className="flex-1">
              Tallenna
            </Button>
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Peruuta
            </Button>
          </div>
        </form>
      )}
      {teams?.length === 0 && !editing && (
        <EmptyState art="shirt" title="Ei vielä joukkueita" compact>
          {adult
            ? 'Lisää joukkue, jota valmennat tai jossa pelaat itse, niin se esitäyttyy peleihin. Treeniryhmän voi lisätä samasta painikkeesta.'
            : 'Lisää lapsen joukkue, niin se esitäyttyy peleihin. Treeniryhmän (esim. pienryhmävalmennus) voi lisätä samasta painikkeesta.'}
        </EmptyState>
      )}
      <ul className="divide-y divide-slate-100">
        {teams && [...teams.filter((t) => t.kind !== 'group'), ...teams.filter((t) => t.kind === 'group')].map((t) => (
          // Puhelimella painikkeet nimen alle omalle rivilleen (2.12.2026: nimelle ei jäänyt tilaa).
          <li key={t.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 py-3 sm:flex-nowrap ${t.archived ? 'opacity-50' : ''}`}>
            <button type="button" className="flex min-w-0 flex-[1_1_100%] items-center gap-3 text-left sm:flex-1" onClick={() => open(t)} aria-label={`Muokkaa: ${t.name}`}>
              <TeamLogo logo={(t.kind === 'group' ? undefined : logoFor(t.name)) ?? t.photo} name={t.name} size="lg" />
              <span className="min-w-0 flex-1">
                <span className="flex min-w-0 items-center gap-1.5">
                  <Flag code={t.kind === 'group' ? undefined : clubFor(clubs, t.name)?.country} />
                  <span className="line-clamp-2 break-words font-medium text-slate-900 sm:line-clamp-none sm:truncate">{displayTeamName(t.name)}</span>
                </span>
                <span className="mt-0.5 block truncate text-xs text-slate-500">
                  {t.kind === 'group'
                    ? `Treeniryhmä · vain treenit${t.coached ? ' · valmennat' : ''}`
                    : [t.coached ? 'Valmennat' : undefined, clubFor(clubs, t.name)?.city, t.series, t.format, t.coached ? undefined : `peliaika ~${Math.round((t.playShare ?? 0.7) * 100)} %`].filter(Boolean).join(' · ')}
                </span>
              </span>
              <span className="text-slate-400" aria-hidden>
                <IconPencil size="1rem" />
              </span>
            </button>
            {/* Kapealla puhelimella (alle 375 px) ilman kuvakkeita, jotta tekstit mahtuvat riville (1.1.264). */}
            <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end sm:shrink-0 sm:gap-1">
            {coach && t.kind !== 'group' && !t.archived && (
              <Button variant="ghost" className="px-2" onClick={() => setPlayersOf(t)} aria-label={`Pelaajat: ${t.name}`}>
                <IconUsers size="1rem" className="hidden min-[375px]:block" /> <span className="sm:hidden">Pelaajat</span> <span className="tabular-nums">{(counts?.get(t.id) ?? 0) + (t.coached ? 0 : 1)}</span>
              </Button>
            )}
            {coach && t.kind !== 'group' && !t.archived && (
              <Button variant="ghost" className="px-2" onClick={() => setBoardOf(t)} aria-label={`Taktiikkataulu: ${t.name}`} title="Taktiikkataulu">
                <IconBoard size="1.1rem" className="hidden min-[375px]:block" /> Taulu
              </Button>
            )}
            <Button variant="ghost" className="px-2" onClick={async () => {
                const next = !t.archived;
                await repo.setTeamArchived(t.id, next);
                toast(next ? `${t.name} arkistoitu` : `${t.name} palautettu`, { label: 'Kumoa', run: () => repo.setTeamArchived(t.id, !next) });
              }}>
              {t.archived ? 'Palauta' : 'Arkistoi'}
            </Button>
            </div>
          </li>
        ))}
      </ul>
      <UnassignedTrainings profile={profile} />
      {coach && <PlayersSheet team={playersOf} profile={profile} onClose={() => setPlayersOf(null)} />}
      {boardOf && <TacticsBoard profile={profile} team={boardOf} onClose={() => setBoardOf(null)} />}
    </Card>
  );
}
