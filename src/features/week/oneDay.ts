// Päivä kerrallaan -kortin päivä (30.12.2026): PC:n Viikko-näkymän kortti, jossa näkyy viikon päivistä valittu.

import type { ISODate } from '../../domain/types';

/** Avautuva päivä: kuluvalla viikolla tänään, muulla viikolla ensimmäinen kuittaamaton, muuten maanantai. */
export function openingDay(dates: ISODate[], today: ISODate, pending: ReadonlySet<ISODate>): ISODate {
  if (dates.includes(today)) return today;
  return dates.find((d) => pending.has(d)) ?? dates[0];
}

/** Nuolinäppäimen kohde viikon sisällä; undefined = ei siirtoa (reunassa tai muu näppäin). */
export function arrowDay(dates: ISODate[], selected: ISODate, key: string): ISODate | undefined {
  const i = dates.indexOf(selected);
  if (key === 'ArrowRight') return dates[i + 1];
  if (key === 'ArrowLeft') return i > 0 ? dates[i - 1] : undefined;
  if (key === 'Home') return dates[0];
  if (key === 'End') return dates[dates.length - 1];
  return undefined;
}
