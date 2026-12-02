// Esimerkkitilan valmentajan kokeilu (2.12.2026): esimerkin Talviturnaus siirretään tälle päivälle, jolloin
// Pelipäivä-kortti avaa peluutuksen, pelikellon ja taktiikkataulun kuten oikeana pelipäivänä. Vain esimerkissä.
// Sisaruksen samana päivänä ollut peli siirtyy mukana, jotta perheen kalenterin päällekkäisyysesimerkki säilyy
// (1.1.166, auditoinnin B7).

import { db as appDb, type AppDB } from '../db/schema';
import type { ISODate, UUID } from '../domain/types';

const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

/** Pelien alkuajat: ensimmäinen puolen tunnin päästä (5 min tarkkuudella), väli 1 h 40 min, viimeinen viimeistään 23.30. */
export function demoGameTimes(nowMin: number, games: number): string[] {
  const first = Math.ceil((nowMin + 30) / 5) * 5;
  return Array.from({ length: games }, (_, i) => hhmm(Math.min(first + i * 100, 23 * 60 + 30 - (games - 1 - i) * 5)));
}

/** Siirtää esimerkin turnauksen tälle päivälle; palauttaa tapahtuman tunnisteen (ei turnausta: undefined). */
export async function demoGameDayToday(today: ISODate, now = new Date(), db: AppDB = appDb): Promise<UUID | undefined> {
  const f = (await db.fixtures.toArray()).find((r) => r.eventName === 'Talviturnaus' && !r.deletedAt);
  if (!f) return undefined;
  const times = demoGameTimes(now.getHours() * 60 + now.getMinutes(), f.games?.length ?? 1);
  const [h, m] = times[0]!.split(':').map(Number);
  const first = h! * 60 + m!;
  const plan = await db.plannedSessions.get(f.plannedSessionId);
  if (plan && plan.date !== today) {
    const games = new Set((await db.fixtures.toArray()).filter((r) => !r.deletedAt && r.plannedSessionId !== f.plannedSessionId).map((r) => r.plannedSessionId));
    const siblings = (await db.plannedSessions.toArray()).filter((p) => games.has(p.id) && !p.deletedAt && p.date === plan.date && p.profileId !== plan.profileId);
    for (const s of siblings) await db.plannedSessions.update(s.id, { date: today, startTime: hhmm(Math.min(first + 60, 23 * 60)) });
  }
  await db.plannedSessions.update(f.plannedSessionId, { date: today, startTime: hhmm(Math.max(0, first - 30)) });
  await db.fixtures.update(f.plannedSessionId, { games: (f.games ?? []).map((g, i) => ({ ...g, time: times[i]! })) });
  return f.plannedSessionId;
}

/** Onko esimerkin turnaus jo tänään. */
export async function demoGameDayIsToday(today: ISODate, db: AppDB = appDb): Promise<boolean> {
  const f = (await db.fixtures.toArray()).find((r) => r.eventName === 'Talviturnaus' && !r.deletedAt);
  if (!f) return false;
  return (await db.plannedSessions.get(f.plannedSessionId))?.date === today;
}
