// Unen seuranta (15.12.2026): ikäsuositus, unen kesto ja aamukuittauksen esitäyttö.
//
// Suositukset (tunteina vuorokaudessa):
// - lapset ja nuoret: American Academy of Sleep Medicine 2016 (Paruthi ym.), alle 6-vuotiailla päiväunet mukaan lukien;
// - aikuiset 18–64 v ja 65+: National Sleep Foundation 2015 (Hirshkowitz ym.).
// Sovellus vertaa kirjattua unta suositusväliin; se ei arvioi unen laatua eikä päättele vireystilaa.

import { addDays, isoWeekday, isWeekend, parseISODate } from './dates';
import { ageInYears, recommendationGroup } from './groups';
import type { Energy, HHmm, ISODate, Profile, SleepLog, SleepRhythm, SleepRhythmNight } from './types';

export interface SleepRec {
  /** Suositusvälin ala- ja yläraja tunteina. */
  minH: number;
  maxH: number;
  /** Sisältääkö suositus päiväunet (alle kouluikäiset). */
  withNaps: boolean;
  /** Ikäryhmän kuvaus, esim. "6–12-vuotiaat". */
  label: string;
  source: string;
}

const AASM = 'American Academy of Sleep Medicine 2016';
const NSF = 'National Sleep Foundation 2015';

type AgeProfile = Pick<Profile, 'birthYear' | 'birthMonth' | 'schoolStart' | 'groupOverride'>;

/** Ikä kuukausina; syntymäpäiväksi oletetaan kuun 15. päivä (kuten ageInYears). */
export function ageInMonths(birthYear: number, birthMonth: number, on: ISODate): number {
  const { year, month, day } = parseISODate(on);
  return (year - birthYear) * 12 + (month - birthMonth) - (day < 15 ? 1 : 0);
}

/** Ikäsuositus; alle 4 kk vauvalle suositusta ei ole (null). */
export function sleepRecommendation(p: AgeProfile, on: ISODate): SleepRec | null {
  const months = ageInMonths(p.birthYear, p.birthMonth, on);
  const age = ageInYears(p.birthYear, p.birthMonth, on);
  if (months < 4) return null;
  if (months < 12) return { minH: 12, maxH: 16, withNaps: true, label: '4–12 kk', source: AASM };
  if (age < 3) return { minH: 11, maxH: 14, withNaps: true, label: '1–2-vuotiaat', source: AASM };
  if (age < 6) return { minH: 10, maxH: 13, withNaps: true, label: '3–5-vuotiaat', source: AASM };
  if (age < 13) return { minH: 9, maxH: 12, withNaps: false, label: '6–12-vuotiaat', source: AASM };
  if (age < 18) return { minH: 8, maxH: 10, withNaps: false, label: '13–17-vuotiaat', source: AASM };
  if (age < 65) return { minH: 7, maxH: 9, withNaps: false, label: '18–64-vuotiaat', source: NSF };
  return { minH: 7, maxH: 8, withNaps: false, label: '65 vuotta täyttäneet', source: NSF };
}

/** Päiväunet kirjataan alle kouluikäisille (suositus sisältää ne). */
export const tracksNaps = (p: AgeProfile, on: ISODate) => recommendationGroup(p, on) === 'early_years';

const toMin = (t: HHmm) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

/** Yöunen kesto minuutteina: nukkumaanmeno edellisenä iltana (tai yli puolenyön) → herätys. */
export function nightMinutes(bedtime: HHmm, wake: HHmm): number {
  const d = toMin(wake) - toMin(bedtime);
  return d > 0 ? d : d + 24 * 60;
}

export const hasNight = (l?: Pick<SleepLog, 'bedtime' | 'wake'>): l is Pick<SleepLog, 'bedtime' | 'wake'> & { bedtime: HHmm; wake: HHmm } =>
  !!l?.bedtime && !!l?.wake;

/** Vuorokauden uni minuutteina: yö + päiväunet (vain kun suositus sisältää ne); null, jos yötä ei ole kirjattu. */
export function sleepMinutes(l: Pick<SleepLog, 'bedtime' | 'wake' | 'napMin'> | undefined, withNaps: boolean): number | null {
  if (!l?.bedtime || !l.wake) return null;
  return nightMinutes(l.bedtime, l.wake) + (withNaps ? (l.napMin ?? 0) : 0);
}

export type SleepStatus = 'below' | 'within' | 'above';

export function sleepStatus(min: number, rec: SleepRec): SleepStatus {
  if (min < rec.minH * 60) return 'below';
  if (min > rec.maxH * 60) return 'above';
  return 'within';
}

export const SLEEP_STATUS_TEXT: Record<SleepStatus, string> = { below: 'alle suosituksen', within: 'suosituksen mukaan', above: 'yli suosituksen' };

/** "10 h 30 min" / "9 h" / "45 min". */
export function durationText(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Lyhyt muoto päivän rivin merkkiin (15.12.2026): "12 h 50", "9 h", "45 min". Koko muoto ruudunlukijalle. */
export function durationShort(min: number): string {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${m}` : `${h} h`;
}

/** "9–12 h". */
export const recText = (rec: SleepRec) => `${rec.minH}–${rec.maxH} h`;

export const ENERGY_LABEL: Record<Energy, string> = { 1: 'Väsynyt', 2: 'Ok', 3: 'Pirteä' };
export const ENERGY_EMOJI: Record<Energy, string> = { 1: '😴', 2: '🙂', 3: '⚡' };

const pad = (n: number) => String(n).padStart(2, '0');
const fromMin = (m: number) => {
  const x = ((Math.round(m / 5) * 5) % 1440 + 1440) % 1440;
  return `${pad(Math.floor(x / 60))}:${pad(x % 60)}`;
};

/** Oletusyö ilman aiempia kirjauksia: herätys 7.00 ja nukkumaanmeno suositusvälin keskikohdan mukaan (15 min tarkkuus). */
export function defaultNight(rec: SleepRec | null): { bedtime: HHmm; wake: HHmm } {
  const wake = 7 * 60;
  // Päiväunellisten suositus sisältää päiväunet: yöksi oletetaan 1,5 h vähemmän.
  const nightH = rec ? (rec.minH + rec.maxH) / 2 - (rec.withNaps ? 1.5 : 0) : 8;
  const bed = Math.round((wake - nightH * 60) / 15) * 15;
  return { bedtime: fromMin(bed), wake: fromMin(wake) };
}

/** Aamun viikonpäivä unirytmissä: 0 = maanantai … 6 = sunnuntai. */
export const rhythmIndex = (date: ISODate) => isoWeekday(date) - 1;

/** Unirytmin yö heräämispäivälle (null, jos rytmiä ei ole asetettu). */
export function rhythmNight(rhythm: SleepRhythm | undefined, date: ISODate): SleepRhythmNight | null {
  return rhythm?.days?.length === 7 ? rhythm.days[rhythmIndex(date)] : null;
}

/** Unirytmi arki- ja viikonloppuaamuista (ma–pe ja la–su samat). */
export function rhythmFromTwo(weekday: SleepRhythmNight, weekend: SleepRhythmNight): SleepRhythm {
  return { days: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ ...(i < 5 ? weekday : weekend) })) };
}

export type PrefillSource = 'rhythm' | 'same' | 'last' | 'default';

/**
 * Aamukuittauksen esitäyttö: unirytmi, jos se on asetettu (1.1.213); muuten viimeisin kirjattu yö samanlaiselta
 * aamulta (arkiaamu tai viikonloppuaamu), muuten viimeisin yö, muuten oletus. Haku enintään 28 päivää taaksepäin.
 * Päiväunet vain unirytmistä.
 */
export function prefillNight(
  logs: SleepLog[],
  date: ISODate,
  rec: SleepRec | null,
  rhythm?: SleepRhythm,
): { bedtime: HHmm; wake: HHmm; napMin?: number; from: PrefillSource } {
  const r = rhythmNight(rhythm, date);
  if (r) return { bedtime: r.bedtime, wake: r.wake, napMin: r.napMin || undefined, from: 'rhythm' };
  const from = addDays(date, -28);
  const nights = logs.filter((l) => !l.deletedAt && l.date < date && l.date >= from && hasNight(l)).sort((a, b) => b.date.localeCompare(a.date));
  const same = nights.find((l) => isWeekend(l.date) === isWeekend(date));
  if (same) return { bedtime: same.bedtime!, wake: same.wake!, from: 'same' };
  if (nights[0]) return { bedtime: nights[0].bedtime!, wake: nights[0].wake!, from: 'last' };
  return { ...defaultNight(rec), from: 'default' };
}

/** Esitäytön selite kortissa ja paneelissa. */
export const PREFILL_TEXT: Record<PrefillSource, string> = {
  rhythm: 'Ajat unirytmin mukaan.',
  same: 'Ajat edellisen samanlaisen aamun mukaan.',
  last: 'Ajat edellisen yön mukaan.',
  default: 'Arvio iän mukaan; muuta ajat, jos ne olivat toiset.',
};

/**
 * Kuittaamatta jääneet aiemmat yöt (1.1.213): viimeisen 7 päivän ajalta ennen tätä päivää, mutta vain ensimmäisen
 * kirjatun yön jälkeen (`logs` kattaa vähintään 28 päivää), jottei käyttöönotto tuo pitkää listaa. Jos viikon aikana
 * ei ole yhtään kirjattua yötä, seuranta on tauolla eikä listaa näytetä.
 */
export function missedNights(logs: SleepLog[], today: ISODate, days = 7): ISODate[] {
  const recorded = logs.filter((l) => !l.deletedAt && hasNight(l)).map((l) => l.date);
  if (!recorded.length) return [];
  const first = recorded.reduce((a, b) => (a < b ? a : b));
  if (!recorded.some((d) => d >= addDays(today, -days) && d <= today)) return [];
  const have = new Set(recorded);
  const out: ISODate[] = [];
  for (let i = days; i >= 1; i--) {
    const d = addDays(today, -i);
    if (d > first && !have.has(d)) out.push(d);
  }
  return out;
}

/** "21.30", "6.45" (kellonaika suomalaisittain pisteellä, tunnit ilman etunollaa). */
export const clockFi = (t: HHmm) => t.replace(':', '.').replace(/^0(\d)/, '$1');

// ---------- yhteenveto ja havainnot (vaihe 2) ----------

export interface SleepSummary {
  /** Kirjatut yöt jaksolla. */
  nights: number;
  /** Keskimääräinen uni (min/vrk), null jos ei öitä. */
  avgMin: number | null;
  /** Päivät, joiden uni jäi alle suosituksen. */
  below: ISODate[];
  above: ISODate[];
  /** Jaksamismerkinnät: väsynyt / ok / pirteä. */
  energy: Record<Energy, number>;
}

export function sleepSummary(logs: SleepLog[], from: ISODate, to: ISODate, rec: SleepRec | null, withNaps: boolean): SleepSummary {
  const rows = logs.filter((l) => !l.deletedAt && l.date >= from && l.date <= to);
  const mins = rows.map((l) => ({ date: l.date, min: sleepMinutes(l, withNaps) })).filter((x): x is { date: ISODate; min: number } => x.min !== null);
  const energy: Record<Energy, number> = { 1: 0, 2: 0, 3: 0 };
  for (const l of rows) if (l.energy) energy[l.energy]++;
  return {
    nights: mins.length,
    avgMin: mins.length ? mins.reduce((a, b) => a + b.min, 0) / mins.length : null,
    below: rec ? mins.filter((x) => sleepStatus(x.min, rec) === 'below').map((x) => x.date) : [],
    above: rec ? mins.filter((x) => sleepStatus(x.min, rec) === 'above').map((x) => x.date) : [],
    energy,
  };
}

/** Jaksaminen lyhyiden (alle suosituksen) ja muiden öiden jälkeen: väsyneeksi merkityt / arvioidut päivät. */
export interface EnergyAfterSleep {
  shortTired: number;
  shortRated: number;
  otherTired: number;
  otherRated: number;
}

export function energyAfterSleep(logs: SleepLog[], from: ISODate, to: ISODate, rec: SleepRec, withNaps: boolean): EnergyAfterSleep {
  const out: EnergyAfterSleep = { shortTired: 0, shortRated: 0, otherTired: 0, otherRated: 0 };
  for (const l of logs) {
    if (l.deletedAt || l.date < from || l.date > to || !l.energy) continue;
    const min = sleepMinutes(l, withNaps);
    if (min === null) continue;
    if (sleepStatus(min, rec) === 'below') {
      out.shortRated++;
      if (l.energy === 1) out.shortTired++;
    } else {
      out.otherRated++;
      if (l.energy === 1) out.otherTired++;
    }
  }
  return out;
}

// ---------- nukkumaanmenosuositus aikaisen menon perusteella (1.1.213) ----------

/** Valmistautumisaika oletuksena: aamupala ja matka ennen menon alkua. */
export const DEFAULT_PREP_MIN = 90;
/** Suositus vasta, kun herätys aikaistuu vähintään näin paljon (min). */
export const MIN_EARLIER = 15;

/** Aamutoimet ennen lähtöä oletuksena, kun menolle on annettu lähtöaika (1.1.214). */
export const DEFAULT_MORNING_MIN = 60;

export interface MorningEvent {
  title: string;
  /** Alkamisaika; voi puuttua, jos lähtöaika on annettu. */
  start?: HHmm;
  /** Lähtö kotoa (1.1.214). */
  depart?: HHmm;
}

export interface BedtimeAdvice {
  event: MorningEvent;
  wakeBy: HHmm;
  bedtime: HHmm;
  /** Tavoiteltu yöuni (min): tavallinen yö, vähintään suosituksen alaraja (päiväunellisilla yöosuus). */
  nightMin: number;
  usualWake: HHmm;
  /** Aika herätyksestä lähtöön (lähtöaika annettu) tai menon alkuun (min). */
  leadMin: number;
  /** Herätys laskettu lähtöajasta. */
  byDepart: boolean;
  /** Tavoite tulee suosituksesta (tavallinen yö olisi lyhyempi). */
  fromRec: boolean;
}

const CLOCK_RE = /^\d{2}:\d{2}$/;

/**
 * Nukkumaanmenosuositus (1.1.213, lähtöaika 1.1.214): herätys viimeistään = lähtö kotoa − aamutoimet tai, ilman
 * lähtöaikaa, menon alku − valmistautumisaika; menoista se, joka vaatii aikaisimman herätyksen. Nukkumaan = herätys −
 * tavallinen yö (vähintään suosituksen alaraja). Vain kun herätys olisi vähintään vartin tavallista aiempi. Null ilman
 * suositusta (alle 4 kk) tai jos menoja ei ole.
 */
export function bedtimeAdvice(
  events: MorningEvent[],
  usual: { bedtime: HHmm; wake: HHmm; napMin?: number },
  rec: SleepRec | null,
  prepMin = DEFAULT_PREP_MIN,
  morningMin = DEFAULT_MORNING_MIN,
): BedtimeAdvice | null {
  if (!rec) return null;
  const need = events
    .map((e) => {
      const depart = e.depart && CLOCK_RE.test(e.depart) ? e.depart : undefined;
      const start = e.start && CLOCK_RE.test(e.start) ? e.start : undefined;
      if (!depart && !start) return null;
      const lead = depart ? morningMin : prepMin;
      return { e: { ...e, start, depart }, lead, byDepart: !!depart, wake: Math.floor((toMin((depart ?? start)!) - lead) / 5) * 5 };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.wake - b.wake)[0];
  if (!need) return null;
  const wakeBy = need.wake;
  // Vähintään vartin aikaistus; muutaman minuutin ero ei ole suosituksen arvoinen.
  if (wakeBy < 0 || wakeBy > toMin(usual.wake) - MIN_EARLIER) return null;
  const usualNight = nightMinutes(usual.bedtime, usual.wake);
  const recNight = rec.minH * 60 - (rec.withNaps ? usual.napMin ?? 90 : 0);
  const nightMin = Math.max(usualNight, recNight);
  const bed = Math.floor((wakeBy - nightMin) / 5) * 5;
  return {
    event: need.e,
    wakeBy: fromMin(wakeBy),
    bedtime: fromMin(((bed % 1440) + 1440) % 1440),
    nightMin,
    usualWake: usual.wake,
    leadMin: need.lead,
    byDepart: need.byDepart,
    fromRec: recNight > usualNight,
  };
}
