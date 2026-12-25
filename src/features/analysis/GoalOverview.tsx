// Analyysin suosituskortti (25.12.2026): pääluku renkaana, kirjattu ja arkiliikunnan arvio eri väreillä, viikon
// päivätavoitteet palloina ja selitykset "Miten lasketaan?" -painikkeesta. Tekstimuoto on Viikon Tarkemmissa luvuissa (GoalCard).

import { useLiveQuery } from 'dexie-react-hooks';
import { DEFAULT_SETTINGS } from '../../domain/recommendations';
import type { PeriodReport } from '../../domain/report';
import { repo } from '../../db/repositories';
import { Collapse, useCollapsible } from '../../ui/Collapse';
import { formatDate } from '../../ui/format';
import { Term } from '../../ui/glossary';
import { groupLabel } from '../../ui/labels';
import { ProgressRing } from '../../ui/ProgressRing';
import { STATUS_CLASS, statusShort } from '../../ui/statusText';
import { today as todayFn } from '../../ui/today';
import { GoalCard } from './GoalCard';
import { goalLine, goalModel, type GoalTile } from './goalModel';

const TONE = { logged: 'var(--viz-logged)', estimate: 'var(--viz-estimate)' } as const;

const barWidth = (value: number, target: number) => `${Math.min(100, (value / target) * 100)}%`;

function Tile({ t, vigorousMin, last }: { t: GoalTile; vigorousMin: number; last: boolean }) {
  return (
    <div className="card-sunk min-w-0 px-2.5 py-2.5">
      <dt className="text-xs leading-tight text-slate-600">
        {t.kind === 'dots' && t.term ? (
          <Term id={t.term} vigorousMin={vigorousMin} className="text-left" align={last ? 'right' : 'left'}>
            {t.label}
          </Term>
        ) : (
          t.label
        )}
      </dt>
      {t.kind === 'dots' ? (
        <dd className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="stat text-base font-semibold text-slate-900">
            {t.actual}/{t.target}
          </span>
          <span className="flex flex-wrap gap-1" aria-hidden>
            {Array.from({ length: t.target }, (_, i) => (
              <span
                key={i}
                className="size-2.5 rounded-full"
                style={i < t.actual ? { background: TONE[t.tone ?? 'logged'] } : { boxShadow: 'inset 0 0 0 1.5px var(--viz-track-line)' }}
              />
            ))}
          </span>
        </dd>
      ) : (
        <dd className="mt-1.5">
          <span className="stat text-base font-semibold text-slate-900">{Math.round(t.value)}</span>
          <span className="text-xs text-slate-600">
            {t.target ? ` / ${t.target}` : ''} {t.unit}
          </span>
          {t.target && (
            <span className="relative mt-1.5 block h-1.5 overflow-hidden rounded-full bg-[var(--viz-track-sunk)]" aria-hidden>
              <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: barWidth(t.value, t.target), background: TONE.estimate }} />
              <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: barWidth(Math.min(t.logged ?? t.value, t.value), t.target), background: TONE.logged }} />
            </span>
          )}
        </dd>
      )}
    </div>
  );
}

export function GoalOverview({ report }: { report: PeriodReport }) {
  const settings = useLiveQuery(() => repo.getSettings(), []) ?? DEFAULT_SETTINGS;
  const [open, toggle] = useCollapsible('goalHow', false);
  const m = goalModel(report, settings);
  // Ei vertailtavia päiviä: sama tyhjä tila kuin tekstikortissa.
  if (!m) return <GoalCard report={report} />;
  const { evaluation: ev, group } = report;
  const inProgress = report.period.end > todayFn();
  const line = goalLine(m.main, m.shortfall, inProgress);
  const value = String(Math.round(m.value));
  return (
    <div className="space-y-3.5">
      <div className={`flex items-center gap-4 ${ev.quality.lowData ? 'opacity-60' : ''}`}>
        <ProgressRing
          value={m.main.ratio}
          part={m.loggedRatio === undefined ? undefined : { value: m.loggedRatio, color: TONE.logged }}
          size={118}
          stroke={12}
          color={m.loggedRatio === undefined ? TONE.logged : TONE.estimate}
          track="var(--viz-track)"
          label={`${m.label}: ${value} ${m.unit}, ${Math.round(m.main.ratio * 100)} % tavoitteesta`}
        >
          <span className={`stat font-semibold text-slate-900 ${value.length > 3 ? 'text-2xl' : 'text-3xl'}`}>{value}</span>
          <span className="mt-0.5 text-2xs font-semibold text-slate-600">{m.unit}</span>
        </ProgressRing>
        <div className="min-w-0 flex-1 space-y-1.5">
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_CLASS[m.main.status]}`}>{statusShort(m.main, inProgress)}</span>
          <p className="text-sm font-semibold leading-snug text-slate-900">{m.label}</p>
          <p className="text-xs leading-snug text-slate-600">
            {line && <span className="block">{line}</span>}
            {m.target}
          </p>
        </div>
      </div>
      {m.legend.length > 0 && (
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
          {m.legend.map((l) => (
            <li key={l.tone} className="flex items-center gap-1.5">
              <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: TONE[l.tone] }} aria-hidden />
              {l.label} <strong className="font-semibold text-slate-900">{l.value}</strong>
            </li>
          ))}
        </ul>
      )}
      <dl className={`grid gap-2 ${m.tiles.every((t) => t.kind === 'dots') ? 'grid-cols-3' : 'grid-cols-[repeat(auto-fit,minmax(5.25rem,1fr))]'}`}>
        {m.tiles.map((t, i) => (
          <Tile key={t.label} t={t} vigorousMin={report.vigorousDay.min} last={i === m.tiles.length - 1} />
        ))}
      </dl>
      {ev.quality.lowData && <p className="text-sm font-medium text-slate-700">Liian vähän kirjauksia luotettavaan vertailuun</p>}
      {group.changedOn && <p className="text-xs text-amber-800">Suositusryhmä vaihtui {formatDate(group.changedOn, 'd.M.yyyy')}</p>}
      <div>
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-xs text-slate-600">
            {groupLabel(group.group, group.over64)}
            {report.period.kind === 'week' && ev.n < 7 && ` · ${ev.n}/7 päivää mukana`}
          </p>
          <button type="button" onClick={toggle} aria-expanded={open} className="press hit min-h-9 shrink-0 rounded-full bg-[var(--surface-sunk)] px-3 text-xs font-semibold text-slate-800 hover:text-slate-900">
            {open ? 'Piilota selitys' : 'Miten lasketaan?'}
          </button>
        </div>
        <Collapse open={open}>
          <ul className="space-y-1.5 pt-3 text-xs leading-relaxed text-slate-600">
            {m.how.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </Collapse>
      </div>
    </div>
  );
}
