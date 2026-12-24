// Päivän kortin pyyhkäisyohje puhelimella (24.12.2026): näkyy, kunnes päivää on vaihdettu pyyhkäisemällä kolme kertaa
// tai ohje on kuitattu painikkeesta Selvä. Laitekohtainen; samat eleet kerrotaan myös Ohjeessa.

import { useState } from 'react';

const KEY = 'dayGestures';
const LEARNED = 3;

function read(): number {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

export function useGestureHint(): { show: boolean; used: () => void; hide: () => void } {
  const [n, setN] = useState(read);
  const save = (next: number) => {
    setN(next);
    try {
      localStorage.setItem(KEY, String(next));
    } catch {
      /* ei muistia: ohje palaa seuraavalla kerralla */
    }
  };
  return { show: n < LEARNED, used: () => n < LEARNED && save(n + 1), hide: () => save(LEARNED) };
}
