// Analyysin unikortti (15.12.2026, unen seurannan vaihe 2): valitun viikon yöt suositusta vasten, jaksaminen ja
// neljän edellisen viikon keskiarvot; lisäksi jaksaminen ja liikunta samalla aika-akselilla (1.1.218). Näkyy vain, kun profiilissa unen seuranta.

import { EnergyActivityChart } from './EnergyActivity';
import { EnergyIcon } from './EnergyIcon';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, datesBetween, isoWeek } from '../../domain/dates';
import {
  clockFi,
  durationText,
  energyActivity,
  ENERGY_LABEL,
  recText,
  sleepMinutes,
  sleepRecommendation,
  sleepStatus,
  sleepSummary,
  tracksNaps,
} from '../../domain/sleep';
import { isEstimateConfirmation } from '../../domain/hours';
import type { ISODate, Profile } from '../../domain/types';
import { repo } from '../../db/repositories';
import { Card } from '../../ui/components';
import { formatDate } from '../../ui/format';
import { today as todayFn } from '../../ui/today';

const round5 = (m: number) => Math.round(m / 5) * 5;

export function SleepAnalysisCard({ profile, weekStart, onEdit }: { profile: Profile; weekStart: ISODate; onEdit: (d: ISODate) => void }) {
  const today = todayFn();
  const end = addDays(weekStart, 6);
  const from = addDays(weekStart, -28);
  const logs = useLiveQuery(() => repo.sleepInRange(profile.id, from, end), [profile.id, from, end]);
  const sessions = useLiveQuery(() => repo.sessionsInRange(profile.id, addDays(end, -27), end), [profile.id, end]);
  if (!profile.sleep) return null;
  const rec = sleepRecommendation(profile, end);
  const naps = tracksNaps(profile, end);
  if (!logs) return <div className="skeleton h-56 rounded-[1.75rem]" aria-busy="true" aria-label="Ladataan" />;
  const s = sleepSummary(logs, weekStart, end, rec, naps);
  const days = datesBetween(weekStart, end).filter((d) => d <= today);
  const prevWeeks = [1, 2, 3, 4].map((k) => {
    const start = addDays(weekStart, -7 * k);
    return { start, s: sleepSummary(logs, start, addDays(start, 6), rec, naps) };
  });
  // Jaksaminen ja liikunta (1.1.218): omat kirjatut kerrat, ei arkiliikunnan vahvistuksia eikä valmennusta.
  const minutesOn = new Map<ISODate, number>();
  for (const x of sessions ?? []) if (!x.coaching && !isEstimateConfirmation(x)) minutesOn.set(x.date, (minutesOn.get(x.date) ?? 0) + x.durationMin);
  const energy = energyActivity(logs, (d) => minutesOn.get(d) ?? 0, addDays(end, -27), end, today);
  const rated = s.energy[1] + s.energy[2] + s.energy[3];

  return (
    <Card title={`Uni · ${profile.name}`} eyebrow="Viikon yöt">
      {s.nights === 0 ? (
        <p className="text-sm text-slate-600">Tältä viikolta ei ole kirjattuja öitä. Yön voi kirjata aamulla Viikko-näkymän kortista tai päivän valikosta (pitkä painallus päivään).</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
            <div>
              <div className="stat text-3xl font-semibold text-slate-900">{durationText(round5(s.avgMin!))}</div>
              <div className="text-xs text-slate-500">keskimäärin vuorokaudessa · {s.nights}/7 yötä</div>
            </div>
            {rec && (
              <div className="text-sm text-slate-700">
                <span className={s.below.length ? 'font-semibold text-amber-700' : 'font-semibold text-slate-900'}>{s.below.length}</span> alle suosituksen
                <span className="block text-xs text-slate-500">
                  Suositus {rec.label}: {recText(rec)}
                  {rec.withNaps ? ' päiväunet mukaan lukien' : ''}
                </span>
              </div>
            )}
          </div>

          <ul className="divide-y divide-slate-100 text-sm" aria-label="Viikon yöt">
            {days.map((d) => {
              const l = logs.find((x) => x.date === d);
              const min = sleepMinutes(l, naps);
              const st = min !== null && rec ? sleepStatus(min, rec) : null;
              return (
                <li key={d}>
                  <button type="button" onClick={() => onEdit(d)} className="press flex min-h-10 w-full items-center gap-3 py-1.5 text-left hover:bg-[var(--surface-sunk)]">
                    <span className="w-[4.5rem] shrink-0 whitespace-nowrap tabular-nums text-slate-600">{formatDate(d, 'EEEEEE d.M.')}</span>
                    {min !== null ? (
                      <>
                        <span className={`min-w-0 flex-1 ${st === 'below' ? 'text-amber-700' : 'text-slate-900'}`}>
                          <strong className="font-semibold">{durationText(min)}</strong>
                          <span className="ml-1.5 text-xs text-slate-500">
                            {clockFi(l!.bedtime!)}–{clockFi(l!.wake!)}
                            {naps && l?.napMin ? ` + päiväunet ${durationText(l.napMin)}` : ''}
                          </span>
                        </span>
                      </>
                    ) : (
                      <span className="min-w-0 flex-1 text-slate-500">ei kirjattu</span>
                    )}
                    {l?.energy && (
                      <span className="shrink-0" title={ENERGY_LABEL[l.energy]}>
                        <EnergyIcon level={l.energy} size="1.2rem" className="text-slate-500" />
                        <span className="sr-only">{ENERGY_LABEL[l.energy]}</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>

          {rated > 0 && (
            <p className="text-sm text-slate-700">
              Jaksaminen:{' '}
              {([3, 2, 1] as const)
                .filter((e) => s.energy[e])
                .map((e, i) => (
                  <span key={e} className="whitespace-nowrap">
                    {i > 0 && ' · '}
                    <EnergyIcon level={e} size="1.15rem" className="inline align-[-0.3em] text-slate-500" /> {ENERGY_LABEL[e].toLowerCase()} {s.energy[e]}
                  </span>
                ))}
            </p>
          )}
        </div>
      )}

      {prevWeeks.some((w) => w.s.nights > 0) && (
        <div className="mt-4 border-t border-slate-100 pt-3">
          <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Edelliset viikot</div>
          <ul className="space-y-0.5 text-sm">
            {prevWeeks.map(({ start, s: w }) => (
              <li key={start} className="flex justify-between gap-3">
                <span className="text-slate-600">Vk {isoWeek(start).week}</span>
                <span className="tabular-nums text-slate-800">
                  {w.avgMin !== null ? `${durationText(round5(w.avgMin))} · ${w.nights} yötä${w.below.length ? ` · ${w.below.length} alle` : ''}` : '–'}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {sessions && <EnergyActivityChart data={energy} />}
      <p className="mt-3 text-xs leading-relaxed text-slate-500">Uni näkyy vain tässä sovelluksessa; se ei ole mukana jaettavissa koosteissa eikä raportissa.</p>
    </Card>
  );
}
