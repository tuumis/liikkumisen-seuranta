// Suosituskortin sisältö (25.12.2026): rengas, selite, ruudut ja "Miten lasketaan?" -tekstit suositusryhmän mukaan.
// Laskenta tulee raportista (domain); tässä vain esitysmuoto, jotta se on testattavissa ilman käyttöliittymää.

import { daycareDay } from '../../domain/aggregate';
import { adultRecommendation, RECOMMENDATIONS } from '../../domain/recommendations';
import type { PeriodReport } from '../../domain/report';
import type { DualMeasure, Measure, Settings } from '../../domain/types';
import { formatDate } from '../../ui/format';
import type { TermId } from '../../ui/glossary';
import { aboutMinutes, num1, percent } from '../../ui/statusText';

export type GoalTile =
  /** Päiviä viikossa: pallot. */
  | { kind: 'dots'; label: string; actual: number; target: number; term?: TermId; tone?: 'estimate' }
  /** Määrä suhteessa tavoitteeseen: palkki (`logged` = siitä kirjattu osuus); ilman tavoitetta pelkkä luku. */
  | { kind: 'amount'; label: string; value: number; logged?: number; target?: number; unit: string };

export interface GoalModel {
  main: Measure;
  value: number;
  unit: string;
  /** Pääluvun nimi (ruudunlukijalle ja renkaan viereen). */
  label: string;
  target: string;
  shortfall: string;
  /** Kirjatun osuus tavoitteesta, kun renkaassa on myös arkiliikunnan arvio. */
  loggedRatio?: number;
  /** Selite: kirjattu ja arvion osuus. Osat laskevat yhteen pääluvuksi. */
  legend: { tone: 'logged' | 'estimate'; label: string; value: string }[];
  tiles: GoalTile[];
  how: string[];
}

const daysText = (n: number) => `${n} pv`;

export function goalModel(report: PeriodReport, settings: Pick<Settings, 'primaryView'>): GoalModel | null {
  const { evaluation: ev, group } = report;
  if (!ev.evaluable) return null;
  const hasEstimate = report.days.some((d) => d.estimateAvailable);
  const loggedOnly = settings.primaryView === 'logged';
  const split = hasEstimate && !loggedOnly;
  const pick = (d: DualMeasure) => (loggedOnly ? d.logged : d.combined);

  const legend = (d: DualMeasure, text: (n: number) => string, estimateLabel: string): GoalModel['legend'] => {
    if (!hasEstimate) return [];
    const logged = Math.round(d.logged.actual);
    const rest = Math.round(d.combined.actual) - logged;
    return [
      { tone: 'logged', label: 'Kirjattu', value: text(logged) },
      { tone: 'estimate', label: estimateLabel, value: `+${text(rest)}` },
    ];
  };

  const how: string[] = [
    hasEstimate
      ? loggedOnly
        ? 'Pääluku: vain kirjatut kerrat ja vahvistettu arkiliikunta. Arkiliikunnan arvio on selitteessä erikseen.'
        : `Pääluku: kirjatut kerrat ja arkiliikunnan arvio. Arvion osuus on ${percent(ev.quality.estimateShare)}. Kun vahvistat arkiliikunnan, se siirtyy kirjattuun.`
      : 'Pääluku: kirjatut kerrat. Arkiliikunnan arviota ei ole.',
  ];
  const outro = () => {
    const x = report.excluded;
    if (x.beforeTracking > 0) how.push(`Seuranta alkoi ${formatDate(report.trackingStart, 'd.M.yyyy')}.`);
    if (x.flagged > 0) how.push(`${x.flagged} sairas-, matka- tai loukkaantumispäivää ei ole mukana.`);
    if (x.today > 0) how.push('Tämä päivä tulee mukaan, kun sille on kirjattu jotain.');
    how.push('Luvut ovat sovelluksen arvioita lajien tyypillisestä tehosta.');
  };

  if (ev.schoolAge) {
    const s = ev.schoolAge;
    const r = RECOMMENDATIONS.school_age;
    const m = pick(s.mvpaAvg);
    how.push(
      `Rasittava päivä: vähintään ${report.vigorousDay.min} min rasittavaa${report.vigorousDay.rule === 'age' ? ` (oma tavoite ${report.vigorousDay.age} v.)` : ' (kiinteä raja)'}, vain kirjatuista. Suositus ei anna päivälle minuuttirajaa.`,
      'Lihaksia ja luustoa vahvistavat päivät: vain kirjatuista kerroista.',
      `Aktiivisia päiviä (vähintään ${r.mvpaAvgMinPerDay.value} min): kirjattu ${s.activeDays.logged}/${ev.n}${hasEstimate ? `, arkiliikunnan kanssa ${s.activeDays.combined}/${ev.n}` : ''}. Täydentävä tieto, ei tavoitetta.`,
    );
    outro();
    return {
      main: m,
      value: m.actual,
      unit: 'min / päivä',
      label: 'Reipasta ja rasittavaa keskimäärin',
      target: `Tavoite ${num1(m.target)} min/pv`,
      shortfall: aboutMinutes(m, 'min/pv'),
      loggedRatio: split ? s.mvpaAvg.logged.ratio : undefined,
      legend: legend(s.mvpaAvg, (n) => `${n} min`, 'Arkiliikunta (arvio)'),
      tiles: [
        { kind: 'dots', label: 'Rasittava', actual: s.vigorousDays.actual, target: r.vigorousDaysPerWeek.value, term: 'vigorous_day' },
        { kind: 'dots', label: 'Lihakset', actual: s.muscleDays.actual, target: r.muscleDaysPerWeek.value, term: 'muscle' },
        { kind: 'dots', label: 'Luusto', actual: s.boneDays.actual, target: r.boneDaysPerWeek.value, term: 'bone' },
      ],
      how,
    };
  }

  if (ev.earlyYears) {
    const e = ev.earlyYears;
    const r = RECOMMENDATIONS.early_years;
    const m = pick(e.daysMet);
    const missing = m.target - m.actual;
    // Päiväkotipäivät (Liikkuva varhaiskasvatus): päiväkodin osuus ≥ 2 h, josta ≥ 40 min reipasta.
    const daycare = report.days.map(daycareDay).filter((x) => x !== null);
    how.push(`Päivä täyttyy, kun liikkumista on vähintään ${r.totalMinPerDay.value} min ja siitä vauhdikasta vähintään ${r.mvpaMinPerDay.value} min.`);
    if (daycare.length) how.push(`Päiväkotipäivän tavoite: ${r.daycareMinPerDay.value / 60} h liikkumista, josta ${r.daycareMvpaMinPerDay.value} min reipasta.`);
    outro();
    return {
      main: m,
      value: m.actual,
      unit: `/ ${m.target} päivää`,
      label: 'Päiviä, joina suositus täyttyi',
      target: `Tavoite ${r.totalMinPerDay.value / 60} h liikkumista, josta ${r.mvpaMinPerDay.value / 60} h vauhdikasta`,
      shortfall: `${missing} ${missing === 1 ? 'päivä' : 'päivää'}`,
      loggedRatio: split ? e.daysMet.logged.ratio : undefined,
      legend: legend(e.daysMet, daysText, 'Arvion kanssa'),
      tiles: [
        { kind: 'amount', label: 'Liikkumista päivässä', value: pick(e.totalAvg).actual, logged: e.totalAvg.logged.actual, target: r.totalMinPerDay.value, unit: 'min' },
        { kind: 'amount', label: 'Vauhdikasta päivässä', value: pick(e.mvpaAvg).actual, logged: e.mvpaAvg.logged.actual, target: r.mvpaMinPerDay.value, unit: 'min' },
        ...(daycare.length ? [{ kind: 'dots' as const, label: 'Päiväkodin tavoite', actual: daycare.filter((x) => x.met).length, target: daycare.length, ...(split ? { tone: 'estimate' as const } : {}) }] : []),
      ],
      how,
    };
  }

  if (ev.adult) {
    const a = ev.adult;
    const r = adultRecommendation(group.over64);
    const m = pick(a.weighted);
    const partial = report.period.kind === 'week' && ev.n < 7;
    const sum = (f: 'moderate' | 'vigorous') => report.days.reduce((n, d) => n + (loggedOnly ? d.logged : d.combined)[f], 0);
    how.push('Pääluku on reipas liikunta ja rasittava kaksinkertaisena, koska rasittavaa riittää suosituksessa puolet vähemmän.');
    if (partial) how.push(`Tavoite on laskettu tähän mennessä mukana oleville päiville (${ev.n}/7).`);
    how.push(`${group.over64 ? 'Lihasvoiman, tasapainon ja notkeuden' : 'Lihaskunnon ja liikehallinnan'} päivät: vain kirjatuista kerroista.`);
    outro();
    return {
      main: m,
      value: m.actual,
      unit: 'min',
      label: 'Reipas + 2 × rasittava',
      target: partial ? `Tavoite tähän mennessä ${Math.round(m.target)} min, koko viikolla ${r.weightedMinPerWeek.value}` : `Tavoite ${num1(m.target)} min viikossa`,
      shortfall: aboutMinutes(m, 'min'),
      loggedRatio: split ? a.weighted.logged.ratio : undefined,
      legend: legend(a.weighted, (n) => `${n} min`, 'Arkiliikunta (arvio)'),
      tiles: [
        { kind: 'dots', label: group.over64 ? 'Voima ja tasapaino' : 'Lihaskunto', actual: a.muscleDays.actual, target: r.muscleDaysPerWeek.value, term: 'muscle' },
        { kind: 'amount', label: 'Reipasta', value: sum('moderate'), unit: 'min' },
        { kind: 'amount', label: 'Rasittavaa', value: sum('vigorous'), unit: 'min' },
      ],
      how,
    };
  }
  return null;
}

/** Tila lauseena renkaan vieressä. Selvästi alle jäävästä ei lueta puutetta (SPEC 7.7: kuvailevaa, ei arvostelevaa). */
export function goalLine(m: Measure, shortfall: string, inProgress: boolean): string | undefined {
  return m.status === 'near' ? `${inProgress ? 'Puuttuu' : 'Puuttui'} ${shortfall}` : undefined;
}
