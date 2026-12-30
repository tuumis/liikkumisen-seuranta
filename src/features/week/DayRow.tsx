import type { ReactNode } from 'react';
import { Art, JoinNodes, MoodIcon } from '../../ui/Art';
import { clockText, departText } from '../../domain/clock';
import type { ActivityType, CalendarNote, Category, DayFlag, DayTotals, Fixture, FootballDetails, ISODate, PlannedSession, Session, UUID } from '../../domain/types';
import { noteTimeText, repeatText } from '../../domain/calendarNotes';
import { formatClock } from '../../domain/stopwatch';
import type { DayHours } from '../../domain/hours';
import { InfoTip } from '../../ui/InfoTip';
import { foldTrainingSelves, isClubFootball, isClubTraining, LEVEL_LABEL, OUTCOME_LABEL, outcomeOf, trainingSelfText } from '../../domain/football';

/** "vs HJK · Elite · " tulevan pelin suunnitelmariville; "⚠ tietoja puuttuu" ensin (17.11.2026). */
/** Pelin lisätiedot riville (vastustaja, taso, paikka); aika ja kesto tulevat rivin alkuun (1.1.181). */
function fixtureParts(f?: Fixture, typeId?: UUID): string[] {
  const friendly = typeId === 't:football_friendly';
  if (!f) return [];
  return [
    f.infoMissing ? `tietoja puuttuu${f.missingNote ? ` (${f.missingNote})` : ''}` : undefined,
    f.opponent ? `vs ${f.opponent}` : f.eventName ?? (friendly && f.games?.some((g) => g.opponent) ? `vs ${f.games.map((g) => g.opponent).filter(Boolean).join(', ')}` : undefined),
    f.level ? LEVEL_LABEL[f.level] : undefined,
    f.location,
  ].filter((x): x is string => !!x);
}
import { mvpaOf } from '../../domain/intensity';
import { displayTeamName } from '../../domain/opponent';
import { dayLabel, formatDate } from '../../ui/format';
import { SKIP_REASON_LABEL } from '../../ui/labels';
import { useLongPress } from '../../ui/useLongPress';
import { IconButton } from '../review/ReviewSheet';
import { FLAG_LABEL } from './DaySheet';
import { TypeIcon } from './Dashboard';
import { IconCalendarClock, IconCheck, IconClose, IconPlus, IconSun } from '../../ui/icons';
import { SwipeRow } from '../../ui/SwipeRow';
import { isFresh, useConfirmFeedback } from '../../ui/fresh';
import { morphOpen } from '../../ui/morph';
import { categoryLabel, ENJOYMENT_LABEL } from '../../ui/labels';
import { isEstimateConfirmation } from '../../domain/hours';
import { earlyYearsDay } from '../../domain/aggregate';
import { DAY_TARGET, dayGoalMet } from '../../domain/dayTarget';
import type { DayName } from '../../domain/holidays';

/** Päivän suositus täyttyi: sama merkki kuin päivänauhassa, selitys napautuksella tai hiirellä (30.12.2026). */
function GoalMark({ text, skip }: { text: string; skip: () => boolean }) {
  return (
    <InfoTip
      align="left"
      skip={skip}
      tip={
        <>
          <strong className="mb-1 block text-sm">Päivän suositus täyttyi</strong>
          Päivässä on {text}. Mukana ovat kirjatut kerrat ja arkiliikunnan arvio.
        </>
      }
    >
      <span className="flex size-5 items-center justify-center rounded-full bg-green-700 text-white">
        <IconCheck size="0.75rem" strokeWidth={3.2} />
      </span>
      <span className="sr-only">Suositus täyttyi</span>
    </InfoTip>
  );
}

/** Päivän uni riville (15.12.2026). */
export interface DaySleep {
  /** Lyhyt muoto merkkiin (12 h 50). */
  text: string;
  /** Koko muoto ruudunlukijalle (12 h 50 min). */
  label: string;
  below: boolean;
  onOpen: () => void;
}

export function DayRow({
  index = 0,
  date,
  isToday,
  isFuture,
  totals,
  hours,
  sessions,
  plans,
  plannedById,
  fixtures,
  footballDetails,
  teamName,
  onFootball,
  types,
  flag,
  dayName,
  sleep,
  barTarget,
  earlyYears,
  schoolAge,
  onOpenMenu,
  onAdd,
  onPlan,
  onEdit,
  onPlanOpen,
  onPlanSkip,
  onPlanConfirm,
  onEstimate,
  onEstimateConfirm,
  notes = [],
  onNoteOpen,
}: {
  /** Järjestys porrastettua sisääntuloa varten. */
  index?: number;
  date: ISODate;
  isToday: boolean;
  isFuture: boolean;
  /** Päiväkooste (kirjattu + perusarvio); puuttuu latauksen ajan. */
  totals?: DayTotals;
  /** Päivän kokonaisliikunta kestona (kirjatut kerrat + perusarvio). */
  hours?: DayHours;
  /** Pyhäpäivä tai lomajakso (24.12.2026): nimi merkkinä. */
  dayName?: DayName;
  sessions: Session[];
  /** Päivän avoimet ja ohitetut suunnitelmat (kuitatut näkyvät kertoina). */
  plans: PlannedSession[];
  plannedById: Map<UUID, PlannedSession>;
  /** Tulevien pelien ja turnausten tiedot suunnitelmille (pelikalenteri). */
  fixtures?: Map<UUID, Fixture>;
  /** Jalkapallokertojen lisätiedot (puuttuva → "Lisää tiedot"). */
  footballDetails?: Map<UUID, FootballDetails>;
  /** Treenin joukkueen tai ryhmän nimi; `planned` = suunnitelma (ainoa joukkue oletuksena). */
  teamName?: (x: { teamId?: UUID; templateItemId?: UUID }, planned?: boolean) => string | undefined;
  onFootball: (s: Session) => void;
  types: Map<UUID, ActivityType>;
  flag?: DayFlag;
  /** Päivän uni (15.12.2026), kun profiilissa unen seuranta; napautus avaa unipaneelin. */
  sleep?: DaySleep;
  barTarget: number;
  /** Alle kouluikäinen: päivän ✓, kun 3 h liikkumista (kesto) ja 1 h vauhdikasta täyttyvät. */
  earlyYears?: boolean;
  /** Kouluikäinen: ✓ Suositus, kun päivän reipas + rasittava ≥ 60 min (17.11.2026). */
  schoolAge?: boolean;
  onOpenMenu: () => void;
  /** Uusi kerta tälle päivälle; tulevalle päivälle "+" lisää suunnitellun kerran (`onPlan`). */
  onAdd?: () => void;
  onPlan?: () => void;
  onEdit: (s: Session) => void;
  onPlanOpen: (p: PlannedSession) => void;
  /** Punainen X ja pyyhkäisy vasemmalle: pelkät "Ei tehty" -syyt (27.11.2026). */
  onPlanSkip?: (p: PlannedSession) => void;
  onPlanConfirm: (p: PlannedSession) => void;
  /** Avaa päivän arkiliikunnan tarkistuksen (vahvista / muuta / ei tänään). */
  onEstimate?: () => void;
  /** ✓ arkiriville (25.12.2026): vahvistaa päivän avoimet arviot sellaisinaan. */
  onEstimateConfirm?: (categories: Category[]) => void;
  /** Päivän kalenterimerkinnät (muut kuin liikunta, 27.11.2026); eivät vaikuta lukuihin. */
  notes?: CalendarNote[];
  onNoteOpen?: (n: CalendarNote) => void;
}) {
  const press = useLongPress(onOpenMenu);
  // Aikuisella kategoriat aikuisen nimin (työ- ja asiointimatkat).
  const catGroup = !earlyYears && !schoolAge ? 'adult' : undefined;
  const estimated = sessions.some((s) => s.intensitySource === 'profile');
  const logged = totals?.mvpa ?? 0;
  const est = totals ? totals.mvpaCombined - totals.mvpa : 0;
  const loggedPct = Math.min(100, (logged / barTarget) * 100);
  const estPct = Math.min(100 - loggedPct, (est / barTarget) * 100);

  const dayNo = Number(date.slice(8, 10));
  // Arkiliikunta näkyy jokaisella päivällä omana rivinään: arvio (ei sairas-/matkapäivinä) ja päiväkohtaisesti
  // vahvistetut. Tarkistus tehdään kyseisenä päivänä tai jälkikäteen; vahvistettu jää riville näkyviin.
  const confirmed = sessions.filter(isEstimateConfirmation);
  // Treenin verryttely näkyy treenin rivillä, ei omana kertanaan (17.11.2026).
  const { rows: listed, selfOf } = foldTrainingSelves(sessions.filter((s) => !isEstimateConfirmation(s)));
  const pendingMin = hours && !flag ? hours.pendingEstimateMin : 0;
  const estimateRow =
    pendingMin > 0 || confirmed.length > 0
      ? {
          pendingMin,
          pendingCats: pendingMin > 0 ? hours!.pendingEstimateCategories : [],
          confirmed: confirmed.map((s) => ({ id: s.id, name: categoryLabel(types.get(s.activityTypeId)?.category ?? 'other', catGroup), min: s.durationMin })),
        }
      : null;
  // Kuittauksen palaute: suunnitelma painuu pois ennen kuin kerta ilmestyy tilalle (välähdys + valintamerkki).
  const { leaving, confirm: confirmWithFeedback } = useConfirmFeedback(onPlanConfirm);
  const weekday = dayLabel(date).split(' ')[0];
  // Itsenäinen muoto ("sunnuntai"), ei taivutettu "sunnuntaina" (17.11.2026).
  const full = formatDate(date, 'cccc');
  const weekdayName = full.charAt(0).toUpperCase() + full.slice(1);

  return (
    <li
      className={`anim-rise relative flex flex-col rounded-[1.5rem] focus-within:z-10 hover:z-10 ${
        isToday
          ? 'bg-[linear-gradient(160deg,var(--surface-sage),var(--surface))] shadow-md ring-2 ring-green-700/70'
          : flag
            ? 'bg-[var(--surface-sunk)]'
            : 'card'
      }`}
      style={{ ['--i' as string]: index + 3 }}
    >
      {/* Otsikkorivi on joka kortissa samanlainen (19.11.2026): päivä, nimi ja merkit, oikealla + ja ⋯.
          Päivän luvut ovat kortin alalaidan tietorivillä. */}
      <div {...press.handlers} className="no-callout grid select-none grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 px-4 pb-1.5 pt-3 sm:gap-x-3">
        <div className={`flex size-11 shrink-0 flex-col items-center justify-center rounded-2xl leading-none ${isToday ? 'bg-green-700 text-white shadow-[0_6px_14px_-6px_rgb(var(--accent-rgb)/0.7)]' : isFuture ? 'bg-[var(--surface-sunk)] text-slate-500' : 'bg-[var(--surface-sunk)] text-slate-800'}`}>
          <span className="text-2xs font-bold uppercase tracking-wider opacity-80">{weekday}</span>
          <span className="stat text-lg font-semibold">{dayNo}</span>
        </div>
        {/* Päivän nimi näkyy aina kokonaan (17.11.2026); merkki nimen vieressä, kapealla näytöllä tarvittaessa alla. */}
        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 sm:gap-x-2">
          <div className={`whitespace-nowrap text-sm font-bold ${isToday ? 'text-green-800' : isFuture ? 'text-slate-500' : 'text-slate-900'}`}>
            {isToday ? 'Tänään' : weekdayName}
            {isToday && <span className="sr-only"> ({dayLabel(date)})</span>}
          </div>
          {flag && <span className="whitespace-nowrap inline-block rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">{FLAG_LABEL[flag.reason]}</span>}
          {earlyYears && totals && !isFuture && !flag && earlyYearsDay(totals).met && <GoalMark text="vähintään 3 h liikkumista, josta 1 h vauhdikasta" skip={press.consumed} />}
          {schoolAge && totals && !isFuture && !flag && dayGoalMet('school_age', totals) && (
            <GoalMark text={`vähintään ${DAY_TARGET.school_age} min reipasta ja rasittavaa liikuntaa`} skip={press.consumed} />
          )}
          {dayName && (!flag || dayName.pub) && (
            <span className="inline-block max-w-full truncate rounded-full bg-[var(--surface-sunk)] px-2 py-0.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200" title={`${dayName.label}: arkiliikunta viikonlopun arvoilla`}>
              {dayName.label}
            </span>
          )}
          {/* Uni viimeisenä: kapealla näytöllä se rivittyy alle, ja suosituksen merkki pysyy päivän nimen vieressä. */}
          {sleep && (
            <button
              type="button"
              // Pitkä painallus merkin päällä avaa päivän valikon; silloin unipaneeli ei aukea perään.
              onClick={() => {
                if (!press.consumed()) sleep.onOpen();
              }}
              className={`press whitespace-nowrap inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-xs font-semibold ring-1 ${sleep.below ? 'bg-amber-50 text-amber-800 ring-amber-200' : 'bg-[var(--surface-sunk)] text-slate-700 ring-slate-200'}`}
              aria-label={`Yöuni ${sleep.label}${sleep.below ? ', alle suosituksen' : ''}. Muokkaa unta`}
              title={`Yöuni ${sleep.label}${sleep.below ? ', alle suosituksen' : ''}`}
            >
              <Art name="moon" /> {sleep.text}
            </button>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {(isFuture ? onPlan : onAdd) && (
            <button
              type="button"
              onClick={isFuture ? onPlan : onAdd}
              className="press hit flex size-7 shrink-0 items-center justify-center rounded-full border border-dashed border-slate-300 text-slate-500 hover:border-slate-400 hover:bg-[var(--surface-sunk)] hover:text-slate-900"
              aria-label={isFuture ? `Suunnittele kerta: ${dayLabel(date)}` : `Lisää kerta: ${dayLabel(date)}`}
              title={isFuture ? 'Suunnittele kerta tälle päivälle (kuitataan päivänä)' : 'Lisää kerta tälle päivälle'}
            >
              <IconPlus size="0.8rem" />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenMenu}
            className="press hit ml-1.5 flex size-9 shrink-0 items-center justify-center rounded-full text-lg leading-none text-slate-500 hover:bg-[var(--surface-sunk)] lg:ml-0"
            aria-label={`Päivän ${dayLabel(date)} toiminnot`}
          >
            ⋯
          </button>
        </div>
      </div>

      {listed.length + plans.length + notes.length + (estimateRow ? 1 : 0) > 0 ? (
        <ul className="space-y-1 px-2 pb-2.5">
          {listed.map((s) => {
            const t = types.get(s.activityTypeId);
            const tags = s.coaching ? '' : [s.muscle && 'lihas', s.bone && 'luusto'].filter(Boolean).join(' · ');
            const plan = s.plannedSessionId ? plannedById.get(s.plannedSessionId) : undefined;
            const isFootball = t?.sport === 'football';
            const fd = isFootball ? footballDetails?.get(s.id) : undefined;
            const fbParts = fd ? footballSummary(t?.footballKind, fd) : [];
            // Joukkue: treenille kerran joukkue, peleille ja turnauksille lisätietojen joukkue (19.11.2026).
            const team = s.linkedTo
              ? undefined
              : isClubTraining(t)
                ? teamName?.({ teamId: s.teamId })
                : isClubFootball(t)
                  ? (fd?.teamId ? teamName?.({ teamId: fd.teamId }) : undefined) ?? (fd?.team ? displayTeamName(fd.team) : undefined)
                  : undefined;
            return (
              <li key={s.id} className={`flex items-center gap-1 rounded-2xl ${isFresh(s.id) ? 'row-fresh' : ''}`}>
                <button type="button" onClick={(e) => morphOpen(e.currentTarget.closest('li'), () => onEdit(s))} className="press flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 py-2 text-left hover:bg-[color-mix(in_oklab,var(--surface-sunk)_70%,transparent)]">
                  <span className="relative shrink-0">
                    <TypeIcon t={t} size="sm" />
                    {isFresh(s.id) && (
                      <span className="fresh-check absolute -bottom-1 -right-1 flex size-4 items-center justify-center rounded-full bg-green-700 text-white ring-2 ring-[var(--surface)]" aria-hidden>
                        <svg viewBox="0 0 16 16" className="size-2.5" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
                          <path d="M3.5 8.5 6.5 11.5 12.5 4.5" pathLength={1} />
                        </svg>
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">
                      {s.label ? (
                        <>
                          {s.label} <span className="font-medium text-slate-500">· {t?.name ?? 'Laji'}</span>
                        </>
                      ) : (
                        (t?.name ?? 'Tuntematon laji')
                      )}
                    </span>
                    {team && <span className="block truncate text-xs font-semibold text-slate-700">{team}</span>}
                    <span className="block truncate text-xs text-slate-500">
                      {s.durationMin === 0 ? (
                        'Ei tänä päivänä (merkitty) – arkiliikuntaa ei lasketa'
                      ) : (
                        <>
                          {s.durationMin} min
                      {s.timedSec !== undefined && ` (kellotettu ${formatClock(s.timedSec)})`}
                      {plan && plan.durationMin !== s.durationMin && ` (suunn. ${plan.durationMin})`}
                      {s.playedMin !== undefined && ` · pelattu ${s.playedMin}`}
                      {s.parts?.length ? ` · ${s.parts.map((x) => `${(types.get(x.activityTypeId)?.name ?? 'muu').toLowerCase()} ${x.durationMin}`).join(', ')}` : ''} ·{' '}
                      {s.coaching ? 'valmennus, ei omaa liikuntaa' : `${s.intensitySource === 'manual' ? 'reipas+rasittava' : 'arvio: reipas+rasittava'} ${mvpaOf(s.minutes)} min`}
                      {tags && ` · ${tags}`}
                      {s.note && ` · ${s.note}`}
                      {selfOf(s.id) && (
                        <>
                          {' · '}
                          <Art name="boot" /> {trainingSelfText(selfOf(s.id)!)}
                        </>
                      )}
                    
                        </>
                      )}
                    </span>
                    {fbParts.length > 0 && (
                      <span className="block truncate text-xs font-medium text-slate-700">
                        <JoinNodes parts={fbParts} />
                      </span>
                    )}
                  </span>
                </button>
                {isFootball && footballDetails && !fd && (
                  <button
                    type="button"
                    onClick={() => onFootball(s)}
                    className="press inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-amber-100 px-3 text-xs font-bold text-amber-900 hover:bg-amber-200 dark:hover:bg-amber-900"
                  >
                    <IconPlus size="0.85rem" /> Lisätiedot
                  </button>
                )}
              </li>
            );
          })}
          {estimateRow && (
            <li className="flex items-center gap-2 rounded-2xl border border-dashed border-amber-300 max-[22rem]:gap-1 bg-amber-50/60 pr-1 dark:border-amber-800 dark:bg-amber-950/45">
              {(() => {
                const pending = estimateRow.pendingMin > 0;
                // Minuutit ensin (1.1.218): pitkä luettelo katkaisi ne pois näkyvistä puhelimella.
                const parts = [
                  ...estimateRow.confirmed.map((c) => `${c.min > 0 ? `${c.min} min` : 'ei tänä päivänä'} ${c.name.toLowerCase()} (vahvistettu)`),
                  ...(pending
                    ? [`${estimateRow.pendingMin} min${estimateRow.confirmed.length ? ' (arvio)' : ''}: ${estimateRow.pendingCats.map((c) => categoryLabel(c, catGroup).toLowerCase()).join(', ')}`]
                    : []),
                ];
                const body = (
                  <>
                    <span
                      className={`flex size-9 shrink-0 items-center justify-center rounded-2xl ${pending ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'} ${isFuture ? 'opacity-70' : ''}`}
                      aria-hidden
                    >
                      <IconSun size="1.15rem" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`line-clamp-2 text-sm font-semibold ${isFuture ? 'text-slate-600' : 'text-slate-800'}`}>
                        Arkiliikunta{' '}
                        {pending ? <span className="font-medium text-amber-800">(arvio)</span> : <span className="font-medium text-green-800">· vahvistettu</span>}
                      </span>
                      <span className="line-clamp-2 text-xs text-slate-500">
                        {parts.join(' · ')}
                        {isFuture && ' · tarkistetaan päivänä'}
                      </span>
                    </span>
                  </>
                );
                return isFuture ? (
                  <div className="flex min-w-0 flex-1 items-center gap-3 px-2 py-2">{body}</div>
                ) : (
                  <button type="button" onClick={onEstimate} className="press flex min-w-0 flex-1 items-center gap-3 rounded-2xl max-[22rem]:gap-2 px-2 py-2 text-left">
                    {body}
                  </button>
                );
              })()}
              {/* Ei pyyhkäisyä: rivi on joka päivän kortissa, ja kortin pyyhkäisy vaihtaa päivää. */}
              {!isFuture && estimateRow.pendingMin > 0 && onEstimateConfirm && (
                <IconButton label={`Vahvista arkiliikunta ${estimateRow.pendingMin} min arvion mukaan`} tone="green" onClick={() => onEstimateConfirm(estimateRow.pendingCats)}>
                  <IconCheck />
                </IconButton>
              )}
              {!isFuture && (
                <button
                  type="button"
                  onClick={onEstimate}
                  className={`press min-h-9 shrink-0 rounded-full px-3 text-xs font-bold ${estimateRow.pendingMin > 0 ? 'bg-amber-100 text-amber-900 hover:bg-amber-200 dark:hover:bg-amber-900' : 'bg-[var(--surface-sunk)] text-slate-700 hover:bg-slate-200'}`}
                >
                  {estimateRow.pendingMin > 0 ? 'Tarkista' : 'Muuta'}
                </button>
              )}
            </li>
          )}
          {plans.map((p) => {
            const t = types.get(p.activityTypeId);
            const skipped = p.status === 'skipped';
            // Pyyhkäisy (kosketus): oikealle = tehty, vasemmalle = ei tehty. Ei tulevilla eikä ohitetuilla.
            const swipe = !skipped && !isFuture;
            const fixture = fixtures?.get(p.id);
            const team = isClubTraining(t) ? teamName?.(p, p.status === 'open') : isClubFootball(t) && fixture?.teamId ? teamName?.({ teamId: fixture.teamId }) : undefined;
            return (
              <SwipeRow
                key={p.id}
                right={swipe ? { label: 'Tehty', icon: <IconCheck />, tone: 'green', run: () => confirmWithFeedback(p) } : undefined}
                left={swipe ? { label: 'Ei tehty', icon: <IconClose />, tone: 'red', run: () => (onPlanSkip ?? onPlanOpen)(p) } : undefined}
                className={`rounded-2xl border border-dashed border-slate-300 bg-[color-mix(in_oklab,var(--surface)_60%,transparent)] ${leaving.has(p.id) ? 'plan-leaving' : ''}`}
                innerClassName="flex items-center gap-2 pr-1"
              >
                <button type="button" onClick={(e) => morphOpen(e.currentTarget.closest('li'), () => onPlanOpen(p))} className="press flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 py-2 text-left">
                  <TypeIcon t={t} size="sm" muted />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm font-semibold text-slate-600 ${skipped ? 'line-through' : ''}`}>
                      {p.label ? `${p.label} · ${t?.name ?? 'Laji'}` : (t?.name ?? 'Laji')}
                    </span>
                    {team && <span className="block truncate text-xs font-semibold text-slate-600">{team}</span>}
                    <span className="block truncate text-xs text-slate-500">
                      {skipped
                        ? `Ei tehty${p.skipReason ? ` · ${SKIP_REASON_LABEL[p.skipReason].toLowerCase()}` : ''}${p.skipNote ? ` · “${p.skipNote}”` : ''}`
                        : // Aika ja kesto ensin: pitkä vastustaja tai paikka katkaisi ne aiemmin pois näkyvistä (1.1.181).
                          [`Suunniteltu${p.startTime ? ` klo ${clockText(p.startTime)}` : ''}`, ...(p.departTime ? [departText(p.departTime)] : []), `${p.durationMin} min`, ...fixtureParts(fixtures?.get(p.id), p.activityTypeId), ...(p.coaching ? ['valmennus'] : [])].join(' · ')}
                    </span>
                  </span>
                </button>
                {!skipped && (
                  <div className="flex shrink-0 gap-1">
                    <IconButton label="Tehty kuten suunniteltu" tone="green" disabled={isFuture} onClick={() => confirmWithFeedback(p)}>
                      <IconCheck />
                    </IconButton>
                    <IconButton label="Ei tehty" tone="red" onClick={() => (onPlanSkip ?? onPlanOpen)(p)}>
                      <IconClose />
                    </IconButton>
                  </div>
                )}
              </SwipeRow>
            );
          })}
          {notes.map((n) => (
            <li key={n.id} className="rounded-2xl">
              <button
                type="button"
                onClick={() => onNoteOpen?.(n)}
                className="press flex w-full min-w-0 items-center gap-3 rounded-2xl px-2 py-1.5 text-left hover:bg-[color-mix(in_oklab,var(--surface-sunk)_70%,transparent)]"
                aria-label={`Kalenterimerkintä: ${n.title}${n.startTime ? `, ${noteTimeText(n)}` : ''}${n.departTime ? `, ${departText(n.departTime)}` : ''}`}
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-2xl text-slate-500" aria-hidden>
                  <IconCalendarClock size="1.1rem" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-slate-700">{n.title}</span>
                  <span className="block truncate text-xs text-slate-500">{[noteTimeText(n), departText(n.departTime), n.location, repeatText(n), n.profileId ? undefined : 'Koko perhe'].filter(Boolean).join(' · ') || 'Muu merkintä'}</span>
                  {n.memo && <span className="block truncate text-xs italic text-slate-500">{n.memo}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="px-4 pb-3 pl-[4.5rem] text-xs text-slate-500">{isFuture ? 'Ei suunnitelmia' : 'Ei kirjauksia'}</div>
      )}
        {totals && !isFuture && (logged > 0 || est > 0 || (hours?.actualMin ?? 0) > 0) && (
          <div className="mx-4 mb-3 mt-auto flex items-center gap-3 rounded-xl bg-[var(--surface-sunk)] px-3 py-1.5 ring-1 ring-inset ring-[var(--line)]">
            {/* Aina yksi rivi: kokonaismäärä (kaikki liikunta kestona) vasemmalla, reipas ja rasittava mittareineen oikealla.
                Puhelimella pelkkä "135 min" (arvion osuus vihjeessä), ja mittari kapenee tarvittaessa, joten rivi mahtuu
                aina palkin sisään (korjaus 19.11.2026). */}
            {hours && hours.actualMin > 0 && (
              <InfoTip
                className="shrink-0 whitespace-nowrap text-sm font-bold text-slate-900"
                tip={
                  <>
                    <strong className="block text-sm">Liikuntaa yhteensä {hours.actualMin} min</strong>
                    Kaikki liikunta kestona: kevyt, reipas ja rasittava. {hours.actualLoggedMin} min kirjatuista kerroista
                    {hours.actualMin > hours.actualLoggedMin && `, ${hours.actualMin - hours.actualLoggedMin} min arkiliikunnan perusarviosta`}.
                    {earlyYears && totals && (
                      <span className="mt-1 block">
                        Alle kouluikäisen päiväsuositus: 3 h liikkumista ({Math.round(earlyYearsDay(totals).moving)}/180 min) ja siitä 1 h vauhdikasta ({Math.round(earlyYearsDay(totals).mvpa)}/60 min).
                      </span>
                    )}
                  </>
                }
              >
                <span className="stat text-base">{hours.actualMin}</span>
                <span className="text-xs font-semibold text-slate-500">
                  min
                  <span className="hidden sm:inline">{hours.actualMin > hours.actualLoggedMin ? `, josta arvio ${hours.actualMin - hours.actualLoggedMin}` : ' yhteensä'}</span>
                </span>
              </InfoTip>
            )}
            <div className="ml-auto flex min-w-0 items-center gap-2">
            <div className="flex h-1.5 w-14 min-w-6 shrink sm:w-20 gap-[2px] overflow-hidden rounded-full bg-[var(--viz-track-sunk)]" aria-hidden>
              <div className="anim-grow-x h-full rounded-full" style={{ width: `${loggedPct}%`, background: 'var(--viz-logged)', transition: 'width 0.7s var(--ease-out)' }} />
              {estPct > 0 && <div className="anim-grow-x h-full rounded-full" style={{ width: `${estPct}%`, background: 'var(--viz-estimate)', transition: 'width 0.7s var(--ease-out)' }} />}
            </div>
            <InfoTip
              className="shrink-0 whitespace-nowrap text-xs font-semibold text-slate-700"
              tip={
                <>
                  <strong className="block text-sm">Reipas ja rasittava liikunta</strong>
                  {logged} min kirjatuista kerroista{estimated ? ' (arvio lajin tyypillisestä tehosta)' : ''}.
                  {est > 0 && (
                    <>
                      {' '}
                      <strong>+{est} min</strong> on arkiliikunnan perusarviota (esim. välitunnit, koulumatkat), joka lasketaan mukaan, kunnes vahvistat sen tai merkitset, ettei sitä tänä päivänä ollut.
                    </>
                  )}
                </>
              }
            >
              <span className="tabular-nums">{logged}</span>
              {est > 0 && <span className="text-slate-500">+{est}</span>}
              <span className="font-medium text-slate-500">reipas+</span>
              {(estimated || est > 0) && <span className="rounded-full bg-amber-100 px-1.5 text-2xs font-bold text-amber-900">arvio</span>}
            </InfoTip>
            </div>
          </div>
        )}
    </li>
  );
}

/** Lyhyt jalkapallorivi: tulos, turnaus, viihtyminen ja tagit. */
function footballSummary(kind: string | undefined, d: FootballDetails): ReactNode[] {
  const parts: ReactNode[] = [];
  if (kind === 'game' && d.goalsFor !== undefined && d.goalsAgainst !== undefined) {
    const o = outcomeOf(d.goalsFor, d.goalsAgainst)!;
    parts.push(`${d.goalsFor}–${d.goalsAgainst} ${OUTCOME_LABEL[o]}${d.opponent ? ` vs ${d.opponent}` : ''}`);
  } else if (kind === 'game' && d.opponent) parts.push(`vs ${d.opponent}`);
  if (kind === 'tournament') parts.push(`${d.eventName ?? 'Turnaus'} · ${d.games?.length ?? d.gamesCount ?? '?'} peliä`);
  if (kind === 'friendly' && d.games?.length)
    parts.push(
      d.games
        .map((g) => [g.opponent ? `vs ${g.opponent}` : undefined, g.goalsFor !== undefined && g.goalsAgainst !== undefined ? `${g.goalsFor}–${g.goalsAgainst}` : undefined].filter(Boolean).join(' '))
        .filter(Boolean)
        .join(' · '),
    );
  if (d.attendance === 'partial') parts.push('osittain');
  if (d.enjoyment) parts.push(<MoodIcon level={d.enjoyment} label={ENJOYMENT_LABEL[d.enjoyment]} />);
  if (d.parentRating) parts.push('★'.repeat(d.parentRating));
  if (d.focusTags.length) parts.push(`${d.focusTags.length} tagia`);
  if (d.ratingNote) parts.push(`”${d.ratingNote.split(/\r?\n/)[0].slice(0, 60)}”`);
  return parts;
}
