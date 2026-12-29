// Viikko-näkymän kuukausikalenteri (27.11.2026, käyttäjän valinta A): kaikki lajit, suunnitelmat, pelit ja
// kalenterimerkinnät kuukauden ruudukossa. Päivän valinta näyttää saman päiväkortin kuin viikolla (kuittaus,
// lisäys, merkinnät). Kuukautta vaihdetaan nuolilla tai puhelimella pyyhkäisemällä.

import { Art } from '../../ui/Art';
import { clockText } from '../../domain/clock';
import { hhmmToMin } from '../../domain/reminders';
import { useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, maxDate } from '../../domain/dates';
import { useDayRollover } from '../../ui/today';
import { addMonths, firstOfMonth, gridRange, lastOfMonth, monthGrid, monthKeyOf, type MonthKey } from '../../domain/monthCalendar';
import { mergeMonthItems, monthItemDetail, monthItems, type MonthItem } from '../../domain/monthView';
import { itemTeamName, teamNameResolver } from '../../domain/teamName';
import { farWeekPlanning, planningThroughForWeek } from '../../domain/planning';
import type { ActivityType, CalendarNote, DayFlag, Fixture, FootballDetails, ISODate, PlannedSession, Profile, Session, UUID } from '../../domain/types';
import { repo } from '../../db/repositories';
import { Button, Card } from '../../ui/components';
import { ToggleChip } from '../../ui/controls';
import { useStoredFlag } from '../../ui/storedPref';
import type { DayName } from '../../domain/holidays';
import { dayLabel } from '../../ui/format';
import { CellDayName, HolidayLegend, useDayNames } from '../../ui/holidays';
import { IconChevronLeft, IconChevronRight } from '../../ui/icons';
import { hyphenate } from '../../ui/hyphenate';
import { TypeGlyph } from '../../ui/TypeGlyph';
import { monthTitle } from '../games/MonthCalendar';
import { DayRow } from './DayRow';
import { PeriodNav } from './PeriodNav';
import { FAMILY_CALENDAR_MAX } from '../../domain/familyLimit';
import { useFamilyShown } from '../../ui/FamilyPicker';

const WEEKDAYS = ['Ma', 'Ti', 'Ke', 'To', 'Pe', 'La', 'Su'];
/** Muiden profiilien rivin tila: kirjattu, ei tehty tai kuittaamatta (mennyt suunnitelma). */
export function stateBadge(i: MonthItem, date: ISODate, today: ISODate, nowMin = new Date().getHours() * 60 + new Date().getMinutes()): { text: string; cls: string } | undefined {
  if (i.kind === 'done') return { text: 'Kirjattu', cls: 'bg-green-50 text-green-900 ring-green-200' };
  if (i.kind === 'skipped') return { text: 'Ei tehty', cls: 'text-slate-500 ring-slate-200' };
  // Sama sääntö kuin yläreunan laskurissa (unconfirmedNow, 1.1.181): myös tänään jo päättynyt kerta on kuittaamatta.
  const endedToday = date === today && i.time !== undefined && hhmmToMin(i.time) + (i.durationMin ?? 0) <= nowMin;
  if (i.kind === 'open' && (date < today || endedToday)) return { text: 'Kuittaamatta', cls: 'bg-amber-50 text-amber-900 ring-amber-200' };
  return undefined;
}
export const hhmm = (t?: string) => clockText(t);

/** Rivin tyyli: kirjattu (vihreä pinta), suunniteltu (katkoviiva), ei tehty (yliviivattu), merkintä (himmeä). */
export function itemClass(i: MonthItem): string {
  if (i.kind === 'done') return 'bg-[var(--surface-sage)] text-slate-800';
  if (i.kind === 'open') return 'border border-dashed border-slate-300 text-slate-700';
  if (i.kind === 'skipped') return 'text-slate-500 line-through';
  return 'text-slate-500';
}

export interface MonthViewActions {
  onAdd: (date: ISODate) => void;
  onPlan: (date: ISODate) => void;
  onEdit: (s: Session) => void;
  onPlanOpen: (p: PlannedSession) => void;
  onPlanSkip: (p: PlannedSession) => void;
  onPlanConfirm: (p: PlannedSession) => void;
  onEstimate: (date: ISODate) => void;
  onOpenMenu: (date: ISODate) => void;
  onNoteOpen: (n: CalendarNote) => void;
  onFootball: (s: Session) => void;
  /** Siirtyy viikkonäkymään päivän viikolle. */
  onOpenWeek: (date: ISODate) => void;
}

export function MonthView({
  profile,
  today,
  month,
  onMonth,
  types,
  teamName,
  footballOn,
  actions,
  navSlot,
  onSelected,
}: {
  profile: Profile;
  today: ISODate;
  month: MonthKey;
  onMonth: (m: MonthKey) => void;
  types: Map<UUID, ActivityType>;
  teamName?: (x: { teamId?: UUID; templateItemId?: UUID }, planned?: boolean) => string | undefined;
  footballOn: boolean;
  actions: MonthViewActions;
  /** PC (29.12.2026): kuukauden valinta sivun otsikkoriville, samaan paikkaan kuin viikon valinta. */
  navSlot?: HTMLElement | null;
  /** Valittu päivä yläpalkin + -painikkeelle (24.12.2026). */
  onSelected?: (date: ISODate | undefined) => void;
}) {
  const [selected, setSelected] = useState<ISODate | undefined>(() => (month === monthKeyOf(today) ? today : undefined));
  useEffect(() => {
    onSelected?.(selected);
    return () => onSelected?.(undefined);
  }, [selected, onSelected]);
  useDayRollover(today, (prev) => setSelected(selected === prev ? today : selected));
  const range = gridRange(month);
  // Koko perhe (27.11.2026, vaihe 2): kaikkien profiilien rivit samaan kalenteriin profiilin värillä.
  const allProfiles = useLiveQuery(() => repo.listProfiles(), []);
  const canFamily = (allProfiles?.length ?? 0) > 1;
  // Sama valinta kuin Jalkapallo-välilehden kalenterissa (27.11.2026): päällä toisessa, päällä myös toisessa.
  const [familyPref, setFamily] = useStoredFlag('calendarFamily', false);
  const family = familyPref && canFamily;
  // Enintään 6 profiilia (27.11.2026): useammalla "Näytä"-valinta (sama valinta kuin Jalkapallon kalenterissa).
  const { shown: familyShown, picker: familyPicker } = useFamilyShown('calendarFamilyShown', allProfiles, profile.id, FAMILY_CALENDAR_MAX);
  const shownIds = familyShown.map((p) => p.id).join(',');
  const others = useMemo(() => (family ? familyShown.filter((p) => p.id !== profile.id) : []), [family, shownIds, profile.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const otherIds = others.map((p) => p.id).join(',');
  const members = family ? familyShown : [profile];
  const memberById = new Map(members.map((p) => [p.id, p]));

  // Viikkorytmin kerrat selattavalle kuukaudelle kuten viikkoja selattaessa (yhtenäisesti enintään +8 vko, kauempana jakso).
  useEffect(() => {
    void (async () => {
      for (const id of [profile.id, ...otherIds.split(',').filter(Boolean)]) {
        await repo.ensurePlanned(id, planningThroughForWeek(today, range.to), today);
        if (farWeekPlanning(today, range.to)) await repo.ensurePlanned(id, range.to, today, { from: maxDate(range.from, today) });
      }
    })();
  }, [profile.id, otherIds, range.from, range.to, today]);

  // Muiden profiilien rivit (vain näytettäviksi; muokkaus heidän omassa profiilissaan).
  const otherData = useLiveQuery(
    async () =>
      Promise.all(
        otherIds
          .split(',')
          .filter(Boolean)
          .map(async (id) => {
            const [sessions, plans, notes, fixtures, teams, templateItems] = await Promise.all([
              repo.sessionsInRange(id, range.from, range.to),
              repo.plansInRange(id, range.from, range.to),
              repo.listCalendarNotes(id, range.from, range.to),
              repo.listFixtures(id, range.from, range.to),
              repo.listTeams(id, { includeArchived: true, groups: true }),
              repo.listTemplateItems(id),
            ]);
            const details = sessions.length ? await repo.footballDetailsFor(sessions.map((s) => s.id)) : undefined;
            return { profileId: id, sessions, plans, notes, fixtures, details, team: teamNameResolver(teams, templateItems) };
          }),
      ),
    [otherIds, range.from, range.to],
  );

  const data = useLiveQuery(async () => {
    const [sessions, plans, notes, fixtures, flags] = await Promise.all([
      repo.sessionsInRange(profile.id, range.from, range.to),
      repo.plansInRange(profile.id, range.from, range.to),
      repo.listCalendarNotes(profile.id, range.from, range.to),
      repo.listFixtures(profile.id, range.from, range.to),
      repo.dayFlagsInRange(profile.id, range.from, range.to),
    ]);
    const fbIds = footballOn ? sessions.filter((s) => types.get(s.activityTypeId)?.sport === 'football').map((s) => s.id) : [];
    const details = fbIds.length ? await repo.footballDetailsFor(fbIds) : new Map<UUID, FootballDetails>();
    return { from: range.from, sessions, plans, notes, fixtures, flags, details };
  }, [profile.id, range.from, range.to, footballOn, types]);

  // Edellinen valmis kuukausi näkyy, kunnes uusi on haettu (ruudukko ei välähdä tyhjänä).
  const last = useRef(data);
  if (data) last.current = data;
  const shownData = data ?? last.current;
  const shown = shownData && shownData.from !== range.from ? monthKeyOf(addDays(shownData.from, 14)) : month;
  const weeks = monthGrid(shown);

  const fixtureByPlan = useMemo(() => new Map((shownData?.fixtures ?? []).filter((e) => e.fixture).map((e) => [e.plan.id, e.fixture!] as [UUID, Fixture])), [shownData]);
  const items = useMemo(() => {
    if (!shownData) return new Map<ISODate, MonthItem[]>();
    const own = monthItems({ sessions: shownData.sessions, plans: shownData.plans, notes: shownData.notes, fixtures: fixtureByPlan, types, details: shownData.details, ...(family ? { profileId: profile.id } : {}) });
    if (!family) return own;
    const rest = (otherData ?? []).map((o) =>
      monthItems({
        sessions: o.sessions,
        plans: o.plans,
        notes: o.notes,
        fixtures: new Map(o.fixtures.filter((e) => e.fixture).map((e) => [e.plan.id, e.fixture!] as [UUID, Fixture])),
        types,
        details: o.details,
        profileId: o.profileId,
      }),
    );
    return mergeMonthItems([own, ...rest]);
  }, [shownData, fixtureByPlan, types, family, otherData, profile.id]);
  // Kuukauden lajit selitteeseen (kuvake ja nimi), järjestyksessä ensimmäisestä esiintymästä.
  const usedTypes = useMemo(() => {
    const ids = new Set<UUID>();
    for (const [d, list] of items) if (monthKeyOf(d) === shown) for (const i of list) if (i.typeId) ids.add(i.typeId);
    return [...ids].map((id) => types.get(id)).filter((t): t is ActivityType => !!t);
  }, [items, shown, types]);
  const otherTeam = new Map((otherData ?? []).map((o) => [o.profileId, o.team]));
  const colorOf = (i: MonthItem) => (family && i.profileId ? memberById.get(i.profileId)?.color : undefined);
  const nameOf = (i: MonthItem) => (family && i.profileId ? memberById.get(i.profileId)?.name : undefined);
  const flagByDate = useMemo(() => new Map((shownData?.flags ?? []).map((f) => [f.date, f] as [ISODate, DayFlag])), [shownData]);
  const plannedById = useMemo(() => new Map((shownData?.plans ?? []).map((p) => [p.id, p])), [shownData]);
  const fbDetails = shownData?.details;
  // Pyhäpäivien ja lomajaksojen nimet (24.12.2026).
  const grid = gridRange(shown);
  const names = useDayNames(profile.id, grid.from, grid.to);

  const current = month === monthKeyOf(today);
  const go = (n: number) => {
    const next = addMonths(month, n);
    onMonth(next);
    setSelected(next === monthKeyOf(today) ? today : undefined);
  };

  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (ev: TouchEvent) => {
    const t = ev.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (ev: TouchEvent) => {
    const s = touch.current;
    touch.current = null;
    const t = ev.changedTouches[0];
    if (!s || !t) return;
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  };

  const sel = selected && shownData ? selected : undefined;
  const selSessions = sel ? shownData!.sessions.filter((s) => s.date === sel) : [];
  const selPlans = sel ? shownData!.plans.filter((p) => p.date === sel && p.status !== 'done') : [];
  const selNotes = sel ? shownData!.notes.filter((n) => n.date === sel) : [];

  // Leveä sisältöalue (27.11.2026, pienennetty sivupalkki tai iso näyttö): kalenteri ja valittu päivä rinnakkain,
  // jolloin päivää ei tarvitse vierittää esiin. Kapeammalla päivä on kalenterin alla kuten ennen.
  const thisMonth = !current && (
    <Button variant="secondary" className="shrink-0 whitespace-nowrap" onClick={() => go(monthDiff(month, monthKeyOf(today)))}>
      Tämä kuukausi
    </Button>
  );
  return (
    <div className="@container">
    {navSlot && createPortal(
      <div className="flex items-center gap-2">
        <PeriodNav caption="Kuukausi" label={monthTitle(month)} prevLabel="Edellinen kuukausi" nextLabel="Seuraava kuukausi" onPrev={() => go(-1)} onNext={() => go(1)} />
        {thisMonth}
      </div>,
      navSlot,
    )}
    <div className="space-y-4 @min-[68rem]:grid @min-[68rem]:grid-cols-[minmax(0,1fr)_20rem] @min-[68rem]:items-start @min-[68rem]:gap-5 @min-[68rem]:space-y-0">
      <Card>
        <div className="flex flex-wrap items-center gap-2 empty:hidden">
          {navSlot === undefined && (
          <div className="flex flex-1 basis-full items-center gap-1 rounded-2xl bg-[var(--surface-sunk)] p-1 sm:basis-auto sm:flex-none">
            <button type="button" onClick={() => go(-1)} className="press flex size-10 items-center justify-center rounded-xl text-slate-600 hover:bg-[var(--surface-raised)] hover:text-slate-900" aria-label="Edellinen kuukausi">
              <IconChevronLeft />
            </button>
            <div className="min-w-0 flex-1 px-2 text-center font-display text-base font-semibold text-slate-900 sm:w-44 sm:flex-none" aria-live="polite">
              {monthTitle(month)}
            </div>
            <button type="button" onClick={() => go(1)} className="press flex size-10 items-center justify-center rounded-xl text-slate-600 hover:bg-[var(--surface-raised)] hover:text-slate-900" aria-label="Seuraava kuukausi">
              <IconChevronRight />
            </button>
          </div>
          )}
          {navSlot === undefined && thisMonth}
          {canFamily && (
            <ToggleChip on={familyPref} onChange={setFamily}>
              Koko perhe
            </ToggleChip>
          )}
        </div>
        {family && familyPicker && <div className="mt-3">{familyPicker}</div>}

        <div className="mt-3 select-none" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <div className="grid grid-cols-[1.5rem_repeat(7,minmax(0,1fr))] gap-px text-center text-2xs font-semibold uppercase tracking-wide text-slate-500 sm:grid-cols-[2rem_repeat(7,minmax(0,1fr))]" aria-hidden>
            <div className="py-1">Vk</div>
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>
          <div className={`overflow-hidden rounded-2xl bg-slate-200 ring-1 ring-slate-200 transition-opacity ${data ? '' : 'opacity-60'}`} role="grid" aria-label={`${monthTitle(shown)} – kalenteri`}>
            {weeks.map((w) => (
              <div key={w.days[0]} role="row" className="grid grid-cols-[1.5rem_repeat(7,minmax(0,1fr))] gap-px sm:grid-cols-[2rem_repeat(7,minmax(0,1fr))] [&:not(:first-child)]:mt-px">
                <button
                  type="button"
                  role="rowheader"
                  onClick={() => actions.onOpenWeek(w.days[0])}
                  className="flex items-start justify-center bg-[var(--surface-sunk)] pt-1.5 text-2xs font-semibold text-slate-500 hover:text-slate-900"
                  aria-label={`Avaa viikko ${w.week}`}
                  title={`Avaa viikko ${w.week}`}
                >
                  {w.week}
                </button>
                {w.days.map((d) => (
                  <DayCell
                    key={d}
                    date={d}
                    inMonth={monthKeyOf(d) === shown}
                    today={d === today}
                    selected={d === selected}
                    flagged={flagByDate.has(d)}
                    name={names.get(d)}
                    items={items.get(d) ?? []}
                    types={types}
                    colorOf={colorOf}
                    nameOf={nameOf}
                    onSelect={() => setSelected(d)}
                  />
                ))}
              </div>
            ))}
          </div>
          <HolidayLegend profileId={profile.id} from={firstOfMonth(shown)} to={lastOfMonth(shown)} />
          {family && (
            <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-slate-700" aria-label="Perheen värit">
              {members.map((p) => (
                <span key={p.id} className="inline-flex items-center gap-1.5">
                  <span className="size-3 rounded-full" style={{ background: p.color }} aria-hidden />
                  {p.name}
                </span>
              ))}
            </div>
          )}
          {usedTypes.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600" aria-label="Kuukauden lajit">
              {usedTypes.map((t) => (
                <span key={t.id} className="inline-flex items-center gap-1">
                  <TypeGlyph t={t} /> {t.name.toLowerCase()}
                </span>
              ))}
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-2xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded-sm bg-[var(--surface-sage)] ring-1 ring-slate-200" /> kirjattu
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="size-2.5 rounded-sm border border-dashed border-slate-400" /> suunniteltu
            </span>
            <span><Art name="calendar" /> muu merkintä</span>
            <span className="sm:hidden">· pyyhkäise vaihtaaksesi kuukautta</span>
          </div>
        </div>
      </Card>

      {!sel && (
        <p className="hidden rounded-[1.25rem] bg-[var(--surface)] px-4 py-6 text-center text-sm text-slate-500 shadow-xs ring-1 ring-[var(--line)] @min-[68rem]:block">
          Valitse päivä kalenterista.
        </p>
      )}
      {sel && (
        <div className="space-y-1.5 @min-[68rem]:sticky @min-[68rem]:top-6">
          <ol aria-label="Valittu päivä">
            <DayRow
              key={sel}
              date={sel}
              isToday={sel === today}
              isFuture={sel > today}
              sessions={selSessions}
              plans={selPlans}
              plannedById={plannedById}
              fixtures={fixtureByPlan}
              footballDetails={footballOn ? fbDetails : undefined}
              teamName={teamName}
              onFootball={actions.onFootball}
              types={types}
              flag={flagByDate.get(sel)}
              dayName={names.get(sel)}
              barTarget={60}
              onOpenMenu={() => actions.onOpenMenu(sel)}
              onAdd={() => actions.onAdd(sel)}
              onPlan={() => actions.onPlan(sel)}
              onEdit={actions.onEdit}
              onPlanOpen={actions.onPlanOpen}
              onPlanSkip={actions.onPlanSkip}
              onPlanConfirm={actions.onPlanConfirm}
              onEstimate={() => actions.onEstimate(sel)}
              notes={selNotes}
              onNoteOpen={actions.onNoteOpen}
            />
          </ol>
          {family &&
            others.map((p) => {
              const list = (items.get(sel) ?? []).filter((i) => i.profileId === p.id);
              if (!list.length) return null;
              const team = otherTeam.get(p.id);
              return (
                <section key={p.id} className="rounded-[1.25rem] bg-[var(--surface)] px-2 py-1.5 shadow-xs ring-1 ring-[var(--line)]" aria-label={`${p.name}: ${dayLabel(sel)}`}>
                  <ul className="space-y-0.5">
                    {list.map((i) => {
                      const badge = stateBadge(i, sel, today);
                      return (
                        <li key={i.key} className="flex items-start gap-2.5 p-2">
                          <span className="text-lg leading-none" aria-hidden>
                            {i.kind === 'note' ? <Art name="calendar" /> : <TypeGlyph t={i.typeId ? types.get(i.typeId) : undefined} />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="mb-0.5 inline-flex items-center gap-1 text-2xs font-bold uppercase tracking-wide text-slate-600">
                              <span className="size-2.5 rounded-full" style={{ background: p.color }} aria-hidden />
                              {p.name}
                            </span>
                            <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                              <span className={`truncate font-medium ${i.kind === 'skipped' ? 'text-slate-500 line-through' : i.kind === 'note' ? 'text-slate-600' : 'text-slate-900'}`}>{i.title}</span>
                              {badge && <span className={`rounded-full px-2 py-0.5 text-2xs font-semibold ring-1 ${badge.cls}`}>{badge.text}</span>}
                            </span>
                            <span className="block text-xs text-slate-600">{monthItemDetail(i, itemTeamName(team, i, i.typeId ? types.get(i.typeId) : undefined))}</span>
                            {i.memo && <span className="block text-xs italic text-slate-500">{i.memo}</span>}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          {family && (items.get(sel) ?? []).some((i) => i.profileId && i.profileId !== profile.id) && (
            <p className="px-2 text-xs text-slate-500">Muiden perheenjäsenten kertoja ja merkintöjä muokataan heidän omassa profiilissaan.</p>
          )}
          <div className="text-center">
            <button type="button" onClick={() => actions.onOpenWeek(sel)} className="press inline-flex min-h-10 items-center gap-1 rounded-full px-3 text-sm font-semibold text-green-800 hover:bg-[var(--surface-sunk)]">
              Avaa viikko ja päivän luvut <IconChevronRight size="1rem" />
            </button>
          </div>
        </div>
      )}
    </div>
    </div>
  );
}

function monthDiff(from: MonthKey, to: MonthKey): number {
  return (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));
}

function DayCell({
  date,
  inMonth,
  today,
  selected,
  flagged,
  name,
  items,
  types,
  colorOf,
  nameOf,
  onSelect,
}: {
  date: ISODate;
  inMonth: boolean;
  today: boolean;
  selected: boolean;
  flagged: boolean;
  name?: DayName;
  items: MonthItem[];
  types: Map<UUID, ActivityType>;
  colorOf: (i: MonthItem) => string | undefined;
  nameOf: (i: MonthItem) => string | undefined;
  onSelect: () => void;
}) {
  const day = Number(date.slice(8, 10));
  const more = items.length - 3;
  const label = `${dayLabel(date)}${today ? ', tänään' : ''}${name ? `, ${name.label}` : ''}${items.length ? `, ${items.map((i) => `${nameOf(i) ? `${nameOf(i)}: ` : ''}${i.kind === 'note' ? 'merkintä ' : i.kind === 'open' ? 'suunniteltu ' : i.kind === 'skipped' ? 'ei tehty ' : ''}${i.title}${i.time ? ` ${hhmm(i.time)}` : ''}`).join(', ')}` : ''}`;
  const glyph = (i: MonthItem) => (i.kind === 'note' ? <Art name="calendar" /> : <TypeGlyph t={i.typeId ? types.get(i.typeId) : undefined} />);
  // Ruutu on oma kyselysäiliönsä (27.11.2026): vähintään 4rem (sisältö; 1.1.182 tabletille, ennen 5rem) leveänä nimi kahdella rivillä ja neljä riviä kolmen sijaan.
  return (
    <div role="gridcell" aria-selected={selected} className={`@container relative min-h-14 p-1 sm:min-h-24 sm:p-1.5 ${inMonth ? (flagged ? 'bg-[var(--surface-sunk)]' : 'bg-[var(--surface-raised)]') : 'bg-[var(--surface-sunk)]'} ${selected ? 'z-[1] outline-2 -outline-offset-2 outline-green-700' : ''}`}>
      <button type="button" onClick={onSelect} className="absolute inset-0 rounded-none hover:bg-green-50/40" aria-label={label} aria-pressed={selected} />
      <div className="pointer-events-none relative flex items-start">
        <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${today ? 'bg-green-700 text-white' : name?.pub ? `text-red-700 ${inMonth ? '' : 'opacity-60'}` : inMonth ? 'text-slate-800' : 'text-slate-500'}`}>{day}</span>
        <CellDayName name={name} dim={!inMonth} />
      </div>
      {/* Puhelin: lajikuvakkeet; valittu päivä näyttää tiedot ruudukon alla. */}
      <div className="pointer-events-none relative mt-0.5 flex flex-wrap gap-0.5 text-sm leading-none sm:hidden" aria-hidden>
        {items.slice(0, 3).map((i) => (
          <span key={i.key} className={`relative flex h-[18px] min-w-[18px] items-center justify-center rounded-md px-px ${i.kind === 'open' ? 'art-muted' : ''} ${itemClass(i)} ${i.kind === 'note' || i.kind === 'skipped' ? 'opacity-70' : ''}`}>
            {glyph(i)}
            {colorOf(i) && <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full ring-1 ring-[var(--surface-raised)]" style={{ background: colorOf(i) }} />}
          </span>
        ))}
        {more > 0 && <span className="text-2xs font-semibold text-slate-500">+{more}</span>}
      </div>
      {/* PC: rivit tekstinä. */}
      <div className="pointer-events-none relative -mx-0.5 mt-1 hidden space-y-0.5 sm:block" aria-hidden>
        {items.slice(0, 4).map((i, idx) => (
          // Kuvake, kellonaika ja nimi (24.12.2026): pitkä nimi siirtyy kokonaan omalle rivilleen kellonajan alle, joten
          // kuvake ei jää yksin eikä aika katkea pois. Kapeassa ruudussa (alle 4rem) vain kuvake ja nimi yhdellä rivillä.
          <div key={i.key} className={`${idx === 3 ? 'hidden @min-[4rem]:flex' : 'flex'} items-center gap-x-1 overflow-hidden rounded-md py-0.5 pl-1 pr-0.5 text-2xs font-medium leading-tight ${i.time ? '@min-[4rem]:flex-wrap' : ''} ${itemClass(i)}`} style={colorOf(i) ? { borderLeft: `3px solid ${colorOf(i)}` } : undefined}>
            <span className="shrink-0">{glyph(i)}</span>
            {i.time && <span className="hidden shrink-0 font-normal tabular-nums @min-[4rem]:inline">{hhmm(i.time)}</span>}
            <span className="min-w-0 truncate [overflow-wrap:anywhere] @min-[4rem]:line-clamp-2 @min-[4rem]:whitespace-normal">{hyphenate(i.title)}</span>
          </div>
        ))}
        {more > 0 && <div className="px-1 text-2xs font-semibold text-slate-500 @min-[4rem]:hidden">+{more} muuta</div>}
        {more > 1 && <div className="hidden px-1 text-2xs font-semibold text-slate-500 @min-[4rem]:block">+{more - 1} muuta</div>}
      </div>
    </div>
  );
}
