// Suositusryhmän vaihtuminen iän mukana (25.12.2026): muistutus asioista, jotka eivät muutu itsestään
// (arkiliikunnan arvio, viikkorytmin koululiikunta ja unirytmi). Puhtaat apufunktiot.

import { addDays, timestampToLocalDate } from './dates';
import { activeEstimate } from './aggregate';
import { recommendationGroup } from './groups';
import type { Category, Estimate, ISODate, Profile, RecommendationGroup, TemplateItem } from './types';

/** Muistutus näkyy enintään näin monta päivää vaihtumisesta. */
export const GROUP_CHANGE_DAYS = 60;

export interface GroupChange {
  from: RecommendationGroup;
  to: RecommendationGroup;
  /** Ensimmäinen päivä uudessa ryhmässä. */
  date: ISODate;
}

type ChangeProfile = Pick<Profile, 'birthYear' | 'birthMonth' | 'schoolStart' | 'groupOverride' | 'createdAt' | 'groupChangeSeen'>;

/**
 * Viimeisin ryhmän vaihtuminen, josta muistutetaan. Ei muistutusta, jos ryhmä on valittu käsin, profiili on luotu vasta
 * vaihtumisen jälkeen (tiedot annettiin jo uuden ryhmän mukaan) tai muistutus on kuitattu.
 */
export function pendingGroupChange(p: ChangeProfile, today: ISODate): GroupChange | null {
  const to = recommendationGroup(p, today);
  let date = today;
  for (let i = 0; i < GROUP_CHANGE_DAYS; i++) {
    const before = addDays(date, -1);
    const from = recommendationGroup(p, before);
    if (from !== to) {
      if (timestampToLocalDate(p.createdAt) >= date || (p.groupChangeSeen && p.groupChangeSeen >= date)) return null;
      return { from, to, date };
    }
    date = before;
  }
  return null;
}

export interface GroupChangeState {
  /** Edellisen ryhmän arvio on yhä voimassa (päiväkoti koululaisella, välitunnit aikuisella). */
  oldEstimate: boolean;
  /** Uuden ryhmän arkiliikunta on arviossa. */
  newEstimate: boolean;
  /** Viikkorytmissä on koululiikuntaa. */
  schoolPe: boolean;
}

export function groupChangeState(to: RecommendationGroup, estimates: Estimate[], items: TemplateItem[], categoryOf: (typeId: string) => Category | undefined, today: ISODate): GroupChangeState {
  const has = (c: Category) => !!activeEstimate(estimates, c, today);
  return {
    oldEstimate: has('daycare') || (to === 'adult' && has('school_recess')),
    newEstimate: to === 'adult' ? has('commute') || has('self_directed') || has('other') : has('school_recess'),
    schoolPe: items.some((t) => t.active && (!t.validTo || t.validTo >= today) && categoryOf(t.activityTypeId) === 'school_pe'),
  };
}
