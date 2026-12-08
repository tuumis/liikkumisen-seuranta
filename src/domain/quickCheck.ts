// Alkusivun pikatesti (18.11.2026; kaikenikäisille 8.12.2026): arvio liikkumisesta muutaman kysymyksen perusteella.
// Laskenta käyttää samoja suosituksia (RECOMMENDATIONS) ja lajien teho-osuuksia kuin sovellus, joten arvio
// vastaa sitä, mitä sovellus näyttäisi samoilla tiedoilla. Lapsella päivän keskiarvo, aikuisella viikon minuutit
// (reipas + 2 × rasittava, UKK). Kaikki lasketaan laitteella; vastauksia ei lähetetä eikä tallenneta. Arvio, ei mittaus.

import type { Category, IntensityPreset, IntensityShares } from './types';
import { adultRecommendation, APP_INTERPRETATIONS, RECOMMENDATIONS } from './recommendations';
import { INTENSITY_PRESETS } from './intensity';
import { BUILT_IN_ACTIVITY_TYPES } from '../seed/activityTypes';

export type QuickGroup = 'early_years' | 'school_age' | 'adult';
export type HobbyKey =
  | 'football'
  | 'floorball'
  | 'ice_hockey'
  | 'basketball'
  | 'gymnastics'
  | 'dance'
  | 'swimming'
  | 'athletics'
  | 'martial_arts'
  | 'other'
  | 'walking'
  | 'running'
  | 'cycling'
  | 'gym'
  | 'skiing'
  | 'group_exercise';
export type Commute = 'car' | 'walk' | 'bike';
export type Level = 0 | 1 | 2;

/** Aikuisen ikävalinnat (tarkka ikä ei muuta suositusta): 18–64 ja 65 tai yli. */
export const ADULT_AGE = 18;
export const OLDER_AGE = 65;
export const isOlder = (age: number): boolean => age >= OLDER_AGE;

export interface QuickHobby {
  key: HobbyKey;
  perWeek: number;
  minutes: number;
  /** Teho: kevyt, reipas tai hengästyttävä (sovelluksen tehon esiasetus). Puuttuu = lajin oma arvio. */
  intensity?: IntensityPreset;
}

export interface QuickAnswers {
  /** Lapsella ikä vuosina; aikuisella ADULT_AGE tai OLDER_AGE. */
  age: number;
  /** Kysytään vain, kun ikä ei ratkaise (ks. schoolQuestionNeeded). */
  inSchool?: boolean;
  /** Lapsen harrastukset tai aikuisen liikuntalajit. */
  hobbies: QuickHobby[];
  commute: Commute;
  /** Koulu- tai päiväkotimatka yhteensä päivässä (molemmat suunnat), min. */
  commuteMin: number;
  /** Koululainen: välitunnit (0 enimmäkseen paikallaan, 1 liikkuu jonkin verran, 2 leikkii, juoksee ja pelaa). */
  recess: Level;
  /** Alle kouluikäinen: onko päiväkodissa arkisin. */
  daycare: boolean;
  /** Vapaa-ajan leikki ja oma liikkuminen tavallisena päivänä (0 vähän, 1 jonkin verran, 2 paljon). */
  play: Level;
  /** Koululainen: monenako päivänä viikossa hengästyy ja hikoilee kunnolla. */
  vigorousDays: number;
  /**
   * Koululainen: monenako päivänä viikossa hyppii, juoksee tai kiipeilee (lihakset ja luusto). Aikuinen:
   * lihaskuntopäivät (65+: lihasvoima, tasapaino tai notkeus).
   */
  strengthDays: number;
  /** Aikuinen: kävely tai pyöräily arjessa (työ- ja asiointimatkat, koiran ulkoilutus), min/pv. */
  everyday?: { mode: 'walk' | 'bike'; weekdayMin: number; weekendMin: number };
}

export interface HobbyDef {
  key: HobbyKey;
  label: string;
  icon: string;
  /** Vastaava laji sovelluksessa (teho-osuudet ja viikkorytmin esitäyttö). */
  typeKey: string;
  /** Aikuisen lajin oletusteho; käyttäjä vaihtaa yhdellä napautuksella. */
  intensity?: IntensityPreset;
}

/** Lapsen ohjatut harrastukset. */
export const QUICK_HOBBIES: readonly HobbyDef[] = Object.freeze([
  { key: 'football', label: 'Jalkapallo', icon: '⚽', typeKey: 'football_training' },
  { key: 'floorball', label: 'Salibandy', icon: '🏑', typeKey: 'floorball' },
  { key: 'ice_hockey', label: 'Jääkiekko', icon: '🏒', typeKey: 'ice_hockey' },
  { key: 'basketball', label: 'Koripallo', icon: '🏀', typeKey: 'basketball' },
  { key: 'gymnastics', label: 'Voimistelu tai temppujumppa', icon: '🤸‍♀️', typeKey: 'gymnastics' },
  { key: 'dance', label: 'Tanssi', icon: '💃', typeKey: 'dance' },
  { key: 'swimming', label: 'Uinti', icon: '🏊', typeKey: 'swimming' },
  { key: 'athletics', label: 'Yleisurheilu', icon: '🏅', typeKey: 'athletics' },
  { key: 'martial_arts', label: 'Kamppailulajit', icon: '🥋', typeKey: 'martial_arts' },
  { key: 'other', label: 'Muu ohjattu harrastus', icon: '✳️', typeKey: 'other' },
]);

/** Aikuisen liikuntalajit oletustehoineen. */
export const QUICK_ADULT_ACTIVITIES: readonly HobbyDef[] = Object.freeze([
  { key: 'walking', label: 'Kävelylenkki', icon: '🚶‍♀️', typeKey: 'walking', intensity: 'moderate' },
  { key: 'running', label: 'Juoksu', icon: '🏃', typeKey: 'running', intensity: 'vigorous' },
  { key: 'cycling', label: 'Pyöräily', icon: '🚴', typeKey: 'cycling', intensity: 'moderate' },
  { key: 'gym', label: 'Kuntosali', icon: '🏋️', typeKey: 'gym', intensity: 'light' },
  { key: 'swimming', label: 'Uinti', icon: '🏊', typeKey: 'swimming', intensity: 'moderate' },
  { key: 'skiing', label: 'Hiihto', icon: '⛷️', typeKey: 'skiing', intensity: 'moderate' },
  { key: 'group_exercise', label: 'Tanssi tai ryhmäliikunta', icon: '💃', typeKey: 'dance', intensity: 'moderate' },
  { key: 'football', label: 'Jalkapallo', icon: '⚽', typeKey: 'football_training', intensity: 'moderate' },
  { key: 'floorball', label: 'Salibandy', icon: '🏑', typeKey: 'floorball', intensity: 'moderate' },
  { key: 'basketball', label: 'Koripallo', icon: '🏀', typeKey: 'basketball', intensity: 'moderate' },
  { key: 'martial_arts', label: 'Kamppailulajit', icon: '🥋', typeKey: 'martial_arts', intensity: 'moderate' },
  { key: 'other', label: 'Muu liikunta', icon: '✳️', typeKey: 'other', intensity: 'moderate' },
]);

export function hobbyDefs(group: QuickGroup): readonly HobbyDef[] {
  return group === 'adult' ? QUICK_ADULT_ACTIVITIES : QUICK_HOBBIES;
}
export function hobbyDef(key: HobbyKey, group: QuickGroup): HobbyDef {
  return hobbyDefs(group).find((h) => h.key === key) ?? QUICK_HOBBIES.find((h) => h.key === key) ?? QUICK_ADULT_ACTIVITIES.find((h) => h.key === key)!;
}

/** Tehon valinnan nimet (sama esiasetus kuin kirjauksessa). */
export const INTENSITY_CHOICE_LABEL: Readonly<Record<IntensityPreset, string>> = Object.freeze({ light: 'Kevyt', moderate: 'Reipas', vigorous: 'Hengästyttävä' });

/**
 * "Muu ohjattu harrastus": listan lajien keskitaso (reipas ja rasittava noin puolet ajasta). Sovelluksen
 * "Muu"-laji on tarkoituksella varovainen (0,2), mikä aliarvioisi muut ohjatut lajit.
 */
export const OTHER_HOBBY_SHARES: Readonly<IntensityShares> = Object.freeze({ light: 0.4, moderate: 0.35, vigorous: 0.15 });

/**
 * Vapaa-ajan leikin minuutit päivässä tasoittain (0, 1, 2), samat kaikille viikonpäiville. Kotona hoidettavan
 * pienen lapsen koko päivä on vapaa-aikaa, päiväkotilaisella ilta.
 */
export const PLAY_MIN = Object.freeze({
  school_age: [20, 60, 120] as const,
  early_daycare: [45, 90, 150] as const,
  early_home: [90, 180, 240] as const,
});
export function playMin(group: QuickGroup, daycare: boolean): readonly [number, number, number] {
  return group === 'school_age' ? PLAY_MIN.school_age : daycare ? PLAY_MIN.early_daycare : PLAY_MIN.early_home;
}

/**
 * Koululiikunta viikossa luokka-asteen mukaan (perusopetuksen tuntijako, VNA 793/2018: liikuntaa 1.–2. luokalla
 * 4, 3.–6. luokalla 9 ja 7.–9. luokalla 7 vuosiviikkotuntia; oppitunti 45 min). Luokka arvioidaan iästä.
 * 16–17-vuotiaalla toisen asteen pakollista liikuntaa on vähän (lukiossa kaksi opintojaksoa kolmessa
 * vuodessa), keskimäärin noin 30 min viikossa.
 */
export function schoolPeMinPerWeek(age: number): number {
  if (age <= 8) return 90; // 2 × 45 min
  if (age <= 12) return 101; // 9 / 4 × 45 min
  if (age <= 15) return 105; // 7 / 3 × 45 min
  return 30;
}
export function schoolPeText(age: number): string {
  if (age <= 8) return '1.–2. luokalla 2 × 45 min viikossa';
  if (age <= 12) return '3.–6. luokalla keskimäärin 101 min viikossa';
  if (age <= 15) return '7.–9. luokalla keskimäärin 105 min viikossa';
  return 'toisella asteella keskimäärin 30 min viikossa';
}

/** Päiväkotipäivän liikkuminen (Liikkuva varhaiskasvatus: 2 h päivässä). */
export const DAYCARE_MIN = RECOMMENDATIONS.early_years.daycareMinPerDay.value;
/** Matkavinkin oletus: 15 min suuntaansa. */
const TIP_COMMUTE_MIN = 30;
/** Pienempiä lisäyksiä (min/pv) ei tarjota vinkkinä. */
const MIN_TIP_GAIN = 3;

const STILL: Readonly<IntensityShares> = Object.freeze({ light: 0.4, moderate: 0.1, vigorous: 0 });

function sharesOf(typeKey: string): IntensityShares {
  const t = BUILT_IN_ACTIVITY_TYPES.find((x) => x.key === typeKey);
  if (!t) throw new Error(`Tuntematon laji: ${typeKey}`);
  return t.shares;
}
const mvpaShare = (s: IntensityShares) => s.moderate + s.vigorous;
const totalShare = (s: IntensityShares) => s.light + s.moderate + s.vigorous;
/** Aikuisen suosituksen mittari: reipas + 2 × rasittava (UKK). */
const weightedShare = (s: IntensityShares) => s.moderate + RECOMMENDATIONS.adult.vigorousWeight.value * s.vigorous;

/** Lajin teho-osuudet: valittu teho tai lajin oma arvio ("Muu ohjattu harrastus" ohjattujen lajien keskitasolla). */
export function hobbyShares(h: Pick<QuickHobby, 'key' | 'intensity'>, group: QuickGroup = 'school_age'): IntensityShares {
  if (h.intensity) return INTENSITY_PRESETS[h.intensity];
  if (h.key === 'other') return OTHER_HOBBY_SHARES;
  return sharesOf(hobbyDef(h.key, group).typeKey);
}

/** Välitunnit tasoittain: minuutit koulupäivänä ja teho. "Paikallaan" on kevyttä oleilua. */
function recessLevel(level: Level): { min: number; shares: IntensityShares } {
  if (level === 0) return { min: 30, shares: STILL };
  if (level === 1) return { min: 45, shares: sharesOf('school_recess') };
  return { min: 45, shares: sharesOf('outdoor_play') };
}

const COMMUTE_KEY: Record<Exclude<Commute, 'car'>, string> = { walk: 'commute_walk', bike: 'commute_bike' };

/**
 * Ikä ei ratkaise koulua, kun koulu alkaa elokuussa sinä vuonna, jona lapsi täyttää 7: syksyllä osa
 * 6-vuotiaista on jo koulussa, keväällä osa 7-vuotiaista vielä esikoulussa. Silloin kysytään.
 */
export function schoolQuestionNeeded(age: number, month: number): boolean {
  return (age === 6 && month >= 8) || (age === 7 && month < 8);
}

export function quickGroup(age: number, inSchool?: boolean): QuickGroup {
  if (age >= ADULT_AGE) return 'adult';
  if (inSchool !== undefined && (age === 6 || age === 7)) return inSchool ? 'school_age' : 'early_years';
  return age >= 7 ? 'school_age' : 'early_years';
}

export type PartKey = 'hobbies' | 'school' | 'daycare' | 'commute' | 'play' | 'everyday';
export interface Part {
  key: PartKey;
  label: string;
  /** Reipas ja rasittava, min/pv viikon keskiarvona (pyöristämätön). */
  mvpa: number;
  /** Kaikki liikkuminen, min/pv viikon keskiarvona (pyöristämätön). */
  total: number;
  /** Reipas + 2 × rasittava, min viikossa (aikuisen mittari, pyöristämätön). */
  weighted: number;
  /** Näytettävä kokonaisluku pääluvun mittarilla; osien summa = pääluku. */
  shown: number;
  /** Mistä luku tulee, käyttäjän vastauksina (esim. "2 kertaa viikossa, yhteensä 180 min"). */
  basis: string;
}

export type QuickStatus = 'meets' | 'near' | 'below';

export interface QuickCheck {
  label: string;
  done: number;
  target: number;
  ok: boolean;
}

export interface Tip {
  text: string;
  /** Arvioitu lisäys pääluvun mittariin (lapsella min/pv, aikuisella min/vko); järjestää vinkit. */
  gain: number;
}

export interface QuickResult {
  group: QuickGroup;
  /** Aikuinen 65 tai yli: 65+ -suosituksen tekstit ja lähde (luvut samat). */
  over64: boolean;
  /** Pääluvun yksikkö: lapsella päivän keskiarvo, aikuisella viikko. */
  unit: 'day' | 'week';
  status: QuickStatus;
  /** Pääluku: koululaisella reipas ja rasittava, alle kouluikäisellä kaikki liikkuminen (min/pv), aikuisella reipas + 2 × rasittava (min/vko). */
  headline: number;
  headlineTarget: number;
  headlineLabel: string;
  mvpa: number;
  total: number;
  parts: Part[];
  checks: QuickCheck[];
  tips: Tip[];
}

/** Viikon minuutit → päivän keskiarvo (mvpa, total) ja viikon painotettu summa. Pyöristys vasta lopuksi. */
function part(key: PartKey, label: string, basis: string, items: { minPerWeek: number; shares: IntensityShares }[]): Omit<Part, 'shown'> {
  let mvpa = 0;
  let total = 0;
  let weighted = 0;
  for (const i of items) {
    mvpa += i.minPerWeek * mvpaShare(i.shares);
    total += i.minPerWeek * totalShare(i.shares);
    weighted += i.minPerWeek * weightedShare(i.shares);
  }
  return { key, label, basis, mvpa: mvpa / 7, total: total / 7, weighted };
}

/** Suurimman jäännöksen menetelmä: kokonaisluvut, joiden summa on sum (pyöristetty kokonaissumma). */
export function apportion(values: number[], sum: number): number[] {
  const floors = values.map(Math.floor);
  let left = sum - floors.reduce((a, b) => a + b, 0);
  const order = values.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  const out = [...floors];
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}

const clampDays = (n: number) => Math.max(0, Math.min(7, Math.round(n)));
const validHobbies = (a: QuickAnswers) => a.hobbies.filter((h) => h.perWeek > 0 && h.minutes > 0);
const perWeekOf = (h: QuickHobby) => Math.min(7, h.perWeek);
/** Tehon essiivi erittelyyn: "2 × 60 min hengästyttävänä". */
const INTENSITY_AS: Readonly<Record<IntensityPreset, string>> = { light: 'kevyenä', moderate: 'reippaana', vigorous: 'hengästyttävänä' };
/** Lajirivi erittelyyn: "jalkapallo 2 × 90 min" tai "juoksu 2 × 45 min hengästyttävänä". */
function hobbyLine(h: QuickHobby, group: QuickGroup): string {
  return `${hobbyDef(h.key, group).label.toLowerCase()} ${perWeekOf(h)} × ${h.minutes} min${h.intensity ? ` ${INTENSITY_AS[h.intensity]}` : ''}`;
}
const joinList = (xs: string[]) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} ja ${xs[xs.length - 1]}`);

export function computeQuick(a: QuickAnswers): QuickResult {
  const group = quickGroup(a.age, a.inSchool);
  if (group === 'adult') return computeAdult(a);
  const school = group === 'school_age';
  const hobbies = validHobbies(a);
  const goes = school || a.daycare;
  const commuteMin = goes && a.commute !== 'car' ? Math.max(0, a.commuteMin) : 0;
  const recess = recessLevel(a.recess);
  const pe = schoolPeMinPerWeek(a.age);

  const hobbyMin = hobbies.reduce((s, h) => s + perWeekOf(h) * h.minutes, 0);
  const each = hobbies.map((h) => hobbyLine(h, group));
  const hobbyBasis = !each.length ? 'Ei säännöllisiä harrastuksia' : each.length === 1 ? `Viikossa ${each[0]}` : `Viikossa ${joinList(each)} (yhteensä ${hobbyMin} min)`;
  const play = playMin(group, a.daycare)[a.play];
  const raw = [
    part('hobbies', 'Harrastukset', hobbyBasis, hobbies.map((h) => ({ minPerWeek: perWeekOf(h) * h.minutes, shares: hobbyShares(h, group) }))),
    school
      ? part('school', 'Koulu: liikuntatunnit ja välitunnit', `Liikuntatunnit ${schoolPeText(a.age)} ja välitunnit arkipäivisin`, [
          { minPerWeek: pe, shares: sharesOf('school_pe') },
          { minPerWeek: 5 * recess.min, shares: recess.shares },
        ])
      : part('daycare', 'Päiväkoti', a.daycare ? `Arkipäivisin noin ${DAYCARE_MIN} min liikkumista` : 'Ei päiväkotia', a.daycare ? [{ minPerWeek: 5 * DAYCARE_MIN, shares: sharesOf('daycare_day') }] : []),
    part('commute', school ? 'Koulumatkat' : 'Päiväkotimatkat', commuteMin > 0 ? `Arkipäivisin ${commuteMin} min` : 'Ei lasketa (autolla tai ei matkaa)', commuteMin > 0 && a.commute !== 'car' ? [{ minPerWeek: 5 * commuteMin, shares: sharesOf(COMMUTE_KEY[a.commute]) }] : []),
    part('play', 'Leikki ja oma liikkuminen', `Joka päivä noin ${play} min`, [{ minPerWeek: 7 * play, shares: sharesOf('outdoor_play') }]),
  ];

  const mvpa = Math.round(raw.reduce((s, p) => s + p.mvpa, 0));
  const total = Math.round(raw.reduce((s, p) => s + p.total, 0));
  const shown = apportion(
    raw.map((p) => (school ? p.mvpa : p.total)),
    school ? mvpa : total,
  );
  const parts: Part[] = raw.map((p, i) => ({ ...p, shown: shown[i] }));
  const near = APP_INTERPRETATIONS.NEAR_THRESHOLD;

  let status: QuickStatus;
  let checks: QuickCheck[];
  let headline: number;
  let headlineTarget: number;
  let headlineLabel: string;
  if (school) {
    const r = RECOMMENDATIONS.school_age;
    const target = r.mvpaAvgMinPerDay.value;
    headline = mvpa;
    headlineTarget = target;
    headlineLabel = 'reipasta ja rasittavaa liikuntaa päivässä';
    status = mvpa >= target ? 'meets' : mvpa >= target * near ? 'near' : 'below';
    const vig = clampDays(a.vigorousDays);
    const strength = clampDays(a.strengthDays);
    checks = [
      { label: 'Rasittavia päiviä viikossa', done: vig, target: r.vigorousDaysPerWeek.value, ok: vig >= r.vigorousDaysPerWeek.value },
      { label: 'Lihaksia vahvistavia päiviä', done: strength, target: r.muscleDaysPerWeek.value, ok: strength >= r.muscleDaysPerWeek.value },
      { label: 'Luustoa vahvistavia päiviä', done: strength, target: r.boneDaysPerWeek.value, ok: strength >= r.boneDaysPerWeek.value },
    ];
  } else {
    const r = RECOMMENDATIONS.early_years;
    headline = total;
    headlineTarget = r.totalMinPerDay.value;
    headlineLabel = 'liikkumista päivässä kaikilla tehoilla';
    // Tila heikomman tavoitteen mukaan (kaikki liikkuminen ja siitä vauhdikas).
    const ratio = Math.min(total / r.totalMinPerDay.value, mvpa / r.mvpaMinPerDay.value);
    status = ratio >= 1 ? 'meets' : ratio >= near ? 'near' : 'below';
    checks = [
      { label: 'Liikkumista kaikkiaan (min/pv)', done: total, target: r.totalMinPerDay.value, ok: total >= r.totalMinPerDay.value },
      { label: 'Siitä vauhdikasta (min/pv)', done: mvpa, target: r.mvpaMinPerDay.value, ok: mvpa >= r.mvpaMinPerDay.value },
    ];
  }

  return { group, over64: false, unit: 'day', status, headline, headlineTarget, headlineLabel, mvpa, total, parts, checks, tips: tips(a, group, status === 'meets', checks) };
}

/**
 * Aikuinen (UKK 2019, myös 65+): reipas + 2 × rasittava vähintään 150 min viikossa ja lihaskuntoa (65+: lihasvoimaa,
 * tasapainoa ja notkeutta) vähintään kahtena päivänä. Lajit valitulla teholla, arjen kävely ja pyöräily
 * sovelluksen matkalajien teho-osuuksilla.
 */
function computeAdult(a: QuickAnswers): QuickResult {
  const over64 = isOlder(a.age);
  const r = adultRecommendation(over64);
  const acts = validHobbies(a);
  const ev = a.everyday;
  const evWeek = ev ? 5 * Math.max(0, ev.weekdayMin) + 2 * Math.max(0, ev.weekendMin) : 0;
  const actsBasis = acts.length ? `Viikossa ${joinList(acts.map((h) => hobbyLine(h, 'adult')))}` : 'Ei säännöllistä liikuntaa';
  const evBasis =
    ev && evWeek > 0
      ? `${ev.mode === 'bike' ? 'Pyörällä' : 'Kävellen'} arkipäivisin ${ev.weekdayMin} min ja viikonloppuisin ${ev.weekendMin} min päivässä`
      : 'Ei arjen kävelyä tai pyöräilyä';
  const raw = [
    part('hobbies', 'Liikunta', actsBasis, acts.map((h) => ({ minPerWeek: perWeekOf(h) * h.minutes, shares: hobbyShares(h, 'adult') }))),
    part('everyday', 'Arjen kävely ja pyöräily', evBasis, ev && evWeek > 0 ? [{ minPerWeek: evWeek, shares: sharesOf(COMMUTE_KEY[ev.mode]) }] : []),
  ];
  const weighted = Math.round(raw.reduce((s, p) => s + p.weighted, 0));
  const shown = apportion(
    raw.map((p) => p.weighted),
    weighted,
  );
  const parts: Part[] = raw.map((p, i) => ({ ...p, shown: shown[i] }));
  const target = r.weightedMinPerWeek.value;
  const near = APP_INTERPRETATIONS.NEAR_THRESHOLD;
  const status: QuickStatus = weighted >= target ? 'meets' : weighted >= target * near ? 'near' : 'below';
  const strength = clampDays(a.strengthDays);
  const muscleTarget = r.muscleDaysPerWeek.value;
  const checks: QuickCheck[] = [
    { label: over64 ? 'Lihasvoimaa, tasapainoa tai notkeutta, päiviä viikossa' : 'Lihaskuntoa, päiviä viikossa', done: strength, target: muscleTarget, ok: strength >= muscleTarget },
  ];
  return {
    group: 'adult',
    over64,
    unit: 'week',
    status,
    headline: weighted,
    headlineTarget: target,
    headlineLabel: 'reipasta liikuntaa viikossa, rasittava minuutti kahtena',
    mvpa: Math.round(raw.reduce((s, p) => s + p.mvpa, 0)),
    total: Math.round(raw.reduce((s, p) => s + p.total, 0)),
    parts,
    checks,
    tips: adultTips(a, acts, status === 'meets', checks[0].ok, over64),
  };
}

/**
 * Aikuisen vinkit (enintään kaksi). Minuuttivinkit (min/vko), kun pääsuositus ei täyty: arjen kävely, kevyen lajin
 * teho tai kaksi reipasta lenkkiä lisää. Lihaskuntovinkki aina, kun päiviä on alle kaksi (suosituksen oma osa).
 */
function adultTips(a: QuickAnswers, acts: QuickHobby[], met: boolean, strengthOk: boolean, over64: boolean): Tip[] {
  const out: Tip[] = [];
  const w = weightedShare;
  if (!met) {
    if ((a.everyday?.weekdayMin ?? 0) < 30) {
      const gain = Math.round(5 * 20 * w(sharesOf('walking')));
      out.push({ gain, text: `20 minuutin kävely joka arkipäivä, esimerkiksi osa työ- tai kauppamatkasta, toisi noin ${gain} min viikkoon.` });
    }
    const light = acts
      .filter((h) => h.intensity === 'light' && h.key !== 'gym')
      .sort((x, y) => perWeekOf(y) * y.minutes - perWeekOf(x) * x.minutes)[0];
    if (light) {
      const gain = Math.round(perWeekOf(light) * light.minutes * (w(INTENSITY_PRESETS.moderate) - w(INTENSITY_PRESETS.light)));
      if (gain >= MIN_TIP_GAIN) out.push({ gain, text: `${hobbyDef(light.key, 'adult').label} hieman reippaammin, niin että hengästyttää, toisi noin ${gain} min viikkoon.` });
    }
    const two = Math.round(2 * 30 * w(INTENSITY_PRESETS.moderate));
    out.push({ gain: two - 0.5, text: `Kaksi 30 minuutin reipasta lenkkiä lisää viikossa (kävely, pyöräily tai uinti) toisi noin ${two} min.` });
  }
  const minutes = out.sort((x, y) => y.gain - x.gain);
  if (strengthOk) return minutes.slice(0, 2);
  const strength: Tip = {
    gain: 0,
    text: over64
      ? 'Lihasvoimaa ja tasapainoa kahdesti viikossa: kuntosali, jumppa tai kotona tuolilta nousut ja yhdellä jalalla seisominen.'
      : 'Lihaskuntoa kahdesti viikossa: kuntosali, kuntopiiri tai kotona kyykyt, punnerrukset ja lankku.',
  };
  return [...minutes.slice(0, 1), strength];
}

/**
 * Enintään kaksi vinkkiä. Minuuttivinkit (matka, leikki, välitunnit) vain, kun pääsuositus ei täyty;
 * lisäys lasketaan nykytilanteesta samoilla teho-osuuksilla. Päivävinkit, kun päiväraja ei täyty.
 */
function tips(a: QuickAnswers, group: QuickGroup, met: boolean, checks: QuickCheck[]): Tip[] {
  const school = group === 'school_age';
  const out: Tip[] = [];
  const perDay = (minPerWeek: number) => Math.round(minPerWeek / 7);
  // Koululaisella mittari on reipas ja rasittava, pienemmällä kaikki liikkuminen.
  const metric = school ? mvpaShare : totalShare;

  if (!met) {
    const goes = school || a.daycare;
    const curCommute = goes && a.commute !== 'car' ? 5 * a.commuteMin * metric(sharesOf(COMMUTE_KEY[a.commute])) : 0;
    if (goes && a.commuteMin < TIP_COMMUTE_MIN) {
      const dest = school ? 'kouluun' : 'päiväkotiin';
      const walk = perDay(5 * TIP_COMMUTE_MIN * metric(sharesOf('commute_walk')) - curCommute);
      if (school) {
        const bike = perDay(5 * TIP_COMMUTE_MIN * metric(sharesOf('commute_bike')) - curCommute);
        if (bike >= MIN_TIP_GAIN)
          out.push({
            gain: bike,
            text:
              a.commute === 'car'
                ? `Kävellen tai pyörällä ${dest} (15 min suuntaansa) toisi noin ${Math.max(walk, 0)}–${bike} min reipasta liikuntaa päivässä.`
                : `Pyörällä ja 15 min suuntaansa ${dest} toisi noin ${bike} min lisää reipasta liikuntaa päivässä.`,
          });
      } else if (walk >= MIN_TIP_GAIN) {
        out.push({ gain: walk, text: `Kävely ${dest} (15 min suuntaansa) toisi noin ${walk} min liikkumista lisää päivässä.` });
      }
    }
    if (a.play < 2) {
      const s = sharesOf('outdoor_play');
      const levels = playMin(group, a.daycare);
      const extra = levels[a.play + 1] - levels[a.play];
      const gain = Math.round(extra * metric(s));
      if (gain >= MIN_TIP_GAIN)
        out.push({
          gain,
          text: school
            ? `${extra} min lisää ulkoleikkiä päivässä toisi noin ${gain} min reipasta liikuntaa.`
            : `${extra} min lisää ulkoleikkiä päivässä toisi noin ${gain} min liikkumista, josta noin ${Math.round(extra * mvpaShare(s))} min vauhdikasta.`,
        });
    }
    if (school && a.recess < 2) {
      const cur = recessLevel(a.recess);
      const best = recessLevel(2);
      const gain = perDay(5 * (best.min * mvpaShare(best.shares) - cur.min * mvpaShare(cur.shares)));
      if (gain >= MIN_TIP_GAIN) out.push({ gain, text: `Pallopelit ja leikit välitunneilla toisivat noin ${gain} min reipasta liikuntaa päivässä.` });
    }
  }
  if (!school && !met && out.length === 0)
    out.push({ gain: 0.05, text: 'Liikettä kertyy helpoimmin arjen siirtymistä: kävellen kauppaan ja puistoon, portaat, pihaleikit ennen ja jälkeen ruoan.' });
  if (school) {
    // Päivävinkit järjestetään minuuttivinkkien jälkeen (pieni tekninen paino).
    if (!checks[0].ok) out.push({ gain: 0.2, text: 'Hengästyttävää menoa ainakin kolmena päivänä viikossa: juoksuleikit, pallopelit, mäenlasku tai uinti.' });
    if (!checks[1].ok) out.push({ gain: 0.1, text: 'Hyppimistä ja kiipeilyä kolmena päivänä viikossa vahvistaa lihaksia ja luustoa: trampoliini, liikuntapuisto, hyppynaru.' });
  }
  return out.sort((x, y) => y.gain - x.gain).slice(0, 2);
}

/** Sovelluksen aloituksen esitäyttö pikatestin vastauksista (vain muistissa, ei tallenneta). */
export interface QuickPrefill {
  kind: 'child' | 'adult';
  /** Lapsella iästä; aikuiselta kysytään aloituksessa. */
  birthYear?: number;
  /** Koulun aloitusvuosi (elokuu): suositusryhmä menee sovelluksessa samoin kuin pikatestissä. */
  schoolStartYear?: number;
  /** Aikuinen 65 tai yli (aloituksen ohjeteksti). */
  over64?: boolean;
  football: boolean;
  hobbies: { typeKey: string; label: string; icon: string; perWeek: number; minutes: number; intensity?: IntensityPreset }[];
  /** Arkiliikunnan perusarviot; typeKey = laji, jonka teho-osuuksilla arvio lasketaan. */
  estimates: { category: Category; typeKey: string; weekdayMin: number; weekendMin: number }[];
}

/**
 * Syntymävuosi: kuluva vuosi − ikä (syntymäpäivä oletetaan jo olleen). Koulukysymyksen tapauksissa vuosi
 * tiedetään tarkasti: koulussa oleva 6-vuotias (syksy) tai 7-vuotias (kevät) on syntynyt vuotta aiemmin.
 * Aikuiselle syntymävuotta ei arvata; arjen kävely ja pyöräily esitäyttävät työ- ja asiointimatkat.
 */
export function prefillFromQuick(a: QuickAnswers, year: number, month: number): QuickPrefill {
  const group = quickGroup(a.age, a.inSchool);
  const hobbies = validHobbies(a).map((h) => {
    const d = hobbyDef(h.key, group);
    const out: QuickPrefill['hobbies'][number] = { typeKey: d.typeKey, label: d.label, icon: d.icon, perWeek: perWeekOf(h), minutes: h.minutes };
    if (h.intensity) out.intensity = h.intensity;
    return out;
  });
  const football = a.hobbies.some((h) => h.key === 'football');
  if (group === 'adult') {
    const ev = a.everyday;
    const estimates: QuickPrefill['estimates'] =
      ev && (ev.weekdayMin > 0 || ev.weekendMin > 0) ? [{ category: 'commute', typeKey: COMMUTE_KEY[ev.mode], weekdayMin: ev.weekdayMin, weekendMin: ev.weekendMin }] : [];
    return { kind: 'adult', over64: isOlder(a.age), football, hobbies, estimates };
  }
  const school = group === 'school_age';
  const ambiguous = schoolQuestionNeeded(a.age, month) && a.inSchool !== undefined;
  const birthYear = year - a.age - (ambiguous && a.inSchool ? 1 : 0);
  const play = playMin(group, a.daycare)[a.play];
  const estimates: QuickPrefill['estimates'] = [];
  if (school) {
    // Perusarvio lasketaan sovelluksessa lajin teho-osuuksilla; paikallaan olo vastaa 10 min välituntileikkiä.
    const r = a.recess === 0 ? { typeKey: 'school_recess', min: 10 } : a.recess === 1 ? { typeKey: 'school_recess', min: 45 } : { typeKey: 'outdoor_play', min: 45 };
    estimates.push({ category: 'school_recess', typeKey: r.typeKey, weekdayMin: r.min, weekendMin: 0 });
  } else if (a.daycare) estimates.push({ category: 'daycare', typeKey: 'daycare_day', weekdayMin: DAYCARE_MIN, weekendMin: 0 });
  if (a.commute !== 'car' && a.commuteMin > 0 && (school || a.daycare)) estimates.push({ category: 'commute', typeKey: COMMUTE_KEY[a.commute], weekdayMin: a.commuteMin, weekendMin: 0 });
  estimates.push({ category: 'self_directed', typeKey: 'outdoor_play', weekdayMin: play, weekendMin: play });
  return { kind: 'child', birthYear, schoolStartYear: birthYear + 7, football, hobbies, estimates };
}
