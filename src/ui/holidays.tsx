// Pyhäpäivien ja lomajaksojen nimet kalentereissa (24.12.2026). Sama haku kaikille näkymille, jotta päivä on nimetty
// samoin viikolla, kuukaudessa ja pelikalenterissa.

import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { dayNames, holidayList, type DayName } from '../domain/holidays';
import { softLabel } from '../domain/publicHolidays';
import type { ISODate, UUID } from '../domain/types';
import { repo } from '../db/repositories';
import { formatDate } from './format';

const EMPTY = new Map<ISODate, DayName>();

export function useDayNames(profileId: UUID | undefined, from: ISODate, to: ISODate): Map<ISODate, DayName> {
  const settings = useLiveQuery(() => repo.getSettings(), []);
  return useMemo(() => (settings && profileId ? dayNames(settings, profileId, from, to) : EMPTY), [settings, profileId, from, to]);
}

/** Nimi kalenteriruudun kulmaan (leveä näyttö); puhelimella nimet ovat luettelossa kalenterin alla. */
export function CellDayName({ name, dim }: { name?: DayName; dim?: boolean }) {
  if (!name?.lead) return null;
  return (
    <span className={`-mr-0.5 line-clamp-3 min-w-0 flex-1 pt-0.5 text-right text-2xs font-medium leading-tight [overflow-wrap:anywhere] max-sm:hidden ${name.pub ? 'text-red-700' : 'text-slate-600'} ${dim ? 'opacity-60' : ''}`} title={name.label}>
      {softLabel(name.label)}
    </span>
  );
}

/** Kuukauden pyhäpäivät ja lomajaksot luettelona kalenterin alla. */
export function HolidayLegend({ profileId, from, to }: { profileId: UUID; from: ISODate; to: ISODate }) {
  const settings = useLiveQuery(() => repo.getSettings(), []);
  const list = settings ? holidayList(settings, profileId, from, to) : [];
  if (!list.length) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600 sm:hidden" aria-label="Pyhäpäivät ja lomat">
      {list.map((h) => (
        <li key={`${h.start}-${h.label}`}>
          <span className={`font-semibold tabular-nums ${h.pub ? 'text-red-700' : 'text-slate-800'}`}>{h.start === h.end ? formatDate(h.start, 'd.M.') : `${formatDate(h.start, 'd.M.')}–${formatDate(h.end, 'd.M.')}`}</span> {h.pub ? h.label.toLowerCase() : h.label}
        </li>
      ))}
    </ul>
  );
}
