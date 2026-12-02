// Lukitut paikat (1.1.173, käyttäjän toive): valmentaja lukitsee pelaajan pelipaikan, esim. selkeä puolustaja aina
// puolustukseen. Oletuksena lukitus koskee kaikkia pelejä; "Pelikohtaisesti" avaa pelikohtaiset valinnat
// (turnaukset), jotka korvaavat kaikkien pelien valinnan kyseisessä pelissä (Vapaa = ei lukitusta siinä pelissä).

import { useState } from 'react';
import { POSITION_SHORT } from '../../domain/players';
import type { FieldPosition, Lineup, UUID } from '../../domain/types';

type Locks = NonNullable<Lineup['locks']>;
type GameLocks = NonNullable<Lineup['gameLocks']>;

const NAME: Record<FieldPosition, string> = { gk: 'Maalivahti', def: 'Puolustus', mid: 'Keskikenttä', fwd: 'Hyökkäys' };
const select =
  'min-h-9 w-full min-w-0 rounded-lg bg-[var(--surface)] pl-2 pr-1 text-sm text-slate-900 ring-1 ring-[var(--line)]';

/** Pelaajan lukitus pelissä `gi` (pelikohtainen korvaa kaikkien pelien; 'free' = ei lukitusta). */
export function lockIn(locks: Lineup['locks'], gameLocks: Lineup['gameLocks'], gi: number, id: UUID): FieldPosition | undefined {
  const v = gameLocks?.[gi]?.[id];
  if (v === 'free') return undefined;
  return v ?? locks?.[id];
}

/** Lukittujen pelaajien määrä (jossakin pelissä). */
export function lockedPlayers(locks: Lineup['locks'], gameLocks: Lineup['gameLocks'], ids: UUID[], games: number): UUID[] {
  return ids.filter((id) => Array.from({ length: games }, (_, gi) => lockIn(locks, gameLocks, gi, id)).some(Boolean));
}

export function LineupLocks({
  players,
  games,
  keeper,
  locks,
  gameLocks,
  onChange,
}: {
  players: { id: UUID; name: string }[];
  games: { label: string }[];
  keeper: boolean;
  locks: Lineup['locks'];
  gameLocks: Lineup['gameLocks'];
  onChange: (locks: Locks | undefined, gameLocks: GameLocks | undefined) => void;
}) {
  const hasGameLocks = !!gameLocks?.some((g) => g && Object.keys(g).length);
  const [perGame, setPerGame] = useState(hasGameLocks);
  const multi = games.length > 1;
  const showGames = multi && (perGame || hasGameLocks);
  const options: FieldPosition[] = keeper ? ['gk', 'def', 'mid', 'fwd'] : ['def', 'mid', 'fwd'];

  const setAll = (id: UUID, v: FieldPosition | '') => {
    const next: Locks = { ...(locks ?? {}) };
    if (v) next[id] = v;
    else delete next[id];
    // Kaikkien pelien valinta korvaa pelaajan pelikohtaiset valinnat.
    const g = gameLocks?.map((m) => {
      if (!m || !(id in m)) return m;
      const c = { ...m };
      delete c[id];
      return Object.keys(c).length ? c : null;
    });
    onChange(Object.keys(next).length ? next : undefined, g?.some(Boolean) ? g : undefined);
  };
  const setGame = (gi: number, id: UUID, v: FieldPosition | '') => {
    const g: GameLocks = games.map((_, i) => gameLocks?.[i] ?? null);
    const m = { ...(g[gi] ?? {}) };
    const base = locks?.[id];
    if ((v || undefined) === base) delete m[id];
    else m[id] = v || 'free';
    g[gi] = Object.keys(m).length ? m : null;
    onChange(locks, g.some(Boolean) ? g : undefined);
  };

  return (
    <div>
      <p className="mb-2 text-xs text-slate-500">
        Lukittu pelaaja sijoitetaan vain valitulle paikalle. Jos linjalle lukitaan useampi kuin siinä on paikkoja, he vuorottelevat. Peliaika tasataan muuten kuten ennen.
      </p>
      {multi && (
        <label className="mb-2 flex min-h-9 cursor-pointer items-center gap-2 text-sm text-slate-800">
          <input
            type="checkbox"
            className="size-4 accent-green-700"
            checked={showGames}
            onChange={(e) => {
              setPerGame(e.target.checked);
              if (!e.target.checked && hasGameLocks) onChange(locks, undefined);
            }}
          />
          Pelikohtaisesti
          <span className="text-xs text-slate-500">{showGames ? '(poistaminen palauttaa kaikkien pelien valinnat)' : '(eri paikka eri peleissä)'}</span>
        </label>
      )}
      {players.length === 0 ? (
        <p className="text-sm text-slate-600">Valitse ensin mukana olevat pelaajat.</p>
      ) : (
        <div className="scroll-thin overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="text-left text-[11px] font-semibold text-slate-500">
                <th className="sticky left-0 z-[1] bg-[var(--surface)] py-1 pr-2 font-semibold">Pelaaja</th>
                <th className="w-[5.75rem] min-w-[5.75rem] px-0.5 py-1 font-semibold">{multi ? 'Kaikki pelit' : 'Paikka'}</th>
                {showGames &&
                  games.map((g, gi) => (
                    <th key={gi} className="w-[5.5rem] min-w-[5.5rem] truncate px-0.5 py-1 font-semibold" title={g.label}>
                      Peli {gi + 1}
                    </th>
                  ))}
              </tr>
            </thead>
            <tbody>
              {players.map((p) => (
                <tr key={p.id} className="border-t border-[var(--line)]">
                  <th scope="row" className="sticky left-0 z-[1] min-w-[5.5rem] max-w-[9rem] truncate bg-[var(--surface)] py-1 pr-2 text-left font-medium text-slate-900">
                    {p.name}
                  </th>
                  <td className="px-0.5 py-1">
                    <select className={select} aria-label={`${p.name}: lukittu paikka${multi ? ' kaikissa peleissä' : ''}`} value={locks?.[p.id] ?? ''} onChange={(e) => setAll(p.id, e.target.value as FieldPosition | '')}>
                      <option value="">Vapaa</option>
                      {options.map((o) => (
                        <option key={o} value={o}>
                          {POSITION_SHORT[o]}
                        </option>
                      ))}
                    </select>
                  </td>
                  {showGames &&
                    games.map((g, gi) => {
                      const v = lockIn(locks, gameLocks, gi, p.id);
                      const own = gameLocks?.[gi]?.[p.id] !== undefined;
                      return (
                        <td key={gi} className="px-0.5 py-1">
                          <select
                            className={`${select} ${own ? 'font-bold ring-2 ring-green-700' : ''}`}
                            aria-label={`${p.name}, ${g.label}: lukittu paikka`}
                            title={own ? 'Pelikohtainen valinta' : 'Kuten kaikissa peleissä'}
                            value={v ?? ''}
                            onChange={(e) => setGame(gi, p.id, e.target.value as FieldPosition | '')}
                          >
                            <option value="">Vapaa</option>
                            {options.map((o) => (
                              <option key={o} value={o}>
                                {POSITION_SHORT[o]}
                              </option>
                            ))}
                          </select>
                        </td>
                      );
                    })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-1.5 text-xs text-slate-500">
        {options.map((o) => `${POSITION_SHORT[o]} = ${NAME[o]}`).join(' · ')}.
        {showGames ? ' Korostettu valinta koskee vain sitä peliä.' : ''}
        {keeper ? ' Maaliin lukittu on maalivahtina koko pelin, ellei peliin ole valittu maalivahtia kohdasta Pelit.' : ''}
      </p>
    </div>
  );
}
