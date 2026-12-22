import { useEffect, useLayoutEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, datesBetween, isoWeek, isoWeekday, startOfIsoWeek, weekPeriod } from '../../domain/dates';
import { dayGoalMet } from '../../domain/dayTarget';
import { planAdherence } from '../../domain/adherence';
import { farWeekPlanning, planningThroughForWeek } from '../../domain/planning';
import { RECOMMENDATIONS } from '../../domain/recommendations';
import type { ActivityType, CalendarNote, DayFlag, Fixture, ISODate, PlannedSession, Profile, RecommendationGroup, Session } from '../../domain/types';
import { teamNameResolver } from '../../domain/teamName';
import { repo } from '../../db/repositories';
import { Button, Card } from '../../ui/components';
import { DEMO } from '../../demo/demoMode';
import { formatDate } from '../../ui/format';
import { hideUntilSettled } from '../../ui/settle';
import { useReport } from '../analysis/useReport';
import { WeekReportButton } from '../analysis/WeekReport';
import { today as todayFn, useDayRollover } from '../../ui/today';
import { dayAfterRollover, monthAfterRollover, weekAfterRollover } from '../../domain/dayRollover';
import { QuickAdd } from '../quick-add/QuickAdd';
import { ReviewSheet } from '../review/ReviewSheet';
import { usePlanActions } from '../review/usePlanActions';
import { loadUnconfirmed, useMinuteTick } from '../review/unconfirmed';
import { subscribeWeekRequest } from '../desktop/settings';
import { subscribeCommands } from '../desktop/commands';
import { PlanSheet } from './PlanSheet';
import { BackupReminder, SyncBar } from '../sync/SyncBar';
import { UpdateBanner } from '../update/appUpdate';
import { FootballPanel } from '../football/FootballPanel';
import { DayRow } from './DayRow';
import { InjuryNotice } from './InjuryNotice';
import { InjurySheet } from './InjurySheet';
import { SleepCard } from '../sleep/SleepCard';
import { BedtimeCard } from '../sleep/BedtimeCard';
import { SleepSheet } from '../sleep/SleepSheet';
import { durationShort, durationText, sleepMinutes, sleepRecommendation, sleepStatus, tracksNaps } from '../../domain/sleep';
import type { DaySleep } from './DayRow';
import { DayStrip, type StripDay } from './DayStrip';
import { DayTable, fmtUnit, type MinuteUnit } from './DayTable';
import { WeekDetails, WeekHero } from './WeekSummary';
import { DailyChart, RecentCard, RhythmCard, UpcomingCard } from './Dashboard';
import { useScrolling } from '../../ui/motion';
import { IconCalendarClock, IconChevronLeft, IconChevronRight, IconPlus, IconSettings } from '../../ui/icons';
import { useMediaQuery } from '../../ui/cardLayout';
import { EditLayoutSheet } from '../../ui/EditLayoutSheet';
import { isEstimateConfirmation } from '../../domain/hours';
import { useWeekLayout, type WeekCardId } from './layout';
import { HoursGauge } from './HoursGauge';
import { HoursCard, HoursDetailCard } from './HoursCard';
import { GettingStarted } from './GettingStarted';
import { LastWeekCard } from './LastWeekCard';
import { PlanOnceSheet } from './PlanOnceSheet';
import { CalendarNoteSheet, type NoteDraft } from './CalendarNoteSheet';
import { MonthView } from './MonthView';
import { monthKeyOf, type MonthKey } from '../../domain/monthCalendar';
import { useStoredChoice, useStoredFlag } from '../../ui/storedPref';
import { ToggleChip } from '../../ui/controls';
import { FamilyWeek } from './FamilyWeek';
import type { MonthItem } from '../../domain/monthView';
import { FAMILY_WEEK_MAX } from '../../domain/familyLimit';
import { useFamilyShown } from '../../ui/FamilyPicker';
import { useFootballEnabled, useTypesFor } from '../football/useFootballEnabled';
import { FixtureSheet, fixtureKindOf, type FixtureDraft } from '../games/FixtureSheet';
import type { SettingsSectionId } from '../settings/sections';
import { DaySheet } from './DaySheet';
import { EstimateDaySheet } from './EstimateDaySheet';
import { SessionEditor } from './SessionEditor';

const FIXTURE_TYPE_IDS = new Set(['t:football_game', 't:football_tournament', 't:football_friendly']);

/** Päivän MVPA-palkin täysi pituus (min) ryhmän päivätavoitteesta. */
export const DAY_BAR_TARGET: Record<RecommendationGroup, number> = {
  early_years: RECOMMENDATIONS.early_years.mvpaMinPerDay.value,
  school_age: RECOMMENDATIONS.school_age.mvpaAvgMinPerDay.value,
  adult: RECOMMENDATIONS.adult.weightedMinPerWeek.value / 7,
};

export function WeekView({
  profile,
  onOpenSettings,
  titleSlot,
  onSelectProfile,
}: {
  profile?: Profile;
  onOpenSettings: (section?: SettingsSectionId) => void;
  /** Sivun otsikkorivin paikka Viikko / Kuukausi -valinnalle (27.11.2026). */
  titleSlot?: HTMLElement | null;
  /** Profiilin vaihto (Koko perheen viikko: toisen profiilin rivi). */
  onSelectProfile?: (id: string) => void;
}) {
  const today = todayFn();
  const [weekStart, setWeekStart] = useState<ISODate>(() => startOfIsoWeek(today));
  // Viikon vaihto (17.11.2026): kortit hakevat tietonsa kukin erikseen, joten päivärivit ja yhteenveto
  // päivittyisivät porrastetusti ja yhteenveto näyttäisi hetken edellisen viikon lukuja. Kortit piilotetaan
  // vaihdon ajaksi ja tuodaan näkyviin kerralla, kun uuden viikon tiedot ovat valmiit (ui/settle).
  const weekBody = useRef<HTMLDivElement>(null);
  const shownWeek = useRef(weekStart);
  useLayoutEffect(() => {
    if (shownWeek.current === weekStart) return;
    shownWeek.current = weekStart;
    if (!weekBody.current) return;
    return hideUntilSettled(weekBody.current);
  }, [weekStart]);
  // Päivänauhan valittu päivä (puhelin ja tabletti); oletuksena tänään.
  const [selDay, setSelDay] = useState<ISODate>(today);
  // Viikko / Kuukausi (27.11.2026): kuukausikalenteri kaikista lajeista; valinta muistetaan laitteella.
  const [calMode, setCalMode] = useStoredChoice<'week' | 'month'>('weekMode', ['week', 'month'], 'week');
  const [month, setMonth] = useState<MonthKey>(() => monthKeyOf(today));
  const monthMode = calMode === 'month';
  // Sovellus auki yön yli (1.1.218): kuluva viikko, päivä ja kuukausi seuraavat uutta päivää, selattu muu viikko pysyy.
  useDayRollover(today, (prev) => {
    setSelDay(dayAfterRollover(selDay, weekStart, prev, today));
    setWeekStart(weekAfterRollover(weekStart, prev, today));
    setMonth(monthAfterRollover(month, prev, today));
  });
  // Koko perheen viikko (27.11.2026): PC:n Päivät-kortissa profiilit sarakkeina (laitekohtainen valinta, oletus pois).
  const allProfiles = useLiveQuery(() => repo.listProfiles(), []);
  const [weekFamilyPref, setWeekFamilyPref] = useStoredFlag('weekFamily', false);
  // Enintään 4 profiilia rinnakkain (27.11.2026); useammalla "Näytä"-valinta. Päällä kortti on koko sivun levyinen
  // viikon korttien yläpuolella, joten valinnan jälkeen se vieritetään näkyviin.
  const { shown: weekMembers, picker: weekPicker } = useFamilyShown('weekFamilyShown', allProfiles, profile?.id ?? '', FAMILY_WEEK_MAX);
  const setWeekFamily = (v: boolean) => {
    setWeekFamilyPref(v);
    if (v) window.setTimeout(() => document.getElementById('days-title')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 60);
  };
  const [quickAdd, setQuickAdd] = useState<{ date?: ISODate } | null>(null);
  const [editing, setEditing] = useState<Session | null>(null);
  // Loukkaantumisjakson paneeli: päivä, jolta se avattiin (24.11.2026).
  const [injuryDay, setInjuryDay] = useState<ISODate | null>(null);
  const [sleepDay, setSleepDay] = useState<ISODate | null>(null);
  const [dayMenu, setDayMenu] = useState<ISODate | null>(null);
  const [planOnce, setPlanOnce] = useState<ISODate | null>(null);
  const [noteDraft, setNoteDraft] = useState<NoteDraft | null>(null);
  const [estimateDay, setEstimateDay] = useState<ISODate | null>(null);
  const [planOpen, setPlanOpen] = useState<PlannedSession | null>(null);
  // Peli, turnaus tai harjoituspeli Viikko-näkymästä (24.11.2026): tuleva avoin suoraan muokkaukseen.
  const [fixtureDraft, setFixtureDraft] = useState<FixtureDraft | null>(null);
  const [planFixture, setPlanFixture] = useState<Fixture>();
  // "Ei tehty" -painike avaa paneelin pelkkiin syihin (27.11.2026).
  const [planSkipMode, setPlanSkipMode] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewFocus, setReviewFocus] = useState<string>();
  const [football, setFootball] = useState<Session | null>(null);
  // Jalkapallo pois käytöstä (SPEC 16): ei lisätietopaneelia, "Lisää tiedot" -painiketta eikä jalkapallosaraketta.
  const footballOn = useFootballEnabled(profile);
  // Jalkapallon lisätietopaneeli yksittäisen kirjauksen tai kuittauksen jälkeen (vahvistettu tulkinta).
  const openFootballIfAny = (s: Session) => {
    if (footballOn && !s.linkedTo && typeMap.get(s.activityTypeId)?.sport === 'football') setFootball(s);
  };
  const planActions = usePlanActions(setEditing, (s) => openFootballIfAny(s));

  const period = weekPeriod(weekStart);
  const dates = useMemo(() => datesBetween(period.start, period.end), [period.start, period.end]);
  const wk = isoWeek(weekStart);
  const isCurrent = weekStart === startOfIsoWeek(today);
  // Viikkoa vaihdettaessa valinta pysyy samassa viikonpäivässä; kuluvalla viikolla tänään.
  const day: ISODate =
    selDay >= period.start && selDay <= period.end ? selDay : isCurrent ? today : addDays(period.start, isoWeekday(selDay) - 1);

  const types = useTypesFor(useLiveQuery(() => repo.listActivityTypes({ includeArchived: true }), []), profile);
  const typeMap = useMemo(() => new Map<string, ActivityType>((types ?? []).map((t) => [t.id, t])), [types]);
  const sessions = useLiveQuery(
    () => (profile ? repo.sessionsInRange(profile.id, period.start, period.end) : Promise.resolve([] as Session[])),
    [profile?.id, period.start, period.end],
  );
  const flags = useLiveQuery(
    () => (profile ? repo.dayFlagsInRange(profile.id, period.start, period.end) : Promise.resolve([] as DayFlag[])),
    [profile?.id, period.start, period.end],
  );
  // Uni päivän rivillä (15.12.2026), kun profiilissa unen seuranta.
  const sleepLogs = useLiveQuery(
    () => (profile?.sleep ? repo.sleepInRange(profile.id, period.start, period.end) : Promise.resolve([])),
    [profile?.id, profile?.sleep, period.start, period.end],
  );
  const sleepFor = (d: ISODate): DaySleep | undefined => {
    if (!profile?.sleep || d > today) return undefined;
    const l = sleepLogs?.find((x) => x.date === d);
    const naps = tracksNaps(profile, d);
    const min = sleepMinutes(l, naps);
    if (min === null) return undefined;
    const rec = sleepRecommendation(profile, d);
    return { text: durationShort(min), label: durationText(min), below: !!rec && sleepStatus(min, rec) === 'below', onOpen: () => setSleepDay(d) };
  };
  const plans = useLiveQuery(
    () => (profile ? repo.plansInRange(profile.id, period.start, period.end) : Promise.resolve([] as PlannedSession[])),
    [profile?.id, period.start, period.end],
  );
  // Kalenterimerkinnät (27.11.2026): profiilin omat ja koko perheen; vain näkyviin, ei lukuihin.
  const calendarNotes = useLiveQuery(
    () => (profile ? repo.listCalendarNotes(profile.id, period.start, period.end) : Promise.resolve([] as CalendarNote[])),
    [profile?.id, period.start, period.end],
  );
  const notesOn = (d: ISODate) => (calendarNotes ?? []).filter((n) => n.date === d);
  const openNote = (n: CalendarNote) => setNoteDraft({ note: n });
  const fixtureEntries = useLiveQuery(
    () => (profile ? repo.listFixtures(profile.id, period.start, period.end) : Promise.resolve([])),
    [profile?.id, period.start, period.end],
  );
  const fixtureByPlan = useMemo(
    () => new Map((fixtureEntries ?? []).filter((e) => e.fixture).map((e) => [e.plan.id, e.fixture!])),
    [fixtureEntries],
  );
  const plannedById = useMemo(() => new Map((plans ?? []).map((p) => [p.id, p])), [plans]);
  const isFixturePlan = (p: PlannedSession) => FIXTURE_TYPE_IDS.has(p.activityTypeId);
  /**
   * Suunnitelman avaus: tuleva avoin peli, turnaus tai harjoituspeli avautuu tapahtuman muokkaukseen
   * (sama paneeli kuin Jalkapallo-kalenterissa), muut kuittauspaneeliin. Kuluvan viikon tiedot ovat
   * valmiina (avausanimaatio lähtee kortista), muiden viikkojen haetaan.
   */
  const openPlan = (p: PlannedSession) => {
    setPlanSkipMode(false);
    if (!profile || !footballOn || !isFixturePlan(p)) {
      setPlanFixture(undefined);
      setPlanOpen(p);
      return;
    }
    const show = (fixture?: Fixture) => {
      if (p.date > today && p.status === 'open') setFixtureDraft({ kind: fixtureKindOf(p.activityTypeId), entry: { plan: p, fixture } });
      else {
        setPlanFixture(fixture);
        setPlanOpen(p);
      }
    };
    if (p.date >= period.start && p.date <= period.end) show(fixtureByPlan.get(p.id));
    else void repo.listFixtures(profile.id, p.date, p.date).then((es) => show(es.find((e) => e.plan.id === p.id)?.fixture));
  };
  /** Punainen X / pyyhkäisy vasemmalle: aina kuittauspaneeli "Ei tehty" -tilassa, myös tulevalle pelille. */
  const skipPlan = (p: PlannedSession) => {
    setPlanFixture(fixtureByPlan.get(p.id));
    setPlanSkipMode(true);
    setPlanOpen(p);
  };
  const minute = useMinuteTick();
  const unconfirmed = useLiveQuery(
    () => (profile ? loadUnconfirmed(profile.id, today) : Promise.resolve([] as PlannedSession[])),
    [profile?.id, today, minute],
  );
  // Ilmoituksen klikkaus (työpöytätila): kuluva viikko ja tarvittaessa "Käy viikko läpi".
  useEffect(
    () =>
      subscribeWeekRequest((review, focus) => {
        setWeekStart(startOfIsoWeek(todayFn()));
        setSelDay(todayFn());
        setReviewFocus(focus);
        if (review) setReviewOpen(true);
      }),
    [],
  );
  // Valmennuskerrat (8.12.2026) eivät ole omaa liikuntaa: pois kerroista, kestosta ja toteutumasta, oma luku erikseen.
  const adherence = planAdherence((plans ?? []).filter((p) => !p.coaching), (sessions ?? []).filter((s) => !s.coaching), today);
  const coachingCount = (sessions ?? []).filter((s) => s.coaching && !s.deletedAt).length;

  // Viikkonavigointi: suunnitelmat selattavan tulevan viikon loppuun (yhtenäisenä enintään +8 vko);
  // kauempana selattu viikko suunnitellaan erikseen.
  useEffect(() => {
    if (!profile) return;
    const far = farWeekPlanning(today, weekStart);
    void (async () => {
      await repo.ensurePlanned(profile.id, planningThroughForWeek(today, weekStart), today);
      // Viikkorytmin rivin joukkue aiemmista treeneistä, jos rivi on tallennettu ennen joukkuevalintaa.
      await repo.inferTemplateTeams(profile.id);
      if (far) await repo.ensurePlanned(profile.id, far.through, today, { from: far.from });
    })();
  }, [profile?.id, weekStart, today]);

  const footballIds = footballOn ? (sessions ?? []).filter((s) => typeMap.get(s.activityTypeId)?.sport === 'football').map((s) => s.id).join(',') : '';
  const fbDetails = useLiveQuery(
    () => (footballIds ? repo.footballDetailsFor(footballIds.split(',')) : Promise.resolve(new Map())),
    [footballIds],
  );
  const footballDetails = footballOn ? fbDetails : undefined;
  // Treenin joukkue (19.11.2026): koko nimi treeniriville (käyttäjän toive: pelkkä ikäluokka hämää), myös yhdellä joukkueella.
  // Suunnitelmalle: oma valinta, viikkorytmin rivi tai ainoa aktiivinen joukkue tai ryhmä (sama kuin kuitattaessa).
  const teamsAll = useLiveQuery(() => (profile && footballOn ? repo.listTeams(profile.id, { includeArchived: true, groups: true }) : Promise.resolve([])), [profile?.id, footballOn]);
  const templateItems = useLiveQuery(() => (profile && footballOn ? repo.listTemplateItems(profile.id) : Promise.resolve([])), [profile?.id, footballOn]);
  const teamName = useMemo(() => teamNameResolver(teamsAll, templateItems), [teamsAll, templateItems]);

  // Aloitusopas näytetään, kunnes profiililla on ensimmäinen kirjaus.
  const hasAnySessions = useLiveQuery(
    async () => (profile ? (await repo.sessionsInRange(profile.id, '0000-01-01', '9999-12-31')).length > 0 : true),
    [profile?.id],
  );

  const flagByDate = useMemo(() => new Map((flags ?? []).map((f) => [f.date, f])), [flags]);

  // Päiväkoosteet korvausperiaatteella (kirjaukset + perusarviot) ja suositusvertailu.
  const report = useReport(profile, period);
  // +-painike väistyy vierityksen ajaksi ja palaa, kun vieritys pysähtyy.
  const scrolling = useScrolling();
  // +-painike väistyy myös, kun se peittäisi valitun päivän kortin painikkeita (19.11.2026);
  // kortissa on oma +-painike, joten lisääminen onnistuu silti.
  const fabRef = useRef<HTMLButtonElement>(null);
  const dayCardRef = useRef<HTMLOListElement>(null);
  const [fabCovers, setFabCovers] = useState(false);
  // Tarkistus pidetään ajan tasalla myös vierityksen aikana ja tehdään ennen ruudun piirtoa: kun vieritys
  // pysähtyy kortin kohdalle, painike pysyy piilossa eikä välähdä näkyviin (korjaus 19.11.2026).
  const checkFabCover = () => {
    // Paikka ilman siirtymää (offset* ei huomioi transformia), ettei piilotus itse muuta tulosta.
    const el = fabRef.current;
    const card = dayCardRef.current;
    // Ei asettelun mittausta, kun päivän korttia ei ole (PC) tai paneeli on auki (24.11.2026: mittaus jokaisen
    // piirron jälkeen pakotti koko sivun asettelun ja hidasti paneelin avausta).
    if (!el || !card) return setFabCovers(false);
    if (document.querySelector('[role="dialog"]')) return;
    if (!el.offsetWidth) return setFabCovers(false);
    const fab = { left: el.offsetLeft, top: el.offsetTop, right: el.offsetLeft + el.offsetWidth, bottom: el.offsetTop + el.offsetHeight };
    const hit = [...card.querySelectorAll('button')].some((b) => {
      const r = b.getBoundingClientRect();
      return r.width > 0 && r.left < fab.right && r.right > fab.left && r.top < fab.bottom && r.bottom > fab.top;
    });
    setFabCovers(hit);
  };
  const checkFabRef = useRef(checkFabCover);
  checkFabRef.current = checkFabCover;
  useLayoutEffect(() => checkFabRef.current());
  useEffect(() => {
    let raf = 0;
    const onMove = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        checkFabRef.current();
      });
    };
    window.addEventListener('scroll', onMove, { passive: true });
    window.addEventListener('resize', onMove);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onMove);
      window.removeEventListener('resize', onMove);
    };
  }, []);
  // Liikuntamäärän luokat (7 h = 60 min/pv) koskevat kouluikäisiä.
  const showGauge = report?.group.group === 'school_age';
  // Muokattava näkymä (Muokkaa näkymää).
  const layoutApi = useWeekLayout();
  const [editingLayout, setEditingLayout] = useState(false);
  const isLg = useMediaQuery('(min-width: 1024px)');
  // Kortit, jotka eivät koske profiilin suositusryhmää (näkymän muokkauksessa himmennettyinä syineen).
  const group = report?.group.group;
  const unavailable: Partial<Record<WeekCardId, string>> = {
    ...(group && group !== 'school_age' ? { gauge: 'Ei käytössä: luokittelu koskee kouluikäisiä' } : {}),
    ...(group === 'early_years' ? { rhythm: 'Ei käytössä: alle kouluikäisen suositus on päivittäinen (3 h, josta 1 h vauhdikasta), ei rasittavia eikä vahvistavia päiviä' } : {}),
  };
  const cardIds: WeekCardId[] = layoutApi.visible.filter((id) => !unavailable[id]);
  const sideIds: WeekCardId[] = isLg ? cardIds.filter((id) => layoutApi.layout.side.includes(id)) : [];
  // Päivät kahdessa sarakkeessa, kun pääpalsta on PC:llä koko levyinen.
  const wideDays = sideIds.length === 0;
  const [daysView, setDaysViewState] = useState<'cards' | 'table'>(() => {
    try {
      return localStorage.getItem('daysView') === 'table' ? 'table' : 'cards';
    } catch {
      return 'cards';
    }
  });
  const setDaysView = (v: 'cards' | 'table') => {
    setDaysViewState(v);
    try {
      localStorage.setItem('daysView', v);
    } catch {
      /* ei tallennusta */
    }
    // Taulukkoon vaihdettaessa tämän päivän rivi näkyviin.
    if (v === 'table') requestAnimationFrame(() => document.querySelector('[data-today-row]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
  };
  // Summien yksikkö (minuutit / tunnit), laitekohtainen.
  const [unit, setUnitState] = useState<MinuteUnit>(() => {
    try {
      return localStorage.getItem('minuteUnit') === 'h' ? 'h' : 'min';
    } catch {
      return 'min';
    }
  });
  const setUnit = (u: MinuteUnit) => {
    setUnitState(u);
    try {
      localStorage.setItem('minuteUnit', u);
    } catch {
      /* ei tallennusta */
    }
  };
  // Kerrat ilman arkiliikunnan vahvistuksia (ne näkyvät päivän arkiliikuntarivillä).
  const realSessions = (sessions ?? []).filter((s) => !isEstimateConfirmation(s) && !s.coaching);
  const week = {
    count: realSessions.length,
    duration: realSessions.reduce((a, s) => a + s.durationMin, 0),
  };
  const info = report?.group;
  const go = (weeks: number) => setWeekStart((w) => addDays(w, weeks * 7));
  // Pikanäppäimet, komentovalikko ja tehtäväpalkin pikakuvakkeet (SPEC 16).
  useEffect(
    () =>
      subscribeCommands(['add', 'review', 'week'], (c) => {
        if (!profile) return false;
        if (c.kind === 'add') setQuickAdd({});
        else if (c.kind === 'review') setReviewOpen(true);
        else if (c.kind === 'week') {
          setCalMode('week');
          if (c.delta === 0) {
            setWeekStart(startOfIsoWeek(todayFn()));
            setSelDay(todayFn());
          }
          else setWeekStart((w) => addDays(w, c.delta * 7));
        }
      }),
    [profile],
  );

  // Pyyhkäisy vaihtaa viikkoa.
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: TouchEvent) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
  const onTouchEnd = (e: TouchEvent) => {
    const s = touch.current;
    touch.current = null;
    if (!s) return;
    const dx = e.changedTouches[0].clientX - s.x;
    const dy = e.changedTouches[0].clientY - s.y;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 40) go(dx < 0 ? 1 : -1);
  };

  // Päivän kortin pyyhkäisy vaihtaa päivää; viikon rajalla myös viikko vaihtuu.
  const pickDay = (d: ISODate) => {
    setSelDay(d);
    const ws = startOfIsoWeek(d);
    if (ws !== weekStart) setWeekStart(ws);
  };
  const dayTouch = useRef<{ x: number; y: number } | null>(null);
  const onDayTouchStart = (e: TouchEvent) => (dayTouch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY });
  const onDayTouchEnd = (e: TouchEvent) => {
    const s = dayTouch.current;
    dayTouch.current = null;
    if (!s) return;
    const dx = e.changedTouches[0].clientX - s.x;
    const dy = e.changedTouches[0].clientY - s.y;
    if (Math.abs(dx) > 60 && Math.abs(dy) < 40) pickDay(addDays(day, dx < 0 ? 1 : -1));
  };

  const reviewButton = profile && (unconfirmed?.length ?? 0) > 0 && (
    <button
      type="button"
      onClick={() => setReviewOpen(true)}
      className="press card-interactive anim-rise flex w-full items-center gap-3 rounded-[1.5rem] bg-amber-100 p-4 text-left shadow-sm"
      style={{ ['--i' as string]: 1 }}
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-amber-400/40 text-amber-900" aria-hidden>
        <IconCalendarClock size="1.25rem" />
      </span>
      <span className="flex-1 text-sm text-amber-950">
        <strong className="block font-display text-base">Käy viikko läpi</strong>
        {unconfirmed!.length} {unconfirmed!.length === 1 ? 'kuittaamaton suunnitelma' : 'kuittaamatonta suunnitelmaa'}
      </span>
      <IconChevronRight className="text-amber-900" />
    </button>
  );

  /** Viikosta kuukauteen: viikon kuukausi (kuluvalla viikolla tämä päivä). */
  const showMonth = () => {
    setMonth(monthKeyOf(isCurrent ? today : addDays(weekStart, 3)));
    setCalMode('month');
  };
  /** Kuukaudesta viikkoon: valitun päivän viikko. */
  const openWeek = (d: ISODate) => {
    setWeekStart(startOfIsoWeek(d));
    setSelDay(d);
    setCalMode('week');
  };
  // Viikko / Kuukausi sivun otsikkorivillä (27.11.2026, käyttäjän valinta A; tiivistetty samana päivänä: oma rivi jätti
  // tyhjää tilaa): sama paikka molemmissa tiloissa PC:llä ja puhelimella.
  const modeToggle = (
    <div className="flex rounded-xl bg-[var(--surface-sunk)] p-0.5 text-sm font-semibold" role="radiogroup" aria-label="Näkymä">
      {(
        [
          ['week', 'Viikko'],
          ['month', 'Kuukausi'],
        ] as const
      ).map(([v, l]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={calMode === v}
          onClick={() => (v === 'month' ? showMonth() : setCalMode('week'))}
          className={`press hit flex min-h-10 items-center justify-center rounded-[0.6rem] px-3.5 ${calMode === v ? 'bg-[var(--surface-raised)] text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
        >
          {l}
        </button>
      ))}
    </div>
  );

  const weekSwitcher = (
    // Puhelimella (18.11.2026) viikon valitsin on omalla rivillään ja painikkeet sen alla: muuten "Tämä viikko"
    // työnsi Muokkaa näkymää -painikkeen ruudun ulkopuolelle, ja nuolet siirtyivät viikkoa vaihdettaessa.
    <div className="anim-fade flex flex-wrap items-center gap-2 sm:flex-nowrap">
      {isLg && (
      <div className="flex flex-1 basis-full items-center gap-1 rounded-2xl bg-[var(--surface)] p-1 shadow-sm sm:basis-auto lg:flex-none">
        <button type="button" onClick={() => go(-1)} className="press hit flex size-10 items-center justify-center rounded-xl text-slate-600 hover:bg-[var(--surface-sunk)] hover:text-slate-900" aria-label="Edellinen viikko">
          <IconChevronLeft />
        </button>
        <div className="min-w-0 flex-1 px-2 text-center lg:w-56 lg:flex-none">
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500">Viikko {wk.week}</div>
          <div className="truncate text-sm font-bold text-slate-900">
            {formatDate(period.start, 'd.M.')} – {formatDate(period.end, 'd.M.yyyy')}
          </div>
        </div>
        <button type="button" onClick={() => go(1)} className="press hit flex size-10 items-center justify-center rounded-xl text-slate-600 hover:bg-[var(--surface-sunk)] hover:text-slate-900" aria-label="Seuraava viikko">
          <IconChevronRight />
        </button>
      </div>
      )}
      {!isCurrent && (
        <Button variant="secondary" className="shrink-0 whitespace-nowrap" onClick={() => setWeekStart(startOfIsoWeek(today))}>
          Tämä viikko
        </Button>
      )}
      {profile && (
        <span className="ml-auto shrink-0 sm:ml-0 lg:ml-auto">
          <WeekReportButton profile={profile} weekStart={weekStart} fullOnly compact />
        </span>
      )}
      {profile && (
        <Button variant="secondary" onClick={() => setEditingLayout(true)} aria-label="Muokkaa näkymää" className="shrink-0">
          <IconSettings size="1.1rem" />
          {/* Puhelimella lyhyt teksti: pelkkä kuvake omalla rivillään oli epäselvä (18.11.2026). */}
          <span className="sm:hidden">Muokkaa</span>
          <span className="hidden sm:inline">Muokkaa näkymää</span>
        </Button>
      )}
      {profile && (
        <span className="hidden lg:block">
          <Button onClick={() => setQuickAdd({})}>
            <IconPlus size="1.1rem" /> Lisää kerta
          </Button>
        </span>
      )}
    </div>
  );

  const canFamilyWeek = isLg && (allProfiles?.length ?? 0) > 1;
  const familyWeek = canFamilyWeek && weekFamilyPref;
  // Perheen viikon rivi: valitun profiilin rivi avautuu kuten päivälistassa, toisen profiilin rivi vaihtaa profiilin.
  const openFamilyItem = (pid: string | undefined, i: MonthItem) => {
    if (pid && pid !== profile?.id) return onSelectProfile?.(pid);
    if (i.kind === 'note') {
      const n = (calendarNotes ?? []).find((x) => x.id === i.key);
      if (n) openNote(n);
      return;
    }
    const s = (sessions ?? []).find((x) => x.id === i.key);
    if (s) return setEditing(s);
    const p = (plans ?? []).find((x) => x.id === i.key);
    if (p) openPlan(p);
  };

  const dayList = profile && (
    <section className="scroll-mt-6 space-y-3" aria-labelledby="days-title">
      {/* Puhelimella painikkeet siirtyvät tarvittaessa omalle rivilleen, jotta viikon yhteenveto mahtuu (1.1.181:
          aiemmin sille jäi 45 px). Koko perheen viikossa luvut ovat valitun profiilin, joten nimi mukaan. */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-1">
        <div className="min-w-[12rem] flex-1">
          <h2 id="days-title" className="font-display text-lg font-semibold leading-tight text-slate-900">
            {familyWeek ? 'Koko perheen viikko' : 'Päivät'}
          </h2>
          <span className="block text-xs text-slate-500">
            {familyWeek && `${profile.name}: `}
            {week.count} {week.count === 1 ? 'kerta' : 'kertaa'} · {fmtUnit(week.duration, unit)} {unit}
            {adherence.planned > 0 && ` · suunniteltu ${adherence.planned}, tehty ${adherence.done}`}
            {coachingCount > 0 && ` · valmennus ${coachingCount}`}
          </span>
        </div>
        {canFamilyWeek && (
          <ToggleChip on={weekFamilyPref} onChange={setWeekFamily}>
            Koko perhe
          </ToggleChip>
        )}
        {/* Näkymän vaihto: kortit tai tiivis taulukko (laitekohtainen). */}
        {!familyWeek && (
        <div className="flex shrink-0 rounded-xl bg-[var(--surface-sunk)] p-0.5 text-xs font-semibold" role="radiogroup" aria-label="Päivien näkymä">
          {(
            [
              ['cards', 'Kortit', 'M4 5h16v6H4zM4 14h16v5H4z'],
              ['table', 'Taulukko', 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14'],
            ] as const
          ).map(([v, l, d]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={daysView === v}
              onClick={() => setDaysView(v)}
              className={`press hit flex min-h-9 items-center gap-1.5 rounded-[0.6rem] px-2.5 ${daysView === v ? 'bg-[var(--surface-raised)] text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
            >
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinejoin="round" aria-hidden>
                <path d={d} />
              </svg>
              {l}
            </button>
          ))}
        </div>
        )}
      </div>
      {familyWeek ? (
        <div className="space-y-2.5" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          {weekPicker && <div className="px-1">{weekPicker}</div>}
          <FamilyWeek profiles={weekMembers} selectedId={profile.id} dates={dates} today={today} types={typeMap} onItem={openFamilyItem} />
        </div>
      ) : daysView === 'table' ? (
        <div onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <DayTable
            rows={dates.map((d, i) => ({
              date: d,
              isToday: d === today,
              isFuture: d > today,
              totals: report?.allDays[i],
              hours: report?.hours.days[i],
              sessions: (sessions ?? []).filter((s) => s.date === d),
              plans: (plans ?? []).filter((p) => p.date === d && p.status !== 'done'),
              flag: flagByDate.get(d),
              notes: notesOn(d),
            }))}
            profileId={profile.id}
            group={info?.group ?? 'school_age'}
            vigorousMin={report?.vigorousDay.min ?? 10}
            barTarget={DAY_BAR_TARGET[info?.group ?? 'school_age']}
            types={typeMap}
            footballDetails={footballDetails}
            unit={unit}
            onUnit={setUnit}
            onAdd={(date) => setQuickAdd({ date })}
            onPlan={setPlanOnce}
            onEdit={setEditing}
            onPlanOpen={openPlan}
            onPlanConfirm={(p) => void planActions.confirm(p)}
            onEstimate={setEstimateDay}
            onOpenMenu={setDayMenu}
            onNoteOpen={openNote}
          />
        </div>
      ) : (
      <ol className={`space-y-2.5 @min-[68rem]:grid @min-[68rem]:grid-cols-2 @min-[68rem]:gap-3 @min-[68rem]:space-y-0 ${wideDays ? 'lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0' : ''}`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} aria-label="Viikon päivät">
        {dates.map((d, i) => (
          <DayRow
            key={d}
            index={i}
            date={d}
            isToday={d === today}
            isFuture={d > today}
            totals={report?.allDays[i]}
            hours={report?.hours.days[i]}
            sessions={(sessions ?? []).filter((s) => s.date === d)}
            plans={(plans ?? []).filter((p) => p.date === d && p.status !== 'done')}
            plannedById={plannedById}
            fixtures={fixtureByPlan}
            footballDetails={footballDetails}
            teamName={teamName}
            onFootball={footballOn ? setFootball : () => undefined}
            onPlanOpen={openPlan}
            onPlanSkip={skipPlan}
            onPlanConfirm={(p) => void planActions.confirm(p)}
            types={typeMap}
            flag={flagByDate.get(d)}
            sleep={sleepFor(d)}
            barTarget={DAY_BAR_TARGET[info?.group ?? 'school_age']}
            earlyYears={info?.group === 'early_years'}
            schoolAge={info?.group === 'school_age'}
            onOpenMenu={() => setDayMenu(d)}
            onAdd={() => setQuickAdd({ date: d })}
            onPlan={() => setPlanOnce(d)}
            onEdit={setEditing}
            onEstimate={() => setEstimateDay(d)}
            notes={notesOn(d)}
            onNoteOpen={openNote}
          />
        ))}
      </ol>
      )}
      {familyWeek ? (
        <p className="text-center text-xs text-slate-500">Valitun profiilin rivistä avautuu kerta; toisen profiilin rivi vaihtaa profiilin. Keltainen rivi: menot ovat päällekkäin.</p>
      ) : daysView === 'table' ? (
        <p className="text-center text-xs text-slate-500">Päivän nimestä: lisää kerta, sairas-, matka- tai loukkaantumispäivä{profile?.sleep ? ' sekä uni' : ''}. Kerrasta muokkaus, Arki-napista arkiliikunnan tarkistus.</p>
      ) : (
        <>
          <p className="text-center text-xs text-slate-500 lg:hidden">Pitkä painallus päivään: sairas-, matka- tai loukkaantumispäivä{profile?.sleep ? ' sekä uni' : ''}. Pyyhkäise vaihtaaksesi viikkoa.</p>
          <p className="hidden text-center text-xs text-slate-500 lg:block">Päivän ⋯ tai hiiren oikea painike: lisää kerta, sairas-, matka- tai loukkaantumispäivä{profile?.sleep ? ' sekä uni' : ''}.</p>
        </>
      )}
    </section>
  );

  const chartTitle = info?.group === 'early_years' ? 'Vauhdikas liikkuminen' : 'Reipas ja rasittava';

  // Päivänauha ja valitun päivän kortti (puhelin ja tabletti, 19.11.2026).
  const pendingByDate = new Map<ISODate, number>();
  for (const p of unconfirmed ?? []) pendingByDate.set(p.date, (pendingByDate.get(p.date) ?? 0) + 1);
  const stripDays: StripDay[] = dates.map((d, i) => {
    const t = report?.allDays[i];
    const open = (plans ?? []).some((p) => p.date === d && p.status === 'open');
    // Tulevalle päivälle ei merkkiä suosituksesta: arkiliikunnan arvio ei ole vielä toteutunut (19.11.2026).
    const past = d <= today;
    const state = past && t && info && dayGoalMet(info.group, t) ? 'met' : past && t && t.mvpaCombined > 0 && (sessions ?? []).some((s) => s.date === d) ? 'some' : open && d >= today ? 'plan' : 'none';
    return { date: d, state, pending: pendingByDate.get(d) ?? 0 };
  });
  const dayStrip = (
    <DayStrip
      days={stripDays}
      today={today}
      selected={day}
      onSelect={setSelDay}
      week={wk.week}
      start={period.start}
      end={period.end}
      onPrev={() => go(-1)}
      onNext={() => go(1)}
    />
  );
  // Unipalkki sivupalstaan PC:llä (1.1.214), kun sivupalsta on käytössä.
  const sleepSide = !!profile?.sleep && isLg && isCurrent && !monthMode && !familyWeek && sideIds.length > 0;
  // Puhelimella unikortit ovat valitun päivän kortin alla, joten vain tänään valittuna (1.1.216): muuten tämän aamun
  // uni näyttäisi kuuluvan valitulle päivälle.
  const sleepHere = !!profile?.sleep && isCurrent && !monthMode && !familyWeek && (isLg || day === today);
  const di = dates.indexOf(day);
  const dayCard = profile && di >= 0 && (
    <div className="space-y-1.5">
      <ol ref={dayCardRef} aria-label="Valittu päivä" onTouchStart={onDayTouchStart} onTouchEnd={onDayTouchEnd}>
        <DayRow
          key={day}
          index={0}
          date={day}
          isToday={day === today}
          isFuture={day > today}
          totals={report?.allDays[di]}
          hours={report?.hours.days[di]}
          sessions={(sessions ?? []).filter((s) => s.date === day)}
          plans={(plans ?? []).filter((p) => p.date === day && p.status !== 'done')}
          plannedById={plannedById}
          fixtures={fixtureByPlan}
          footballDetails={footballDetails}
          teamName={teamName}
          onFootball={footballOn ? setFootball : () => undefined}
          onPlanOpen={openPlan}
          onPlanSkip={skipPlan}
          onPlanConfirm={(p) => void planActions.confirm(p)}
          types={typeMap}
          flag={flagByDate.get(day)}
          sleep={sleepFor(day)}
          barTarget={DAY_BAR_TARGET[info?.group ?? 'school_age']}
          earlyYears={info?.group === 'early_years'}
          schoolAge={info?.group === 'school_age'}
          onOpenMenu={() => setDayMenu(day)}
          onAdd={() => setQuickAdd({ date: day })}
          onPlan={() => setPlanOnce(day)}
          onEdit={setEditing}
          onEstimate={() => setEstimateDay(day)}
          notes={notesOn(day)}
          onNoteOpen={openNote}
        />
      </ol>
      <p className="text-center text-xs text-slate-500">Pyyhkäise vaihtaaksesi päivää. Suunnitelman kuittaat tehdyksi pyyhkäisemällä sitä oikealle. Pitkä painallus päivään: sairas-, matka- tai loukkaantumispäivä{profile?.sleep ? ' sekä uni' : ''}.</p>
    </div>
  );

  return (
    <div className="space-y-5">
      {profile && titleSlot && createPortal(modeToggle, titleSlot)}
      <div className="space-y-3 empty:hidden">
        <UpdateBanner />
        {/* Puhelimella synkronointi on yläpalkin kuvakkeessa (19.11.2026). */}
        {isLg && !DEMO && <SyncBar />}
        {!DEMO && <BackupReminder onOpenSettings={() => onOpenSettings('devices')} />}
      </div>

      {!isLg && profile && !monthMode && dayStrip}
      {!isLg && profile && !monthMode && dayCard}
      {profile && monthMode ? (
        <MonthView
          profile={profile}
          today={today}
          month={month}
          onMonth={setMonth}
          types={typeMap}
          teamName={teamName}
          footballOn={footballOn}
          header={
            isLg ? (
              <Button onClick={() => setQuickAdd({})}>
                <IconPlus size="1.1rem" /> Lisää kerta
              </Button>
            ) : undefined
          }
          actions={{
            onAdd: (date) => setQuickAdd({ date }),
            onPlan: setPlanOnce,
            onEdit: setEditing,
            onPlanOpen: openPlan,
            onPlanSkip: skipPlan,
            onPlanConfirm: (p) => void planActions.confirm(p),
            onEstimate: setEstimateDay,
            onOpenMenu: setDayMenu,
            onNoteOpen: openNote,
            onFootball: footballOn ? setFootball : () => undefined,
            onOpenWeek: openWeek,
          }}
        />
      ) : (
        weekSwitcher
      )}
      {!profile && <Card>Lisää profiili Asetukset-välilehdellä.</Card>}

      {profile && hasAnySessions === false && <GettingStarted adult={info?.group === 'adult'} onAdd={() => setQuickAdd({})} onOpenSettings={onOpenSettings} />}
      {profile && isCurrent && <InjuryNotice profile={profile} today={today} onEdit={() => setInjuryDay(today)} />}
      {/* PC:llä unikortti tiiviinä sivupalstan yläosassa (1.1.214–1.1.215). */}
      {profile && sleepHere && !sleepSide && <SleepCard profile={profile} today={today} onEdit={setSleepDay} />}
      {profile && sleepHere && !sleepSide && <BedtimeCard profile={profile} today={today} types={typeMap} />}
      {profile && isCurrent && !monthMode && !familyWeek && <LastWeekCard profile={profile} today={today} onOpenWeek={setWeekStart} />}

      <div ref={weekBody} className="settle empty:hidden">
      {profile && report && !monthMode && (() => {
        // Käyttäjän valitsemat kortit järjestyksessään; PC:llä pää- ja sivupalstaan valinnan mukaan.
        const mainIds = cardIds.filter((id) => !sideIds.includes(id));
        const card = (id: WeekCardId) => {
          switch (id) {
            case 'hero':
              return <WeekHero report={report} profile={profile} isCurrentWeek={isCurrent} />;
            case 'daily':
              return <DailyChart report={report} today={today} target={DAY_BAR_TARGET[info?.group ?? 'school_age']} title={chartTitle} />;
            case 'rhythm':
              return <RhythmCard report={report} today={today} />;
            case 'gauge':
              return showGauge ? <HoursGauge hours={report.hours} isCurrentWeek={isCurrent} /> : null;
            case 'hours':
              return <HoursCard report={report} isCurrentWeek={isCurrent} />;
            case 'hoursDetail':
              return <HoursDetailCard report={report} isCurrentWeek={isCurrent} />;
            case 'upcoming':
              return <UpcomingCard profile={profile} today={today} types={typeMap} onOpen={openPlan} teamName={teamName} />;
            case 'days':
              // Puhelimella ja tabletilla päivät ovat päivänauhassa (19.11.2026).
              return isLg ? dayList : null;
            case 'recent':
              return <RecentCard profile={profile} today={today} types={typeMap} onOpen={setEditing} teamName={teamName} />;
            case 'details':
              return <WeekDetails report={report} isCurrentWeek={isCurrent} />;
          }
        };
        const render = (list: WeekCardId[], withReview: boolean) => {
          const out = [];
          if (withReview && !list.includes('hero') && reviewButton) out.push(<div key="review">{reviewButton}</div>);
          for (let k = 0; k < list.length; k++) {
            const id = list[k];
            // Kaavio ja rytmi rinnakkain hyvin leveällä näytöllä, kun ne ovat peräkkäin.
            if (id === 'daily' && list[k + 1] === 'rhythm') {
              out.push(
                <div key="daily-rhythm" className="grid grid-cols-1 gap-5 @min-[68rem]:grid-cols-5">
                  <div className="@min-[68rem]:col-span-3">{card('daily')}</div>
                  <div className="@min-[68rem]:col-span-2">{card('rhythm')}</div>
                </div>,
              );
              k++;
              continue;
            }
            out.push(
              <div key={id} className="min-w-0 empty:hidden">
                {card(id)}
              </div>,
            );
            if (id === 'hero' && reviewButton) out.push(<div key="review">{reviewButton}</div>);
          }
          return out;
        };
        // Koko perheen viikko (27.11.2026): vain perheen taulukko koko sivun levyisenä; valitun profiilin
        // viikkokortit (yhteenveto, kaaviot, tunnit) näkyvät, kun Koko perheen viikko on pois päältä.
        if (familyWeek) return dayList;
        return (
          <>
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
            <div className={`min-w-0 space-y-5 ${sideIds.length ? 'lg:col-span-7 @4xl:col-span-8' : 'lg:col-span-12'}`}>
              {render(mainIds, true)}
            </div>
            {sideIds.length > 0 && (
              <aside className="min-w-0 space-y-5 lg:col-span-5 @4xl:col-span-4" aria-label="Viikon yhteenveto">
                {sleepSide && <SleepCard profile={profile} today={today} onEdit={setSleepDay} side />}
                {sleepSide && <BedtimeCard profile={profile} today={today} types={typeMap} side />}
                {render(sideIds, false)}
              </aside>
            )}
          </div>
          </>
        );
      })()}
      </div>

      {profile && (
        <>
          {/* Lisäyspainike (24.11.2026, käyttäjän valinta B): pieni pyöreä, ei hehkuvaa varjoa. */}
          <button
            ref={fabRef}
            type="button"
            onClick={() => setQuickAdd({})}
            tabIndex={scrolling || fabCovers ? -1 : 0}
            className={`fixed bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+5.5rem)] short:bottom-[calc(max(0.375rem,env(safe-area-inset-bottom))+4rem)] right-5 z-20 flex size-13 items-center justify-center rounded-full bg-green-700 text-white shadow-[0_6px_14px_-6px_rgb(0_0_0/0.35)] ring-1 ring-black/5 transition-[transform,opacity] duration-300 [transition-timing-function:var(--ease-out)] hover:bg-green-800 active:scale-95 sm:right-[max(1.25rem,calc(50%-19rem))] md:right-[max(1.25rem,calc(50%-21rem))] lg:hidden ${
              scrolling || fabCovers ? 'pointer-events-none translate-y-6 scale-90 opacity-0' : 'opacity-100'
            }`}
            aria-label="Lisää kerta"
          >
            <IconPlus size="1.5rem" strokeWidth={2.2} />
          </button>

          <EditLayoutSheet
            open={editingLayout}
            onClose={() => setEditingLayout(false)}
            title="Muokkaa Viikko-näkymää"
            intro="Valitse näytettävät kortit ja niiden järjestys. PC:llä voit lisäksi valita, onko kortti pää- vai sivupalstassa. Päivät ovat aina näkyvissä."
            api={layoutApi}
            columns
            unavailable={unavailable}
          />
          <QuickAdd
            open={!!quickAdd}
            onClose={() => setQuickAdd(null)}
            profile={profile}
            initialDate={quickAdd?.date}
            onSaved={openFootballIfAny}
            onOtherNote={(date) => {
              setQuickAdd(null);
              setNoteDraft({ date });
            }}
          />
          <PlanSheet
            plan={planOpen}
            type={planOpen ? typeMap.get(planOpen.activityTypeId) : undefined}
            onClose={() => setPlanOpen(null)}
            skipMode={planSkipMode}
            onOpenSession={setEditing}
            onConfirmed={openFootballIfAny}
            fixture={planOpen ? (fixtureByPlan.get(planOpen.id) ?? planFixture) : undefined}
            onEditFixture={
              planOpen && footballOn && isFixturePlan(planOpen)
                ? (p) => {
                    const fixture = fixtureByPlan.get(p.id) ?? planFixture;
                    setPlanOpen(null);
                    setFixtureDraft({ kind: fixtureKindOf(p.activityTypeId), entry: { plan: p, fixture } });
                  }
                : undefined
            }
          />
          {profile && (
            <FixtureSheet
              profile={profile}
              draft={fixtureDraft}
              onClose={() => setFixtureDraft(null)}
              onAbsence={() => {
                const p = fixtureDraft?.entry?.plan;
                setFixtureDraft(null);
                if (p) {
                  setPlanFixture(fixtureDraft?.entry?.fixture);
                  setPlanSkipMode(true);
                  setPlanOpen(p);
                }
              }}
            />
          )}
          <ReviewSheet
            open={reviewOpen}
            onClose={() => {
              setReviewOpen(false);
              setReviewFocus(undefined);
            }}
            profile={profile}
            types={typeMap}
            onOpenSession={setEditing}
            focusPlanId={reviewFocus}
          />
          {/* Viimeisenä, jotta muokkaus aukeaa muiden paneelien päälle (toinen kuittaus avaa kerran). */}
          <SessionEditor session={editing} onClose={() => setEditing(null)} onFootball={footballOn ? setFootball : undefined} />
          <FootballPanel
            session={football}
            type={football ? typeMap.get(football.activityTypeId) : undefined}
            onClose={() => setFootball(null)}
          />
          <EstimateDaySheet date={estimateDay} profile={profile} onClose={() => setEstimateDay(null)} />
          <DaySheet
            date={dayMenu}
            flag={dayMenu ? flagByDate.get(dayMenu) : undefined}
            profile={profile}
            onClose={() => setDayMenu(null)}
            onAdd={(date) => {
              setDayMenu(null);
              setQuickAdd({ date });
            }}
            onPlan={(date) => {
              setDayMenu(null);
              setPlanOnce(date);
            }}
            onInjury={(date) => {
              setDayMenu(null);
              setInjuryDay(date);
            }}
            onSleep={
              profile.sleep
                ? (date) => {
                    setDayMenu(null);
                    setSleepDay(date);
                  }
                : undefined
            }
          />
          <PlanOnceSheet
            profile={profile}
            date={planOnce}
            onClose={() => setPlanOnce(null)}
            onOtherNote={(date) => {
              setPlanOnce(null);
              setNoteDraft({ date });
            }}
          />
          <CalendarNoteSheet profile={profile} draft={noteDraft} onClose={() => setNoteDraft(null)} />
          <InjurySheet profile={profile} date={injuryDay} onClose={() => setInjuryDay(null)} />
          {profile.sleep && <SleepSheet profile={profile} date={sleepDay} onClose={() => setSleepDay(null)} />}
        </>
      )}
    </div>
  );
}
