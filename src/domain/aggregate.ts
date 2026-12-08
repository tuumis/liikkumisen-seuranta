// Päiväkooste ja jakson arviointi (SPEC 3, 7.1–7.8).

import { datesBetween, timestampToLocalDate } from './dates';
import { estimateBaseMin } from './holidays';
import { addMinutes, minutesFromShares, mvpaOf, totalOf, ZERO_MINUTES } from './intensity';
import { APP_INTERPRETATIONS, RECOMMENDATIONS } from './recommendations';
import type {
  ActivityType,
  AdultEvaluation,
  Category,
  CategoryTotals,
  DataQuality,
  DayFlag,
  DayTotals,
  DualMeasure,
  EarlyYearsEvaluation,
  Estimate,
  IntensityMinutes,
  ISODate,
  Measure,
  Period,
  PeriodEvaluation,
  Profile,
  RecommendationGroup,
  SchoolAgeEvaluation,
  Session,
  Settings,
  Status,
  UUID,
} from './types';

const EPS = 1e-9;

// ---------- perusarvio ----------

/** Päiväkodiksi nimetty arvio tai vahvistus (tupla päiväkodin tunnistus, 17.11.2026); ä-kirjaimen koodaus ei vaikuta. */
export const isDaycareLabel = (label: string | undefined): boolean => /päiväko|varhaiskasv|päiväho|tarha/i.test((label ?? '').normalize('NFC'));

/**
 * Kerran kategoria. Treenin verryttely (linkedTo, esim. "Jalkapallo – omatoiminen") kuuluu treeniin ja
 * lasketaan Harrastukseen sen kanssa, ettei se korvaa päivän omaehtoisen liikunnan arviota (17.11.2026).
 */
export function sessionCategory(s: Pick<Session, 'activityTypeId' | 'linkedTo'>, types: ReadonlyMap<UUID, ActivityType>): Category {
  return s.linkedTo ? 'hobby' : (types.get(s.activityTypeId)?.category ?? 'other');
}

/**
 * Korvaako kerta saman kategorian arkiliikunnan arvion (8.12.2026, käyttäjän päätös): vain arkiliikunnan oma
 * vahvistus (vahvistettu, muutettu tai "ei tänä päivänä"). Muut kirjatut kerrat, esim. liikuntapuisto, leikki tai
 * omatoiminen lajiharjoittelu, tulevat arvion rinnalle: arkiliikuntarivi ei katoa, vaan käyttäjä kuittaa sen itse.
 * Aiemmin (17.11.2026) muut kuin lajiharjoittelu korvasivat arvion, mikä poisti päivän arkiliikuntarivin.
 */
export function replacesEstimate(s: Session): boolean {
  return isEstimateConfirmation(s);
}

/** Onko perusarvio voimassa päivänä d (validFrom ≤ d ≤ validTo, molemmat mukaan luettuina). */
export function isEstimateValidOn(e: Estimate, d: ISODate): boolean {
  return !e.deletedAt && e.validFrom <= d && (e.validTo === undefined || d <= e.validTo);
}

/** Kategorian voimassa oleva arvio; päällekkäisistä uusin validFrom (sitten updatedAt) voittaa. */
export function activeEstimate(estimates: Estimate[], category: Category, d: ISODate): Estimate | undefined {
  let best: Estimate | undefined;
  for (const e of estimates) {
    if (e.category !== category || !isEstimateValidOn(e, d)) continue;
    if (
      !best ||
      e.validFrom > best.validFrom ||
      (e.validFrom === best.validFrom && e.updatedAt > best.updatedAt)
    ) {
      best = e;
    }
  }
  return best;
}

/** Arvion minuutit päivälle: arki- tai viikonloppuarvo (lomapäivä = viikonloppu) × tehoprofiili, Math.round. */
export function estimateMinutes(e: Estimate, d: ISODate, holiday = false): IntensityMinutes {
  return minutesFromShares(estimateBaseMin(e, d, holiday), e.shares);
}

// ---------- 7.1 päiväkooste ----------

/**
 * Päiväkooste profiilin yhdelle päivälle. Kutsuja antaa saman profiilin kerrat
 * ja arviot; muiden päivien kerrat ja poistomerkityt tietueet ohitetaan.
 *
 * Korvausperiaate (8.12.2026): kategorian perusarvio väistyy vain arkiliikunnan
 * vahvistukselta; muut kirjaukset lasketaan arvion rinnalle. Perusarvio ei koskaan
 * tuota rasittavaa eikä vahvistavaa päivää.
 */
/**
 * Kategoriat, joita ei kirjata omina kertoinaan, kun profiililla on niille arkiliikunnan arvio.
 * 13.11.2026 välitunnit olivat vain arkiliikunnassa; 14.11.2026 käyttäjä palautti ne kirjattaviksi
 * (kirjaus korvaa sen päivän välituntiarvion tavalliseen tapaan), joten lista on tyhjä. Lajit voi
 * nyt piilottaa profiilikohtaisesti (Profile.hiddenTypeIds).
 */
export const ESTIMATE_ONLY_CATEGORIES: readonly Category[] = Object.freeze([]);

/** Arkiliikunnan päiväkohtainen vahvistus (myös ennen merkintäkenttää tehdyt, tunnistetaan muistiinpanosta). */
export function isEstimateConfirmation(s: Session): boolean {
  if (s.estimateConfirmed) return true;
  return s.effort === 0 && !s.muscle && !s.bone && (s.note === 'Arkiliikunta vahvistettu' || s.note === 'Ei arkiliikuntaa tänä päivänä');
}

export function dayTotals(
  date: ISODate,
  sessions: Session[],
  estimates: Estimate[],
  types: Map<UUID, ActivityType>,
  /** Lomapäivä: perusarvio viikonlopun arvoilla. */
  holiday = false,
): DayTotals {
  const byCategory: Partial<Record<Category, CategoryTotals>> = {};
  let logged: IntensityMinutes = { ...ZERO_MINUTES };
  let muscle = false;
  let bone = false;
  let sessionCount = 0;
  let confirmations = 0;
  let confirmedMvpa = 0;
  let sessionVigorous = 0;
  let moving = 0;
  // Kategoriat, joiden arvion arkiliikunnan vahvistus korvaa (muut kerrat tulevat arvion rinnalle, 8.12.2026).
  const replaced = new Set<Category>();

  for (const s of sessions) {
    // Valmennus (8.12.2026) ei ole valmentajan omaa liikuntaa.
    if (s.date !== date || s.deletedAt || s.coaching) continue;
    if (isEstimateConfirmation(s)) confirmedMvpa += mvpaOf(s.minutes);
    const category = sessionCategory(s, types);
    if (replacesEstimate(s)) replaced.add(category);
    logged = addMinutes(logged, s.minutes);
    moving += Math.max(0, s.durationMin);
    const prev = byCategory[category];
    byCategory[category] = {
      source: 'logged',
      minutes: addMinutes(prev?.minutes ?? ZERO_MINUTES, s.minutes),
      durationMin: (prev?.durationMin ?? 0) + Math.max(0, s.durationMin),
    };
    muscle ||= s.muscle;
    bone ||= s.bone;
    // Kerta = oma liikuntakerta: arkiliikunnan vahvistus ei ole kerta, treenin verryttely kuuluu treeniin (17.11.2026).
    if (isEstimateConfirmation(s)) confirmations++;
    else {
      sessionVigorous += s.minutes.vigorous;
      if (!s.linkedTo) sessionCount++;
    }
  }

  let estimate: IntensityMinutes = { ...ZERO_MINUTES };
  let estimateMoving = 0;
  const estimatedCategories: Category[] = [];
  const validEstimates = estimates.filter((e) => isEstimateValidOn(e, date));
  const categories = [...new Set(validEstimates.map((e) => e.category))];
  for (const c of categories) {
    if (replaced.has(c)) continue; // kirjaukset korvaavat arvion
    const e = activeEstimate(validEstimates, c, date);
    if (!e) continue;
    const m = estimateMinutes(e, date, holiday);
    const base = Math.max(0, estimateBaseMin(e, date, holiday));
    estimate = addMinutes(estimate, m);
    estimateMoving += base;
    const prev = byCategory[c];
    // Lajiharjoittelu kirjattu samaan kategoriaan: kirjattu ja arvio rinnakkain.
    byCategory[c] = prev ? { ...prev, addedEstimate: { minutes: m, durationMin: base } } : { source: 'estimate', minutes: m, durationMin: base };
    estimatedCategories.push(c);
  }

  const combined = addMinutes(logged, estimate);
  return {
    date,
    logged,
    estimate,
    combined,
    mvpa: mvpaOf(logged),
    mvpaCombined: mvpaOf(combined),
    total: totalOf(logged),
    totalCombined: totalOf(combined),
    moving,
    movingCombined: moving + estimateMoving,
    muscle,
    bone,
    sessionCount,
    confirmations,
    sessionVigorous,
    estimatedCategories,
    confirmedMvpa,
    estimateAvailable: validEstimates.length > 0,
    byCategory,
  };
}

// ---------- 7.2 kelvolliset päivät ----------

/** Seurannan alku = käyttäjän asettama päivä tai profiilin luontipäivä (paikallinen päivä). */
export function trackingStart(profile: Pick<Profile, 'createdAt' | 'trackingStart'>): ISODate {
  return profile.trackingStart ?? timestampToLocalDate(profile.createdAt);
}

/**
 * Jakson kelvolliset päivät: ≤ tänään, ≥ seurannan alku eikä DayFlag-merkintää.
 */
export function validDays(
  period: Period,
  profile: Pick<Profile, 'id' | 'createdAt' | 'trackingStart'>,
  flags: DayFlag[],
  today: ISODate,
): ISODate[] {
  const start = trackingStart(profile);
  const flagged = new Set(flags.filter((f) => f.profileId === profile.id && !f.deletedAt).map((f) => f.date));
  return datesBetween(period.start, period.end).filter((d) => d <= today && d >= start && !flagged.has(d));
}

// ---------- 7.7 tila ----------

export function statusOf(actual: number, target: number): Status {
  const ratio = target > 0 ? actual / target : 1;
  if (ratio >= 1 - EPS) return 'met';
  if (ratio >= APP_INTERPRETATIONS.NEAR_THRESHOLD - EPS) return 'near';
  return 'below';
}

export function measure(actual: number, target: number): Measure {
  return {
    actual,
    target,
    ratio: target > 0 ? actual / target : 1,
    status: statusOf(actual, target),
    shortfall: Math.max(0, target - actual),
  };
}

function dual(logged: number, combined: number, target: number): DualMeasure {
  return { logged: measure(logged, target), combined: measure(combined, target) };
}

// ---------- 7.8 datan laatu ----------

/** Arvion osuus = (MVPA* − MVPA) / MVPA*; 0, kun MVPA* = 0. */
export function estimateShare(mvpaLogged: number, mvpaCombined: number): number {
  return mvpaCombined > 0 ? (mvpaCombined - mvpaLogged) / mvpaCombined : 0;
}

/**
 * Rasittava päivä: kertojen rasittava ≥ raja. Arkiliikunta ei tuota rasittavaa päivää, ei myöskään
 * vahvistettuna (17.11.2026), koska vahvistus on arvion vahvistus eikä erillinen liikuntakerta.
 */
export const isVigorousDay = (d: Pick<DayTotals, 'sessionVigorous'>, min: number): boolean => d.sessionVigorous >= min;

/** Onko päivälle kirjattu jotain: kerta tai arkiliikunnan vahvistus (kattavuus 7.8). */
export const hasLoggedData = (d: Pick<DayTotals, 'sessionCount' | 'confirmations'>): boolean => d.sessionCount > 0 || d.confirmations > 0;

export function dataQuality(days: DayTotals[]): DataQuality {
  const n = days.length;
  const covered = days.filter(hasLoggedData).length;
  const coverage = n > 0 ? covered / n : 0;
  const sumLogged = days.reduce((a, d) => a + d.mvpa, 0);
  const sumCombined = days.reduce((a, d) => a + d.mvpaCombined, 0);
  const hasEstimates = days.some((d) => d.estimateAvailable);
  return {
    coverage,
    estimateShare: estimateShare(sumLogged, sumCombined),
    lowData: coverage < APP_INTERPRETATIONS.LOW_COVERAGE && !hasEstimates,
  };
}

// ---------- 7.3–7.5 jakson arviointi ----------

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

function evaluateSchoolAge(days: DayTotals[], settings: Settings): SchoolAgeEvaluation {
  const r = RECOMMENDATIONS.school_age;
  const n = days.length;
  const target = r.mvpaAvgMinPerDay.value;
  return {
    mvpaAvg: dual(sum(days.map((d) => d.mvpa)) / n, sum(days.map((d) => d.mvpaCombined)) / n, target),
    activeDays: {
      logged: days.filter((d) => d.mvpa >= target).length,
      combined: days.filter((d) => d.mvpaCombined >= target).length,
    },
    // Päivämäärämittarit vain kirjatuista.
    vigorousDays: measure(
      days.filter((d) => isVigorousDay(d, settings.vigorousDayMin)).length,
      r.vigorousDaysPerWeek.value,
    ),
    muscleDays: measure(days.filter((d) => d.muscle).length, r.muscleDaysPerWeek.value),
    boneDays: measure(days.filter((d) => d.bone).length, r.boneDaysPerWeek.value),
  };
}

/**
 * Täyttyykö alle kouluikäisen päiväsuositus: liikuttu kesto ≥ 180 min ja vauhdikas (reipas + rasittava) ≥ 60 min.
 * Kesto lasketaan kertojen ja arkiliikunnan minuuteista (ei tehoprofiilin kevyt+reipas+rasittava-osuudesta),
 * koska suositus koskee kaikkea liikkumista leikkeineen ja taukoineen (käyttäjän päätös 14.11.2026).
 */
export function earlyYearsDayMet(moving: number, mvpa: number): boolean {
  const r = RECOMMENDATIONS.early_years;
  return moving >= r.totalMinPerDay.value - EPS && mvpa >= r.mvpaMinPerDay.value - EPS;
}

/** Päivän kooste alle kouluikäisen suositusta vasten (kirjattu tai yhdistetty). */
export function earlyYearsDay(d: DayTotals, combined = true): { moving: number; mvpa: number; met: boolean } {
  const moving = combined ? d.movingCombined : d.moving;
  const mvpa = combined ? d.mvpaCombined : d.mvpa;
  return { moving, mvpa, met: earlyYearsDayMet(moving, mvpa) };
}

/** Päiväkodin osuus päivästä (Liikkuva varhaiskasvatus: ≥ 2 h, josta ≥ 40 min reipasta ja rasittavaa). */
export function daycareDay(d: DayTotals): { moving: number; mvpa: number; met: boolean } | null {
  const c = d.byCategory.daycare;
  if (!c) return null;
  const r = RECOMMENDATIONS.early_years;
  const mvpa = mvpaOf(c.minutes);
  return { moving: c.durationMin, mvpa, met: c.durationMin >= r.daycareMinPerDay.value - EPS && mvpa >= r.daycareMvpaMinPerDay.value - EPS };
}

function evaluateEarlyYears(days: DayTotals[]): EarlyYearsEvaluation {
  const r = RECOMMENDATIONS.early_years;
  const n = days.length;
  return {
    // Tila täyttyneiden päivien osuudesta (vahvistettu tulkinta).
    daysMet: dual(
      days.filter((d) => earlyYearsDayMet(d.moving, d.mvpa)).length,
      days.filter((d) => earlyYearsDayMet(d.movingCombined, d.mvpaCombined)).length,
      n,
    ),
    // Liikkuminen kestona (ks. earlyYearsDayMet).
    totalAvg: dual(sum(days.map((d) => d.moving)) / n, sum(days.map((d) => d.movingCombined)) / n, r.totalMinPerDay.value),
    mvpaAvg: dual(sum(days.map((d) => d.mvpa)) / n, sum(days.map((d) => d.mvpaCombined)) / n, r.mvpaMinPerDay.value),
  };
}

function evaluateAdult(days: DayTotals[]): AdultEvaluation {
  const r = RECOMMENDATIONS.adult;
  const n = days.length;
  const k = r.vigorousWeight.value;
  const w = (mins: IntensityMinutes[]) => sum(mins.map((m) => m.moderate)) + k * sum(mins.map((m) => m.vigorous));
  const target = (r.weightedMinPerWeek.value * n) / 7; // kesken olevalla viikolla osaviikon tavoite
  return {
    weighted: dual(w(days.map((d) => d.logged)), w(days.map((d) => d.combined)), target),
    // Erillisinä päivinä: kaksi kertaa samana päivänä on yksi kerta.
    muscleDays: measure(days.filter((d) => d.muscle).length, r.muscleDaysPerWeek.value),
  };
}

/**
 * Jakson arviointi. `days` = kelvollisten päivien (validDays) päiväkoosteet.
 * Päivämäärätavoitteet (≥ 3 pv / ≥ 2 pv) ovat viikkotavoitteita; pidempien
 * jaksojen viikkokohtainen arviointi (7.6) tehdään viikko kerrallaan.
 */
export function evaluatePeriod(
  group: RecommendationGroup,
  days: DayTotals[],
  settings: Settings,
): PeriodEvaluation {
  const n = days.length;
  const quality = dataQuality(days);
  if (n === 0) return { group, n, evaluable: false, quality };
  const base: PeriodEvaluation = { group, n, evaluable: true, quality };
  switch (group) {
    case 'school_age':
      return { ...base, schoolAge: evaluateSchoolAge(days, settings) };
    case 'early_years':
      return { ...base, earlyYears: evaluateEarlyYears(days) };
    case 'adult':
      return { ...base, adult: evaluateAdult(days) };
  }
}
