// Viikon liikuntamäärän luokka (lisäys 16): kokonaiskesto tunteina luokiteltuna käyttäjän taulukon mukaan
// (alle 7 h … 20+ h). 1.1.219: osa Viikon liikuntatunnit -korttia; ennen oma korttinsa samoilla luvuilla.
// Kesken viikon luokitus tehdään koko viikon arviosta (18.11.2026: ennen keskiviikon 4,8 h näkyi "Alle suosituksen",
// vaikka viikon arvio oli suosituksen mukainen). Luokat kuvaavat määrää; suositusvertailu on erikseen.

import { useId, useState } from 'react';
import { formatHours, hoursBand, HOURS_BANDS, type WeeklyHours } from '../../domain/hours';
import { Collapse } from '../../ui/Collapse';

/** Asteikko 0–25 h; ylin luokka (20+) piirretään 20–25 h väliin. */
const SCALE_H = 25;
const xOf = (min: number) => Math.min(100, Math.max(0, (min / 60 / SCALE_H) * 100));
const bandColor = (i: number) => `var(--band-${i + 1})`;
/** Merkkien nimet eivät mahdu vierekkäin tätä lähempänä (% asteikosta). */
const LABEL_GAP = 16;

export function HoursBand({ hours, isCurrentWeek }: { hours: WeeklyHours; isCurrentWeek: boolean }) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const actual = hoursBand(hours.actualMin);
  // Päättyneellä viikolla arvio = toteuma, joten merkkiä ei näytetä.
  const showExpected = hours.forecastMin > 0 && hours.days.some((d) => d.future);
  const expected = hoursBand(hours.forecastMin);
  const actualIdx = HOURS_BANDS.indexOf(actual);
  const expectedIdx = HOURS_BANDS.indexOf(expected);
  const shown = showExpected ? expected : actual;
  const shownIdx = showExpected ? expectedIdx : actualIdx;
  const x = xOf(hours.actualMin);
  const ex = xOf(hours.forecastMin);
  // Reunassa nimi asettuu merkin sisäpuolelle, ettei se leikkaudu.
  const shift = (p: number) => (p < 6 ? '' : p > 94 ? '-translate-x-full' : '-translate-x-1/2');

  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
            <span className="size-2.5 rounded-full ring-1 ring-slate-300" style={{ background: bandColor(shownIdx) }} aria-hidden />
            {shown.label}
          </span>
          {showExpected && <span className="text-xs">arvion mukaan</span>}
        </p>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={listId}
          className="press hit min-h-8 rounded-lg text-xs font-semibold text-green-800"
        >
          {open ? 'Piilota luokat' : 'Näytä luokat'}
        </button>
      </div>

      {/* Luokat yhtenä palkkina: tumma merkki toteuman, katkoviiva viikon arvion kohdalla. */}
      <div
        className={`relative ${showExpected ? 'mt-5' : 'mt-3'}`}
        role="img"
        aria-label={`Toteuma ${formatHours(hours.actualMin)}: ${actual.label}${showExpected ? `. Viikon arvio ${formatHours(hours.forecastMin)}: ${expected.label}` : ''}.`}
      >
        {showExpected && (
          <div className="absolute inset-x-0 -top-4 h-4 text-2xs font-semibold leading-none text-slate-600" aria-hidden>
            <span className={`absolute ${shift(x)}`} style={{ left: `${x}%` }}>nyt</span>
            {Math.abs(ex - x) >= LABEL_GAP && <span className={`absolute ${shift(ex)}`} style={{ left: `${ex}%` }}>arvio</span>}
          </div>
        )}
        <div className="flex h-3 gap-0.5">
          {HOURS_BANDS.map((b, i) => (
            <div
              key={b.key}
              className={`h-full ${i === 0 ? 'rounded-l-full' : ''} ${i === HOURS_BANDS.length - 1 ? 'rounded-r-full' : ''} ${i === shownIdx ? '' : 'opacity-70'}`}
              style={{ flexGrow: (b.toH ?? SCALE_H) - b.fromH, flexBasis: 0, background: bandColor(i) }}
              title={`${b.range}: ${b.label}`}
            />
          ))}
        </div>
        {showExpected && <div className="absolute -top-0.5 h-4 border-l-2 border-dashed border-slate-600" style={{ left: `${ex}%` }} aria-hidden />}
        <div className="absolute -top-0.5 h-4 w-1 -translate-x-1/2 rounded-full bg-slate-900 ring-2 ring-[var(--surface)]" style={{ left: `${x}%` }} aria-hidden />
        <div className="relative mt-1 h-4 text-2xs tabular-nums text-slate-500" aria-hidden>
          {HOURS_BANDS.map((b) => (
            <span key={b.key} className="absolute -translate-x-1/2" style={{ left: `${(b.fromH / SCALE_H) * 100}%` }}>
              {b.fromH === 0 ? '' : b.fromH}
            </span>
          ))}
          <span className="absolute right-0">h</span>
        </div>
      </div>

      <div id={listId}>
        <Collapse open={open}>
          <ul className="grid grid-cols-1 gap-1 p-px pt-2 @lg:grid-cols-2">
            {HOURS_BANDS.map((b, i) => {
              const on = i === shownIdx;
              return (
                <li key={b.key} className={`flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${on ? 'bg-slate-100 font-semibold text-slate-900 ring-1 ring-slate-300' : 'text-slate-600'}`} aria-current={on || undefined}>
                  <span className="size-3 shrink-0 rounded-sm" style={{ background: bandColor(i) }} aria-hidden />
                  <span className="w-14 shrink-0 text-xs tabular-nums text-slate-500">{b.range}</span>
                  <span className="min-w-0 flex-1 leading-snug">{b.label}</span>
                  {showExpected && i === actualIdx && i !== expectedIdx && <span className="shrink-0 rounded-full border border-slate-400 px-1.5 text-2xs font-medium text-slate-500">nyt</span>}
                  {showExpected && i === expectedIdx && <span className="shrink-0 rounded-full border border-dashed border-slate-400 px-1.5 text-2xs font-medium text-slate-500">arvio</span>}
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-slate-500">
            Luokitus on sovelluksen arvio liikunnan kokonaismäärästä{showExpected && isCurrentWeek ? ' ja tehdään kesken viikon koko viikon arviosta' : ''}. Kouluikäisten suositus 60 min päivässä = 7 h viikossa. Reippaan ja rasittavan
            liikunnan vertailu näkyy erikseen.
          </p>
        </Collapse>
      </div>
    </div>
  );
}
