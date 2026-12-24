// Nukkumaanmenosuositus (15.12.2026, 1.1.213): jos huomenna on meno niin aikaisin, että herätys aikaistuu tavallisesta,
// Viikko-näkymä ehdottaa iltapäivästä alkaen nukkumaanmenoaikaa. Herätys = menon alku − valmistautumisaika;
// nukkumaan = herätys − tavallinen yö (vähintään ikäsuosituksen alaraja). Näkyy vain, kun profiilissa unen seuranta.

import { useLiveQuery } from 'dexie-react-hooks';
import { toMinutes } from '../../domain/clock';
import { addDays } from '../../domain/dates';
import { freeMorning } from '../../domain/holidays';
import {
  bedtimeAdvice,
  bedtimeLateMin,
  clockFi,
  DEFAULT_MORNING_MIN,
  DEFAULT_PREP_MIN,
  durationText,
  prefillNight,
  rhythmNight,
  sleepRecommendation,
  tracksNaps,
  type MorningEvent,
} from '../../domain/sleep';
import type { ActivityType, ISODate, Profile } from '../../domain/types';
import { repo } from '../../db/repositories';
import { IconMoon } from '../../ui/icons';
import { useMinuteTick } from '../review/unconfirmed';

/** Iltapäivästä alkaen (klo 12). */
const SHOW_FROM_MIN = 12 * 60;

/** `side` (1.1.218): PC:llä tiiviinä sivupalstassa unikortin alla. */
export function BedtimeCard({ profile, today, types, side = false }: { profile: Profile; today: ISODate; types: Map<string, ActivityType>; side?: boolean }) {
  const now = useMinuteTick();
  const tomorrow = addDays(today, 1);
  const data = useLiveQuery(async () => {
    if (!profile.sleep) return null;
    const [plans, fixtures, notes, logs, flags, settings] = await Promise.all([
      repo.plansInRange(profile.id, tomorrow, tomorrow),
      repo.listFixtures(profile.id, tomorrow, tomorrow),
      repo.listCalendarNotes(profile.id, tomorrow, tomorrow),
      repo.sleepInRange(profile.id, addDays(tomorrow, -35), today),
      repo.dayFlagsInRange(profile.id, tomorrow, tomorrow),
      repo.getSettings(),
    ]);
    // Sairaana, loukkaantuneena tai matkalla suunnitellut kerrat jäävät väliin (1.1.218); merkinnät, esim. lääkäri, pysyvät.
    return { plans: flags.length ? [] : plans, fixtures, notes, logs, settings };
  }, [profile.id, profile.sleep, today, tomorrow]);
  if (!profile.sleep || !data || now < SHOW_FROM_MIN) return null;

  const fixtureByPlan = new Map(data.fixtures.filter((e) => e.fixture).map((e) => [e.plan.id, e.fixture!]));
  const events: MorningEvent[] = [
    ...data.plans
      .filter((p) => p.status === 'open' && (p.startTime || p.departTime))
      .map((p) => {
        const f = fixtureByPlan.get(p.id);
        const name = p.label ?? types.get(p.activityTypeId)?.name ?? 'Meno';
        return { title: f?.eventName ? `${name}: ${f.eventName}` : f?.opponent ? `${name} vs ${f.opponent}` : name, start: p.startTime, depart: p.departTime };
      }),
    ...data.notes.filter((n) => n.startTime || n.departTime).map((n) => ({ title: n.title, start: n.startTime, depart: n.departTime })),
  ];
  const rec = sleepRecommendation(profile, tomorrow);
  const naps = tracksNaps(profile, tomorrow);
  const free = freeMorning(data.settings);
  const r = rhythmNight(profile.sleepRhythm, tomorrow, free);
  const usual = r ?? prefillNight(data.logs, tomorrow, rec, undefined, free);
  const advice = bedtimeAdvice(events, { bedtime: usual.bedtime, wake: usual.wake, napMin: naps ? usual.napMin : undefined }, rec, profile.sleepPrepMin ?? DEFAULT_PREP_MIN, profile.sleepMorningMin ?? DEFAULT_MORNING_MIN);
  if (!advice) return null;
  // Suositeltu aika on jo mennyt (1.1.218): kerrotaan, paljonko yöunta ehtii vielä saada.
  const late = bedtimeLateMin(advice.bedtime, now) >= 10;
  const left = Math.max(0, Math.floor((toMinutes(advice.wakeBy) + 1440 - now) / 5) * 5);

  return (
    <section className={`card flex items-start gap-3 px-4 ${side ? 'py-3' : 'py-3.5 sm:px-5'}`} aria-label="Huomenna aikainen aamu">
      {!side && (
        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-sunk)] text-slate-700" aria-hidden>
          <IconMoon size="1.1rem" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-2xs font-semibold uppercase tracking-[0.12em] text-slate-500">Huomenna aikainen aamu</p>
        <p className={`mt-0.5 font-semibold text-slate-900 ${side ? 'text-sm' : 'text-base'}`}>
          {late ? `${profile.name} nukkumaan mahdollisimman pian` : `${profile.name} nukkumaan noin klo ${clockFi(advice.bedtime)}`}
        </p>
        <p className={`text-slate-700 ${side ? 'mt-0.5 text-xs leading-relaxed' : 'mt-1 text-sm'}`}>
          {advice.event.title}
          {advice.event.start ? ` klo ${clockFi(advice.event.start)}` : ''}
          {advice.byDepart && advice.event.depart ? `, lähtö ${clockFi(advice.event.depart)}` : ''}, joten herätys viimeistään {clockFi(advice.wakeBy)} (tavallisesti {clockFi(advice.usualWake)}).
          {' '}
          {late
            ? `Suositeltu aika oli noin ${clockFi(advice.bedtime)}; yöunta ehtii vielä kertyä noin ${durationText(left)}.`
            : advice.fromRec
            ? `Yöunta ${durationText(advice.nightMin)}, ikäsuosituksen alarajan verran${naps ? ' päiväunet huomioiden' : ''}.`
            : `Yöunta ${durationText(advice.nightMin)} kuten tavallisesti.`}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {advice.byDepart ? `Aamutoimiin ${durationText(advice.leadMin)} ennen lähtöä.` : `Aamulla aikaa ${durationText(advice.leadMin)} ennen menoa; menolle voi antaa myös lähtöajan.`} Ajat voi muuttaa profiilin asetuksista (Uni).
        </p>
      </div>
    </section>
  );
}
