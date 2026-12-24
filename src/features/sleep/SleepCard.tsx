// Aamukuittaus (15.12.2026): kuluvan päivän yöuni esitäytettynä Viikko-näkymässä; yksi napautus kuittaa. Kuittauksen
// jälkeen kortti tiivistyy riviksi, jossa päivän jaksamisen voi merkitä. Näkyy vain, kun profiilissa Unen seuranta.
// 1.1.213: esitäyttö unirytmistä, ja kuittaamatta jääneet aiemmat yöt (enintään viikko) voi kuitata kerralla.

import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, startOfIsoWeek } from '../../domain/dates';
import { freeMorning } from '../../domain/holidays';
import {
  clockFi,
  durationText,
  ENERGY_LABEL,
  hasNight,
  missedNights,
  NIGHT_ENDS_MIN,
  PREFILL_TEXT,
  prefillNight,
  recText,
  sleepMinutes,
  sleepRecommendation,
  sleepStatus,
  sleepSummary,
  SLEEP_STATUS_TEXT,
  tracksNaps,
} from '../../domain/sleep';
import type { ISODate, Profile, SleepLog } from '../../domain/types';
import { repo } from '../../db/repositories';
import { EnergyIcon } from './EnergyIcon';
import { Button, Card } from '../../ui/components';
import { formatDate } from '../../ui/format';
import { useToast } from '../../ui/Toast';
import { useMinuteTick } from '../review/unconfirmed';

/**
 * `side` (1.1.214, kuittaamaton 1.1.215): leveällä näytöllä kortti on sivupalstan yläosassa tiiviinä: kuittaamaton
 * yö kahdella rivillä ja pienillä painikkeilla, kuitattu yö palkkina.
 */
export function SleepCard({ profile, today: calendarDay, onEdit, side = false }: { profile: Profile; today: ISODate; onEdit: (date: ISODate) => void; side?: boolean }) {
  const toast = useToast();
  const now = useMinuteTick();
  const data = useLiveQuery(async () => {
    const [logs, settings] = await Promise.all([repo.sleepInRange(profile.id, addDays(calendarDay, -36), calendarDay), repo.getSettings()]);
    return { logs, settings };
  }, [profile.id, calendarDay]);
  if (!profile.sleep || !data) return null;
  const { logs } = data;
  const free = freeMorning(data.settings);
  // Aamuyöllä uutta yötä ei vielä kysytä (1.1.218): kortti näyttää edellisen päivän, kunnes kello on neljä tai yö on kirjattu.
  const today = now < NIGHT_ENDS_MIN && !hasNight(logs.find((l) => l.date === calendarDay)) ? addDays(calendarDay, -1) : calendarDay;
  const rec = sleepRecommendation(profile, today);
  const naps = tracksNaps(profile, today);
  const log = logs.find((l) => l.date === today);
  const min = sleepMinutes(log, naps);
  const missed = missedNights(logs, today);

  if (min === null) {
    const fill = prefillNight(logs, today, rec, profile.sleepRhythm, free);
    const napMin = naps ? fill.napMin : undefined;
    const est = sleepMinutes({ ...fill, napMin }, naps)!;
    const status = rec ? sleepStatus(est, rec) : null;
    const confirm = async () => {
      const prev = await repo.saveSleep(profile.id, today, { bedtime: fill.bedtime, wake: fill.wake, napMin });
      toast(`${profile.name}: yöuni ${durationText(est)} kuitattu`, { label: 'Kumoa', run: () => repo.restoreSleep(profile.id, today, prev) });
    };
    if (side)
      return (
        <section className="card px-4 py-3" aria-label={`Miten ${profile.name} nukkui?`}>
          <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-slate-500">Yöuni</p>
          <p className="mt-0.5 text-sm font-semibold text-slate-900">Miten {profile.name} nukkui?</p>
          <p className="mt-0.5 text-xs text-slate-600">
            {clockFi(fill.bedtime)}–{clockFi(fill.wake)}
            {napMin ? ` · päiväunet ${durationText(napMin)}` : ''} · <strong className="font-semibold text-slate-900">{durationText(est)}</strong>
            {rec && status && <span className={status === 'below' ? 'text-amber-700' : 'text-slate-500'}> · {SLEEP_STATUS_TEXT[status]}</span>}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button className="min-h-10! px-3.5" onClick={confirm}>Kuittaa</Button>
            <Button className="min-h-10! px-3.5" variant="secondary" onClick={() => onEdit(today)}>
              Muuta ajat
            </Button>
          </div>
          {missed.length > 0 && <MissedNights profile={profile} logs={logs} free={free} dates={missed} onEdit={onEdit} className="mt-3 border-t border-slate-100 pt-2.5" />}
        </section>
      );
    return (
      <Card eyebrow="Yöuni" title={`Miten ${profile.name} nukkui?`}>
        <p className="text-sm text-slate-700">
          Nukkumaan {clockFi(fill.bedtime)} · herätys {clockFi(fill.wake)}
          {napMin ? ` · päiväunet ${durationText(napMin)}` : ''} · <strong className="font-semibold text-slate-900">{durationText(est)}</strong>
          {rec && status && (
            <span className={status === 'below' ? 'text-amber-700' : 'text-slate-500'}>
              {' '}
              · {SLEEP_STATUS_TEXT[status]} ({recText(rec)})
            </span>
          )}
        </p>
        <p className="mt-1 text-xs text-slate-500">{PREFILL_TEXT[fill.from]}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={confirm}>Kuittaa</Button>
          <Button variant="secondary" onClick={() => onEdit(today)}>
            Muuta ajat
          </Button>
        </div>
        {missed.length > 0 && <MissedNights profile={profile} logs={logs} free={free} dates={missed} onEdit={onEdit} className="mt-4 border-t border-slate-100 pt-3" />}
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
    <section className={`card flex flex-wrap items-center gap-x-3 gap-y-2 ${side ? 'px-4 py-2.5' : 'px-4 py-3 sm:px-5'}`} aria-label="Yöuni ja jaksaminen">
      <button type="button" onClick={() => onEdit(today)} className="press hit min-w-0 flex-1 text-left" aria-label={`Muokkaa unta: ${durationText(min)}`}>
        <span className="block text-2xs font-semibold uppercase tracking-[0.12em] text-slate-500">Yöuni{naps && log?.napMin ? ' ja päiväunet' : ''}</span>
        <span className="block text-sm text-slate-700">
          <strong className="font-semibold text-slate-900">{durationText(min)}</strong>
          {rec && status && <span className={status === 'below' ? 'text-amber-700' : 'text-slate-500'}> · {SLEEP_STATUS_TEXT[status]}</span>}
        </span>
        {week.nights >= 3 && week.avgMin !== null && (
          <span className="block text-xs text-slate-500">
            {side
              ? `Viikon ka. ${durationText(Math.round(week.avgMin / 5) * 5)}`
              : `Viikolla keskimäärin ${durationText(Math.round(week.avgMin / 5) * 5)} (${week.nights} yötä${rec ? `, suositus ${recText(rec)}` : ''})`}
          </span>
        )}
      </button>
      <div className="flex shrink-0 items-center gap-1.5" role="group" aria-label="Miten jaksoi tänään">
        {!side && <span className="mr-0.5 hidden text-xs text-slate-500 sm:inline">Jaksaminen</span>}
        {([1, 2, 3] as const).map((e) => (
          <button
            key={e}
            type="button"
            aria-pressed={log?.energy === e}
            title={ENERGY_LABEL[e]}
            aria-label={ENERGY_LABEL[e]}
            onClick={() => void setEnergy(e)}
            className={`press hit flex items-center justify-center rounded-full ${side ? 'size-8' : 'size-10'} ${log?.energy === e ? 'bg-[var(--surface-sunk)] text-slate-900 shadow-[inset_0_0_0_2px_rgb(var(--accent-rgb))]' : 'bg-[var(--surface-sunk)] text-slate-500 shadow-[inset_0_0_0_1px_var(--line)] [&_svg]:opacity-70'}`}
          >
            <EnergyIcon level={e} size={side ? '1.3rem' : '1.55rem'} />
          </button>
        ))}
      </div>
      {missed.length > 0 && <MissedNights profile={profile} logs={logs} free={free} dates={missed} onEdit={onEdit} className="basis-full border-t border-slate-100 pt-2.5" />}
    </section>
  );
}

/** Kuittaamatta jääneet aiemmat yöt: päivät avaavat unipaneelin, ja kaikki voi kuitata kerralla esitäytön ajoilla. */
function MissedNights({ profile, logs, free, dates, onEdit, className = '' }: { profile: Profile; logs: SleepLog[]; free: (d: ISODate) => boolean; dates: ISODate[]; onEdit: (d: ISODate) => void; className?: string }) {
  const toast = useToast();
  const n = dates.length;
  const confirmAll = async () => {
    const prevs: { date: ISODate; prev: Awaited<ReturnType<typeof repo.saveSleep>> }[] = [];
    for (const d of dates) {
      const rec = sleepRecommendation(profile, d);
      const fill = prefillNight(logs, d, rec, profile.sleepRhythm, free);
      const prev = await repo.saveSleep(profile.id, d, { bedtime: fill.bedtime, wake: fill.wake, napMin: tracksNaps(profile, d) ? fill.napMin : undefined });
      prevs.push({ date: d, prev });
    }
    toast(`${profile.name}: ${n} ${n === 1 ? 'yö' : 'yötä'} kuitattu`, {
      label: 'Kumoa',
      run: async () => {
        for (const p of prevs) await repo.restoreSleep(profile.id, p.date, p.prev);
      },
    });
  };
  return (
    <div className={className}>
      <p className="text-xs text-slate-600">
        Kuittaamatta {n === 1 ? 'aiempi yö' : `${n} aiempaa yötä`}:{' '}
        {dates.map((d, i) => (
          <span key={d}>
            {i > 0 && ', '}
            <button type="button" onClick={() => onEdit(d)} className="press font-semibold text-slate-800 underline decoration-slate-300 underline-offset-2">
              {formatDate(d, 'EEEEEE d.M.')}
            </button>
          </span>
        ))}
      </p>
      <div className="mt-2">
        <Button variant="secondary" onClick={() => void confirmAll()}>
          {n === 1 ? 'Kuittaa' : `Kuittaa ${n} yötä`} {profile.sleepRhythm ? 'unirytmin mukaan' : 'tavallisilla ajoilla'}
        </Button>
      </div>
    </div>
  );
}
