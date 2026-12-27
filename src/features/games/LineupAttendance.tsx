// Mukana peleissä (27.12.2026, käyttäjän valinta): pelaaja voi olla mukana vain osassa päivän peleistä, esim. tulla
// vasta toiseen peliin. Rivillä on painike jokaiselle pelille. Muut kuin tämän osion pelaajat valitaan Pelaajat-osiossa.

import { useRef, useState } from 'react';
import { isAway, partGamesText } from '../../domain/lineup';
import type { Lineup, UUID } from '../../domain/types';

type Away = NonNullable<Lineup['gameAway']>;

export function LineupAttendance({
  players,
  games,
  away: saved,
  closedTo,
  disabled,
  onChange,
  onLast,
}: {
  players: { id: UUID; name: string }[];
  games: { label: string }[];
  away: Lineup['gameAway'];
  /** Kesken pelipäivän: pelit ennen tätä indeksiä ovat alkaneet tai pelattu, eikä niitä voi muuttaa. */
  closedTo: number;
  /** Lukittu suunnitelma: valintoja ei voi muuttaa. */
  disabled: boolean;
  onChange: (away: Away | undefined, game: number, id: UUID) => Promise<void>;
  /** Viimeistä peliä ei voi poistaa tässä: pelaaja, joka ei tule lainkaan, poistetaan Pelaajat-osiossa. */
  onLast: (id: UUID) => void;
}) {
  // Peräkkäiset napautukset jatkavat edellisestä, vaikka tallennus olisi kesken.
  const [draft, setDraft] = useState<{ v: Away | undefined } | null>(null);
  const latest = useRef<{ v: Away | undefined } | null>(null);
  const seq = useRef(0);
  const away = draft ? draft.v : saved;

  const toggle = (id: UUID, gi: number) => {
    const cur = latest.current ? latest.current.v : saved;
    const off = isAway(cur, gi, id);
    if (!off && games.filter((_, i) => !isAway(cur, i, id)).length === 1) return onLast(id);
    const next: Away = games.map((_, i) => {
      const list = cur?.[i] ?? [];
      const l = i !== gi ? list : off ? list.filter((x) => x !== id) : [...list, id];
      return l.length ? l : null;
    });
    const v = next.some(Boolean) ? next : undefined;
    if (disabled) return void onChange(v, gi, id);
    latest.current = { v };
    setDraft({ v });
    const n = ++seq.current;
    void onChange(v, gi, id).finally(() =>
      setTimeout(() => {
        if (seq.current !== n) return;
        latest.current = null;
        setDraft(null);
      }, 250),
    );
  };

  if (!players.length) return <p className="text-sm text-slate-600">Valitse ensin mukana olevat pelaajat.</p>;
  return (
    <div>
      <p className="mb-2 text-xs text-slate-500">
        Jos pelaaja tulee myöhemmin tai lähtee aiemmin, ota pois pelit, joissa hän ei ole. Hän saa oman osuutensa niistä peleistä, joissa hän on mukana.
      </p>
      <ul>
        {players.map((p) => {
          const part = partGamesText(away, games.length, p.id);
          return (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-[var(--line)] py-1.5">
              <div className="min-w-[6rem] flex-1">
                <div className="line-clamp-2 text-sm font-medium leading-tight text-slate-900 [overflow-wrap:anywhere]">{p.name}</div>
                {part && <div className="text-2xs font-semibold text-amber-800 dark:text-amber-300">vain {part}</div>}
              </div>
              <div className="flex flex-wrap gap-1" role="group" aria-label={`${p.name}: mukana peleissä`}>
                {games.map((g, gi) => {
                  const on = !isAway(away, gi, p.id);
                  const closed = gi < closedTo;
                  return (
                    <button
                      key={gi}
                      type="button"
                      aria-pressed={on}
                      disabled={closed}
                      aria-label={`${g.label}: ${on ? 'mukana' : 'ei mukana'}`}
                      title={`${g.label}${closed ? ' (jo alkanut)' : ''}`}
                      onClick={() => toggle(p.id, gi)}
                      className={`press min-h-10 w-10 rounded-lg text-sm font-bold tabular-nums disabled:opacity-40 ${
                        on ? 'bg-green-700 text-white' : 'text-slate-500 line-through ring-1 ring-[var(--line)] hover:bg-[var(--surface-sunk)]'
                      }`}
                    >
                      {gi + 1}
                    </button>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-1.5 text-xs text-slate-500">Numero = pelin järjestysnumero. Yliviivattu = ei mukana siinä pelissä.</p>
    </div>
  );
}
