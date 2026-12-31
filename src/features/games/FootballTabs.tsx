// Jalkapallon näkymien välilehdet PC:llä (27.11.2026): kuvakkeet, määrät ja selvästi korostettu valittu välilehti,
// jotta palkki erottuu sivulta. Palkin oikeassa päässä Lisää kalenteriin -painike. Puhelimella käytetään edelleen
// valintakytkintä (`Segmented`).

import { useMemo, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Profile } from '../../domain/types';
import { statsRows, summarizeGames } from '../../domain/football';
import { nextFixtures } from '../../domain/nextGames';
import { repo } from '../../db/repositories';
import { today as todayFn } from '../../ui/today';
import { useFootball } from '../football/useFootball';
import { IconBoard, IconCalendarClock, IconNotebook, IconPlus, IconTrophy, IconUsers } from '../../ui/icons';
import { missingLabel } from './useMissingPositions';

export type FootballView = 'diary' | 'calendar' | 'results' | 'teams';

/** Välilehtien määrät: päiväkirjan kirjaukset, tulevat kalenterin tapahtumat ja pelatut pelit (kuten Tulokset). */
function useTabCounts(profile: Profile) {
  const today = todayFn();
  const data = useFootball(profile.id);
  const fixtures = useLiveQuery(() => repo.listFixtures(profile.id, today), [profile.id, today]);
  return useMemo(
    () => ({
      diary: data?.sessions.filter((s) => !s.deletedAt && !s.linkedTo).length,
      calendar: fixtures ? nextFixtures(fixtures, today, Number.POSITIVE_INFINITY).length : undefined,
      results: data ? summarizeGames(statsRows(data.sessions, data.details, data.types)).games : undefined,
    }),
    [data, fixtures, today],
  );
}

export function FootballTabs({
  profile,
  value,
  onChange,
  onAdd,
  onPlayers,
  onBoard,
  missing = 0,
}: {
  profile: Profile;
  value: FootballView;
  onChange: (v: FootballView) => void;
  onAdd: () => void;
  /** Valmentajan Pelaajat-näkymä (2.12.2026). */
  onPlayers?: () => void;
  /** Valmentajan taktiikkataulu (1.1.264). */
  onBoard?: () => void;
  /** Pelaajat ilman pelipaikkaa (1.1.174): määrä Pelaajat-painikkeessa. */
  missing?: number;
}) {
  const counts = useTabCounts(profile);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  // Määrä ja sen selite (esim. "3 tulossa"); kapealla palkilla määrät piiloon, keskileveällä pelkkä luku.
  const tabs: { value: FootballView; label: string; icon: ReactNode; count?: string; unit?: string; countLabel?: string }[] = [
    { value: 'diary', label: 'Päiväkirja', icon: <IconNotebook size="1.2rem" />, count: counts.diary ? String(counts.diary) : undefined, countLabel: `${counts.diary} kirjausta` },
    { value: 'calendar', label: 'Kalenteri', icon: <IconCalendarClock size="1.2rem" />, count: counts.calendar ? String(counts.calendar) : undefined, unit: 'tulossa', countLabel: `${counts.calendar} tulossa` },
    { value: 'results', label: 'Tulokset', icon: <IconTrophy size="1.2rem" />, count: counts.results ? String(counts.results) : undefined, countLabel: `${counts.results} peliä` },
    { value: 'teams', label: 'Joukkueet', icon: <IconUsers size="1.2rem" /> },
  ];

  // Nuolinäppäimet, Home ja End siirtävät valintaa (välilehtiryhmän tavallinen näppäimistökäyttö).
  const onKey = (e: KeyboardEvent, i: number) => {
    const n = tabs.length;
    const to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    onChange(tabs[to]!.value);
    refs.current[to]?.focus();
  };

  return (
    // 1.1.182 (M4): välilehdet tarvitsevat vähintään 30rem; jos painikkeet eivät mahdu samalle riville (esim. 1024 px
    // sivupalkki auki), ne siirtyvät välilehtien alle eivätkä katkaise välilehtien nimiä.
    <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
      <div role="tablist" aria-label="Jalkapallon näkymä" className="@container/tb grid min-w-0 flex-[1_1_30rem] grid-cols-4 border-b border-[var(--line)]">
        {tabs.map((t, i) => {
          const on = t.value === value;
          return (
            <button
              key={t.value}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              aria-selected={on}
              tabIndex={on ? 0 : -1}
              onClick={() => onChange(t.value)}
              onKeyDown={(e) => onKey(e, i)}
              className={`press group relative flex min-h-12 min-w-0 items-center justify-center gap-2 rounded-t-xl px-2 text-base font-semibold transition-colors ${on ? 'text-slate-900' : 'text-slate-500 hover:bg-[var(--surface-sunk)] hover:text-slate-900'}`}
            >
              <span className={`shrink-0 ${on ? 'text-[var(--focus)]' : ''}`}>{t.icon}</span>
              <span className="truncate">{t.label}</span>
              {t.count && (
                <span
                  className={`hidden shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold tabular-nums @min-[42rem]/tb:inline ${on ? 'bg-[var(--sage)] text-[var(--focus)]' : 'bg-[var(--surface-sunk)] text-slate-500'}`}
                  aria-label={t.countLabel}
                >
                  {t.count}
                  {t.unit && <span className="hidden @min-[52rem]/tb:inline"> {t.unit}</span>}
                </span>
              )}
              <span className={`absolute inset-x-3 -bottom-px h-[3px] rounded-full bg-[var(--focus)] transition-opacity ${on ? 'opacity-100' : 'opacity-0'}`} aria-hidden />
            </button>
          );
        })}
      </div>
      <div className="flex shrink-0 items-center gap-3">
      {onPlayers && (
        <button
          type="button"
          onClick={onPlayers}
          title={missing ? missingLabel(missing) : undefined}
          className="press inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm font-semibold text-green-800 ring-1 ring-[var(--line)] hover:bg-[var(--surface-sunk)]"
        >
          <IconUsers size="1rem" /> Pelaajat
          {missing > 0 && <PositionsBadge n={missing} />}
        </button>
      )}
      {onBoard && (
        <button
          type="button"
          onClick={onBoard}
          aria-label="Taktiikkataulu"
          title="Taktiikkataulu"
          className="press inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm font-semibold text-green-800 ring-1 ring-[var(--line)] hover:bg-[var(--surface-sunk)]"
        >
          <IconBoard size="1.1rem" /> Taulu
        </button>
      )}
      <button
        type="button"
        onClick={onAdd}
        className="press inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-green-700 px-4 text-sm font-semibold text-white shadow-[0_6px_16px_-8px_rgb(var(--accent-rgb)/0.6)] hover:bg-green-800"
      >
        <IconPlus size="1rem" /> Lisää kalenteriin
      </button>
      </div>
    </div>
  );
}

/** Pelaajat ilman pelipaikkaa: pieni määrä painikkeessa (1.1.174). */
export function PositionsBadge({ n }: { n: number }) {
  return (
    <span className="rounded-full bg-amber-100 px-1.5 py-px text-2xs font-bold tabular-nums text-amber-900 dark:bg-[#3a2a10] dark:text-amber-200">
      <span aria-hidden>{n}</span>
      <span className="sr-only">, {missingLabel(n)}</span>
    </span>
  );
}
