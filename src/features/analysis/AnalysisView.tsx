// Analyysi-välilehti: viikkonäkymä (vaihe 4) sekä kuukausi, kausi ja vuosi (vaihe 7, LongTermView).

import { InsightsCard } from './InsightsCard';
import { useState } from 'react';
import { addDays, isoWeek, startOfIsoWeek, weekPeriod } from '../../domain/dates';
import { APP_INTERPRETATIONS, RECOMMENDATIONS, RECOMMENDATIONS_VERSION, VIGOROUS_DAY_BY_AGE_DEFAULT, type Rule } from '../../domain/recommendations';
import type { PeriodReport } from '../../domain/report';
import type { ISODate, Profile, SkipReason } from '../../domain/types';
import { Button, Card, EmptyState } from '../../ui/components';
import { formatDate } from '../../ui/format';
import { categoryLabel, SKIP_REASON_LABEL } from '../../ui/labels';
import { percent } from '../../ui/statusText';
import { today as todayFn, useDayRollover } from '../../ui/today';
import { weekAfterRollover } from '../../domain/dayRollover';
import { DAY_BAR_TARGET } from '../week/WeekView';
import { DailyMvpaChart, SERIES } from './DailyMvpaChart';
import { GoalOverview } from './GoalOverview';
import { HoursCard, HoursDetailCard } from '../week/HoursCard';
import { useReport } from './useReport';
import { FootballSection } from '../football/FootballSection';
import { GamesView } from '../football/GamesView';
import { useFootballEnabled } from '../football/useFootballEnabled';
import { HighlightsCard } from './HighlightsCard';
import { IconChevronLeft, IconChevronRight, IconReport, IconSettings, IconShare, IconSparkle } from '../../ui/icons';
import { dispatchCommand } from '../desktop/commands';
import { EditLayoutSheet } from '../../ui/EditLayoutSheet';
import { ANALYSIS_TOPICS, LEVEL_INTRO, fullWidthSegments, useAnalysisLayout, type AnalysisCardId } from './layout';
import { LongTermView } from './LongTermView';
import { WeekReport } from './WeekReport';
import { ToolMenu } from '../../ui/ToolMenu';
import { HowTip } from '../../ui/InfoTip';
import { EnergyActivityCard } from '../sleep/EnergyActivity';
import { openCoachShare } from '../coach/CoachShare';
import { HeatmapCard } from './HeatmapCard';
import { SleepAnalysisCard } from '../sleep/SleepAnalysisCard';
import { SleepSheet } from '../sleep/SleepSheet';
import type { LongKind } from '../../domain/longTerm';
import { Segmented } from '../../ui/controls';

type Mode = 'week' | LongKind;
const MODES: { value: Mode; label: string }[] = [
  { value: 'week', label: 'Viikko' },
  { value: 'month', label: 'Kuukausi' },
  { value: 'season', label: 'Kausi' },
  { value: 'year', label: 'Vuosi' },
];
function readMode(): Mode {
  try {
    const v = localStorage.getItem('analysisMode');
    return MODES.some((m) => m.value === v) ? (v as Mode) : 'week';
  } catch {
    return 'week';
  }
}

export function AnalysisView({ profile }: { profile?: Profile }) {
  const today = todayFn();
  const [weekStart, setWeekStart] = useState<ISODate>(() => startOfIsoWeek(today));
  useDayRollover(today, (prev) => setWeekStart(weekAfterRollover(weekStart, prev, today)));
  const period = weekPeriod(weekStart);
  const report = useReport(profile, period);
  const wk = isoWeek(weekStart);
  const isCurrent = weekStart === startOfIsoWeek(today);
  const [games, setGames] = useState(false);
  const [sleepDay, setSleepDay] = useState<ISODate | null>(null);
  const [mode, setModeState] = useState<Mode>(readMode);
  const setMode = (m: Mode) => {
    setModeState(m);
    try {
      localStorage.setItem('analysisMode', m);
    } catch {
      /* ei tallennusta */
    }
  };
  const [editing, setEditing] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const fullLayout = useAnalysisLayout();
  // Jalkapallo pois käytöstä: jalkapallo- ja kohokohtakortit (arviot, harjoitellut asiat) piiloon myös muokkauksesta.
  const footballOn = useFootballEnabled(profile);
  // Unikortti vain, kun profiilissa unen seuranta (15.12.2026).
  const sleepOn = !!profile?.sleep;
  const hide = (id: string) => (!footballOn && (id === 'football' || id === 'highlights')) || (!sleepOn && id === 'sleep');
  const layoutApi =
    footballOn && sleepOn
      ? fullLayout
      : { ...fullLayout, cards: fullLayout.cards.filter((c) => !hide(c.id)), layout: { ...fullLayout.layout, order: fullLayout.layout.order.filter((id) => !hide(id)) } };
  const topics = ANALYSIS_TOPICS.filter((t) => !t.cards.every(hide));
  const visible = fullLayout.visible.filter((id) => !hide(id));

  if (games && profile && footballOn) return <GamesView profile={profile} onBack={() => setGames(false)} />;

  // Kauden kooste avataan muuten Jalkapallo-välilehdeltä; ilman jalkapalloa painike on täällä.
  const modePicker = (
    <div className="anim-fade flex flex-wrap items-end gap-3">
      <div className="w-full max-w-md">
        <Segmented<Mode> label="Jakso" value={mode} onChange={setMode} options={MODES} />
        <p className="mt-2 text-sm text-slate-600 max-sm:hidden">{LEVEL_INTRO[mode]}</p>
      </div>
      {!footballOn && (
        <button
          type="button"
          onClick={() => dispatchCommand({ kind: 'story' })}
          className="press hit inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--surface-raised)] px-3.5 text-sm font-semibold text-slate-800 shadow-xs ring-1 ring-slate-200 hover:bg-slate-100"
        >
          <IconSparkle size="0.95rem" /> Kauden kooste
        </button>
      )}
    </div>
  );

  if (mode !== 'week' && profile)
    return (
      <div className="space-y-5">
        {modePicker}
        <LongTermView key={mode} profile={profile} kind={mode} />
        <Rationale />
      </div>
    );

  return (
    <div className="space-y-5">
      {profile && modePicker}
      {/* Jakson valinta */}
      <div className="anim-fade flex flex-wrap items-center gap-2">
        <div className="flex min-w-[12.5rem] flex-1 items-center gap-1 rounded-2xl bg-[var(--surface)] p-1 shadow-sm sm:flex-none">
          <button type="button" onClick={() => setWeekStart(addDays(weekStart, -7))} className="press hit flex size-10 items-center justify-center rounded-xl text-slate-600 hover:bg-[var(--surface-sunk)]" aria-label="Edellinen viikko">
            <IconChevronLeft />
          </button>
          <div className="min-w-0 flex-1 px-2 text-center sm:w-56 sm:flex-none">
            <div className="text-2xs font-bold uppercase tracking-[0.14em] text-slate-500">Viikko {wk.week}</div>
            <div className="truncate text-sm font-bold text-slate-900 max-[350px]:text-xs">
              {formatDate(period.start, 'd.M.')} – {formatDate(period.end, 'd.M.yyyy')}
            </div>
          </div>
          <button type="button" onClick={() => setWeekStart(addDays(weekStart, 7))} className="press hit flex size-10 items-center justify-center rounded-xl text-slate-600 hover:bg-[var(--surface-sunk)]" aria-label="Seuraava viikko">
            <IconChevronRight />
          </button>
        </div>
        {!isCurrent && (
          <Button variant="secondary" className="max-sm:order-last" onClick={() => setWeekStart(startOfIsoWeek(today))}>
            Tämä viikko
          </Button>
        )}
        <ToolMenu
          items={[
            ...(profile && period.start <= today ? [{ key: 'report', icon: <IconReport size="1.1rem" />, label: 'Viikkoraportti', hint: 'Viikko tiiviisti PDF-tiedostona', onClick: () => setReportOpen(true) }] : []),
            ...(profile && footballOn ? [{ key: 'coach', icon: <IconShare size="1rem" />, label: 'Jaa valmentajalle', hint: 'Kooste koko liikunnasta', onClick: () => openCoachShare(profile.id) }] : []),
            { key: 'edit', icon: <IconSettings size="1rem" />, label: 'Muokkaa näkymää', hint: 'Valitse, mitä kortteja näytetään', onClick: () => setEditing(true) },
          ]}
        />
      </div>
      {reportOpen && profile && <WeekReport profile={profile} weekStart={weekStart} onClose={() => setReportOpen(false)} />}

      {!profile && <Card>Lisää profiili Asetukset-välilehdellä.</Card>}

      {profile && !report && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12" aria-busy="true" aria-label="Ladataan">
          <div className="space-y-5 lg:col-span-8">
            <div className="skeleton h-56 rounded-[1.75rem]" />
            <div className="skeleton h-72 rounded-[1.75rem]" />
          </div>
          <div className="space-y-5 lg:col-span-4">
            <div className="skeleton h-80 rounded-[1.75rem]" />
          </div>
        </div>
      )}

      {profile && report && (
        <>
          {/* Käyttäjän valitsemat kortit omassa järjestyksessään; palstat täyttyvät ylhäältä alas ilman aukkoja.
              Aktiivisuuskartta katkaisee palstat ja vie koko leveyden. */}
          {fullWidthSegments(visible, 'heatmap').map((seg) =>
            seg === 'heatmap' ? (
              <div key="heatmap" className="anim-rise mb-5 lg:mb-6">
                <HeatmapCard profile={profile} />
              </div>
            ) : (
          <div key={seg[0]} className="columns-1 gap-5 lg:columns-2 lg:gap-6 @min-[68rem]:columns-3">
            {/* Jaksaminen omana korttinaan unen perässä (29.12.2026): pitkä unikortti jätti viereensä tyhjän alueen. */}
            {seg.flatMap((id): (AnalysisCardId | 'energy')[] => (id === 'sleep' ? ['sleep', 'energy'] : [id])).map((id) => {
              const card =
                id === 'goals' ? (
                  <Card title={`Suositus · ${profile.name}`} eyebrow="Täyttyikö suositus">
                    <GoalOverview report={report} />
                  </Card>
                ) : id === 'insights' ? (
                  <InsightsCard profile={profile} weekStart={weekStart} />
                ) : id === 'sleep' ? (
                  <SleepAnalysisCard profile={profile} weekStart={weekStart} onEdit={setSleepDay} />
                ) : id === 'energy' ? (
                  <EnergyActivityCard profile={profile} weekStart={weekStart} />
                ) : id === 'days' ? (
                  <DaysCard report={report} />
                ) : id === 'hours' ? (
                  <HoursCard report={report} isCurrentWeek={isCurrent} />
                ) : id === 'hoursDetail' ? (
                  <HoursDetailCard report={report} isCurrentWeek={isCurrent} />
                ) : id === 'highlights' ? (
                  <HighlightsCard profile={profile} week={period} />
                ) : id === 'football' ? (
                  <FootballSection profileId={profile.id} week={period} onOpenGames={() => setGames(true)} />
                ) : id === 'adherence' ? (
                  <AdherenceCard report={report} />
                ) : (
                  <QualityCard report={report} />
                );
              return (
                <div key={id} className="anim-rise mb-5 break-inside-avoid empty:hidden lg:mb-6">
                  {card}
                </div>
              );
            })}
          </div>
            ),
          )}
          {visible.length === 0 && (
            <Card>
              <p className="text-sm text-slate-600">Kaikki kortit on piilotettu. Valitse, mitä haluat nähdä, painikkeesta "Muokkaa näkymää".</p>
            </Card>
          )}
          <EditLayoutSheet
            open={editing}
            onClose={() => setEditing(false)}
            title="Mitä haluat nähdä viikosta?"
            intro="Valitse aiheet. Oletuksena näkyy tärkein: täyttyikö suositus ja mistä liikunta kertyi."
            api={layoutApi}
            topics={topics}
          />
          {profile.sleep && <SleepSheet profile={profile} date={sleepDay} onClose={() => setSleepDay(null)} />}
        </>
      )}

      <Rationale />
    </div>
  );
}

/** Päivät ja lajit: päiväkaavio ja sen alla, mistä liikunta kertyi (aiemmin kaksi erillistä korttia). */
function DaysCard({ report }: { report: PeriodReport }) {
  const g = report.group.group;
  return (
    <Card title="Päivät ja lajit" eyebrow="Viikon kulku">
      <h3 className="mb-1 text-sm font-semibold text-slate-800">{g === 'early_years' ? 'Vauhdikas liikkuminen päivittäin' : 'Reipas ja rasittava päivittäin'}</h3>
      <DailyMvpaChart
        days={report.allDays}
        validDates={report.validDates}
        target={DAY_BAR_TARGET[g]}
        targetLabel={g === 'adult' ? `tahti ${Math.round(DAY_BAR_TARGET.adult)} min/pv (150 min/vko)` : `suositus ${DAY_BAR_TARGET[g]} min/pv`}
      />
      <div className="mb-1 mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
        <h3 className="text-sm font-semibold text-slate-800">Mistä liikunta kertyi</h3>
        <HowTip>Luku on reipas ja rasittava liikunta minuutteina arviolta, ja suluissa on kaikki liikunta kestona. Mukana ovat vertailtavat päivät. Raidallinen palkki on arkiliikunnan arviota.</HowTip>
      </div>
      <CategoryRows report={report} />
    </Card>
  );
}

function CategoryRows({ report }: { report: PeriodReport }) {
  const rows = report.byCategory;
  const g = report.group.group;
  const max = Math.max(1, ...rows.map((r) => r.mvpa));
  return (
    <>
      {rows.length === 0 ? (
        <EmptyState art="chart" title="Ei liikkumista vertailtavilla päivillä" compact>
          Jakauma näkyy, kun viikolle on kirjattu liikuntaa.
        </EmptyState>
      ) : (
        <>
          <ul className="space-y-2">
            {rows.map((r) => {
              const logged = r.logged.moderate + r.logged.vigorous;
              const est = r.estimate.moderate + r.estimate.vigorous;
              return (
                <li key={r.category}>
                  <div className="flex justify-between text-sm text-slate-800">
                    <span>{categoryLabel(r.category, g)}</span>
                    <span className="tabular-nums">
                      {r.mvpa} <span className="text-slate-500">({r.total})</span>
                    </span>
                  </div>
                  <div className="mt-1 flex h-2.5 gap-0.5" aria-hidden>
                    {logged > 0 && <div className="h-full rounded-l-sm" style={{ width: `${(logged / max) * 100}%`, background: SERIES.logged, borderRadius: est > 0 ? '2px 0 0 2px' : '2px' }} />}
                    {est > 0 && <div className="h-full" style={{ width: `${(est / max) * 100}%`, background: SERIES.estimate, borderRadius: logged > 0 ? '0 2px 2px 0' : '2px' }} />}
                  </div>
                  {est > 0 && logged > 0 && <div className="mt-0.5 text-sm text-slate-500">josta arkiliikunnan arviota {est} min</div>}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}

function QualityCard({ report }: { report: PeriodReport }) {
  const q = report.evaluation.quality;
  const ex = report.excluded;
  const out = [
    ex.flagged > 0 && `${ex.flagged} sairas-, matka- tai loukkaantumispäivää`,
    ex.beforeTracking > 0 && `${ex.beforeTracking} ennen seurannan alkua (${formatDate(report.trackingStart, 'd.M.yyyy')})`,
    ex.future > 0 && `${ex.future} tulevaa`,
  ].filter(Boolean);
  return (
    <Card title="Datan laatu">
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
        <dt className="text-slate-600">Vertailtavia päiviä</dt>
        <dd className="text-right tabular-nums text-slate-900">{report.evaluation.n}/7</dd>
        <dt className="text-slate-600">Kattavuus (päiviä, joilla kirjaus)</dt>
        <dd className="text-right tabular-nums text-slate-900">{report.evaluation.n ? percent(q.coverage) : '–'}</dd>
        <dt className="text-slate-600">Arkiliikunnan arvion osuus reippaasta ja rasittavasta</dt>
        <dd className="text-right tabular-nums text-slate-900">{report.evaluation.n ? percent(q.estimateShare) : '–'}</dd>
      </dl>
      {out.length > 0 && <p className="mt-2 text-sm text-slate-500">Pois vertailusta: {out.join(', ')}.</p>}
      {q.lowData && <p className="mt-2 text-sm text-slate-700">Liian vähän kirjauksia luotettavaan vertailuun.</p>}
      <p className="mt-2 text-xs text-slate-500">Reippaan ja rasittavan minuutit ovat tehomallin arvioita, eivät mittauksia.</p>
    </Card>
  );
}

function AdherenceCard({ report }: { report: PeriodReport }) {
  const a = report.adherence;
  if (a.planned === 0) return null;
  const reasons = (Object.keys(SKIP_REASON_LABEL) as SkipReason[]).filter((r) => a.skippedByReason[r] > 0);
  return (
    <Card title="Suunnitelma ja toteuma" action={<HowTip label="Mitä tämä kertoo?">Kuinka moni suunnitelluista kerroista toteutui. Suunnitelmat eivät vaikuta liikuntamääriin.</HowTip>}>
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
        <dt className="text-slate-600">Suunniteltuja</dt>
        <dd className="text-right tabular-nums">{a.planned}</dd>
        <dt className="text-slate-600">Tehty</dt>
        <dd className="text-right tabular-nums">{a.done}</dd>
        <dt className="text-slate-600">Ei tehty</dt>
        <dd className="text-right tabular-nums">{a.skipped}</dd>
        <dt className="text-slate-600">Kuittaamatta</dt>
        <dd className="text-right tabular-nums">{a.unconfirmed}</dd>
        <dt className="text-slate-600">Toteutumisaste (perutut pois)</dt>
        <dd className="text-right tabular-nums">{a.adherenceRate === null ? '–' : percent(a.adherenceRate)}</dd>
        {a.pairs.length > 0 && (
          <>
            <dt className="text-slate-600">Kesto suunniteltu → toteutunut</dt>
            <dd className="text-right tabular-nums">
              {a.plannedMinTotal} → {a.actualMinTotal} min
            </dd>
          </>
        )}
      </dl>
      {(reasons.length > 0 || a.skippedByReason.unspecified > 0) && (
        <p className="mt-2 text-sm text-slate-600">
          Syyt:{' '}
          {[...reasons.map((r) => `${SKIP_REASON_LABEL[r].toLowerCase()} ${a.skippedByReason[r]}`), a.skippedByReason.unspecified > 0 && `ei syytä ${a.skippedByReason.unspecified}`]
            .filter(Boolean)
            .join(', ')}
        </p>
      )}
    </Card>
  );
}

function RuleRow({ rule }: { rule: Rule }) {
  return (
    <li className="py-2">
      <div className="text-sm text-slate-900">{rule.description}</div>
      <div className="text-xs text-slate-500">
        Lähde: {rule.source.title} (tarkistettu {rule.source.checked.split('-').reverse().join('.')})
      </div>
    </li>
  );
}

/** "Mihin luvut perustuvat" – suositukset, lähteet ja sovelluksen omat tulkinnat. */
function Rationale() {
  const [open, setOpen] = useState(false);
  const r = RECOMMENDATIONS;
  return (
    <Card
      title="Mihin luvut perustuvat"
      action={
        <Button variant="ghost" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Piilota' : 'Näytä'}
        </Button>
      }
    >
      {open && (
        <>
          <h3 className="mt-1 text-sm font-semibold text-slate-800">{r.early_years.label}</h3>
          <ul className="divide-y divide-slate-100">
            <RuleRow rule={r.early_years.totalMinPerDay} />
            <RuleRow rule={r.early_years.mvpaMinPerDay} />
          </ul>
          <h3 className="mt-3 text-sm font-semibold text-slate-800">{r.school_age.label}</h3>
          <ul className="divide-y divide-slate-100">
            <RuleRow rule={r.school_age.mvpaAvgMinPerDay} />
            <RuleRow rule={r.school_age.vigorousDaysPerWeek} />
            <RuleRow rule={r.school_age.muscleDaysPerWeek} />
            <RuleRow rule={r.school_age.boneDaysPerWeek} />
          </ul>
          <h3 className="mt-3 text-sm font-semibold text-slate-800">{r.adult.label}</h3>
          <ul className="divide-y divide-slate-100">
            <RuleRow rule={r.adult.weightedMinPerWeek} />
            <RuleRow rule={r.adult.muscleDaysPerWeek} />
          </ul>
          <h3 className="mt-3 text-sm font-semibold text-slate-800">{r.older.label}</h3>
          <ul className="divide-y divide-slate-100">
            <RuleRow rule={r.older.weightedMinPerWeek} />
            <RuleRow rule={r.older.muscleDaysPerWeek} />
          </ul>
          <p className="mt-1 text-xs text-slate-600">
            Suositus kannustaa myös kevyeen liikuskeluun mahdollisimman usein ja istumisen tauottamiseen. Luvut ovat samat kuin aikuisilla, joten laskenta on sama.
          </p>
          <h3 className="mt-3 text-sm font-semibold text-slate-800">Sovelluksen omat tulkinnat</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-700">
            <li>
              Rasittava päivä: suositus ei anna päivälle minuuttirajaa. Raja on oma tavoite iän mukaan (esim. 7 v. 15 min, 10 v. {VIGOROUS_DAY_BY_AGE_DEFAULT['10']} min, 17 v. {VIGOROUS_DAY_BY_AGE_DEFAULT['17']} min) tai kiinteä (oletus {APP_INTERPRETATIONS.VIGOROUS_DAY_MIN} min); muokattavissa asetuksissa.
            </li>
            <li>Aikuisten ja yli 65-vuotiaiden "2 kertaa viikossa" lasketaan erillisinä päivinä.</li>
            <li>Tehoprofiilit (kuinka suuri osa treenistä on reipasta) ovat sovelluksen arvioita, eivät virallisia lukuja.</li>
            <li>Arkiliikunnan arvio on mukana, kunnes päivän arkiliikunta vahvistetaan; muut kirjatut kerrat tulevat sen rinnalle. Arvio ei koskaan tuota rasittavaa eikä vahvistavaa päivää.</li>
            <li>Alle kouluikäisten jakson tila lasketaan täyttyneiden päivien osuudesta.</li>
            <li>Vertailussa ovat mukana päivät profiilin luonnista alkaen, ei tulevia eikä sairas-, matka- ja loukkaantumispäiviä.</li>
          </ul>
          <p className="mt-3 text-xs text-slate-500">
            Laadullisia ohjeita (monipuolisuus, paikallaanolon tauottaminen, uni) ei mitata. Liikunnalle ei ole näyttöön perustuvaa ylärajaa, joten sitä ei näytetä. Suositusten versio{' '}
            {RECOMMENDATIONS_VERSION}.
          </p>
        </>
      )}
    </Card>
  );
}
