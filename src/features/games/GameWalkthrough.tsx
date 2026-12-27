// Pelin kulku selkokielellä (8.12.2026, 1.1.207, käyttäjän toive): peluutus pelikohtaisesti omassa ikkunassaan,
// jotta sen voi käydä pelaajien kanssa läpi. Aloituskokoonpano linjoittain, vaihdossa aloittavat ja jokainen vaihto
// ajan kanssa: kuka menee sisään mihin, kuka vaihtoon ja kuka siirtyy paikalta toiselle.

import { useState, type ReactNode } from 'react';
import { clockText } from '../../domain/clock';
import { gameWalkthrough, mmss, type ChangePair } from '../../domain/gameClock';
import { gameLengthText, isAway, LINES, type GameAway, type LineupGame } from '../../domain/lineup';
import type { FieldPosition, UUID } from '../../domain/types';
import { ToggleChip } from '../../ui/controls';
import { Sheet } from '../../ui/Sheet';
import { lineOrder, sideSpot, SIDE_TEXT, TOKEN_COLOR, type SimPlayer } from './LineupSimulation';

const LINE_NAME: Record<FieldPosition, string> = { gk: 'Maalivahti', def: 'Puolustus', mid: 'Keskikenttä', fwd: 'Hyökkäys' };
/** Mihin: "sisään puolustukseen". */
const ROLE_TO: Record<FieldPosition, string> = { gk: 'maaliin', def: 'puolustukseen', mid: 'keskikentälle', fwd: 'hyökkäykseen' };
/** Mistä: "siirtyy puolustuksesta". */
const ROLE_FROM: Record<FieldPosition, string> = { gk: 'maalista', def: 'puolustuksesta', mid: 'keskikentältä', fwd: 'hyökkäyksestä' };

const formationOf = (g: LineupGame): string => {
  const s = g.segments[0];
  return s ? `${s.def.length}-${s.mid.length}-${s.fwd.length}` : '';
};

function Dot({ role }: { role: FieldPosition | 'bench' }) {
  return <span aria-hidden className="inline-block size-3 shrink-0 rounded-full ring-1 ring-black/10" style={{ background: TOKEN_COLOR[role].bg }} />;
}

export function GameWalkthroughSheet({
  plan,
  first,
  labels,
  times,
  players,
  present: everyone,
  away,
  onClose,
}: {
  plan: LineupGame[];
  /** Avattaessa näytettävä peli. */
  first: number;
  /** Pelien otsikot ("Peli 1 · Vastustaja"). */
  labels: string[];
  /** Pelien alkuajat ("10:00"), jos tiedossa. */
  times: (string | undefined)[];
  /** Mukana olevat pelaajat järjestyksessä (nimi ja numero). */
  players: SimPlayer[];
  present: UUID[];
  /** Pelikohtaiset poissaolot. */
  away?: GameAway;
  onClose: () => void;
}) {
  const [gi, setGi] = useState(() => Math.min(plan.length - 1, Math.max(0, first)));
  const g = plan[gi];
  const byId = new Map(players.map((p) => [p.id, p]));
  const order = new Map(players.map((p, i) => [p.id, i]));
  const w = g ? gameWalkthrough(g, everyone.filter((id) => !isAway(away, gi, id))) : undefined;

  const who = (id: UUID) => {
    const p = byId.get(id);
    return (
      <strong className="font-bold text-slate-900">
        {p?.number !== undefined && <span className="mr-1 tabular-nums text-slate-500">{p.number}</span>}
        {p?.name ?? '?'}
      </strong>
    );
  };
  const list = (ids: UUID[]) =>
    ids.map((id, i) => (
      <span key={id}>
        {i > 0 && ', '}
        {who(id)}
      </span>
    ));
  // Linjan kohta samoin kuin aloituskokoonpanossa: "puolustukseen (vasen)".
  const where = (seg: number, id: UUID, role: FieldPosition) => {
    const side = g ? sideSpot(g.segments[seg], id, byId, order) : undefined;
    return (
      <>
        {ROLE_TO[role]}
        {side && <span className="text-sm text-slate-500"> ({SIDE_TEXT[side]})</span>}
      </>
    );
  };

  const pairLine = (seg: number, p: ChangePair): ReactNode => {
    if (p.in && p.out)
      return (
        <>
          {who(p.in.id)} sisään {where(seg, p.in.id, p.in.role)}, {who(p.out)} vaihtoon
        </>
      );
    if (p.in)
      return (
        <>
          {who(p.in.id)} sisään {where(seg, p.in.id, p.in.role)}
        </>
      );
    return <>{who(p.out!)} vaihtoon</>;
  };

  const start = g?.segments[0];
  const sub = g ? [times[gi] ? `klo ${clockText(times[gi]!)}` : undefined, formationOf(g) ? `muodostelma ${formationOf(g)}` : undefined, gameLengthText(g)].filter(Boolean).join(' · ') : '';

  return (
    <Sheet open onClose={onClose} title="Pelin kulku" layer="z-[75]">
      <div className="space-y-4 text-base leading-snug text-slate-800">
        {plan.length > 1 && (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Peli">
            {plan.map((_, i) => (
              <ToggleChip compact key={i} on={gi === i} onChange={() => setGi(i)}>
                Peli {i + 1}
              </ToggleChip>
            ))}
          </div>
        )}
        {!g || !w || !start ? (
          <p className="text-sm text-slate-600">Tälle pelille ei ole suunnitelmaa.</p>
        ) : (
          <>
            <div>
              <div className="text-lg font-bold text-slate-900">{labels[gi] ?? `Peli ${gi + 1}`}</div>
              {sub && <div className="text-sm text-slate-600">{sub}</div>}
            </div>

            <section aria-label="Aloituskokoonpano" className="rounded-2xl bg-[var(--surface-sunk)] p-3 ring-1 ring-[var(--line)]">
              <h3 className="mb-2 flex items-baseline justify-between gap-2 text-sm font-bold uppercase tracking-wide text-slate-600">
                Aloituskokoonpano <span className="font-semibold normal-case tracking-normal tabular-nums">0:00</span>
              </h3>
              <ul className="space-y-2">
                {start.gk && (
                  <li className="flex items-start gap-2">
                    <span className="mt-1.5"><Dot role="gk" /></span>
                    <span className="min-w-0">
                      <span className="text-sm text-slate-600">{LINE_NAME.gk}: </span>
                      {who(start.gk)}
                    </span>
                  </li>
                )}
                {LINES.filter((line) => start[line].length > 0).map((line) => {
                  const ids = lineOrder(start, line, byId, order);
                  return (
                    <li key={line} className="flex items-start gap-2">
                      <span className="mt-1.5"><Dot role={line} /></span>
                      <span className="min-w-0">
                        <span className="text-sm text-slate-600">{LINE_NAME[line]}: </span>
                        {ids.map((id, i) => {
                          const side = ids.length > 1 ? sideSpot(start, id, byId, order) : undefined;
                          return (
                            <span key={id}>
                              {i > 0 && ', '}
                              {who(id)}
                              {side && <span className="text-sm text-slate-500"> ({SIDE_TEXT[side]})</span>}
                            </span>
                          );
                        })}
                      </span>
                    </li>
                  );
                })}
                {w.bench.length > 0 && (
                  <li className="flex items-start gap-2 border-t border-[var(--line)] pt-2">
                    <span className="mt-1.5"><Dot role="bench" /></span>
                    <span className="min-w-0">
                      <span className="text-sm text-slate-600">Vaihdossa aluksi: </span>
                      {list(w.bench)}
                    </span>
                  </li>
                )}
                {w.sitOut.length > 0 && (
                  <li className="text-sm text-slate-600">Ei pelaa tässä pelissä: {list(w.sitOut)}</li>
                )}
              </ul>
            </section>

            {w.changes.length === 0 && !w.half ? (
              <p className="text-sm text-slate-600">Tässä pelissä ei ole vaihtoja.</p>
            ) : (
              <ol className="space-y-3" aria-label="Vaihdot">
                {[...w.changes, ...(w.half && !w.changes.some((c) => c.seg === w.half!.seg) ? [{ n: 0, seg: w.half.seg, sec: w.half.sec, pairs: [], moves: [] }] : [])]
                  .sort((a, b) => a.seg - b.seg)
                  .map((c) => (
                  <li key={c.n} className={`rounded-2xl p-3 ring-1 ${c.seg === w.half?.seg ? 'bg-[var(--surface-sunk)] ring-slate-400' : 'ring-[var(--line)]'}`}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                      <span className="text-sm font-bold uppercase tracking-wide text-slate-600">{c.seg === w.half?.seg ? `Puoliaika${c.n ? ` · ${c.n}. vaihto` : ''}` : `${c.n}. vaihto`}</span>
                      <span className="text-xl font-bold tabular-nums text-slate-900">{mmss(c.sec)}</span>
                    </div>
                    {c.n === 0 && <p className="text-sm text-slate-600">Sama kokoonpano jatkaa toisella puoliajalla.</p>}
                    <ul className="space-y-1.5">
                      {c.pairs.map((p, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-1.5"><Dot role={p.in?.role ?? 'bench'} /></span>
                          <span className="min-w-0">{pairLine(c.seg, p)}</span>
                        </li>
                      ))}
                      {c.moves.map((m) => (
                        <li key={m.id} className="flex items-start gap-2">
                          <span className="mt-1.5"><Dot role={m.to} /></span>
                          <span className="min-w-0">
                            {who(m.id)} siirtyy {ROLE_FROM[m.from]} {where(c.seg, m.id, m.to)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            )}
            <div className="flex items-baseline justify-between gap-2 border-t border-[var(--line)] pt-2 text-sm font-bold uppercase tracking-wide text-slate-600">
              Peli päättyy <span className="text-xl normal-case tracking-normal tabular-nums text-slate-900">{mmss(w.endSec)}</span>
            </div>
          </>
        )}
      </div>
    </Sheet>
  );
}
