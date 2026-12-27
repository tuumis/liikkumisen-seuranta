// Lukitut paikat (1.1.173, käyttäjän toive): valmentaja rajaa pelaajan pelipaikat, esim. selkeä puolustaja aina
// puolustukseen. 27.12.2026: paikkoja voi valita useita (esim. puolustus ja keskikenttä). Oletuksena valinta koskee
// kaikkia pelejä; peli valitaan ylhäältä, ja sen valinta korvaa kaikkien pelien valinnan ('free' = vapaa siinä pelissä).

import { useRef, useState } from 'react';
import { isAway, lockList, type GameAway, type LockConflict, type LockCrowding } from '../../domain/lineup';
import { POSITION_SHORT } from '../../domain/players';
import type { FieldPosition, Lineup, UUID } from '../../domain/types';
import { ToggleChip } from '../../ui/controls';
import { TOKEN_COLOR } from './LineupSimulation';

type Locks = NonNullable<Lineup['locks']>;
type GameLocks = NonNullable<Lineup['gameLocks']>;
interface Value {
  locks: Lineup['locks'];
  gameLocks: Lineup['gameLocks'];
}

const NAME: Record<FieldPosition, string> = { gk: 'Maalivahti', def: 'Puolustus', mid: 'Keskikenttä', fwd: 'Hyökkäys' };
const ROLE_IN: Record<FieldPosition, string> = { gk: 'maalissa', def: 'puolustuksessa', mid: 'keskikentällä', fwd: 'hyökkäyksessä' };
const LINE_INTO: Record<FieldPosition, string> = { gk: 'maaliin', def: 'puolustukseen', mid: 'keskikentälle', fwd: 'hyökkäykseen' };

/** Pelaajan sallitut paikat pelissä `gi` (pelikohtainen korvaa kaikkien pelien; tyhjä = vapaa). */
export function lockIn(locks: Lineup['locks'], gameLocks: Lineup['gameLocks'], gi: number, id: UUID): FieldPosition[] {
  const v = gameLocks?.[gi]?.[id];
  return v === 'free' ? [] : lockList(v ?? locks?.[id]);
}

/** Paikat lyhyesti: "P/KK". */
export const lockText = (v: FieldPosition[]): string => v.map((p) => POSITION_SHORT[p]).join('/');

/** Lukitut pelaajat (jossakin pelissä). */
export function lockedPlayers(locks: Lineup['locks'], gameLocks: Lineup['gameLocks'], ids: UUID[], games: number): UUID[] {
  return ids.filter((id) => Array.from({ length: games }, (_, gi) => lockIn(locks, gameLocks, gi, id)).some((v) => v.length > 0));
}

const and = (list: string[]) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} ja ${list.at(-1)}`);
const gamesText = (games: number[], total: number) => (total > 1 ? `${games.length === 1 ? 'Peli' : 'Pelit'} ${games.map((g) => g + 1).join(', ')}: ` : '');

/** Ristiriita selkokielellä: missä pelaaja on, mitä hänelle on sallittu ja mistä se johtuu. */
export function lockIssueText(c: LockConflict, name: (id: UUID) => string, total: number, edited: boolean): string {
  const why =
    c.reason === 'keeper'
      ? 'Hänet on valittu maalivahdiksi, tai muita maalivahteja ei ole vapaana.'
      : c.reason === 'keeperTaken'
        ? 'Maalissa on toinen pelaaja.'
        : c.reason === 'noSlots'
          ? 'Muodostelmassa ei ole paikkaa sallitulla linjalla.'
          : edited
            ? 'Syynä on käsin tehty vaihto tai liian vähän paikkoja.'
            : 'Näille paikoille on lukittu liian moni: muille paikoille ei riitä vapaita pelaajia.';
  return `${gamesText(c.games, total)}${name(c.id)} on ${and(c.placed.map((p) => ROLE_IN[p]))} ${c.segments} ${c.segments === 1 ? 'jakson' : 'jaksoa'}, sallittu ${lockText(c.allowed)}. ${why}`;
}

export function LineupLocks({
  players,
  games,
  keeper,
  locks: savedLocks,
  gameLocks: savedGameLocks,
  issues,
  crowding,
  away,
  edited,
  disabled,
  onChange,
}: {
  players: { id: UUID; name: string }[];
  games: { label: string }[];
  keeper: boolean;
  locks: Lineup['locks'];
  gameLocks: Lineup['gameLocks'];
  /** Ristiriidat ja vuorottelut nykyisessä suunnitelmassa. */
  issues: LockConflict[];
  crowding: LockCrowding[];
  /** Pelikohtaiset poissaolot: valitun pelin luettelossa vain siinä mukana olevat. */
  away?: GameAway;
  edited: boolean;
  /** Lukittu suunnitelma: valintoja ei voi muuttaa. */
  disabled: boolean;
  onChange: (locks: Locks | undefined, gameLocks: GameLocks | undefined) => Promise<void>;
}) {
  const multi = games.length > 1;
  const [picked, setPicked] = useState<number | null>(null);
  const game = multi && picked !== null && picked < games.length ? picked : null;
  // Kaksi paikkaa napautetaan usein nopeasti peräkkäin: jälkimmäinen jatkaa edellisestä, vaikka tallennus olisi kesken.
  const [draft, setDraft] = useState<Value | null>(null);
  const latest = useRef<Value | null>(null);
  const seq = useRef(0);
  const { locks, gameLocks } = draft ?? { locks: savedLocks, gameLocks: savedGameLocks };
  const options: FieldPosition[] = keeper ? ['gk', 'def', 'mid', 'fwd'] : ['def', 'mid', 'fwd'];
  const nameOf = (id: UUID) => players.find((p) => p.id === id)?.name ?? '–';

  const commit = (v: Value) => {
    if (disabled) return void onChange(v.locks, v.gameLocks);
    latest.current = v;
    setDraft(v);
    const n = ++seq.current;
    void onChange(v.locks, v.gameLocks).finally(() =>
      setTimeout(() => {
        if (seq.current !== n) return;
        latest.current = null;
        setDraft(null);
      }, 250),
    );
  };
  const value = (): Value => latest.current ?? { locks: savedLocks, gameLocks: savedGameLocks };
  /** Yksi paikka tallennetaan kuten ennen, useampi luettelona. */
  const stored = (list: FieldPosition[]) => (list.length === 1 ? list[0] : list);

  const toggle = (id: UUID, pos: FieldPosition) => {
    const cur = value();
    const before = game === null ? lockList(cur.locks?.[id]) : lockIn(cur.locks, cur.gameLocks, game, id);
    const list = lockList(before.includes(pos) ? before.filter((p) => p !== pos) : [...before, pos]);
    if (game === null) {
      const next: Locks = { ...(cur.locks ?? {}) };
      if (list.length) next[id] = stored(list);
      else delete next[id];
      commit({ locks: Object.keys(next).length ? next : undefined, gameLocks: cur.gameLocks });
    } else setGame(cur, id, list);
  };
  /** Pelin oma valinta; sama kuin kaikissa peleissä → oma valinta poistuu. */
  const setGame = (cur: Value, id: UUID, list: FieldPosition[] | undefined) => {
    const g: GameLocks = games.map((_, i) => cur.gameLocks?.[i] ?? null);
    const m = { ...(g[game!] ?? {}) };
    if (!list || list.join() === lockList(cur.locks?.[id]).join()) delete m[id];
    else m[id] = list.length ? stored(list) : 'free';
    g[game!] = Object.keys(m).length ? m : null;
    commit({ locks: cur.locks, gameLocks: g.some(Boolean) ? g : undefined });
  };

  const own = (gi: number, id: UUID) => gameLocks?.[gi]?.[id] !== undefined;
  const shown = <T extends { games: number[] }>(list: T[]) => (game === null ? list : list.filter((c) => c.games.includes(game)).map((c) => ({ ...c })));
  const issuesNow = shown(issues);
  const crowdingNow = shown(crowding);

  return (
    <div>
      <p className="mb-2 text-xs text-slate-500">
        Valitse pelaajalle yksi tai useampi paikka: hänet sijoitetaan vain niille. Ilman valintaa pelaaja on vapaa.
        {multi ? ' Valitse ensin, koskeeko valinta kaikkia pelejä vai yhtä peliä.' : ''}
      </p>
      {multi && (
        <div className="mb-3! flex flex-wrap gap-1.5" role="group" aria-label="Peli, jota lukitukset koskevat">
          {[null, ...games.keys()].map((gi) => {
            const bad = gi !== null && issues.some((c) => c.games.includes(gi));
            const has = gi !== null && players.some((p) => own(gi, p.id));
            return (
              <span key={gi ?? 'all'} className="shrink-0 whitespace-nowrap" title={gi === null ? undefined : games[gi].label}>
                <ToggleChip compact on={game === gi} onChange={() => setPicked(gi)}>
                  {gi === null ? 'Kaikki pelit' : `Peli ${gi + 1}`}
                  {(bad || has) && <span className={`size-1.5 rounded-full ${bad ? 'bg-[#f59e0b]' : 'bg-current opacity-60'}`} aria-hidden />}
                  {(bad || has) && <span className="sr-only">{bad ? 'ristiriita' : 'omia valintoja'}</span>}
                </ToggleChip>
              </span>
            );
          })}
        </div>
      )}
      {issuesNow.length > 0 && (
        <div className="mb-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900" role="status">
          <strong className="font-semibold">Ristiriita: lukitus ei toteudu</strong>
          <ul className="mt-1 space-y-1">
            {issuesNow.map((c) => (
              <li key={`${c.id}${c.reason}${c.allowed.join()}`}>{lockIssueText(c, nameOf, games.length, edited)}</li>
            ))}
          </ul>
        </div>
      )}
      {players.length === 0 ? (
        <p className="text-sm text-slate-600">Valitse ensin mukana olevat pelaajat.</p>
      ) : (
        <ul>
          {players.filter((p) => game === null || !isAway(away, game, p.id)).map((p) => {
            const list = game === null ? lockList(locks?.[p.id]) : lockIn(locks, gameLocks, game, p.id);
            const mine = game !== null && own(game, p.id);
            const others = game === null ? games.map((_, gi) => gi).filter((gi) => own(gi, p.id)) : [];
            return (
              <li key={p.id} className="flex items-center gap-2 border-t border-[var(--line)] py-1.5">
                <div className="min-w-0 flex-1">
                  <div className={`line-clamp-2 text-sm font-medium leading-tight [overflow-wrap:anywhere] ${issuesNow.some((c) => c.id === p.id) ? 'text-amber-800 dark:text-amber-300' : 'text-slate-900'}`}>{p.name}</div>
                  {mine ? (
                    <button type="button" className="press hit text-left text-2xs font-semibold text-green-800 underline decoration-dotted underline-offset-2" onClick={() => setGame(value(), p.id, undefined)}>
                      Vain tämä peli · palauta
                    </button>
                  ) : others.length > 0 ? (
                    <div className="text-2xs text-slate-500">{others.map((gi) => `Peli ${gi + 1}: ${lockText(lockIn(locks, gameLocks, gi, p.id)) || 'vapaa'}`).join(' · ')}</div>
                  ) : null}
                </div>
                <div className="flex shrink-0 gap-1" role="group" aria-label={`${p.name}: sallitut paikat${multi ? (game === null ? ' kaikissa peleissä' : ` pelissä ${game + 1}`) : ''}`}>
                  {options.map((o) => {
                    const on = list.includes(o);
                    return (
                      <button
                        key={o}
                        type="button"
                        aria-pressed={on}
                        aria-label={NAME[o]}
                        title={NAME[o]}
                        onClick={() => toggle(p.id, o)}
                        className={`press min-h-10 w-10 rounded-lg text-xs font-bold ${on ? '' : 'text-slate-500 ring-1 ring-[var(--line)] hover:bg-[var(--surface-sunk)]'}`}
                        style={on ? { background: TOKEN_COLOR[o].bg, color: TOKEN_COLOR[o].ink } : undefined}
                      >
                        {POSITION_SHORT[o]}
                      </button>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {crowdingNow.map((c) => (
        <p key={`${c.lines.join()}${c.ids.join()}${c.games.join()}`} className="mt-1.5 text-xs text-slate-600">
          {gamesText(c.games, games.length)}vain {and(c.lines.map((l) => LINE_INTO[l]))} lukittuja on {c.ids.length} ({c.ids.map(nameOf).join(', ')}) ja paikkoja {c.slots}, joten he vuorottelevat ja voivat saada vähemmän peliaikaa.
        </p>
      ))}
      <p className="mt-1.5 text-xs text-slate-500">
        {options.map((o) => `${POSITION_SHORT[o]} = ${NAME[o].toLowerCase()}`).join(', ')}.
        {keeper ? ' Vain MV valittuna pelaaja on maalivahti koko pelin. Jos myös muita paikkoja on valittu, hän on mukana maalivahtivuoroissa. Pelit-osiossa valittu maalivahti menee lukituksen edelle.' : ''}
      </p>
    </div>
  );
}
