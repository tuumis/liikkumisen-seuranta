// Etusivun kortit: päivittäinen jakauma, viikon rytmi (rasittava, lihas, luusto), tulevat
// suunnitellut kerrat ja viimeisimmät kirjaukset. Pelkkää esitystä; luvut tulevat raportista.

import { clockText, departText } from '../../domain/clock';
import { TypeGlyph } from '../../ui/TypeGlyph';
import { isEstimateConfirmation } from '../../domain/hours';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, isoWeekday } from '../../domain/dates';
import { mvpaOf } from '../../domain/intensity';
import { isClubTraining } from '../../domain/football';
import { earlyYearsDay, isVigorousDay } from '../../domain/aggregate';
import { RECOMMENDATIONS } from '../../domain/recommendations';
import type { PeriodReport } from '../../domain/report';
import type { ActivityType, ISODate, PlannedSession, Profile, Session, UUID } from '../../domain/types';
import { repo } from '../../db/repositories';
import { EmptyState, SectionLabel } from '../../ui/components';
import { dayLabel, formatDate } from '../../ui/format';
import { IconBolt, IconBone, IconCheck, IconLeaf, IconWarning } from '../../ui/icons';
import { useMounted } from '../../ui/motion';
import { Term } from '../../ui/glossary';
import { Collapse, CollapseToggle, useCollapsible } from '../../ui/Collapse';

const WD = ['Ma', 'Ti', 'Ke', 'To', 'Pe', 'La', 'Su'];

const median = (xs: number[]) => {
  const v = xs.filter((x) => x > 0).sort((a, b) => a - b);
  return v.length ? v[Math.floor(v.length / 2)] : 0;
};

/** Lajin ikoni pehmeässä ruudussa (omat kuvat; käyttäjän lisäämällä lajilla emoji tai kuva). */
export function TypeIcon({ t, muted = false, size = 'md' }: { t?: ActivityType; muted?: boolean; size?: 'sm' | 'md' }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-2xl art-ink art-tile ${muted ? 'art-muted' : ''} ${size === 'sm' ? 'size-9 text-lg' : 'size-11 text-xl'} ${
        muted ? 'bg-[var(--surface-sunk)] grayscale-[0.25]' : 'bg-[var(--surface-sage)] shadow-[inset_0_0_0_1px_rgb(var(--accent-rgb)/0.06)]'
      }`}
      aria-hidden
    >
      <TypeGlyph t={t} />
    </span>
  );
}

// ---------- päivittäinen jakauma ----------

export function DailyChart({ report, today, target: dayTarget, title }: { report: PeriodReport; today: ISODate; target: number; title: string }) {
  let target = dayTarget;
  const mounted = useMounted();
  const [hover, setHover] = useState<number | null>(null);
  // Näkymä: reipas ja rasittava (suositusvertailu) tai kaikki liikunta kestona (myös kevyt).
  const [mode, setMode] = useState<'mvpa' | 'total'>('mvpa');
  // Pienennettävä (24.11.2026): kaikki Viikko-näkymän kortit voi pienentää.
  const [open, toggle] = useCollapsible('dailyChart');
  const hours = report.hours.days;
  // Osat: kerrat, vahvistettu arkiliikunta ja arkiliikunnan arvio (vahvistettu kuuluu arkiliikuntaan, ei kertoihin).
  // Tulevat päivät: arkiliikunnan arvio (vinoviivoitus) ja Kaikki liikunta -näkymässä suunnitellut kerrat katkoviivalla.
  const days = report.allDays.map((d, i) => {
    const hd = hours[i];
    const future = d.date > today;
    if (future) {
      const est = hd && !hd.flagged && hd.estimateMin > 0 ? (mode === 'mvpa' ? d.mvpaCombined - d.mvpa : hd.estimateMin) : 0;
      const logged = mode === 'mvpa' ? d.mvpa : (hd?.actualLoggedMin ?? 0);
      // suunnitellut kerrat: Reipas + rasittava -näkymässä lajin tehoprofiilin mukainen osuus, muuten koko kesto
      const plan = !hd || hd.flagged ? 0 : mode === 'mvpa' ? hd.openPlanMvpa : Math.max(0, hd.forecastMin - hd.estimateMin);
      return { date: d.date, total: logged + est + plan, logged, arkiConf: 0, arkiEst: est, plan, future };
    }
    const total = mode === 'mvpa' ? d.mvpaCombined : (hd?.actualMin ?? 0);
    const arkiEst = mode === 'mvpa' ? d.mvpaCombined - d.mvpa : (hd ? hd.actualMin - hd.actualLoggedMin : 0);
    const arkiConf = mode === 'mvpa' ? d.confirmedMvpa : (hd?.confirmedMin ?? 0);
    return { date: d.date, total, logged: Math.max(0, total - arkiEst - arkiConf), arkiConf, arkiEst, plan: 0, future };
  });
  const anyPlan = days.some((d) => d.plan > 0);
  // Alle kouluikäinen: Kaikki liikunta -näkymässä 3 h -tavoite (kesto) ja päivän ✓, kun molemmat ehdot täyttyvät.
  const early = report.group.group === 'early_years';
  const showTarget = mode === 'mvpa' || early;
  if (mode === 'total' && early) target = RECOMMENDATIONS.early_years.totalMinPerDay.value;
  const metDay = (i: number) => early && days[i].date <= today && earlyYearsDay(report.allDays[i]).met;
  const peak = Math.max(...days.map((d) => d.total));
  // Asteikko enintään 2,5 × tavoite, jottei yksi pitkä turnauspäivä litistä muita; ylittävä palkki saa arvon yläpuolelleen.
  const max = (showTarget ? Math.max(target * 1.4, Math.min(target * 2.5, peak)) : Math.max(60, Math.min(peak, Math.max(120, median(days.map((d) => d.total)) * 3)))) || 1;
  const h = 168;
  const y = (v: number) => (Math.min(v, max) / max) * h;
  const anyArki = days.some((d) => d.arkiConf > 0);
  const anyEstimate = days.some((d) => d.arkiEst > 0);
  const active = hover ?? days.findIndex((d) => d.date === today);
  const ad = active >= 0 ? days[active] : undefined;
  const detail = !ad
    ? ''
    : ad.future
      ? [ad.arkiEst > 0 && `arkiliikuntaa arviolta ${ad.arkiEst} min`, ad.plan > 0 && `suunniteltuja kertoja ${ad.plan} min`]
          .filter(Boolean)
          .join(' · ')
          .replace(/^./, (c) => c.toUpperCase())
      : ad.arkiConf + ad.arkiEst > 0
        ? `Josta arkiliikuntaa ${ad.arkiConf + ad.arkiEst} min${ad.arkiEst ? ` (arvio ${ad.arkiEst})` : ''}`
        : '';

  return (
    <section className="card anim-rise p-4 sm:p-5 lg:p-6" style={{ ['--i' as string]: 2 }}>
      {/* Vakioasettelu: lukema ei purista nappeja eikä kaavio hypi, kun päivää vaihtaa. */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <SectionLabel>Päivittäin</SectionLabel>
          <h2 className="truncate font-display text-lg font-semibold text-slate-900">{mode === 'mvpa' ? title : 'Kaikki liikunta'}</h2>
        </div>
        <div className="min-w-[6.5rem] shrink-0 whitespace-nowrap text-right" aria-live="polite">
          <div className="stat text-2xl font-semibold text-slate-900">
            {ad ? ad.total : '–'}
            <span className="ml-1 font-sans text-xs font-semibold tracking-normal text-slate-500">min</span>
          </div>
          <div className="text-xs text-slate-500">{ad ? dayLabel(ad.date) : '\u00a0'}</div>
        </div>
        <CollapseToggle open={open} onToggle={toggle} label={mode === 'mvpa' ? title : 'Kaikki liikunta'} />
      </div>
      <Collapse open={open}>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="inline-flex shrink-0 rounded-xl bg-[var(--surface-sunk)] p-0.5 text-xs font-bold" role="radiogroup" aria-label="Kaavion sisältö">
          {(
            [
              ['mvpa', report.group.group === 'early_years' ? 'Vauhdikas' : 'Reipas + rasittava'],
              ['total', 'Kaikki liikunta'],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={mode === k}
              onClick={() => setMode(k)}
              className={`press hit min-h-8 whitespace-nowrap rounded-[10px] px-3 py-1.5 ${mode === k ? 'bg-[var(--surface-raised)] text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>
      <p className="mb-6 mt-2 h-4 truncate text-xs text-slate-500">{detail || '\u00a0'}</p>

      <div className="relative" style={{ height: h + 28 }} onMouseLeave={() => setHover(null)}>
        {/* tavoiteviiva */}
        {showTarget && (
          <div className="absolute inset-x-0 border-t-2 border-dashed border-[var(--viz-track-line)]" style={{ bottom: 28 + y(target) }} aria-hidden>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 grid grid-cols-7 gap-1.5 sm:gap-3" role="list" aria-label={mode === 'mvpa' ? 'Reipas ja rasittava liikunta päivittäin' : 'Kaikki liikunta päivittäin'}>
          {days.map((d, i) => {
            const future = d.date > today;
            const est = d.arkiConf + d.arkiEst;
            const isToday = d.date === today;
            const parts = [
              { v: d.logged, c: 'var(--viz-logged)' },
              { v: d.arkiConf, c: 'var(--viz-estimate)' },
              { v: d.arkiEst, c: 'var(--viz-estimate-soft)' },
              { v: d.plan, c: 'var(--viz-track-fill)', dashed: true },
            ].filter((p) => p.v > 0);
            return (
              <button
                key={d.date}
                type="button"
                role="listitem"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onClick={() => setHover(i)}
                className="group flex flex-col items-center justify-end gap-2 focus-visible:outline-offset-4"
                aria-label={`${dayLabel(d.date)}: ${d.total} min${est ? `, josta arkiliikuntaa ${est}` : ''}${d.plan ? `, suunniteltuja kertoja ${d.plan}` : ''}`}
                style={{ height: h + 28 }}
              >
                <div key={mode} className="relative flex w-full max-w-9 flex-col-reverse items-stretch" style={{ height: h }}>
                  {d.total === 0 ? (
                    <div className="mt-auto h-1.5 rounded-full bg-[var(--viz-track)]" />
                  ) : (
                    <div
                      className="relative mt-auto flex flex-col-reverse gap-[2px] transition-transform duration-700 [transition-timing-function:var(--ease-out)]"
                      style={{ height: y(d.total), transform: mounted ? 'scaleY(1)' : 'scaleY(0)', transformOrigin: 'bottom', transitionDelay: `${i * 50 + 100}ms` }}
                    >
                      {parts.map((p, k) => (
                        <div
                          key={k}
                          className={`${k === 0 ? 'rounded-b-[4px]' : ''} ${k === parts.length - 1 ? 'rounded-t-[6px]' : ''} ${'dashed' in p ? 'border-2 border-dashed border-[var(--viz-track-line)]' : ''} transition-opacity ${active === i ? '' : future ? 'opacity-60' : 'opacity-85'}`}
                          style={{ height: `${(p.v / d.total) * 100}%`, background: p.c }}
                        />
                      ))}
                      {/* Päivän luku jokaisen palkin yläpuolella (24.11.2026); tulevien päivien arvio himmeämpänä. */}
                      <span
                        className={`absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[var(--surface)] px-1 text-2xs leading-4 tabular-nums ${future ? 'font-semibold text-slate-500' : 'font-bold text-slate-700'}`}
                      >
                        {Math.round(d.total)}
                      </span>
                    </div>
                  )}
                </div>
                <span className={`relative flex h-5 min-w-7 items-center justify-center rounded-full px-1.5 text-xs font-bold ${isToday ? 'bg-green-700 text-white' : active === i ? 'text-slate-900' : 'text-slate-500'}`}>
                  {WD[isoWeekday(d.date) - 1]}
                  {metDay(i) && (
                    <span className="absolute -right-1.5 -top-1.5 flex size-3.5 items-center justify-center rounded-full bg-green-700 text-2xs font-black text-white ring-2 ring-[var(--surface)]" title="Päiväsuositus täyttyi: 3 h liikkumista, josta 1 h vauhdikasta">
                      <IconCheck size="0.6rem" strokeWidth={3.5} />
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-slate-600">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: 'var(--viz-logged)' }} /> Kerrat
        </span>
        {anyArki && (
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px]" style={{ background: 'var(--viz-estimate)' }} /> Arkiliikunta
          </span>
        )}
        {anyEstimate && (
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px]" style={{ background: 'var(--viz-estimate-soft)' }} /> Arkiliikunta (arvio)
          </span>
        )}
        {anyPlan && (
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] border border-dashed border-[var(--viz-track-line)] bg-[var(--viz-track-fill)]" /> Suunniteltu
          </span>
        )}
        {showTarget ? (
          <span className="flex items-center gap-1.5">
            <span className="w-4 border-t-2 border-dashed border-[var(--viz-track-line)]" />{' '}
            {early ? (mode === 'mvpa' ? 'Tavoite 1 h vauhdikasta' : 'Tavoite 3 h liikkumista (kesto)') : `Päivätavoite ${Math.round(target)} min`}
          </span>
        ) : (
          <span className="text-slate-500">Kesto minuutteina, myös kevyt liikunta</span>
        )}
        {early && days.some((_, i) => metDay(i)) && (
          <span className="flex items-center gap-1.5">
            <span className="flex size-3.5 items-center justify-center rounded-full bg-green-700 text-2xs font-black text-white"><IconCheck size="0.6rem" strokeWidth={3.5} /></span> Päiväsuositus täyttyi
          </span>
        )}
      </div>
      </Collapse>
    </section>
  );
}

// ---------- viikon rytmi ----------

export function RhythmCard({ report, today }: { report: PeriodReport; today: ISODate }) {
  const group = report.group.group;
  const [open, toggle] = useCollapsible('rhythm');
  if (group === 'early_years') return null;
  const min = report.vigorousDay.min;
  const rows = [
    ...(group === 'school_age'
      ? [{ key: 'vig', term: 'vigorous_day' as const, label: 'Rasittava päivä', sub: `≥ ${min} min`, Icon: IconBolt, on: (i: number) => isVigorousDay(report.allDays[i], min), target: 3 }]
      : []),
    { key: 'mus', term: 'muscle' as const, label: 'Lihaksia vahvistava', sub: 'kirjattu kerta', Icon: IconLeaf, on: (i: number) => report.allDays[i].muscle, target: group === 'adult' ? 2 : 3 },
    ...(group === 'school_age' ? [{ key: 'bone', term: 'bone' as const, label: 'Luustoa vahvistava', sub: 'kirjattu kerta', Icon: IconBone, on: (i: number) => report.allDays[i].bone, target: 3 }] : []),
  ];

  return (
    <section className="card anim-rise p-4 sm:p-5 lg:p-6" style={{ ['--i' as string]: 3 }}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <SectionLabel>Viikon rytmi</SectionLabel>
          <h2 className="font-display text-lg font-semibold text-slate-900">Rasittava ja vahvistava</h2>
        </div>
        <CollapseToggle open={open} onToggle={toggle} label="Rasittava ja vahvistava" />
      </div>
      <Collapse open={open}>
      <div className="mt-4 space-y-4">
        {rows.map((r, ri) => {
          const count = report.allDays.filter((_, i) => r.on(i)).length;
          return (
            <div key={r.key}>
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                  <r.Icon size="1rem" className="text-green-700 dark:text-green-400" />
                  <Term id={r.term} vigorousMin={min} align="left">
                    {r.label}
                  </Term>
                  <span className="text-xs font-medium text-slate-500">{r.sub}</span>
                </span>
                <span className={`stat text-lg font-semibold ${count >= r.target ? 'text-green-700 dark:text-green-400' : 'text-slate-900'}`}>
                  {count}
                  <span className="font-sans text-xs font-semibold tracking-normal text-slate-500">/{r.target}</span>
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {report.allDays.map((d, i) => {
                  const on = r.on(i);
                  const future = d.date > today;
                  return (
                    <div
                      key={d.date}
                      className={`anim-pop flex h-8 items-center justify-center rounded-xl text-2xs font-bold ${
                        on ? 'bg-green-700 text-white shadow-[0_4px_10px_-4px_rgb(var(--accent-rgb)/0.6)]' : future ? 'border border-dashed border-slate-300 text-slate-500' : 'bg-[var(--surface-sunk)] text-slate-500'
                      }`}
                      style={{ animationDelay: `${ri * 120 + i * 40 + 200}ms` }}
                      title={`${dayLabel(d.date)}: ${on ? 'kyllä' : 'ei'}`}
                    >
                      {WD[i]}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      </Collapse>
    </section>
  );
}

// ---------- tulevat suunnitellut kerrat ----------

export function UpcomingCard({
  profile,
  today,
  types,
  onOpen,
  teamName,
}: {
  profile: Profile;
  today: ISODate;
  types: Map<UUID, ActivityType>;
  onOpen: (p: PlannedSession) => void;
  /** Treenin joukkue tai ryhmä (19.11.2026). */
  teamName?: (x: { teamId?: UUID; templateItemId?: UUID }, planned?: boolean) => string | undefined;
}) {
  const to = addDays(today, 13);
  const plans = useLiveQuery(() => repo.plansInRange(profile.id, today, to), [profile.id, today, to]);
  const fixtures = useLiveQuery(() => repo.listFixtures(profile.id, today, to), [profile.id, today, to]);
  const fx = new Map((fixtures ?? []).filter((e) => e.fixture).map((e) => [e.plan.id, e.fixture!]));
  const [open, toggle] = useCollapsible('upcoming');
  const list = (plans ?? [])
    .filter((p) => p.status === 'open')
    .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '99').localeCompare(b.startTime ?? '99'))
    .slice(0, 5);

  return (
    <section className="card anim-rise p-4 sm:p-5" style={{ ['--i' as string]: 4 }}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <SectionLabel>Seuraavaksi</SectionLabel>
          <h2 className="font-display text-lg font-semibold text-slate-900">Tulevat kerrat</h2>
          {!open && <p className="text-sm font-semibold text-slate-600">{list.length} tulossa</p>}
        </div>
        <CollapseToggle open={open} onToggle={toggle} label="Tulevat kerrat" />
      </div>
      <Collapse open={open}>
      {plans && list.length === 0 ? (
        <EmptyState art="calendar" title="Ei suunniteltuja kertoja">
          Lisää toistuvat treenit Asetusten Viikkorytmiin, niin ne näkyvät tässä valmiina kuitattaviksi.
        </EmptyState>
      ) : (
        <ul className="mt-3 space-y-1">
          {list.map((p) => {
            const t = types.get(p.activityTypeId);
            const f = fx.get(p.id);
            const isToday = p.date === today;
            const team = isClubTraining(t) ? teamName?.(p, true) : f?.teamId ? teamName?.({ teamId: f.teamId }) : undefined;
            return (
              <li key={p.id}>
                <button type="button" onClick={() => onOpen(p)} className="press flex w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-[var(--surface-sunk)]">
                  <span className={`flex w-12 shrink-0 flex-col items-center rounded-xl py-1 ${isToday ? 'bg-green-700 text-white' : 'bg-[var(--surface-sunk)] text-slate-700'}`}>
                    <span className={`font-bold uppercase opacity-80 ${isToday ? 'text-2xs tracking-normal' : 'text-2xs tracking-wider'}`}>{isToday ? 'tänään' : formatDate(p.date, 'EEEEEE')}</span>
                    <span className="stat text-lg font-semibold">{Number(p.date.slice(8, 10))}</span>
                  </span>
                  <TypeIcon t={t} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">{f?.opponent
                        ? `vs ${f.opponent}`
                        : f?.eventName ?? (t?.footballKind === 'friendly' && f?.games?.some((g) => g.opponent) ? `vs ${f.games.map((g) => g.opponent).filter(Boolean).join(', ')}` : undefined) ?? p.label ?? t?.name ?? 'Laji'}</span>
                    {team && <span className="block truncate text-xs font-semibold text-slate-600">{team}</span>}
                    <span className="block truncate text-xs text-slate-500">
                      {f?.infoMissing && <span className="font-semibold text-amber-800"><IconWarning size="0.8rem" className="mr-0.5 inline-block align-[-2px]" />tietoja puuttuu · </span>}
                      {f || p.label ? `${t?.name ?? ''} · ` : ''}
                      {p.startTime ? `klo ${clockText(p.startTime)} · ` : ''}
                      {p.departTime ? `${departText(p.departTime)} · ` : ''}
                      {p.durationMin} min
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      </Collapse>
    </section>
  );
}

// ---------- viimeisimmät kirjaukset ----------

export function RecentCard({ profile, today, types, onOpen, teamName }: { profile: Profile; today: ISODate; types: Map<UUID, ActivityType>; onOpen: (s: Session) => void; teamName?: (x: { teamId?: UUID }) => string | undefined }) {
  const from = addDays(today, -30);
  const sessions = useLiveQuery(() => repo.sessionsInRange(profile.id, from, today), [profile.id, from, today]);
  const [open, toggle] = useCollapsible('recent');
  const list = [...(sessions ?? [])].filter((s) => s.durationMin > 0 && !isEstimateConfirmation(s) && !s.linkedTo).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).slice(0, 5);

  return (
    <section className="card anim-rise p-4 sm:p-5" style={{ ['--i' as string]: 5 }}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <SectionLabel>Viimeksi</SectionLabel>
          <h2 className="font-display text-lg font-semibold text-slate-900">Viimeisimmät kirjaukset</h2>
        </div>
        <CollapseToggle open={open} onToggle={toggle} label="Viimeisimmät kirjaukset" />
      </div>
      <Collapse open={open}>
      {sessions && list.length === 0 ? (
        <EmptyState art="sprout" title="Ei vielä kirjauksia">
          Kirjatut liikuntakerrat näkyvät tässä uusin ensin.
        </EmptyState>
      ) : (
        <ul className="mt-3 space-y-1">
          {list.map((s) => {
            const t = types.get(s.activityTypeId);
            const team = isClubTraining(t) ? teamName?.({ teamId: s.teamId }) : undefined;
            return (
              <li key={s.id}>
                <button type="button" onClick={() => onOpen(s)} className="press flex w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-[var(--surface-sunk)]">
                  <TypeIcon t={t} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">{s.label ?? t?.name ?? 'Laji'}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {dayLabel(s.date)}
                      {s.label && ` · ${t?.name ?? ''}`}
                      {team && ` · ${team}`}
                    </span>
                  </span>
                  <span className="text-right">
                    <span className="stat block text-base font-semibold text-slate-900">
                      {s.durationMin}
                      <span className="font-sans text-xs font-semibold tracking-normal text-slate-500"> min</span>
                    </span>
                    <span className="block text-xs text-slate-500">{s.intensitySource === 'manual' ? '' : 'arvio '}reipas+ {mvpaOf(s.minutes)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      </Collapse>
    </section>
  );
}
