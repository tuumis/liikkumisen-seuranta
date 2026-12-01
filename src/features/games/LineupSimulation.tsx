// Peluutuksen simulaatio (1.12.2026): pelin kulku kentällä ylhäältä kuvattuna. Pelaajat ovat suunnitelman
// pelipaikoillaan, ja vaihtohetkellä vaihtoon tulevat liukuvat penkiltä kentälle ja vaihtoon menevät penkille.
// Aikaa voi nopeuttaa (×1–×32), pysäyttää ja siirtää aikajanalta. Oma hyökkäyssuunta on oikealle, joten
// vasenjalkaiset sijoittuvat linjan yläreunaan (joukkueen vasen laita) ja oikeajalkaiset alareunaan.

import { useEffect, useMemo, useRef, useState } from 'react';
import { LINES, roleIn, type LineupGame, type LineupSegment } from '../../domain/lineup';
import type { FieldPosition, PlayerFoot, UUID } from '../../domain/types';
import { ToggleChip } from '../../ui/controls';

export interface SimPlayer {
  id: UUID;
  name: string;
  number?: number;
  foot?: PlayerFoot;
}

const SPEEDS = [1, 2, 4, 8, 16, 32] as const;
/** Linjojen vaakasijainti kentällä (% leveydestä). */
const LINE_X: Record<FieldPosition, number> = { gk: 7, def: 29, mid: 52, fwd: 75 };
const PITCH_TOP = 4;
const PITCH_BOTTOM = 76;
const BENCH_Y = 89;
const FOOT_RANK: Record<PlayerFoot | 'none', number> = { left: 0, both: 1, none: 1, right: 2 };

// Täysvärit ja suuri kontrasti (1.12.2026, käyttäjän palaute: numerot eivät erottuneet). Kiinteät värit, joihin
// tumman tilan värimuunnokset eivät vaikuta; keskikenttä limenvihreänä erottuu kentän vihreästä.
export const TOKEN_COLOR: Record<FieldPosition | 'bench', { bg: string; ink: string }> = {
  gk: { bg: '#fbbf24', ink: '#1c1917' },
  def: { bg: '#2563eb', ink: '#ffffff' },
  mid: { bg: '#a3e635', ink: '#14250a' },
  fwd: { bg: '#e11d48', ink: '#ffffff' },
  bench: { bg: '#e2e8f0', ink: '#1e293b' },
};

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/** Pelaajien sijainnit jaksossa (% säiliöstä): kenttä linjoittain, muut penkillä. */
function positionsFor(s: LineupSegment, players: SimPlayer[], order: Map<UUID, number>): Map<UUID, { x: number; y: number; role?: FieldPosition }> {
  const out = new Map<UUID, { x: number; y: number; role?: FieldPosition }>();
  const byId = new Map(players.map((p) => [p.id, p]));
  const spread = (n: number, i: number) => PITCH_TOP + ((PITCH_BOTTOM - PITCH_TOP) * (i + 1)) / (n + 1);
  if (s.gk) out.set(s.gk, { x: LINE_X.gk, y: spread(1, 0), role: 'gk' });
  for (const line of LINES) {
    const ids = [...s[line]].sort(
      (a, b) => FOOT_RANK[byId.get(a)?.foot ?? 'none'] - FOOT_RANK[byId.get(b)?.foot ?? 'none'] || (order.get(a) ?? 0) - (order.get(b) ?? 0),
    );
    ids.forEach((id, i) => out.set(id, { x: LINE_X[line], y: spread(ids.length, i), role: line }));
  }
  const bench = players.filter((p) => !out.has(p.id));
  bench.forEach((p, i) => out.set(p.id, { x: 8 + (84 * (i + 0.5)) / Math.max(bench.length, 1), y: BENCH_Y }));
  return out;
}

export function LineupSimulation({ games, labels, players }: { games: LineupGame[]; labels: string[]; players: SimPlayer[] }) {
  const [gi, setGi] = useState(0);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(8);
  const [running, setRunning] = useState(false);
  const [t, setT] = useState(0); // pelin sekunnit
  const [flash, setFlash] = useState<{ ins: UUID[]; outs: UUID[]; at: number } | null>(null);
  const game = games[Math.min(gi, games.length - 1)];
  const order = useMemo(() => new Map(players.map((p, i) => [p.id, i])), [players]);
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  // Jaksojen alkuajat (s).
  const starts = useMemo(() => {
    let acc = 0;
    return (game?.segments ?? []).map((s) => {
      const st = acc;
      acc += s.minutes * 60;
      return st;
    });
  }, [game]);
  const total = (game?.segments ?? []).reduce((a, s) => a + s.minutes * 60, 0);
  const segIndex = Math.max(0, starts.findLastIndex((st) => st <= t));
  const seg = game?.segments[segIndex];
  const pos = useMemo(() => (seg ? positionsFor(seg, players, order) : new Map()), [seg, players, order]);

  // Aikalaskuri: requestAnimationFrame, nopeutettuna.
  const last = useRef<number | null>(null);
  useEffect(() => {
    if (!running) {
      last.current = null;
      return;
    }
    let raf = 0;
    const tick = (now: number) => {
      const dt = last.current === null ? 0 : (now - last.current) / 1000;
      last.current = now;
      setT((prev) => {
        const next = Math.min(total, prev + dt * speed);
        if (next >= total) setRunning(false);
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, speed, total]);

  // Vaihtohetki: korostetaan sisään ja ulos tulevat hetken ajan.
  const prevSeg = useRef(segIndex);
  useEffect(() => {
    if (!game) return;
    const from = game.segments[prevSeg.current];
    const to = game.segments[segIndex];
    if (prevSeg.current !== segIndex && from && to && segIndex === prevSeg.current + 1) {
      const onField = (s: LineupSegment) => new Set([s.gk, ...s.def, ...s.mid, ...s.fwd].filter(Boolean) as UUID[]);
      const a = onField(from);
      const b = onField(to);
      setFlash({ ins: [...b].filter((id) => !a.has(id)), outs: [...a].filter((id) => !b.has(id)), at: performance.now() });
    }
    prevSeg.current = segIndex;
  }, [segIndex, game]);
  useEffect(() => {
    if (!flash) return;
    const id = window.setTimeout(() => setFlash(null), 2200);
    return () => window.clearTimeout(id);
  }, [flash]);

  // Seuraava vaihto.
  const nextIdx = segIndex + 1 < starts.length ? segIndex + 1 : -1;
  const nextChange = useMemo(() => {
    if (!game || nextIdx < 0) return undefined;
    const from = game.segments[segIndex];
    const to = game.segments[nextIdx];
    const ins = players.filter((p) => !roleIn(from, p.id) && roleIn(to, p.id));
    const outs = players.filter((p) => roleIn(from, p.id) && !roleIn(to, p.id));
    return { at: starts[nextIdx], ins, outs, to };
  }, [game, nextIdx, segIndex, players, starts]);

  if (!game) return null;
  const pick = (i: number) => {
    setGi(i);
    setT(0);
    setRunning(false);
    setFlash(null);
    prevSeg.current = 0;
  };
  const label = (id: UUID) => byId.get(id)?.name ?? '?';

  return (
    <div className="card space-y-3 p-3" aria-label="Vaihtojen simulaatio">
      <div className="flex flex-wrap items-center gap-2">
        {games.length > 1 &&
          games.map((_, i) => (
            <ToggleChip compact key={i} on={gi === i} onChange={() => pick(i)}>
              {labels[i] ?? `Peli ${i + 1}`}
            </ToggleChip>
          ))}
      </div>

      {/* Kenttä ja penkki */}
      <div className="mx-auto w-full" style={{ maxWidth: 'min(100%, calc((100dvh - 31rem) * 1.5))' }}>
        <div className="relative aspect-[3/2] w-full overflow-hidden rounded-2xl bg-[#1f5a3a] select-none">
          <svg viewBox="0 0 150 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
            {Array.from({ length: 10 }, (_, i) => (
              <rect key={i} x={i * 15} y={0} width={15} height={78} fill={i % 2 ? '#2a7348' : '#2f7d4f'} />
            ))}
            <g fill="none" stroke="#ffffff" strokeOpacity={0.75} strokeWidth={0.5}>
              <rect x={3} y={3} width={144} height={72} rx={0.5} />
              <line x1={75} y1={3} x2={75} y2={75} />
              <circle cx={75} cy={39} r={9} />
              <rect x={3} y={22} width={16} height={34} />
              <rect x={131} y={22} width={16} height={34} />
              <rect x={0.8} y={33} width={2.2} height={12} />
              <rect x={147} y={33} width={2.2} height={12} />
            </g>
            <circle cx={75} cy={39} r={0.8} fill="#ffffff" fillOpacity={0.8} />
            <rect x={0} y={80} width={150} height={20} fill="#000000" fillOpacity={0.22} />
          </svg>
          <div className="absolute left-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/75" style={{ top: '80.5%' }}>
            Vaihdossa
          </div>
          <div className="absolute right-3 top-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/70">Hyökkäyssuunta →</div>

          {players.map((p) => {
            const at = pos.get(p.id);
            if (!at) return null;
            const inn = flash?.ins.includes(p.id);
            const out = flash?.outs.includes(p.id);
            return (
              <div
                key={p.id}
                className="sim-token absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                style={{ left: `${at.x}%`, top: `${at.y}%` }}
                aria-label={`${p.name}: ${at.role ? { gk: 'maalivahti', def: 'puolustus', mid: 'keskikenttä', fwd: 'hyökkäys' }[at.role as FieldPosition] : 'vaihdossa'}`}
              >
                <div
                  className={`grid size-[clamp(2rem,3.4vw,2.9rem)] place-items-center rounded-full text-[clamp(0.85rem,1.4vw,1.2rem)] font-extrabold tabular-nums shadow-[0_2px_6px_rgb(0_0_0/0.45)] ring-2 ring-white ${inn ? 'sim-in' : ''} ${out ? 'sim-out' : ''}`}
                  style={{ background: TOKEN_COLOR[(at.role as FieldPosition | undefined) ?? 'bench'].bg, color: TOKEN_COLOR[(at.role as FieldPosition | undefined) ?? 'bench'].ink }}
                >
                  {p.number ?? p.name.slice(0, 1)}
                </div>
                <div className="mt-0.5 max-w-[6rem] truncate rounded px-1 text-[clamp(0.55rem,0.9vw,0.75rem)] font-semibold text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.7)]">{p.name}</div>
              </div>
            );
          })}

          {flash && (flash.ins.length > 0 || flash.outs.length > 0) && (
            <div className="anim-pop absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-[#fff] px-3 py-1 text-xs font-bold text-[#1e293b] shadow-lg">Vaihto!</div>
          )}
        </div>
      </div>

      {/* Ohjaimet */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (t >= total) {
                setT(0);
                prevSeg.current = 0;
              }
              setRunning(!running);
            }}
            className="press min-h-10 min-w-24 rounded-xl bg-green-700 px-4 text-sm font-bold text-white"
          >
            {running ? 'Tauko' : t > 0 && t < total ? 'Jatka' : 'Käynnistä'}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setT(0);
              setFlash(null);
              prevSeg.current = 0;
            }}
            className="press min-h-10 rounded-xl px-3 text-sm font-semibold text-slate-700 ring-1 ring-[var(--line)]"
          >
            Alkuun
          </button>
        </div>
        <div className="font-display text-2xl font-semibold tabular-nums text-slate-900" aria-live="off">
          {mmss(t)} <span className="text-sm font-normal text-slate-500">/ {mmss(total)}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Nopeus">
          {SPEEDS.map((s) => (
            <ToggleChip compact key={s} on={speed === s} onChange={() => setSpeed(s)}>
              ×{s}
            </ToggleChip>
          ))}
        </div>
      </div>
      <div className="relative">
        <input
          type="range"
          min={0}
          max={total}
          step={1}
          value={Math.round(t)}
          onChange={(e) => {
            setRunning(false);
            setFlash(null);
            const v = Number(e.target.value);
            prevSeg.current = Math.max(0, starts.findLastIndex((st) => st <= v));
            setT(v);
          }}
          className="w-full accent-green-700"
          aria-label="Peliaika"
        />
        <div className="pointer-events-none relative h-3" aria-hidden>
          {starts.slice(1).map((st) => (
            <span key={st} className="absolute top-0 h-2 w-0.5 -translate-x-1/2 rounded bg-slate-400" style={{ left: `${(st / total) * 100}%` }} />
          ))}
        </div>
      </div>

      <div className="rounded-xl bg-[var(--surface-sunk)] p-3 text-sm">
        {nextChange ? (
          <>
            <div className="mb-1 font-semibold text-slate-900">
              Seuraava vaihto {mmss(nextChange.at)} <span className="font-normal text-slate-500">(peliaikaa {mmss(Math.max(0, nextChange.at - t))})</span>
            </div>
            {nextChange.ins.length || nextChange.outs.length ? (
              <div className="grid gap-1 sm:grid-cols-2">
                <div>
                  <span className="font-semibold text-green-800">Sisään: </span>
                  {nextChange.ins.map((p) => `${p.name} (${roleText(roleIn(nextChange.to, p.id))})`).join(', ') || '–'}
                </div>
                <div>
                  <span className="font-semibold text-red-700">Ulos: </span>
                  {nextChange.outs.map((p) => p.name).join(', ') || '–'}
                </div>
              </div>
            ) : (
              <div className="text-slate-600">Ei pelaajavaihtoja, vain paikkojen vaihtoja.</div>
            )}
          </>
        ) : (
          <div className="text-slate-600">{t >= total ? 'Peli päättyi.' : 'Ei enää vaihtoja tässä pelissä.'}</div>
        )}
        {flash && flash.ins.length > 0 && <div className="sr-only" aria-live="polite">Vaihto: sisään {flash.ins.map(label).join(', ')}, ulos {flash.outs.map(label).join(', ')}.</div>}
      </div>
    </div>
  );
}

function roleText(r: FieldPosition | undefined): string {
  return r ? { gk: 'MV', def: 'P', mid: 'KK', fwd: 'H' }[r] : '';
}
