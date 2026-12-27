// Peluutuksen simulaatio (1.12.2026): pelin kulku kentällä ylhäältä kuvattuna. Pelaajat ovat suunnitelman
// pelipaikoillaan, ja vaihtohetkellä vaihtoon tulevat liukuvat penkiltä kentälle ja vaihtoon menevät penkille.
// Aikaa voi nopeuttaa (×1–×32), pysäyttää ja siirtää aikajanalta. Oma hyökkäyssuunta on oikealle, joten
// vasenjalkaiset sijoittuvat linjan yläreunaan (joukkueen vasen laita) ja oikeajalkaiset alareunaan.
// Ulkoasu 1.1.151: viimeistelty kenttä, nimet tummalla pohjalla, pelikellon tyyliset ohjaimet ja aikajana sekä
// Seuraava vaihto -paneeli numeromerkein.

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { halfSegment, inGameOf, LINES, roleIn, type GameAway, type LineupGame, type LineupSegment } from '../../domain/lineup';
import type { FieldPosition, PlayerFoot, UUID } from '../../domain/types';
import { ToggleChip } from '../../ui/controls';
import { lineOf, spotAt, type SideSpot } from '../../domain/lineupSides';
import { IconPause, IconPlay, IconRestart } from '../../ui/icons';

export interface SimPlayer {
  id: UUID;
  name: string;
  number?: number;
  foot?: PlayerFoot;
  /** Käänteinen laituri: keskikentällä ja hyökkäyksessä vastakkaiselle laidalle (2.12.2026). */
  inverted?: boolean;
  /** Laita käsin (8.12.2026): ohittaa jalan ja käänteisen laiturin. */
  side?: 'left' | 'right';
}

const SPEEDS = [1, 2, 4, 8, 16, 32] as const;
/** Linjojen vaakasijainti kentällä (% leveydestä). */
// Keskikenttä keskiympyrän vasemmalla puolella, jotta merkit ja nimet eivät osu ympyrän viivoihin (1.1.151).
const LINE_X: Record<FieldPosition, number> = { gk: 7, def: 25, mid: 41, fwd: 68 };
const PITCH_TOP = 4;
const PITCH_BOTTOM = 76;
const BENCH_Y = 88.5;
const FOOT_RANK: Record<PlayerFoot | 'none', number> = { left: 0, both: 1, none: 1, right: 2 };
/** Paikka linjassa (0 = vasen laita hyökkäyssuuntaan katsottuna): vasenjalkainen vasemmalle, käänteinen laituri toisin päin. */
export function sideRank(p: Pick<SimPlayer, 'foot' | 'inverted' | 'side'> | undefined, line: FieldPosition): number {
  // Käsin valittu laita ennen jalan mukaista järjestystä (8.12.2026).
  if (p?.side === 'left') return -1;
  if (p?.side === 'right') return 3;
  const f = p?.foot ?? 'none';
  const r = FOOT_RANK[f];
  return p?.inverted && line !== 'def' && line !== 'gk' && (f === 'left' || f === 'right') ? 2 - r : r;
}
/**
 * Linjan pelaajien paikat leveyssuunnassa (0–1 kentän leveydestä). Laitapelaajat lähellä sivurajaa (1.1.164, käyttäjän
 * toive: laiturit hakevat palloa leveydestä). Kahden pelaajan keskikenttä on laitureita (esim. 1-2-1) ja levenee
 * samoin (1.1.165); kaksi puolustajaa tai hyökkääjää pysyy keskemmällä.
 */
export function lineSpread(n: number, i: number, line?: FieldPosition): number {
  if (n <= 1) return 0.5;
  const edge = n === 2 ? (line === 'mid' ? 0.13 : 0.3) : n === 3 ? 0.11 : 0.1;
  return edge + ((1 - 2 * edge) * i) / (n - 1);
}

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

/** Linjan pelaajat vasemmalta oikealle (hyökkäyssuuntaan katsottuna). */
export function lineOrder(s: LineupSegment, line: Exclude<FieldPosition, 'gk'>, byId: Map<UUID, SimPlayer>, order: Map<UUID, number>): UUID[] {
  if (s.fixed?.includes(line)) return [...s[line]];
  return [...s[line]].sort((a, b) => sideRank(byId.get(a), line) - sideRank(byId.get(b), line) || (order.get(a) ?? 0) - (order.get(b) ?? 0));
}

export type { SideSpot };
export const SIDE_SHORT: Record<SideSpot, string> = { left: 'V', center: 'K', right: 'O' };
export const SIDE_TEXT: Record<SideSpot, string> = { left: 'vasen', center: 'keski', right: 'oikea' };

/** Pelaajan kohta linjassa jaksossa (8.12.2026); undefined, kun linjalla on vain hän tai hän ei ole kentällä. */
export function sideSpot(s: LineupSegment, id: UUID, byId: Map<UUID, SimPlayer>, order: Map<UUID, number>): SideSpot | undefined {
  const line = lineOf(s, id);
  return line ? spotAt(lineOrder(s, line, byId, order), id) : undefined;
}

/** Pelaajien sijainnit jaksossa (% säiliöstä): kenttä linjoittain, muut penkillä. */
export function positionsFor(s: LineupSegment, players: SimPlayer[], order: Map<UUID, number>): Map<UUID, { x: number; y: number; role?: FieldPosition }> {
  const out = new Map<UUID, { x: number; y: number; role?: FieldPosition }>();
  const byId = new Map(players.map((p) => [p.id, p]));
  const spread = (n: number, i: number, line?: FieldPosition) => PITCH_TOP + (PITCH_BOTTOM - PITCH_TOP) * lineSpread(n, i, line);
  if (s.gk) out.set(s.gk, { x: LINE_X.gk, y: spread(1, 0), role: 'gk' });
  for (const line of LINES) {
    const ids = lineOrder(s, line, byId, order);
    ids.forEach((id, i) => out.set(id, { x: LINE_X[line], y: spread(ids.length, i, line), role: line }));
  }
  const bench = players.filter((p) => !out.has(p.id));
  // Penkki Vaihdossa-otsakkeen oikealle puolelle (otsake penkkirivin vasemmassa reunassa).
  bench.forEach((p, i) => out.set(p.id, { x: 24 + (72 * (i + 0.5)) / Math.max(bench.length, 1), y: BENCH_Y }));
  return out;
}

export function LineupSimulation({ games, labels, players: everyone, away }: { games: LineupGame[]; labels: string[]; players: SimPlayer[]; away?: GameAway }) {
  const [gi, setGi] = useState(0);
  const players = useMemo(() => inGameOf(everyone, away, gi), [everyone, away, gi]);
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
  const half = halfSegment(game);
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

  const progress = total > 0 ? Math.min(1, t / total) : 0;

  return (
    <div className="@container card space-y-4 p-3 sm:p-4" aria-label="Vaihtojen simulaatio">
      <div className="flex flex-wrap items-center gap-2">
        {games.length > 1 &&
          games.map((_, i) => (
            <ToggleChip compact key={i} on={gi === i} onChange={() => pick(i)}>
              {labels[i] ?? `Peli ${i + 1}`}
            </ToggleChip>
          ))}
        <span className="ml-auto text-2xs font-bold uppercase tracking-[0.16em] text-slate-500">Hyökkäyssuunta →</span>
      </div>

      {/* Leveässä tilassa (1.1.153) kenttä vasemmalla ja ohjaimet, aikajana ja seuraava vaihto oikealla, jolloin
          kentän koon rajaa vain näytön korkeus. Kapeassa allekkain kuten ennen. */}
      <div className="space-y-4 @3xl:grid @3xl:grid-cols-[minmax(0,1fr)_minmax(17rem,min(30%,24rem))] @3xl:items-center @3xl:gap-6 @3xl:space-y-0">
      {/* Kenttä ja penkki (1.1.151: nimet tummalla pohjalla, keskikenttä irti keskiympyrästä, suuntateksti penkin riville). */}
      <div className="mx-auto w-full max-w-[min(100%,calc((100dvh_-_39rem)_*_1.5))] @3xl:max-w-[min(100%,calc((100dvh_-_20rem)_*_1.5))]">
        <PitchBoard players={players} pos={pos} flash={flash} />
      </div>

      <div className="space-y-4">
      {/* Ohjaimet: toisto, alkuun, aika ja nopeus */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button
          type="button"
          onClick={() => {
            if (t >= total) {
              setT(0);
              prevSeg.current = 0;
            }
            setRunning(!running);
          }}
          aria-label={running ? 'Tauko' : t > 0 && t < total ? 'Jatka' : 'Käynnistä'}
          className="press flex h-12 items-center gap-2 rounded-full bg-green-700 pl-4 pr-5 text-sm font-bold text-[#ffffff] shadow-[0_8px_20px_-10px_rgb(21_128_61/0.9)]"
        >
          {running ? <IconPause size="1.25rem" /> : <IconPlay size="1.25rem" />}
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
          aria-label="Alkuun"
          title="Alkuun"
          className="press grid size-12 place-items-center rounded-full text-slate-700 ring-1 ring-[var(--line)] hover:bg-[var(--surface-sunk)]"
        >
          <IconRestart size="1.25rem" />
        </button>
        <div className="flex items-baseline gap-1.5 px-1 tabular-nums" aria-live="off">
          <span className="clock-face text-4xl leading-none text-slate-900">{mmss(t)}</span>
          <span className="text-sm font-semibold text-slate-500">/ {mmss(total)}</span>
        </div>
        <div className="flex min-w-0 items-center gap-2 sm:ml-auto @3xl:ml-0 @3xl:w-full">
          <span className="text-2xs font-bold uppercase tracking-[0.14em] text-slate-500">Nopeus</span>
          <div className="flex min-w-0 rounded-full bg-[var(--surface-sunk)] p-1 ring-1 ring-[var(--line)] @3xl:flex-1 @3xl:justify-between" role="group" aria-label="Nopeus">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={speed === s}
                onClick={() => setSpeed(s)}
                className={`press min-h-8 rounded-full px-2.5 text-sm font-bold tabular-nums transition-colors @3xl:px-2 ${speed === s ? 'bg-green-700 text-[#ffffff] shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
              >
                ×{s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Aikajana: jaksot palkkeina, vaihtominuutit alla; vetämällä voi siirtyä */}
      <div>
        <div className="relative h-8">
          <div className="absolute inset-x-0 top-1/2 flex h-2.5 -translate-y-1/2 gap-[3px]">
            {game.segments.map((sg, i) => {
              const f = Math.min(1, Math.max(0, (t - starts[i]) / (sg.minutes * 60)));
              return (
                <div key={i} className="relative overflow-hidden rounded-full bg-slate-200" style={{ flexGrow: sg.minutes, flexBasis: 0 }}>
                  <div className="absolute inset-y-0 left-0 rounded-full bg-green-600" style={{ width: `${f * 100}%` }} />
                </div>
              );
            })}
          </div>
          {half !== undefined && <span className="absolute top-1/2 h-6 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-slate-500" style={{ left: `${(starts[half] / total) * 100}%` }} aria-hidden />}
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
            className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"
            aria-label="Peliaika"
            aria-valuetext={`${mmss(t)} / ${mmss(total)}`}
          />
          <div
            className="pointer-events-none absolute top-1/2 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#ffffff] shadow-md ring-[3px] ring-green-700 peer-focus-visible:ring-4 peer-focus-visible:ring-green-500"
            style={{ left: `${progress * 100}%` }}
            aria-hidden
          />
        </div>
        <div className="relative h-4 text-2xs font-semibold tabular-nums text-slate-500" aria-hidden>
          {[...starts, total].map((st, i, all) => (
            <span
              key={st}
              className={`absolute top-0 ${i === half ? 'font-extrabold text-slate-900' : ''} ${i === 0 ? '' : i === all.length - 1 ? '-translate-x-full' : '-translate-x-1/2'}`}
              style={{ left: `${total ? (st / total) * 100 : 0}%` }}
            >
              {Math.round(st / 60)}′
            </span>
          ))}
        </div>
      </div>

      {/* Seuraava vaihto */}
      <div className="rounded-2xl bg-[var(--surface-sunk)] p-3 sm:p-4">
        {nextChange ? (
          <>
            <div className="flex items-end justify-between gap-3">
              <div>
                <div className="text-2xs font-bold uppercase tracking-[0.16em] text-slate-500">Seuraava vaihto</div>
                <div className="clock-face text-3xl leading-none text-slate-900">Kello {mmss(nextChange.at)}</div>
              </div>
              <div className="text-right">
                <div className="text-2xs font-bold uppercase tracking-[0.16em] text-slate-500">Peliaikaa</div>
                <div className="clock-face text-3xl leading-none text-slate-900">{mmss(Math.max(0, nextChange.at - t))}</div>
              </div>
            </div>
            {nextChange.ins.length || nextChange.outs.length ? (
              <div className="mt-3 grid gap-3 sm:@max-3xl:grid-cols-2">
                <div>
                  <div className="mb-1.5 text-2xs font-bold uppercase tracking-[0.16em] text-red-700">Ulos</div>
                  <div className="flex flex-wrap gap-1.5">
                    {nextChange.outs.map((p) => (
                      <span key={p.id} className="flex min-w-0 items-center gap-1.5 rounded-full bg-[var(--surface)] py-1 pl-1 pr-3 text-sm font-semibold text-slate-900 ring-1 ring-red-200">
                        <span className="clock-face grid size-7 shrink-0 place-items-center rounded-full pt-[0.08em] text-base leading-none" style={{ background: TOKEN_COLOR.bench.bg, color: TOKEN_COLOR.bench.ink }}>
                          {p.number ?? p.name.slice(0, 1)}
                        </span>
                        <span className="truncate">{p.name}</span>
                      </span>
                    ))}
                    {!nextChange.outs.length && <span className="text-sm text-slate-500">–</span>}
                  </div>
                </div>
                <div>
                  <div className="mb-1.5 text-2xs font-bold uppercase tracking-[0.16em] text-green-800">Sisään</div>
                  <div className="flex flex-wrap gap-1.5">
                    {nextChange.ins.map((p) => {
                      const r = roleIn(nextChange.to, p.id);
                      const col = TOKEN_COLOR[r ?? 'bench'];
                      return (
                        <span key={p.id} className="flex min-w-0 items-center gap-1.5 rounded-full bg-[var(--surface)] py-1 pl-1 pr-1.5 text-sm font-semibold text-slate-900 ring-1 ring-green-200">
                          <span className="clock-face grid size-7 shrink-0 place-items-center rounded-full pt-[0.08em] text-base leading-none" style={{ background: col.bg, color: col.ink }}>
                            {p.number ?? p.name.slice(0, 1)}
                          </span>
                          <span className="truncate">{p.name}</span>
                          {r && (
                            <span className="shrink-0 rounded-full px-1.5 text-2xs font-extrabold" style={{ background: col.bg, color: col.ink }}>
                              {roleText(r)}
                            </span>
                          )}
                        </span>
                      );
                    })}
                    {!nextChange.ins.length && <span className="text-sm text-slate-500">–</span>}
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-2 text-sm text-slate-600">Ei pelaajavaihtoja, vain paikkojen vaihtoja.</div>
            )}
          </>
        ) : (
          <div className="text-sm font-semibold text-slate-600">{t >= total ? 'Peli päättyi.' : 'Ei enää vaihtoja tässä pelissä.'}</div>
        )}
        {flash && flash.ins.length > 0 && <div className="sr-only" aria-live="polite">Vaihto: sisään {flash.ins.map(label).join(', ')}, ulos {flash.outs.map(label).join(', ')}.</div>}
      </div>
      </div>
      </div>
    </div>
  );
}

function roleText(r: FieldPosition | undefined): string {
  return r ? { gk: 'MV', def: 'P', mid: 'KK', fwd: 'H' }[r] : '';
}

/** Kenttä ja penkki pelaajamerkkeineen (simulaatio ja Pelipäivä-kortin minikenttä, 1.1.153). */
export function PitchBoard({
  players,
  pos,
  flash,
  className = '',
}: {
  players: SimPlayer[];
  pos: Map<UUID, { x: number; y: number; role?: FieldPosition }>;
  flash?: { ins: UUID[]; outs: UUID[] } | null;
  className?: string;
}) {
  return (
  <div className={`relative aspect-[3/2] w-full overflow-hidden rounded-3xl bg-[#1d5437] [container-type:inline-size] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08),0_12px_30px_-14px_rgb(0_0_0/0.55)] select-none ${className}`}>
    <svg viewBox="0 0 150 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
      <PitchMarkings />
      <rect x={0} y={78} width={150} height={22} fill="#0d2618" />
      <line x1={0} y1={78} x2={150} y2={78} stroke="#ffffff" strokeOpacity={0.12} strokeWidth={0.4} />
    </svg>
    <div className="absolute left-[3%] -translate-y-1/2 text-[clamp(0.5rem,1.6cqw,0.7rem)] font-bold uppercase tracking-[0.16em] text-white/65" style={{ top: `${BENCH_Y}%` }}>
      Vaihdossa
    </div>

    {players.map((p) => {
      const at = pos.get(p.id);
      if (!at) return null;
      const inn = flash?.ins.includes(p.id);
      const out = flash?.outs.includes(p.id);
      const col = TOKEN_COLOR[(at.role as FieldPosition | undefined) ?? 'bench'];
      return (
        <div
          key={p.id}
          className="sim-token absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
          style={{ left: `${at.x}%`, top: `${at.y}%` }}
          aria-label={`${p.name}: ${at.role ? { gk: 'maalivahti', def: 'puolustus', mid: 'keskikenttä', fwd: 'hyökkäys' }[at.role as FieldPosition] : 'vaihdossa'}`}
        >
          <div
            className={`clock-face grid size-[clamp(1.35rem,6.4cqw,2.85rem)] place-items-center rounded-full pt-[0.08em] text-[clamp(0.9rem,3.4cqw,1.55rem)] leading-none shadow-[0_3px_8px_rgb(0_0_0/0.45)] ring-2 ring-white ${inn ? 'sim-in' : ''} ${out ? 'sim-out' : ''}`}
            style={{ background: col.bg, color: col.ink }}
          >
            {p.number ?? p.name.slice(0, 1)}
          </div>
          <div className="mt-[0.5cqw] max-w-[min(6.5rem,20cqw)] truncate rounded-full bg-[#06140d]/75 px-[0.35rem] py-px text-[clamp(0.5rem,1.9cqw,0.75rem)] font-semibold leading-tight text-white shadow-sm">
            {p.name}
          </div>
        </div>
      );
    })}

    {flash && (flash.ins.length > 0 || flash.outs.length > 0) && (
      <div className="anim-pop absolute left-1/2 top-[6%] -translate-x-1/2 rounded-full bg-[#fff] px-3 py-1 text-xs font-extrabold uppercase tracking-[0.12em] text-[#14532d] shadow-lg">Vaihto!</div>
    )}
  </div>
  );
}

/** Kenttä viivoineen viewBoxin 150 × 78 alueelle (peluutuksen Kenttä-näkymä, pelipäivä-kortti ja taktiikkataulu). */
export function PitchMarkings() {
  const vid = `pitch-vignette-${useId().replace(/:/g, '')}`;
  return (
    <>
      <defs>
        <radialGradient id={vid} cx="50%" cy="40%" r="75%">
          <stop offset="55%" stopColor="#000000" stopOpacity={0} />
          <stop offset="100%" stopColor="#000000" stopOpacity={0.28} />
        </radialGradient>
      </defs>
      {Array.from({ length: 10 }, (_, i) => (
        <rect key={i} x={i * 15} y={0} width={15} height={78} fill={i % 2 ? '#2a7146' : '#2e7a4d'} />
      ))}
      <rect x={0} y={0} width={150} height={78} fill={`url(#${vid})`} />
      <g fill="none" stroke="#ffffff" strokeOpacity={0.7} strokeWidth={0.45} strokeLinecap="round">
        <rect x={3} y={3} width={144} height={72} rx={0.6} />
        <line x1={75} y1={3} x2={75} y2={75} />
        <circle cx={75} cy={39} r={9} />
        <rect x={3} y={22} width={16} height={34} />
        <rect x={131} y={22} width={16} height={34} />
        <rect x={3} y={31} width={6} height={16} />
        <rect x={141} y={31} width={6} height={16} />
        <path d="M19 31.52 A9 9 0 0 1 19 46.48" />
        <path d="M131 31.52 A9 9 0 0 0 131 46.48" />
        <path d="M3 4.6 A1.6 1.6 0 0 0 4.6 3 M145.4 3 A1.6 1.6 0 0 0 147 4.6 M3 73.4 A1.6 1.6 0 0 1 4.6 75 M145.4 75 A1.6 1.6 0 0 1 147 73.4" />
      </g>
      <g fill="#ffffff" fillOpacity={0.12} stroke="#ffffff" strokeOpacity={0.7} strokeWidth={0.45}>
        <rect x={0.6} y={34} width={2.4} height={10} />
        <rect x={147} y={34} width={2.4} height={10} />
      </g>
      <g fill="#ffffff" fillOpacity={0.8}>
        <circle cx={75} cy={39} r={0.7} />
        <circle cx={14} cy={39} r={0.55} />
        <circle cx={136} cy={39} r={0.55} />
      </g>
    </>
  );
}
