// Valmentajan rivi kauden kortissa (2.12.2026, käyttäjän hyväksymä): ei uutta korttia, vaan kauden kortin alareunaan
// yksi matala rivi valmentajaprofiilille. Rivillä vain tehtävää vaativat asiat (Tee peluutus, pelaajat ilman
// pelipaikkaa) ja Pelaajat; kun peluutus on laskettu ja tallennettu, "Peluutus tehty" (1.1.171; ei erillistä kuittausta). Aloitusopas (joukkue → pelaajat → ensimmäinen
// peluutus) on sirussa "Aloitus 2/3 · Jatka", joka avaa askeleet paneeliin; askeleet kuittautuvat tiedoista
// itsestään, ja opas poistuu, kun ne on tehty (tai Piilota opas, laitteella profiilikohtaisesti).

import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo, type FixtureEntry } from '../../db/repositories';
import { coachSetup, missingPositions, ownTeams, type SetupStepId } from '../../domain/coachSetup';
import type { Player, Profile, UUID } from '../../domain/types';
import { dayLabel } from '../../ui/format';
import { IconCheck, IconUsers } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { useStoredFlag } from '../../ui/storedPref';

const chip = 'press hit inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-bold';
const accent = `${chip} bg-[var(--hero-accent)] text-[var(--hero-accent-ink)] hover:brightness-105`;
const glass = `${chip} hero-glass hover:brightness-110`;

export function CoachRow({
  profile,
  next,
  lineupIds,
  onLineup,
  onPlayers,
  onTeams,
  onAdd,
}: {
  profile: Profile;
  next?: FixtureEntry;
  lineupIds?: Set<UUID>;
  onLineup: (e: FixtureEntry) => void;
  onPlayers?: () => void;
  onTeams?: () => void;
  onAdd?: () => void;
}) {
  const teams = useLiveQuery(() => repo.listTeams(profile.id), [profile.id]);
  const counts = useLiveQuery(() => repo.playerCounts(profile.id), [profile.id]);
  const [hidden, setHidden] = useStoredFlag(`coachSetupHidden:${profile.id}`, false);
  const [open, setOpen] = useState(false);
  const setup = teams && counts && lineupIds ? coachSetup(teams, counts, lineupIds.size) : undefined;
  // Seuraavan pelin joukkue (tai ainoa oma joukkue): sen pelaajista lasketaan puuttuvat pelipaikat.
  const own = teams ? ownTeams(teams) : [];
  const teamId = own.find((t) => t.id === next?.fixture?.teamId)?.id ?? setup?.team?.id;
  const players = useLiveQuery(() => (teamId ? repo.listPlayers(teamId) : Promise.resolve([] as Player[])), [teamId]);
  if (!setup || !players) return null;

  const guide = !setup.complete && !hidden;
  const hasLineup = !!next && !!lineupIds?.has(next.plan.id);
  const missing = setup.team ? missingPositions(players) : 0;
  const items: React.ReactNode[] = [];
  if (guide) {
    items.push(
      <button key="setup" type="button" onClick={() => setOpen(true)} className={accent}>
        Aloitus {setup.done}/{setup.steps.length} · Jatka
      </button>,
    );
  } else if (setup.team) {
    if (next && hasLineup) {
      items.push(
        <span key="ok" className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-1 text-xs font-bold text-[var(--hero-accent)]">
          <IconCheck size="0.95rem" /> Peluutus tehty
        </span>,
      );
    } else if (next) {
      items.push(
        <button key="lineup" type="button" onClick={() => onLineup(next)} className={accent}>
          Tee peluutus
        </button>,
      );
    }
    if (missing > 0 && onPlayers) {
      items.push(
        <button key="pos" type="button" onClick={onPlayers} className={glass}>
          {missing} ilman pelipaikkaa
        </button>,
      );
    }
  }
  if (setup.team && onPlayers) {
    items.push(
      <button key="players" type="button" onClick={onPlayers} className={glass}>
        <IconUsers size="0.95rem" /> Pelaajat
      </button>,
    );
  }
  if (!items.length) return null;

  const act = (fn?: () => void) => () => {
    setOpen(false);
    fn?.();
  };
  const STEP: Record<SetupStepId, { title: string; hint: string; action?: { label: string; run?: () => void } }> = {
    team: { title: 'Luo joukkue', hint: 'Joukkueet-näkymässä: nimi ja tavallinen pelimuoto (esim. 7v7).', action: { label: 'Joukkueet', run: onTeams } },
    players: {
      title: 'Lisää pelaajat',
      hint: 'Etunimi ja numero riittävät. Pelipaikat, jalan ja taidot voi lisätä myöhemmin.',
      action: setup.team ? { label: 'Pelaajat', run: onPlayers } : undefined,
    },
    lineup: next
      ? { title: 'Tee ensimmäinen peluutus', hint: `Seuraava peli ${dayLabel(next.plan.date).replace(/\.$/, '')}. Sovellus ehdottaa kokoonpanot ja vaihdot tasaisella peliajalla.`, action: setup.team ? { label: 'Peluutus', run: () => onLineup(next) } : undefined }
      : { title: 'Tee ensimmäinen peluutus', hint: 'Lisää ensin peli tai turnaus kalenteriin; peluutus tehdään sille.', action: onAdd ? { label: 'Lisää peli', run: onAdd } : undefined },
  };

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-1.5 border-t border-[var(--hero-line)] pt-2.5 @min-[40rem]/fh:col-span-full @min-[40rem]/fh:order-last" aria-label="Valmentaja">
      <span className="mr-1 text-[10.5px] font-bold uppercase tracking-wider text-[var(--hero-ink-soft)]">Valmentaja</span>
      {items}
      <Sheet open={open} onClose={() => setOpen(false)} title="Valmentajan aloitus">
        <p className="text-sm text-slate-600">Kolme askelta, ja peluutus, pelikello ja taktiikkataulu ovat käytössä. Askeleet kuittautuvat itsestään.</p>
        <ol className="mt-3 grid gap-2">
          {setup.steps.map((s, i) => {
            const st = STEP[s.id];
            return (
              <li key={s.id} className="flex items-start gap-3 rounded-2xl bg-[var(--surface-sunk)] p-3">
                <span
                  className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-bold ${s.done ? 'bg-emerald-600 text-[#ffffff]' : 'ring-1 ring-slate-300 text-slate-600'}`}
                  aria-hidden
                >
                  {s.done ? <IconCheck size="0.9rem" /> : i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className={`text-sm font-semibold ${s.done ? 'text-slate-500' : 'text-slate-900'}`}>
                    {st.title}
                    {s.done && <span className="sr-only"> (tehty)</span>}
                  </div>
                  {s.detail && <div className="text-xs font-semibold tabular-nums text-slate-600">{s.detail}</div>}
                  {!s.done && <p className="mt-0.5 text-xs text-slate-500">{st.hint}</p>}
                </div>
                {!s.done && st.action?.run && (
                  <button type="button" onClick={act(st.action.run)} className="press shrink-0 rounded-xl bg-[var(--surface)] px-3 py-2 text-xs font-bold text-slate-800 ring-1 ring-[var(--line)] hover:bg-[var(--surface-sunk)]">
                    {st.action.label}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
        <div className="mt-3 flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500">Opas poistuu, kun askeleet on tehty.</p>
          <button
            type="button"
            onClick={() => {
              setHidden(true);
              setOpen(false);
            }}
            className="press shrink-0 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-[var(--surface-sunk)]"
          >
            Piilota opas
          </button>
        </div>
      </Sheet>
    </div>
  );
}
