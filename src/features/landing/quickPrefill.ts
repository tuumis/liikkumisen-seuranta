// Pikatestin vastaukset sovelluksen aloitukseen (18.11.2026). Vain muistissa: ei tallenneta mihinkään,
// joten ne katoavat sivun latauksessa. Aloitus tyhjentää ne lopuksi.
// 8.12.2026: aloitus kuuntelee muutoksia, jotta Etusivulle-painikkeen jälkeen tehty pikatesti päivittyy
// taustalla auki olevaan aloitukseen.

import { useSyncExternalStore } from 'react';
import type { QuickPrefill } from '../../domain/quickCheck';

let pending: QuickPrefill | undefined;
const listeners = new Set<() => void>();

export function setQuickPrefill(p: QuickPrefill | undefined): void {
  pending = p;
  for (const l of listeners) l();
}

export function getQuickPrefill(): QuickPrefill | undefined {
  return pending;
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Pikatestin esitäyttö; päivittyy, kun pikatesti tehdään uudelleen. */
export function useQuickPrefill(): QuickPrefill | undefined {
  return useSyncExternalStore(subscribe, getQuickPrefill, getQuickPrefill);
}
