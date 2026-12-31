// Taktiikkataulun avaus Jalkapallo-sivulta (1.1.264, käyttäjän havainto: taulu ei löydy puhelimella). Pelipäivänä
// avautuu päivän pelin taulu, muulloin joukkueen vapaa taulu; useammasta valitaan paneelissa (domain/boardTarget).

import { useState, type ReactNode } from 'react';
import { boardChoices, type BoardChoice } from '../../domain/boardTarget';
import { displayTeamName } from '../../domain/opponent';
import type { Profile } from '../../domain/types';
import { repo, type FixtureEntry } from '../../db/repositories';
import { IconBoard, IconChevronRight } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { today as todayFn } from '../../ui/today';
import { useToast } from '../../ui/Toast';
import { TacticsBoard } from './lazyPanels';

type Choice = BoardChoice<FixtureEntry>;

const gameName = (e: FixtureEntry) => e.fixture?.eventName ?? (e.fixture?.opponent ? `vs ${displayTeamName(e.fixture.opponent)}` : 'Peli');

export function useBoard(profile: Profile | undefined, onNoTeam: () => void): { open: () => void; node: ReactNode } {
  const toast = useToast();
  const [board, setBoard] = useState<Choice | null>(null);
  const [choices, setChoices] = useState<Choice[] | null>(null);

  const open = () => {
    if (!profile) return;
    void (async () => {
      const day = todayFn();
      const [fixtures, teams] = await Promise.all([repo.listFixtures(profile.id, day, day), repo.listTeams(profile.id)]);
      const lineups = await Promise.all(fixtures.map((f) => repo.getLineup(f.plan.id)));
      const planned = new Set(fixtures.filter((_, i) => !lineups[i]?.deletedAt && !!lineups[i]?.games.length).map((f) => f.plan.id));
      const found = boardChoices(fixtures, planned, teams);
      if (found.length > 1) setChoices(found);
      else if (found[0]) setBoard(found[0]);
      else {
        toast('Luo ensin joukkue, niin saat sille taktiikkataulun');
        onNoTeam();
      }
    })().catch(() => toast('Taulun avaaminen ei onnistunut'));
  };

  const node = profile && (
    <>
      <Sheet open={!!choices} onClose={() => setChoices(null)} title="Taktiikkataulu">
        <ul className="grid gap-2">
          {choices?.map((c) => (
            <li key={c.kind === 'game' ? c.entry.plan.id : c.team.id}>
              <button
                type="button"
                onClick={() => {
                  setChoices(null);
                  setBoard(c);
                }}
                className="press flex min-h-14 w-full items-center gap-3 rounded-2xl bg-[var(--surface-sunk)] px-4 py-2.5 text-left"
              >
                <IconBoard size="1.3rem" className="shrink-0 text-[var(--focus)]" />
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 break-words font-semibold text-slate-900">{c.kind === 'game' ? gameName(c.entry) : displayTeamName(c.team.name)}</span>
                  {c.kind === 'game' && c.entry.plan.startTime && <span className="block text-sm text-slate-500">Tänään klo {c.entry.plan.startTime.replace(':', '.')}</span>}
                </span>
                <IconChevronRight size="1.1rem" className="shrink-0 text-slate-400" />
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
      {board && (
        <TacticsBoard
          profile={profile}
          entry={board.kind === 'game' ? board.entry : undefined}
          team={board.kind === 'team' ? board.team : undefined}
          onClose={() => setBoard(null)}
        />
      )}
    </>
  );
  return { open, node };
}
