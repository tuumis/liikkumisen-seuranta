// Aamukuittaus (15.12.2026): kuluvan päivän yöuni esitäytettynä Viikko-näkymässä; yksi napautus kuittaa. Kuittauksen
// jälkeen kortti tiivistyy riviksi, jossa päivän jaksamisen voi merkitä. Näkyy vain, kun profiilissa Unen seuranta.

import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, startOfIsoWeek } from '../../domain/dates';
import {
  clockFi,
  durationText,
  ENERGY_EMOJI,
  ENERGY_LABEL,
  prefillNight,
  recText,
  sleepMinutes,
  sleepRecommendation,
  sleepStatus,
  sleepSummary,
  SLEEP_STATUS_TEXT,
  tracksNaps,
} from '../../domain/sleep';
import type { ISODate, Profile } from '../../domain/types';
import { repo } from '../../db/repositories';
import { Button, Card } from '../../ui/components';
import { useToast } from '../../ui/Toast';

export function SleepCard({ profile, today, onEdit }: { profile: Profile; today: ISODate; onEdit: () => void }) {
  const toast = useToast();
  const logs = useLiveQuery(() => repo.sleepInRange(profile.id, addDays(today, -28), today), [profile.id, today]);
  if (!profile.sleep || !logs) return null;
  const rec = sleepRecommendation(profile, today);
  const naps = tracksNaps(profile, today);
  const log = logs.find((l) => l.date === today);
  const min = sleepMinutes(log, naps);

  if (min === null) {
    const fill = prefillNight(logs, today, rec);
    const est = sleepMinutes(fill, false)!;
    const status = rec ? sleepStatus(est, rec) : null;
    const confirm = async () => {
      const prev = await repo.saveSleep(profile.id, today, { bedtime: fill.bedtime, wake: fill.wake });
      toast(`${profile.name}: yöuni ${durationText(est)} kuitattu`, { label: 'Kumoa', run: () => repo.restoreSleep(profile.id, today, prev) });
    };
    return (
      <Card eyebrow="Yöuni" title={`Miten ${profile.name} nukkui?`}>
        <p className="text-sm text-slate-700">
          Nukkumaan {clockFi(fill.bedtime)} · herätys {clockFi(fill.wake)} · <strong className="font-semibold text-slate-900">{durationText(est)}</strong>
          {rec && status && (
            <span className={status === 'below' ? 'text-amber-700' : 'text-slate-500'}>
              {' '}
              · {SLEEP_STATUS_TEXT[status]} ({recText(rec)})
            </span>
          )}
        </p>
        <p className="mt-1 text-xs text-slate-500">{fill.from === 'default' ? 'Arvio iän mukaan; muuta ajat, jos ne olivat toiset.' : fill.from === 'same' ? 'Ajat edellisen samanlaisen aamun mukaan.' : 'Ajat edellisen yön mukaan.'}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={confirm}>Kuittaa</Button>
          <Button variant="secondary" onClick={onEdit}>
            Muuta ajat
          </Button>
        </div>
      </Card>
    );
  }

  const status = rec ? sleepStatus(min, rec) : null;
  // Kuluvan viikon keskiarvo (vähintään kolme yötä), ettei yksi yö toistu kahdesti.
  const week = sleepSummary(logs, startOfIsoWeek(today), today, rec, naps);
  const setEnergy = async (e: 1 | 2 | 3) => {
    const next = log?.energy === e ? undefined : e;
    const prev = await repo.saveSleep(profile.id, today, { energy: next });
    if (next) toast(`${profile.name}: ${ENERGY_LABEL[next].toLowerCase()}`, { label: 'Kumoa', run: () => repo.restoreSleep(profile.id, today, prev) });
  };
  return (
    <section className="card flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5" aria-label="Yöuni ja jaksaminen">
      <button type="button" onClick={onEdit} className="press hit min-w-0 flex-1 text-left" aria-label={`Muokkaa unta: ${durationText(min)}`}>
        <span className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Yöuni{naps && log?.napMin ? ' ja päiväunet' : ''}</span>
        <span className="block text-sm text-slate-700">
          <strong className="font-semibold text-slate-900">{durationText(min)}</strong>
          {rec && status && <span className={status === 'below' ? 'text-amber-700' : 'text-slate-500'}> · {SLEEP_STATUS_TEXT[status]}</span>}
        </span>
        {week.nights >= 3 && week.avgMin !== null && (
          <span className="block text-xs text-slate-500">
            Viikolla keskimäärin {durationText(Math.round(week.avgMin / 5) * 5)} ({week.nights} yötä{rec ? `, suositus ${recText(rec)}` : ''})
          </span>
        )}
      </button>
      <div className="flex shrink-0 items-center gap-1.5" role="group" aria-label="Miten jaksoi tänään">
        <span className="mr-0.5 hidden text-xs text-slate-500 sm:inline">Jaksaminen</span>
        {([1, 2, 3] as const).map((e) => (
          <button
            key={e}
            type="button"
            aria-pressed={log?.energy === e}
            title={ENERGY_LABEL[e]}
            aria-label={ENERGY_LABEL[e]}
            onClick={() => void setEnergy(e)}
            className={`press hit flex size-10 items-center justify-center rounded-full text-lg ${log?.energy === e ? 'bg-green-700 shadow-[0_4px_12px_-4px_rgb(var(--accent-rgb)/0.5)]' : 'bg-[var(--surface-sunk)] shadow-[inset_0_0_0_1px_var(--line)] grayscale-[0.4]'}`}
          >
            <span aria-hidden>{ENERGY_EMOJI[e]}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
