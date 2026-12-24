// Unen kirjaus ja muokkaus (15.12.2026): yöuni (nukkumaanmeno edellisenä iltana → herätys), päiväunet alle
// kouluikäisille ja päivän jaksaminen. Avataan aamukortista ja päivän valikosta.

import { EnergyIcon } from './EnergyIcon';
import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays } from '../../domain/dates';
import { freeMorning } from '../../domain/holidays';
import {
  durationText,
  ENERGY_LABEL,
  NIGHT_ISSUE_TEXT,
  nightIssue,
  prefillNight,
  recText,
  sleepMinutes,
  sleepRecommendation,
  sleepStatus,
  SLEEP_STATUS_TEXT,
  tracksNaps,
} from '../../domain/sleep';
import type { Energy, ISODate, Profile } from '../../domain/types';
import { repo } from '../../db/repositories';
import { Button, Field, inputClass } from '../../ui/components';
import { dayLabel } from '../../ui/format';
import { Sheet } from '../../ui/Sheet';
import { TimeField } from '../../ui/TimeField';
import { useToast } from '../../ui/Toast';

const NAP_QUICK = [0, 30, 45, 60, 90, 120];

export function SleepSheet({ profile, date, onClose }: { profile: Profile; date: ISODate | null; onClose: () => void }) {
  const toast = useToast();
  const data = useLiveQuery(async () => {
    if (!date) return undefined;
    const [logs, settings] = await Promise.all([repo.sleepInRange(profile.id, addDays(date, -28), date), repo.getSettings()]);
    return { logs, settings };
  }, [profile.id, date]);
  const logs = data?.logs;
  const settings = data?.settings;
  const [bedtime, setBedtime] = useState('');
  const [wake, setWake] = useState('');
  const [nap, setNap] = useState<number | undefined>(undefined);
  const [energy, setEnergy] = useState<Energy | undefined>(undefined);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  const rec = date ? sleepRecommendation(profile, date) : null;
  const naps = date ? tracksNaps(profile, date) : false;
  const current = logs?.find((l) => l.date === date);

  // Lomake täytetään kerran per avaus: kirjattu rivi tai esitäyttö.
  useEffect(() => {
    if (!date || !logs) return;
    const key = `${profile.id}|${date}`;
    if (loadedFor === key) return;
    const recorded = !!(current?.bedtime && current.wake);
    const fill = recorded ? { bedtime: current!.bedtime!, wake: current!.wake! } : prefillNight(logs, date, rec, profile.sleepRhythm, freeMorning(settings));
    setBedtime(fill.bedtime);
    setWake(fill.wake);
    // Kirjaamattomalle yölle päiväunet unirytmistä (1.1.213).
    setNap(recorded ? current?.napMin : (current?.napMin ?? ('napMin' in fill ? fill.napMin : undefined)));
    setEnergy(current?.energy);
    setLoadedFor(key);
  }, [date, logs, settings, current, profile.id, profile.sleepRhythm, loadedFor, rec]);

  const close = () => {
    setLoadedFor(null);
    onClose();
  };

  const min = bedtime && wake ? sleepMinutes({ bedtime, wake, napMin: nap }, naps) : null;
  const status = min !== null && rec ? sleepStatus(min, rec) : null;

  // Näppäilyvirheet (1.1.218): samaa aikaa ei tallenneta, hyvin lyhyestä tai pitkästä yöstä huomautetaan.
  const issue = bedtime && wake ? nightIssue(bedtime, wake) : null;

  async function save() {
    if (!date || !bedtime || !wake || issue === 'same') return;
    const prev = await repo.saveSleep(profile.id, date, { bedtime, wake, napMin: naps ? nap || undefined : current?.napMin, energy });
    close();
    toast(`${profile.name}: uni tallennettu`, { label: 'Kumoa', run: () => repo.restoreSleep(profile.id, date, prev) });
  }

  async function remove() {
    if (!date) return;
    const prev = await repo.saveSleep(profile.id, date, { bedtime: undefined, wake: undefined, napMin: undefined, energy: undefined });
    close();
    toast(`${profile.name}: uni poistettu`, { label: 'Kumoa', run: () => repo.restoreSleep(profile.id, date, prev) });
  }

  return (
    <Sheet open={!!date} onClose={close} title={date ? `Uni · ${dayLabel(date)} · ${profile.name}` : ''}>
      {date && loadedFor && (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">
            Yö {dayLabel(addDays(date, -1)).toLowerCase()} → {dayLabel(date).toLowerCase()}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nukkumaan">
              <TimeField value={bedtime} onChange={setBedtime} label="Nukkumaan" optional={false} />
            </Field>
            <Field label="Herätys">
              <TimeField value={wake} onChange={setWake} label="Herätys" optional={false} />
            </Field>
          </div>

          {naps && (
            <Field label="Päiväunet">
              <div className="flex flex-wrap items-center gap-1.5">
                {NAP_QUICK.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={(nap ?? 0) === n}
                    onClick={() => setNap(n || undefined)}
                    className={`press min-h-9 rounded-full px-3 text-sm font-semibold ring-1 ${(nap ?? 0) === n ? 'bg-green-700 text-white ring-green-700' : 'bg-[var(--surface-raised)] text-slate-700 ring-slate-200 hover:bg-slate-100'}`}
                  >
                    {n ? durationText(n) : 'Ei'}
                  </button>
                ))}
                <input
                  className={`${inputClass} max-w-24`}
                  inputMode="numeric"
                  value={nap && !NAP_QUICK.includes(nap) ? String(nap) : ''}
                  onChange={(e) => {
                    const v = Number(e.target.value.replace(/\D/g, ''));
                    setNap(v ? Math.min(600, v) : undefined);
                  }}
                  placeholder="muu min"
                  aria-label="Päiväunet minuutteina"
                />
              </div>
            </Field>
          )}

          <p className="text-sm text-slate-700" aria-live="polite">
            {min !== null && issue !== 'same' ? (
              <>
                <strong className="font-semibold text-slate-900">{durationText(min)}</strong>
                {naps && nap ? ' päiväunet mukaan lukien' : ''}
                {rec && status && (
                  <span className={status === 'below' ? 'text-amber-700' : ''}>
                    {' '}
                    · {SLEEP_STATUS_TEXT[status]} ({recText(rec)})
                  </span>
                )}
              </>
            ) : (
              issue !== 'same' && 'Valitse nukkumaanmeno ja herätys.'
            )}
            {issue && <span className={`block text-sm font-semibold ${issue === 'same' ? 'text-red-700' : 'text-amber-700'}`}>{NIGHT_ISSUE_TEXT[issue]}</span>}
          </p>

          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold text-slate-700">Miten jaksoi päivällä? (valinnainen)</legend>
            <div className="flex flex-wrap gap-2">
              {([1, 2, 3] as const).map((e) => (
                <button
                  key={e}
                  type="button"
                  aria-pressed={energy === e}
                  onClick={() => setEnergy(energy === e ? undefined : e)}
                  className={`press hit inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold ${energy === e ? 'bg-[var(--surface-sunk)] text-slate-900 shadow-[inset_0_0_0_2px_rgb(var(--accent-rgb))]' : 'bg-[var(--surface-sunk)] text-slate-700 shadow-[inset_0_0_0_1px_var(--line)]'}`}
                >
                  <EnergyIcon level={e} size="1.35rem" /> {ENERGY_LABEL[e]}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="space-y-2">
            <Button className="w-full" disabled={!bedtime || !wake || issue === 'same'} onClick={save}>
              Tallenna
            </Button>
            {current && (
              <Button variant="secondary" className="w-full" onClick={remove}>
                Poista päivän uni
              </Button>
            )}
          </div>
          {rec && (
            <p className="text-xs leading-relaxed text-slate-500">
              Suositus {rec.label}: {recText(rec)} vuorokaudessa{rec.withNaps ? ' päiväunet mukaan lukien' : ''} ({rec.source}). Uni näkyy vain tässä sovelluksessa.
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}
