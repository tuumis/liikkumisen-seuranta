// Päivänauha (19.11.2026, käyttäjän toive: "mobiililla joutuu scrollaamaan että löytää päivän jossa mennään").
// Puhelimella ja tabletilla viikon valitsimen tilalla: viikon vaihto nuolilla ja viikon seitsemän päivää.
// Valitun päivän kortti näkyy heti nauhan alla (WeekView), joten päivä löytyy ilman vieritystä.
// PC:llä sama nauha on Päivä kerrallaan -kortissa (30.12.2026).

import { useRef, type KeyboardEvent } from 'react';
import type { DayName } from '../../domain/holidays';
import type { ISODate } from '../../domain/types';
import { formatDate } from '../../ui/format';
import { IconCheck, IconChevronLeft, IconChevronRight } from '../../ui/icons';
import { arrowDay } from './oneDay';

/** Päivän tila nauhassa: suositus täyttyi, liikuntaa mutta vajaa, suunniteltua tulossa tai ei mitään. */
export type StripState = 'met' | 'some' | 'plan' | 'none';

export interface StripDay {
  date: ISODate;
  state: StripState;
  /** Kuittaamattomat suunnitelmat (päättyneet). */
  pending: number;
  /** Pyhäpäivä tai lomajakso (24.12.2026): pyhäpäivän numero punaisena, nimi on valitun päivän kortissa. */
  name?: DayName;
}

const STATE_LABEL: Record<StripState, string> = {
  met: 'suositus täyttyi',
  some: 'liikuntaa kirjattu',
  plan: 'suunniteltua tulossa',
  none: '',
};

export function DayStrip({
  days,
  today,
  selected,
  onSelect,
  nav,
}: {
  days: StripDay[];
  today: ISODate;
  selected: ISODate;
  onSelect: (d: ISODate) => void;
  /** Viikon valitsin nauhan yllä (puhelin); PC:llä se on sivun otsikkorivillä. */
  nav?: { week: number; start: ISODate; end: ISODate; onPrev: () => void; onNext: () => void };
}) {
  const group = useRef<HTMLDivElement>(null);
  // Nuolinäppäimet vaihtavat päivää, kun nauha on kohdistettuna (muualla ne vaihtavat viikkoa).
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation();
    const dates = days.map((d) => d.date);
    const to = arrowDay(dates, selected, e.key);
    if (!to) return;
    onSelect(to);
    (group.current?.children[dates.indexOf(to)] as HTMLElement | undefined)?.focus();
  };
  return (
    <div className="card anim-fade rounded-[1.5rem] p-2">
      {nav && (
      <div className="flex items-center gap-1">
        <button type="button" onClick={nav.onPrev} className="press hit flex size-9 items-center justify-center rounded-xl text-slate-600 hover:bg-[var(--surface-sunk)] hover:text-slate-900" aria-label="Edellinen viikko">
          <IconChevronLeft />
        </button>
        <div className="min-w-0 flex-1 truncate text-center text-sm font-bold text-slate-900">
          <span className="mr-2 text-2xs uppercase tracking-[0.14em] text-slate-500">Viikko {nav.week}</span>
          {formatDate(nav.start, 'd.M.')} – {formatDate(nav.end, 'd.M.yyyy')}
        </div>
        <button type="button" onClick={nav.onNext} className="press hit flex size-9 items-center justify-center rounded-xl text-slate-600 hover:bg-[var(--surface-sunk)] hover:text-slate-900" aria-label="Seuraava viikko">
          <IconChevronRight />
        </button>
      </div>
      )}
      <div ref={group} className={`grid grid-cols-7 gap-0.5 ${nav ? 'mt-1' : ''}`} role="radiogroup" aria-label="Viikon päivät" onKeyDown={onKeyDown}>
        {days.map((d) => {
          const on = d.date === selected;
          const isToday = d.date === today;
          const future = d.date > today;
          const wd = formatDate(d.date, 'cccccc').toUpperCase();
          const label = [formatDate(d.date, 'cccc d.M.'), isToday ? 'tänään' : '', d.name?.label ?? '', STATE_LABEL[d.state], d.pending ? `${d.pending} kuittaamatta` : ''].filter(Boolean).join(', ');
          return (
            <button
              key={d.date}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              aria-label={label}
              onClick={() => onSelect(d.date)}
              className={`press relative flex min-h-[4.6rem] flex-col items-center justify-center gap-1 rounded-2xl leading-none transition-colors ${
                on
                  ? 'bg-green-700 text-white shadow-[0_6px_14px_-6px_rgb(var(--accent-rgb)/0.7)]'
                  : isToday
                    ? 'bg-[var(--surface-sunk)] text-slate-900 ring-2 ring-inset ring-green-700/60'
                    : `${future ? 'text-slate-600' : 'text-slate-800'} hover:bg-[var(--surface-sunk)]`
              }`}
            >
              <span className="text-2xs font-bold tracking-wider opacity-90">{wd}</span>
              <span className={`stat text-lg font-semibold ${d.name?.pub && !on ? 'text-red-700' : ''}`}>{Number(d.date.slice(8, 10))}</span>
              <span className="flex h-4 items-center" aria-hidden>
                {d.state === 'met' ? (
                  <span className={`flex size-4 items-center justify-center rounded-full ${on ? 'bg-[#ffffff40]' : 'bg-green-700'} text-white`}>
                    <IconCheck size="0.6rem" strokeWidth={3.4} />
                  </span>
                ) : d.state === 'some' ? (
                  <span className={`size-2 rounded-full ${on ? 'bg-[#ffffff] opacity-80' : 'bg-green-700 opacity-55'}`} />
                ) : d.state === 'plan' ? (
                  <span className={`size-2 rounded-full border-2 ${on ? 'border-[#ffffff]' : 'border-slate-400'}`} />
                ) : null}
              </span>
              {d.pending > 0 && (
                <span className="absolute -top-1 right-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-400 px-1 text-2xs font-bold tabular-nums text-amber-950" aria-hidden>
                  {d.pending}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
