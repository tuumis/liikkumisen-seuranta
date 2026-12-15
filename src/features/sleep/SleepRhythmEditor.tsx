// Unirytmi profiilin asetuksissa (15.12.2026, 1.1.213): tavalliset nukkumaanmeno- ja heräämisajat aamun mukaan.
// Rytmi täyttää aamukuittauksen ajat valmiiksi; yö lasketaan vasta, kun se kuitataan.

import { durationText, nightMinutes, rhythmFromTwo } from '../../domain/sleep';
import type { SleepRhythm, SleepRhythmNight } from '../../domain/types';
import { Field, inputClass } from '../../ui/components';
import { TimeField } from '../../ui/TimeField';
import { Switch } from '../settings/DesktopSection';

const DAY_LABEL = ['Maanantaiaamu', 'Tiistaiaamu', 'Keskiviikkoaamu', 'Torstaiaamu', 'Perjantaiaamu', 'Lauantaiaamu', 'Sunnuntaiaamu'];

export function defaultRhythm(adult: boolean): SleepRhythm {
  return adult
    ? rhythmFromTwo({ bedtime: '22:30', wake: '06:30' }, { bedtime: '23:00', wake: '08:00' })
    : rhythmFromTwo({ bedtime: '20:30', wake: '07:00' }, { bedtime: '21:30', wake: '08:00' });
}

export function SleepRhythmEditor({ value, onChange, naps, adult }: { value: SleepRhythm | undefined; onChange: (v: SleepRhythm | undefined) => void; naps: boolean; adult: boolean }) {
  const on = !!value;
  const perDay = !!value?.perDay;
  const setDay = (idx: number[], patch: Partial<SleepRhythmNight>) => {
    if (!value) return;
    onChange({ ...value, days: value.days.map((d, i) => (idx.includes(i) ? { ...d, ...patch } : d)) });
  };
  const setPerDay = (next: boolean) => {
    if (!value) return;
    // Takaisin kahteen ryhmään: arkiaamujen ajat maanantailta ja viikonlopun lauantailta.
    onChange(next ? { ...value, perDay: true } : rhythmFromTwo(value.days[0], value.days[5]));
  };
  const groups: { label: string; idx: number[] }[] = perDay
    ? DAY_LABEL.map((label, i) => ({ label, idx: [i] }))
    : [
        { label: 'Arkiaamut (ma–pe)', idx: [0, 1, 2, 3, 4] },
        { label: 'Viikonloppuaamut (la–su)', idx: [5, 6] },
      ];

  return (
    <div className="space-y-3">
      <Switch
        on={on}
        onChange={(v) => onChange(v ? defaultRhythm(adult) : undefined)}
        label="Unirytmi"
        text="Tavalliset ajat täyttävät aamun kortin valmiiksi, joten yleensä riittää Kuittaa. Ilman rytmiä ajat otetaan edellisestä samanlaisesta aamusta. Yö lasketaan vasta, kun se kuitataan."
      />
      {value && (
        <div className="space-y-3 rounded-2xl bg-[var(--surface-sunk)] p-3">
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Rytmin tarkkuus">
            {[
              { v: false, t: 'Arki ja viikonloppu' },
              { v: true, t: 'Joka aamu erikseen' },
            ].map((o) => (
              <button
                key={o.t}
                type="button"
                role="radio"
                aria-checked={perDay === o.v}
                onClick={() => setPerDay(o.v)}
                className={`press min-h-9 rounded-full px-3 text-sm font-semibold ${perDay === o.v ? 'bg-green-700 text-white' : 'bg-[var(--surface)] text-slate-700 ring-1 ring-slate-200'}`}
              >
                {o.t}
              </button>
            ))}
          </div>
          {groups.map((g) => {
            const d = value.days[g.idx[0]];
            const total = nightMinutes(d.bedtime, d.wake) + (naps ? d.napMin ?? 0 : 0);
            return (
              <fieldset key={g.label} className="min-w-0">
                <legend className="text-sm font-semibold text-slate-800">
                  {g.label} <span className="font-normal text-slate-500">· {durationText(total)}</span>
                </legend>
                <div className={`mt-1 grid gap-2 ${naps ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'}`}>
                  <Field label="Nukkumaan (ed. ilta)">
                    <TimeField value={d.bedtime} onChange={(v) => v && setDay(g.idx, { bedtime: v })} label={`${g.label}: nukkumaan`} optional={false} />
                  </Field>
                  <Field label="Herätys">
                    <TimeField value={d.wake} onChange={(v) => v && setDay(g.idx, { wake: v })} label={`${g.label}: herätys`} optional={false} />
                  </Field>
                  {naps && (
                    <Field label="Päiväunet, min">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={300}
                        step={15}
                        className={`${inputClass} max-w-28`}
                        value={d.napMin ?? ''}
                        aria-label={`${g.label}: päiväunet minuutteina`}
                        onChange={(e) => {
                          const n = Math.round(Number(e.target.value));
                          setDay(g.idx, { napMin: e.target.value === '' || !Number.isFinite(n) || n <= 0 ? undefined : Math.min(n, 300) });
                        }}
                      />
                    </Field>
                  )}
                </div>
              </fieldset>
            );
          })}
          <p className="text-xs leading-relaxed text-slate-500">Aamu ratkaisee: sunnuntai-illan nukkumaanmeno kuuluu maanantaiaamuun.</p>
        </div>
      )}
    </div>
  );
}
