import { useEffect, useState } from 'react';
import { localDateOf } from '../domain/dates';
import type { ISODate } from '../domain/types';

/** Tämän päivän paikallinen päivämäärä. */
export const today = (): ISODate => localDateOf(new Date());

/**
 * Tämä päivä, joka vaihtuu myös sovelluksen ollessa auki (1.1.218): tarkistus kerran minuutissa ja aina, kun
 * sovellukseen palataan. Käytetään sovelluksen juuressa, jolloin kaikki näkymät piirtyvät uudelleen uudelle päivälle.
 */
export function useToday(): ISODate {
  const [d, setD] = useState(today);
  useEffect(() => {
    const check = () => setD(today());
    const onVisible = () => {
      if (document.visibilityState === 'visible') check();
    };
    check();
    const id = window.setInterval(check, 60_000);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', check);
    window.addEventListener('focus', check);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', check);
      window.removeEventListener('focus', check);
    };
  }, []);
  return d;
}

/**
 * Päivän vaihtuminen näkymän tilaan: `onChange` ajetaan piirron aikana (React: tilan korjaus piirrossa), joten vanha
 * päivä ei välähdä. Kutsuja saa asettaa vain omaa tilaansa.
 */
export function useDayRollover(now: ISODate, onChange: (prev: ISODate) => void): void {
  const [seen, setSeen] = useState(now);
  if (seen === now) return;
  setSeen(now);
  onChange(seen);
}
