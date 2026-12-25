// Vahvistamaton arkiliikunta "Kuittaa kerrat" -listaan (25.12.2026): viimeiset 7 päivää eiliseen asti ja tämä päivä
// illasta alkaen. Arvio lasketaan lukuihin ilman vahvistustakin, joten sitä ei lasketa kuittaamattomien määrään.

import { trackingStart } from '../../domain/aggregate';
import { addDays } from '../../domain/dates';
import { holidayDates } from '../../domain/holidays';
import { weeklyHours } from '../../domain/hours';
import type { ActivityType, Category, ISODate, PlannedSession, Profile } from '../../domain/types';
import { repo } from '../../db/repositories';

export const ARKI_DAYS = 7;
/** Tämän päivän arkiliikunta kuitattavaksi klo 18 alkaen (päiväkortissa ✓ on koko päivän). */
export const ARKI_TODAY_FROM_MIN = 18 * 60;

export interface ArkiDay {
  date: ISODate;
  min: number;
  categories: Category[];
}

export async function loadPendingArki(profile: Profile, today: ISODate, nowMin: number): Promise<ArkiDay[]> {
  const start = addDays(today, -ARKI_DAYS);
  const end = nowMin >= ARKI_TODAY_FROM_MIN ? today : addDays(today, -1);
  const [sessions, estimates, flags, types, settings] = await Promise.all([
    repo.sessionsInRange(profile.id, start, end),
    repo.listEstimates(profile.id),
    repo.dayFlagsInRange(profile.id, start, end),
    repo.listActivityTypes({ includeArchived: true }),
    repo.getSettings(),
  ]);
  return weeklyHours({
    period: { kind: 'week', start, end },
    sessions: sessions.filter((s) => !s.coaching),
    planned: [],
    estimates,
    flags,
    types: new Map(types.map((t) => [t.id, t])),
    today,
    holidays: holidayDates(settings, profile.id, start, end),
    trackingStart: trackingStart(profile),
  })
    .days.filter((d) => d.pendingEstimateMin > 0)
    .map((d) => ({ date: d.date, min: d.pendingEstimateMin, categories: d.pendingEstimateCategories }));
}

export interface ReviewDay {
  date: ISODate;
  plans: PlannedSession[];
  arki?: ArkiDay;
}

/** Kuitattavat päivittäin vanhimmasta alkaen; ilmoituksen kerran päivä ja kerta ensimmäisenä. */
export function reviewDays(plans: PlannedSession[], arki: ArkiDay[], focusPlanId?: string): ReviewDay[] {
  const byDate = new Map<ISODate, ReviewDay>();
  const day = (date: ISODate) => {
    let d = byDate.get(date);
    if (!d) byDate.set(date, (d = { date, plans: [] }));
    return d;
  };
  for (const p of plans) {
    const d = day(p.date);
    if (p.id === focusPlanId) d.plans.unshift(p);
    else d.plans.push(p);
  }
  for (const a of arki) day(a.date).arki = a;
  const focusDate = plans.find((p) => p.id === focusPlanId)?.date;
  return [...byDate.values()].sort((a, b) => Number(b.date === focusDate) - Number(a.date === focusDate) || a.date.localeCompare(b.date));
}

/** "Koko päivä" kuittaa nämä: ei pelejä, turnauksia eikä harjoituspelejä, joihin kirjataan tulos. */
export function quickPlans(plans: PlannedSession[], types: ReadonlyMap<string, Pick<ActivityType, 'usesPlayedMinutes'>>): PlannedSession[] {
  return plans.filter((p) => !types.get(p.activityTypeId)?.usesPlayedMinutes && p.activityTypeId !== 't:football_friendly');
}

/** Seuraava henkilö, jolla on kuittaamattomia kertoja (järjestyksessä nykyisen jälkeen). */
export function nextToReview<P extends { id: string }>(profiles: P[], currentId: string, counts: ReadonlyMap<string, number>): P | undefined {
  const i = profiles.findIndex((p) => p.id === currentId);
  return [...profiles.slice(i + 1), ...profiles.slice(0, Math.max(0, i))].find((p) => p.id !== currentId && (counts.get(p.id) ?? 0) > 0);
}
