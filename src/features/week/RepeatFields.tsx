// Toistuu joka viikko (1.1.175, käyttäjän toive): kerran voi lisätä suoraan viikkorytmiin lisäysikkunasta tai
// jo lisätystä kerrasta; 1.1.176 myös kuitatusta tai suoraan kirjatusta kerrasta (RepeatCard), ja jos sama laji ja
// tarkenne on jo viikkorytmissä samana viikonpäivänä, näytetään "On jo viikkorytmissä" (ei tuplariviä). 1.1.177:
// kellonaika ja kesto muokattavina (esim. kirjatulla kerralla ei ollut aikaa, tai todellinen kesto poikkesi). Viikonpäivät ja valinnainen päättymispäivä; muut viikkorytmin asetukset (teho valmiiksi,
// jalkapallotreenin verryttely) säädetään edelleen kohdassa Asetukset → Viikkorytmi.

import { clockText, fromMinutes, toMinutes } from '../../domain/clock';
import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo } from '../../db/repositories';
import { Button, Field, inputClass } from '../../ui/components';
import { DateInput } from '../../ui/DateInput';
import { dayLabel, formatDate } from '../../ui/format';
import { IconCheck, IconClose } from '../../ui/icons';
import { useToast } from '../../ui/Toast';
import { today as todayFn } from '../../ui/today';
import { TimeField } from '../../ui/TimeField';
import { durationSchema } from './sessionForm';
import { addDays, isoWeekday, maxDate } from '../../domain/dates';
import type { HHmm, ISODate, TemplateItem, UUID, Weekday } from '../../domain/types';

export const WEEKDAY_SHORT: readonly string[] = ['Ma', 'Ti', 'Ke', 'To', 'Pe', 'La', 'Su'];

/** Ensimmäinen toistokerta: alkupäivä tai sitä seuraava valittu viikonpäivä. */
export function firstOccurrence(from: ISODate, weekdays: Weekday[]): ISODate | undefined {
  for (let i = 0; i < 7; i++) if (weekdays.includes(isoWeekday(addDays(from, i)))) return addDays(from, i);
  return undefined;
}

/** Esim. "ti ja to klo 17.00". */
export function daysText(weekdays: Weekday[], time?: HHmm | string): string {
  const days = [...weekdays].sort((a, b) => a - b).map((d) => WEEKDAY_SHORT[d - 1].toLocaleLowerCase('fi'));
  const list = days.length > 1 ? `${days.slice(0, -1).join(', ')} ja ${days[days.length - 1]}` : (days[0] ?? '');
  return `${list}${time ? ` klo ${clockText(time)}` : ''}`;
}

/** Esim. "ti ja to klo 17.00 alkaen 9.12." (alku = ensimmäinen toistokerta). */
export function repeatSummary(weekdays: Weekday[], from: ISODate, time?: HHmm | string): string {
  from = firstOccurrence(from, weekdays) ?? from;
  return `${daysText(weekdays, time)} alkaen ${formatDate(from, 'd.M.')}`;
}

/** Viikkorytmin rivi, joka jo toistaa kerran: sama laji ja tarkenne, sama viikonpäivä, voimassa vielä tänään. */
export function rhythmMatch(items: readonly TemplateItem[], src: { activityTypeId: UUID; date: ISODate; label?: string }, today: ISODate): TemplateItem | undefined {
  const wd = isoWeekday(src.date);
  const label = src.label?.trim() ?? '';
  return items.find((i) => i.active && !i.deletedAt && i.activityTypeId === src.activityTypeId && (i.label ?? '') === label && i.weekdays.includes(wd) && (!i.validTo || i.validTo >= today));
}

/** Kerran tiedot viikkorytmin riviksi. */
export interface RepeatSource {
  profileId: UUID;
  activityTypeId: UUID;
  date: ISODate;
  startTime?: HHmm;
  departTime?: HHmm;
  durationMin: number;
  label?: string;
  teamId?: UUID;
}

/**
 * Toista joka viikko jo lisätylle tai kirjatulle kerralle (PlanSheet, SessionEditor): rivi kerran tiedoilla; kerta
 * itse pysyy ennallaan, ja toisto alkaa kerran jälkeisestä päivästä (aikaisintaan tänään).
 */
export function RepeatCard({ source, onDone }: { source: RepeatSource; onDone: () => void }) {
  const toast = useToast();
  const today = todayFn();
  const items = useLiveQuery(() => repo.listTemplateItems(source.profileId), [source.profileId]);
  const [open, setOpen] = useState(false);
  const [weekdays, setWeekdays] = useState<Weekday[]>([isoWeekday(source.date)]);
  const [until, setUntil] = useState('');
  const [time, setTime] = useState<string>(source.startTime ?? '');
  const [duration, setDuration] = useState(String(source.durationMin));
  const [error, setError] = useState<string>();
  if (!items) return null;
  const match = rhythmMatch(items, source, today);
  if (match)
    return (
      <p className="card-sunk flex items-center gap-2 p-3 text-sm text-slate-600">
        <IconCheck size="1rem" className="shrink-0 text-green-700" />
        <span>On jo viikkorytmissä: {daysText(match.weekdays, match.startTime)}</span>
      </p>
    );
  const from = maxDate(addDays(source.date, 1), today);
  const next = firstOccurrence(from, weekdays);

  async function save() {
    const err = repeatError(weekdays, from, until);
    if (err) return setError(err);
    const d = durationSchema.safeParse(duration);
    if (!d.success) return setError(d.error.issues[0].message);
    const startTime = (time || undefined) as HHmm | undefined;
    // Lähtö kotoa (1.1.218) mukaan; jos kellonaikaa muutettiin, lähtö siirtyy saman verran.
    const departTime =
      source.departTime && source.startTime && startTime ? fromMinutes(toMinutes(startTime) - (toMinutes(source.startTime) - toMinutes(source.departTime))) : source.departTime;
    try {
      const item = await repo.createTemplateItem(
        source.profileId,
        { activityTypeId: source.activityTypeId, weekdays, startTime, departTime, durationMin: d.data, validFrom: from, validTo: until || undefined, label: source.label, teamId: source.teamId },
        todayFn(),
      );
      toast(`Lisätty viikkorytmiin: ${repeatSummary(weekdays, from, startTime)}`, { label: 'Kumoa', run: () => repo.deleteTemplateItem(item.id, todayFn()).then(() => {}) });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <div className="card-sunk p-3">
      {!open ? (
        <button type="button" className="w-full text-left text-sm font-medium text-green-800" onClick={() => setOpen(true)}>
          Toista joka viikko (lisää viikkorytmiin)
        </button>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-700">
            Sama laji{source.label ? ' ja tarkenne' : ''} joka viikko. Tämä kerta pysyy ennallaan
            {next ? `; seuraava kerta ${dayLabel(next).replace(/\.$/, '')}.` : '.'}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Kellonaika (valinnainen)">
              <TimeField label="Kellonaika" value={time} onChange={setTime} />
            </Field>
            <Field label="Kesto (min)">
              <input className={inputClass} inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} />
            </Field>
          </div>
          <RepeatFields weekdays={weekdays} onWeekdays={setWeekdays} until={until} onUntil={setUntil} from={from} />
          {error && (
            <p className="text-sm font-medium text-red-700" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => void save()}>
              Lisää viikkorytmiin
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Peruuta
            </Button>
          </div>
        </div>
      )}
    </div>
  );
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
