// Valmennusmerkinnät ajan tasalle (8.12.2026): kun joukkueet, viikkorytmi, pelit tai kerrat muuttuvat (myös
// synkronoinnissa), merkinnät lasketaan uudelleen hetken viiveellä. Laskenta kirjoittaa vain muuttuneet rivit,
// joten toinen kierros ei muuta mitään.

import { useEffect } from 'react';
import { liveQuery } from 'dexie';
import { db } from '../../db/schema';
import { repo } from '../../db/repositories';

export function useCoachingSync(ready: boolean): void {
  useEffect(() => {
    if (!ready) return;
    let timer: number | undefined;
    let running = false;
    let again = false;
    const run = async () => {
      if (running) {
        again = true;
        return;
      }
      running = true;
      try {
        await repo.syncCoachingFlags();
      } catch {
        /* seuraava muutos yrittää uudelleen */
      } finally {
        running = false;
        if (again) {
          again = false;
          void run();
        }
      }
    };
    const sub = liveQuery(() =>
      Promise.all([
        db.teams.toCollection().primaryKeys(),
        db.templateItems.toCollection().primaryKeys(),
        db.fixtures.toCollection().primaryKeys(),
        db.footballDetails.toCollection().primaryKeys(),
        db.plannedSessions.toCollection().primaryKeys(),
        db.sessions.toCollection().primaryKeys(),
      ]),
    ).subscribe({
      next: () => {
        window.clearTimeout(timer);
        timer = window.setTimeout(() => void run(), 250);
      },
      error: () => undefined,
    });
    return () => {
      window.clearTimeout(timer);
      sub.unsubscribe();
    };
  }, [ready]);
}
