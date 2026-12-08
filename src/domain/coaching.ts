// Valmennus (8.12.2026, kaikenikäisille vaihe C): aikuinen valmentaa omaa joukkuettaan. Valmennus-lajin kerrat
// sekä valmennettavan joukkueen (Team.coached) treenit, pelit ja turnaukset eivät ole valmentajan omaa liikuntaa.
// Merkintä (Session.coaching, PlannedSession.coaching) johdetaan lajista ja joukkueesta; db/coaching pitää sen
// ajan tasalla. Liikunnan laskenta ohittaa merkityt kerrat.

import type { ActivityType, Fixture, FootballDetails, PlannedSession, Session, Team, TemplateItem, UUID } from './types';
import { isCoachingType } from './football';

export interface CoachingContext {
  coachedTeams: ReadonlySet<UUID>;
  coachingTypes: ReadonlySet<UUID>;
  /** Viikkorytmin rivin joukkue (TemplateItem.teamId). */
  templateTeam: ReadonlyMap<UUID, UUID | undefined>;
  /** Pelin tai turnauksen joukkue (Fixture.teamId) suunnitellun kerran tunnisteella. */
  fixtureTeam: ReadonlyMap<UUID, UUID | undefined>;
  /** Kuitatun pelin joukkue (FootballDetails.teamId) kerran tunnisteella. */
  detailsTeam: ReadonlyMap<UUID, UUID | undefined>;
}

const live = <T extends { deletedAt?: string }>(rows: readonly T[]): T[] => rows.filter((r) => !r.deletedAt);

export function coachingContext(input: {
  teams: readonly Team[];
  types: readonly ActivityType[];
  templateItems: readonly TemplateItem[];
  fixtures: readonly Fixture[];
  details: readonly FootballDetails[];
}): CoachingContext {
  return {
    coachedTeams: new Set(live(input.teams).filter((t) => t.coached).map((t) => t.id)),
    coachingTypes: new Set(input.types.filter((t) => isCoachingType(t)).map((t) => t.id)),
    templateTeam: new Map(live(input.templateItems).map((i) => [i.id, i.teamId])),
    fixtureTeam: new Map(live(input.fixtures).map((f) => [f.plannedSessionId, f.teamId])),
    detailsTeam: new Map(live(input.details).map((d) => [d.sessionId, d.teamId])),
  };
}

const coachedTeam = (c: CoachingContext, id: UUID | undefined): boolean => !!id && c.coachedTeams.has(id);

/** Suunniteltu kerta on valmennusta: Valmennus-laji tai valmennettavan joukkueen treeni, peli tai turnaus. */
export function planIsCoaching(p: Pick<PlannedSession, 'id' | 'activityTypeId' | 'teamId' | 'templateItemId'>, c: CoachingContext): boolean {
  if (c.coachingTypes.has(p.activityTypeId)) return true;
  if (coachedTeam(c, p.teamId)) return true;
  if (p.templateItemId && coachedTeam(c, c.templateTeam.get(p.templateItemId))) return true;
  return coachedTeam(c, c.fixtureTeam.get(p.id));
}

/**
 * Kuitattu kerta on valmennusta. `plans`: suunnitellut kerrat tunnisteella (kerran oma suunnitelma).
 * Treeniin linkitetty verryttely seuraa treeniä (`sessions`).
 */
export function sessionIsCoaching(
  s: Pick<Session, 'id' | 'activityTypeId' | 'teamId' | 'plannedSessionId' | 'linkedTo'>,
  c: CoachingContext,
  plans: ReadonlyMap<UUID, PlannedSession>,
  sessions?: ReadonlyMap<UUID, Session>,
): boolean {
  if (c.coachingTypes.has(s.activityTypeId)) return true;
  if (coachedTeam(c, s.teamId) || coachedTeam(c, c.detailsTeam.get(s.id))) return true;
  const plan = s.plannedSessionId ? plans.get(s.plannedSessionId) : undefined;
  if (plan && planIsCoaching(plan, c)) return true;
  if (s.linkedTo && sessions) {
    const parent = sessions.get(s.linkedTo);
    if (parent && parent.id !== s.id) return sessionIsCoaching({ ...parent, linkedTo: undefined }, c, plans);
  }
  return false;
}

/** Valmentajan oma liikunta: valmennuskerrat pois. */
export function ownSessions<T extends { coaching?: true }>(rows: readonly T[]): T[] {
  return rows.some((r) => r.coaching) ? rows.filter((r) => !r.coaching) : (rows as T[]);
}
