// Unihuomiot Viikon huomioihin (15.12.2026, unen seurannan vaihe 2). Havaintoja omasta datasta, ei terveysneuvoja eikä
// laskettua vireystilaa. Kaksi huomiota:
// - sleep_short: viikon keskimääräinen uni alle ikäsuosituksen tai vähintään 3 yötä alle sen (vähintään 4 kirjattua yötä);
// - sleep_energy: lyhyiden öiden jälkeen jaksaminen merkitty väsyneeksi selvästi useammin kuin muiden öiden jälkeen
//   (kuusi viikkoa, vähintään 4 arvioitua päivää kummastakin, ero vähintään 30 prosenttiyksikköä).

import { addDays } from './dates';
import type { Insight } from './insights';
import type { SourceRef } from './recommendations';
import { durationText, energyAfterSleep, recText, sleepRecommendation, sleepSummary, tracksNaps } from './sleep';
import type { ISODate, Profile, SleepLog } from './types';

export const SLEEP_SOURCES = {
  aasm2016: {
    title:
      'Paruthi ym. 2016: Recommended Amount of Sleep for Pediatric Populations, American Academy of Sleep Medicine, Journal of Clinical Sleep Medicine 12(6)',
    url: 'https://doi.org/10.5664/jcsm.5866',
    checked: '2026-12-15',
  },
  nsf2015: {
    title: "Hirshkowitz ym. 2015: National Sleep Foundation's sleep time duration recommendations, Sleep Health 1(1)",
    url: 'https://doi.org/10.1016/j.sleh.2014.12.010',
    checked: '2026-12-15',
  },
} satisfies Record<string, SourceRef>;

export const SLEEP_MIN_NIGHTS = 4;
/** Näin monta alle suosituksen jäänyttä yötä riittää huomioon, vaikka keskiarvo olisi suosituksen mukainen. */
export const SLEEP_MIN_SHORT_NIGHTS = 3;
export const ENERGY_MIN_RATED = 4;
export const ENERGY_MIN_DIFF = 0.3;

const WD = ['ma', 'ti', 'ke', 'to', 'pe', 'la', 'su'];

/** `logs`: viikko ja vähintään kuusi edeltävää viikkoa. */
export function sleepInsights(logs: SleepLog[], weekStart: ISODate, profile: Pick<Profile, 'birthYear' | 'birthMonth' | 'schoolStart' | 'groupOverride'>): Insight[] {
  const end = addDays(weekStart, 6);
  const rec = sleepRecommendation(profile, end);
  if (!rec) return [];
  const naps = tracksNaps(profile, end);
  const source = rec.source.startsWith('American') ? SLEEP_SOURCES.aasm2016 : SLEEP_SOURCES.nsf2015;
  const napWhy = rec.withNaps ? ' Päiväunet lasketaan mukaan, koska ikäryhmän suositus sisältää ne.' : '';
  const out: Insight[] = [];

  const s = sleepSummary(logs, weekStart, end, rec, naps);
  const avgBelow = s.avgMin !== null && s.avgMin < rec.minH * 60;
  if (s.nights >= SLEEP_MIN_NIGHTS && s.avgMin !== null && (avgBelow || s.below.length >= SLEEP_MIN_SHORT_NIGHTS)) {
    const days = s.below.map((d) => WD[(new Date(`${d}T12:00:00`).getDay() + 6) % 7]);
    const nights = `${s.below.length} ${s.below.length === 1 ? 'yö' : 'yötä'}${days.length ? ` (${days.join(', ')})` : ''}`;
    const avg = durationText(Math.round(s.avgMin / 5) * 5);
    out.push({
      id: 'sleep_short',
      tier: 'sleep',
      title: avgBelow
        ? `Unta keskimäärin ${avg} vuorokaudessa, alle suosituksen (${recText(rec)})`
        : `Unta alle suosituksen ${s.below.length} yönä, vaikka keskiarvo ${avg} oli suosituksen mukainen`,
      text: `Suositus ${rec.label}: ${recText(rec)} vuorokaudessa. Alle suosituksen jäi ${nights}.`,
      why: `Keskiarvo viikon kirjatuista öistä (${s.nights}/7). Huomio näytetään, kun keskiarvo jää alle suosituksen tai vähintään ${SLEEP_MIN_SHORT_NIGHTS} yötä jää sen alle. Yö lasketaan heräämispäivälle.${napWhy}`,
      source,
    });
  }

  const e = energyAfterSleep(logs, addDays(weekStart, -35), end, rec, naps);
  if (e.shortRated >= ENERGY_MIN_RATED && e.otherRated >= ENERGY_MIN_RATED) {
    const a = e.shortTired / e.shortRated;
    const b = e.otherTired / e.otherRated;
    if (a - b >= ENERGY_MIN_DIFF) {
      out.push({
        id: 'sleep_energy',
        tier: 'app',
        title: 'Lyhyiden öiden jälkeen väsynyt useammin',
        text: `Kuuden viikon aikana alle suosituksen jääneen yön jälkeen jaksaminen oli merkitty väsyneeksi ${e.shortTired}/${e.shortRated} päivänä, muiden öiden jälkeen ${e.otherTired}/${e.otherRated} päivänä. Havainto omista merkinnöistä, ei syy-seuraussuhde.`,
        why: `Mukana päivät, joille on kirjattu sekä yö että jaksaminen. Huomio näytetään, kun kumpaakin päivää on vähintään ${ENERGY_MIN_RATED} ja väsyneiden osuuksien ero on vähintään ${Math.round(ENERGY_MIN_DIFF * 100)} prosenttiyksikköä.`,
        source,
      });
    }
  }
  return out;
}
