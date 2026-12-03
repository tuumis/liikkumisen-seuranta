// Toistuu joka viikko (1.1.175, käyttäjän toive): kerran voi lisätä suoraan viikkorytmiin lisäysikkunasta tai
// jo lisätystä kerrasta. Viikonpäivät ja valinnainen päättymispäivä; muut viikkorytmin asetukset (teho valmiiksi,
// jalkapallotreenin verryttely) säädetään edelleen kohdassa Asetukset → Viikkorytmi.

import { Field, inputClass } from '../../ui/components';
import { DateInput } from '../../ui/DateInput';
import { formatDate } from '../../ui/format';
import { IconClose } from '../../ui/icons';
import { addDays, isoWeekday } from '../../domain/dates';
import type { HHmm, ISODate, Weekday } from '../../domain/types';

export const WEEKDAY_SHORT: readonly string[] = ['Ma', 'Ti', 'Ke', 'To', 'Pe', 'La', 'Su'];

/** Ensimmäinen toistokerta: alkupäivä tai sitä seuraava valittu viikonpäivä. */
export function firstOccurrence(from: ISODate, weekdays: Weekday[]): ISODate | undefined {
  for (let i = 0; i < 7; i++) if (weekdays.includes(isoWeekday(addDays(from, i)))) return addDays(from, i);
  return undefined;
}

/** Esim. "ti ja to klo 17.00 alkaen 9.12." (alku = ensimmäinen toistokerta). */
export function repeatSummary(weekdays: Weekday[], from: ISODate, time?: HHmm | string): string {
  from = firstOccurrence(from, weekdays) ?? from;
  const days = [...weekdays].sort((a, b) => a - b).map((d) => WEEKDAY_SHORT[d - 1].toLocaleLowerCase('fi'));
  const list = days.length > 1 ? `${days.slice(0, -1).join(', ')} ja ${days[days.length - 1]}` : (days[0] ?? '');
  return `${list}${time ? ` klo ${time.replace(':', '.')}` : ''} alkaen ${formatDate(from, 'd.M.')}`;
}

/** Tarkistus ennen tallennusta; palauttaa virheen tai undefined. */
export function repeatError(weekdays: Weekday[], from: ISODate, until: string): string | undefined {
  if (!weekdays.length) return 'Valitse vähintään yksi viikonpäivä';
  if (until && until < from) return 'Päättyy ennen alkua';
  return undefined;
}

export function RepeatFields({
  weekdays,
  onWeekdays,
  until,
  onUntil,
  from,
}: {
  weekdays: Weekday[];
  onWeekdays: (w: Weekday[]) => void;
  until: string;
  onUntil: (d: string) => void;
  from: ISODate;
}) {
  const toggle = (d: Weekday) => onWeekdays(weekdays.includes(d) ? weekdays.filter((x) => x !== d) : [...weekdays, d].sort((a, b) => a - b));
  return (
    <div className="space-y-3">
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-slate-700">Viikonpäivät</legend>
        <div className="grid grid-cols-7 gap-1">
          {WEEKDAY_SHORT.map((label, i) => {
            const d = (i + 1) as Weekday;
            const on = weekdays.includes(d);
            return (
              <button
                key={d}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(d)}
                className={`press min-h-11 rounded-xl text-sm font-medium ring-1 ${on ? 'bg-green-700 text-[#ffffff] ring-green-700' : 'bg-[var(--surface-sunk)] text-slate-800 ring-slate-200'}`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </fieldset>
      <Field label="Päättyy (valinnainen)">
        <div className="flex gap-2">
          <DateInput className={inputClass} value={until} min={from} onChange={onUntil} aria-label="Päättyy" placeholder="Ei päättymispäivää" />
          {until && (
            <button type="button" onClick={() => onUntil('')} className="min-h-11 shrink-0 rounded-xl px-2 text-sm text-slate-600 hover:bg-[var(--surface-sunk)]" aria-label="Poista päättymispäivä">
              <IconClose size="1.1rem" />
            </button>
          )}
        </div>
      </Field>
      <p className="text-xs text-slate-500">Kerrat näkyvät viikolla valittuina päivinä. Rivin voi muokata tai poistaa kohdassa Asetukset → Viikkorytmi.</p>
    </div>
  );
}
