// Jaksaminen ja liikunta (22.12.2026, 1.1.218): neljän viikon merkityt jaksamiset ja saman päivän kirjattu liikunta
// allekkain samalla aika-akselilla (kaksi erillistä kaistaa, ei kahta asteikkoa samassa). Havainto vanhemmalle tai
// valmentajalle: sovellus ei tulkitse syytä eikä laske vireystilaa.

import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, isoWeek } from '../../domain/dates';
import { isEstimateConfirmation } from '../../domain/hours';
import { ENERGY_LABEL, energyActivity, type EnergyActivity } from '../../domain/sleep';
import type { Energy, ISODate, Profile } from '../../domain/types';
import { repo } from '../../db/repositories';
import { Card } from '../../ui/components';
import { HowTip } from '../../ui/InfoTip';
import { today as todayFn } from '../../ui/today';
import { dayLabel } from '../../ui/format';
import { EnergyIcon } from './EnergyIcon';

/** Vähintään näin monta merkittyä päivää neljältä viikolta, ennen kuin kaavio näytetään. */
export const ENERGY_CHART_MIN = 5;
/** Tason tavallinen määrä vasta kolmesta päivästä. */
const LEVEL_MIN_DAYS = 3;

const LEVELS: Energy[] = [3, 2, 1];

/** Neljä viikkoa valittuun viikkoon asti; omat kirjatut kerrat, ei arkiliikunnan vahvistuksia eikä valmennusta. */
export function EnergyActivityCard({ profile, weekStart }: { profile: Profile; weekStart: ISODate }) {
  const end = addDays(weekStart, 6);
  const from = addDays(end, -27);
  const logs = useLiveQuery(() => repo.sleepInRange(profile.id, from, end), [profile.id, from, end]);
  const sessions = useLiveQuery(() => repo.sessionsInRange(profile.id, from, end), [profile.id, from, end]);
  if (!profile.sleep || !logs || !sessions) return null;
  const minutesOn = new Map<ISODate, number>();
  for (const x of sessions) if (!x.coaching && !isEstimateConfirmation(x)) minutesOn.set(x.date, (minutesOn.get(x.date) ?? 0) + x.durationMin);
  return <EnergyActivityChart data={energyActivity(logs, (d) => minutesOn.get(d) ?? 0, from, end, todayFn())} />;
}

function EnergyActivityChart({ data }: { data: EnergyActivity }) {
  const [active, setActive] = useState<string | null>(null);
  const [table, setTable] = useState(false);
  if (data.rated < ENERGY_CHART_MIN) return null;
  const max = Math.max(60, Math.ceil(Math.max(...data.days.map((d) => d.minutes)) / 30) * 30);
  const cols = { gridTemplateColumns: `repeat(${data.days.length}, minmax(0, 1fr))` };
  const day = data.days.find((d) => d.date === active);
  const typical = LEVELS.filter((e) => data.by[e].days >= LEVEL_MIN_DAYS);
  const weekStart = (i: number) => i % 7 === 0;

  return (
    <Card title="Jaksaminen ja liikunta" eyebrow="Neljä viikkoa">
      {table ? (
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-slate-500">
              <th className="py-1 font-medium">Päivä</th>
              <th className="py-1 font-medium">Jaksaminen</th>
              <th className="py-1 text-right font-medium">Kirjattu liikunta</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {data.days
              .filter((d) => d.energy)
              .map((d) => (
                <tr key={d.date} className="border-t border-slate-100">
                  <td className="py-1">{dayLabel(d.date)}</td>
                  <td className="py-1">{ENERGY_LABEL[d.energy!]}</td>
                  <td className="py-1 text-right">{d.minutes} min</td>
                </tr>
              ))}
          </tbody>
        </table>
      ) : (
        <div onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}>
          {/* Lukema kaavion yllä: kosketuksella ja hiirellä sama paikka, ei peittävää laatikkoa. */}
          <p className="min-h-5 text-sm text-slate-700" aria-live="polite">
            {day ? (
              <>
                <strong className="font-semibold text-slate-900">{dayLabel(day.date)}</strong>: {day.energy ? `${ENERGY_LABEL[day.energy].toLowerCase()}, ` : ''}
                {day.minutes > 0 ? `liikuntaa kirjattu ${day.minutes} min` : 'ei kirjattua liikuntaa'}
              </>
            ) : (
              'Napauta päivää, niin näet sen tiedot.'
            )}
          </p>
          <div className="mt-1 grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-1.5">
            {/* Jaksaminen: taso korkeutena; kuvakkeet akselina. */}
            <div className="flex h-[54px] flex-col justify-between text-slate-500">
              {LEVELS.map((e) => (
                <span key={e} className="flex h-[18px] items-center justify-end" title={ENERGY_LABEL[e]}>
                  <EnergyIcon level={e} size="1.15rem" />
                  <span className="sr-only">{ENERGY_LABEL[e]}</span>
                </span>
              ))}
            </div>
            <div className="relative row-span-2">
              <div className="pointer-events-none absolute inset-x-0 top-0 flex h-[54px] flex-col justify-between" aria-hidden>
                {LEVELS.map((e) => (
                  <span key={e} className="flex h-[18px] items-center">
                    <span className="h-px w-full bg-[var(--line)]" />
                  </span>
                ))}
              </div>
              <div className="grid" style={cols}>
                {data.days.map((d, i) => (
                  <button
                    key={d.date}
                    type="button"
                    onClick={() => setActive(d.date)}
                    onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(d.date)}
                    onFocus={() => setActive(d.date)}
                    aria-label={`${dayLabel(d.date)}: ${d.energy ? `${ENERGY_LABEL[d.energy].toLowerCase()}, ` : ''}liikuntaa ${d.minutes} min`}
                    className={`flex min-w-0 flex-col ${weekStart(i) && i > 0 ? 'shadow-[inset_1px_0_0_var(--line)]' : ''} ${active === d.date ? 'bg-[var(--surface-sunk)]' : ''}`}
                  >
                    <span className="relative block h-[54px] w-full">
                      {d.energy && (
                        <span
                          className="absolute left-1/2 size-2 -translate-x-1/2 rounded-full bg-slate-800 ring-2 ring-[var(--surface)]"
                          style={{ top: `${(3 - d.energy) * 18 + 5}px` }}
                        />
                      )}
                    </span>
                    <span className="flex h-20 w-full items-end px-px">
                      <span className="mx-auto block w-full max-w-3 rounded-t-[3px]" style={{ height: `${(d.minutes / max) * 100}%`, background: 'var(--viz-logged)' }} />
                    </span>
                  </button>
                ))}
              </div>
              <div className="grid border-t border-[var(--line-strong)] pt-0.5 text-2xs text-slate-500" style={{ gridTemplateColumns: `repeat(${Math.ceil(data.days.length / 7)}, minmax(0, 1fr))` }}>
                {data.days
                  .filter((_, i) => weekStart(i))
                  .map((d) => (
                    <span key={d.date}>vk {isoWeek(d.date).week}</span>
                  ))}
              </div>
            </div>
            <div className="flex h-20 flex-col justify-between whitespace-nowrap text-right text-2xs leading-none tabular-nums text-slate-500">
              <span>{max} min</span>
              <span>0</span>
            </div>
          </div>
        </div>
      )}
      {typical.length > 0 && (
        <div className="mt-2 text-sm text-slate-700">
          <p>Kirjattua liikuntaa tavallisesti päivänä, jolloin jaksaminen oli:</p>
          <ul className="mt-1 space-y-0.5">
            {typical.map((e) => (
              <li key={e} className="flex items-center gap-2">
                <EnergyIcon level={e} size="1.15rem" />
                <span>{ENERGY_LABEL[e].toLowerCase()}</span>
                <span className="ml-auto tabular-nums">
                  <strong className="font-semibold text-slate-900">{Math.round(data.by[e].typicalMin / 5) * 5} min</strong> <span className="text-slate-500">({data.by[e].days} pv)</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-2 flex items-center justify-between gap-2">
        <HowTip label="Mitä tämä kertoo?" align="left">
          Ylhäällä on merkitty jaksaminen ja alla saman päivän kirjattu liikunta. Se on havainto teidän merkinnöistänne eikä kerro syytä.
        </HowTip>
        <button type="button" onClick={() => setTable((v) => !v)} className="press hit min-h-9 shrink-0 rounded-lg px-2 text-xs font-medium text-green-800" aria-pressed={table}>
          {table ? 'Kaavio' : 'Taulukko'}
        </button>
      </div>
    </Card>
  );
}
