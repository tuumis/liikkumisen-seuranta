// Seuraavaksi (31.12.2026): pääkortin oikeassa yläkulmassa leveällä kortilla aika seuraavan kellonajallisen kerran
// alkuun (keskileveällä päällekkäin ja ilman kestoa, kapealla piilossa). Kaikki lajit, ei vain pelit (Jalkapallo-välilehden laskuri). Minuutin tarkkuus, ei sekunteja.

import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo } from '../../db/repositories';
import { clockText, departText } from '../../domain/clock';
import { addDays } from '../../domain/dates';
import { fixtureTitle, nextTimed } from '../../domain/nextGames';
import { previewCard } from '../../domain/previewCard';
import type { ActivityType, PlannedSession, Profile, UUID } from '../../domain/types';
import { dayLabel } from '../../ui/format';
import { today as todayFn } from '../../ui/today';
import { isFixtureType } from '../games/FixtureSheet';

const minuteNow = () => Math.floor(Date.now() / 60_000);

/** Kuluva minuutti; tarkistus 5 s välein, jotta luku vaihtuu kellon kanssa samaan aikaan. */
function useMinute(): number {
  const [m, setM] = useState(minuteNow);
  useEffect(() => {
    const id = window.setInterval(() => setM(minuteNow()), 5_000);
    return () => window.clearInterval(id);
  }, []);
  return m;
}

function Part({ n, unit }: { n: number; unit: string }) {
  return (
    <span className="flex items-baseline gap-1">
      <span className="stat text-3xl font-semibold leading-none @min-[58rem]:text-4xl">{n}</span>
      <span className="text-sm font-semibold text-[var(--hero-ink-soft)]">{unit}</span>
    </span>
  );
}

export function NextUp({ profile, types, onOpen }: { profile: Profile; types: Map<UUID, ActivityType>; onOpen: (p: PlannedSession) => void }) {
  const now = new Date(useMinute() * 60_000);
  const today = todayFn();
  const to = addDays(today, 13);
  const plans = useLiveQuery(() => repo.plansInRange(profile.id, today, to), [profile.id, today, to]);
  const fixtures = useLiveQuery(() => repo.listFixtures(profile.id, today, to), [profile.id, today, to]);
  if (!plans || !fixtures) return null;
  const fx = new Map(fixtures.filter((e) => e.fixture).map((e) => [e.plan.id, e.fixture!]));
  const next = nextTimed(plans.map((plan) => ({ plan, fixture: fx.get(plan.id) })), now);
  if (!next) return null;

  const { plan: p, fixture: f } = next.entry;
  const type = types.get(p.activityTypeId)?.name;
  const title = (isFixtureType(p.activityTypeId) && f ? fixtureTitle(previewCard(p, f)) : p.label) || type || 'Laji';
  const day = p.date === today ? 'tänään' : p.date === addDays(today, 1) ? 'huomenna' : dayLabel(p.date);
  const at = `${day} klo ${clockText(next.at)}`;
  const { days, hours, minutes } = next;
  const left = next.live ? 'käynnissä' : [days && `${days} pv`, hours && `${hours} h`, !days && minutes && `${minutes} min`].filter(Boolean).join(' ');
  // Lähtö kotoa ensin, jotta se ei jää pitkän lajin nimen taakse.
  const sub = [!next.live && departText(p.departTime), title !== type && type, `${p.durationMin} min`].filter(Boolean).join(' · ');

  return (
    <button
      type="button"
      onClick={() => onOpen(p)}
      className="press hidden shrink-0 rounded-r-2xl border-l border-[color:var(--hero-line)] py-1 pl-5 text-left hover:bg-[var(--hero-glass)] @min-[47rem]:block"
      aria-label={`${next.live ? 'Nyt' : 'Seuraavaksi'}: ${title}, ${at}, ${left}. Avaa kerran tiedot.`}
    >
      <span className="block text-2xs font-semibold uppercase tracking-[0.12em] text-[var(--hero-ink-soft)]">
        <span className="hidden @min-[58rem]:inline">{next.live ? 'Nyt' : 'Seuraavaksi'} · </span>
        {at}
      </span>
      <span className="mt-1.5 flex flex-col items-start gap-1 pr-2 @min-[58rem]:mt-2 @min-[58rem]:flex-row @min-[58rem]:items-center @min-[58rem]:gap-4">
        {next.live ? (
          <span className="font-display text-2xl font-semibold leading-none text-[var(--hero-accent)]">Käynnissä</span>
        ) : (
          <span className="flex items-baseline gap-2">
            {days > 0 && <Part n={days} unit="pv" />}
            {hours > 0 && <Part n={hours} unit="h" />}
            {days === 0 && (minutes > 0 || hours === 0) && <Part n={minutes} unit="min" />}
          </span>
        )}
        <span className="min-w-0 max-w-40 leading-snug @min-[58rem]:max-w-[9.5rem] @min-[60rem]:max-w-44">
          <span className="block truncate text-sm font-semibold">{title}</span>
          <span className="hidden truncate text-xs text-[var(--hero-ink-soft)] @min-[58rem]:block">{sub}</span>
        </span>
      </span>
    </button>
  );
}
