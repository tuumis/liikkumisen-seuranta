// Taktiikkakuvion kenttä ja toisto (1.1.268): yhteinen kuvioiden katselulle (TacticPlays) ja omien kuvioiden
// muokkaukselle (TacticPlayEditor).

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { arrowHead, STROKE_COLOR } from '../../domain/tacticsBoard';
import { arrowsFor, between, frameAt, lineOf, oppsOf, roleLabel, roleShort, rolesOf, type PlayData, type PlayRole, type PlayTokenId, type Pt, type RoleMap } from '../../domain/tacticPlays';
import type { UUID } from '../../domain/types';
import { prefersReducedMotion } from '../../ui/motion';
import { PitchMarkings, TOKEN_COLOR, type SimPlayer } from './LineupSimulation';

const STEP_MS = 1700;
/** Tauko vaiheiden välissä: teksti ehditään lukea ja selittää. */
const HOLD_MS = 1500;

export interface Playback {
  from: number;
  /** Näytettävä vaihe (0 = alkuasetelma). */
  to: number;
  t: number;
  playing: boolean;
  moving: boolean;
  toggle: () => void;
  stepTo: (to: number) => void;
  /** Vaihe ilman animaatiota. */
  jump: (to: number) => void;
}

/** Vaiheiden toisto: kerralla tai vaihe kerrallaan. Liikkeen vähennys: vaihe vaihtuu ilman animaatiota. */
export function usePlayback(last: number): Playback {
  const [move, setMove] = useState({ from: 0, to: 0, run: 0 });
  const [t, setT] = useState(1);
  const [playing, setPlaying] = useState(false);
  const go = (to: number) => {
    setT(prefersReducedMotion() ? 1 : 0);
    setMove((m) => ({ from: m.to, to, run: m.run + 1 }));
  };
  const goRef = useRef(go);
  goRef.current = go;
  const jump = (to: number) => {
    setPlaying(false);
    setT(1);
    setMove((m) => ({ from: to, to, run: m.run + 1 }));
  };
  useEffect(() => {
    if (move.from === move.to || prefersReducedMotion()) return;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / STEP_MS));
      setT(k);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [move]);
  const moving = t < 1;
  useEffect(() => {
    if (!playing || moving) return;
    if (move.to >= last) {
      setPlaying(false);
      return;
    }
    // Alkuasetelmasta lähdetään heti, vaiheiden välissä pidetään tauko.
    const id = window.setTimeout(() => goRef.current(move.to + 1), move.to === 0 ? 250 : HOLD_MS);
    return () => window.clearTimeout(id);
  }, [playing, moving, move.to, last]);
  return {
    from: move.from,
    to: move.to,
    t,
    playing,
    moving,
    toggle: () => {
      if (playing) setPlaying(false);
      else {
        if (move.to >= last) jump(0);
        setPlaying(true);
      }
    },
    stepTo: (to) => {
      setPlaying(false);
      if (to >= 0 && to <= last && to !== move.to) go(to);
    },
    jump,
  };
}

export interface PlayEditHandlers {
  /** Merkin veto; `done` = päästettiin irti. */
  onDrag: (id: PlayTokenId, x: number, y: number, done: boolean) => void;
  onTap: (id: PlayTokenId) => void;
  onCancel: () => void;
  /** Pallon veto: pelaajalle (syöttö) tai maaliin (laukaus). */
  onBall: (x: number, y: number, done: boolean) => void;
}

export function PlayPitch({
  play,
  name,
  pb,
  roles,
  byId,
  mirror = false,
  onToken,
  ball,
  edit,
  children,
}: {
  play: PlayData;
  name: string;
  pb: Playback;
  roles: RoleMap;
  byId: ReadonlyMap<UUID, SimPlayer>;
  mirror?: boolean;
  /** Oman merkin napautus katselussa. */
  onToken?: () => void;
  /** Vedettävä pallo sormen kohdalla ja pelaaja, jolle se on menossa. */
  ball?: { x: number; y: number; target?: PlayTokenId | 'goal' };
  edit?: PlayEditHandlers;
  /** Kentän päälle avautuva paneeli. */
  children?: ReactNode;
}) {
  const frame = useMemo(() => {
    const last = play.steps.length;
    return between(frameAt(play, Math.min(pb.from, last), mirror), frameAt(play, Math.min(pb.to, last), mirror), pb.t);
  }, [play, pb.from, pb.to, pb.t, mirror]);
  const arrows = useMemo(() => arrowsFor(play, Math.min(pb.to, play.steps.length), mirror), [play, pb.to, mirror]);

  // Pystynäytöllä kenttä pystyyn, hyökkäys ylös (sama raja ja viive kuin taulussa).
  const area = useRef<HTMLDivElement>(null);
  const [portrait, setPortrait] = useState(false);
  useEffect(() => {
    const el = area.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => {
      const { width: w, height: h } = e.contentRect;
      setPortrait((was) => (was ? h > w * 0.95 : h > w * 1.15));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const group = useRef<SVGGElement>(null);
  const editRef = useRef(edit);
  editRef.current = edit;
  /** Veto siirtää merkkiä, lyhyt napautus antaa sille pallon. Merkki seuraa sormea tarttumakohdasta. */
  const start = (id: PlayTokenId | 'ball', e: ReactPointerEvent) => {
    if (!e.isPrimary || !edit) return;
    e.preventDefault();
    e.stopPropagation();
    const point = (ev: { clientX: number; clientY: number }) => {
      const m = group.current?.getScreenCTM();
      return m ? new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse()) : undefined;
    };
    const p0 = point(e);
    if (!p0) return;
    const off = { x: frame[id][0] - p0.x, y: frame[id][1] - p0.y };
    const { clientX: x0, clientY: y0 } = e;
    let moved = false;
    const at = (ev: PointerEvent, done: boolean) => {
      const p = point(ev);
      if (!p) return;
      if (id === 'ball') editRef.current?.onBall(p.x + off.x, p.y + off.y, done);
      else editRef.current?.onDrag(id, p.x + off.x, p.y + off.y, done);
    };
    const move = (ev: PointerEvent) => {
      if (!ev.isPrimary) return;
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 5) moved = true;
      if (moved) at(ev, false);
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    };
    const up = (ev: PointerEvent) => {
      if (!ev.isPrimary) return;
      stop();
      const p = point(ev);
      // Napsautuksessa käsi voi liikahtaa: alle parin yksikön siirto on napautus eikä veto.
      if (moved && p && Math.hypot(p.x - p0.x, p.y - p0.y) >= 1.5) at(ev, true);
      else {
        editRef.current?.onCancel();
        if (id !== 'ball') editRef.current?.onTap(id);
      }
    };
    const cancel = () => {
      stop();
      editRef.current?.onCancel();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  };
  const grab = (id: PlayTokenId | 'ball') => (edit ? { onPointerDown: (e: ReactPointerEvent) => start(id, e), style: { cursor: 'grab' } } : {});

  const [bx, by] = ball ? [ball.x, ball.y] : frame.ball;
  const own = (r: PlayRole, [x, y]: Pt) => {
    const p = roles[r] ? byId.get(roles[r]!) : undefined;
    const col = TOKEN_COLOR[lineOf(play, r, mirror)];
    const label = p ? (p.number ?? p.name.slice(0, 1)) : roleShort(play, r, mirror);
    const role = roleLabel(play, r, mirror);
    return (
      <g key={r} role="img" aria-label={`${role}${p ? `: ${p.name}` : ''}`} {...(edit ? grab(r) : { onClick: onToken, style: onToken ? { cursor: 'pointer' } : undefined })}>
        <circle cx={x} cy={y} r={5} fill="transparent" />
        {ball?.target === r && <circle cx={x} cy={y} r={5.4} fill="none" stroke={STROKE_COLOR.yellow} strokeWidth={0.8} />}
        <circle cx={x} cy={y} r={3.4} fill={col.bg} stroke="#ffffff" strokeWidth={0.55} />
        <g transform={portrait ? `rotate(90 ${x} ${y})` : undefined} style={{ pointerEvents: 'none' }}>
          <text x={x} y={y + 0.15} textAnchor="middle" dominantBaseline="central" className="clock-face" fontSize={p ? 4.4 : 3.4} fill={col.ink}>
            {label}
          </text>
          <text x={x} y={y + 5.7} textAnchor="middle" fontSize={2.3} fontWeight={600} fill="#ffffff" stroke="#06140d" strokeWidth={0.7} strokeLinejoin="round" paintOrder="stroke">
            {p ? p.name : role}
          </text>
        </g>
      </g>
    );
  };

  return (
    <div ref={area} className="relative min-h-0 flex-1 px-2 sm:px-4">
      <svg viewBox={portrait ? '0 0 78 150' : '0 0 150 78'} preserveAspectRatio="xMidYMid meet" className={`h-full w-full select-none ${edit ? 'touch-none' : ''}`} aria-label={`Kenttä: ${name}`}>
        <g ref={group} transform={portrait ? 'matrix(0,-1,1,0,0,150)' : undefined}>
          <clipPath id="tp-clip">
            <rect x={0} y={0} width={150} height={78} rx={1.8} />
          </clipPath>
          <g clipPath="url(#tp-clip)">
            <PitchMarkings />
          </g>
          {arrows.map((a, i) => {
            const c = a.opp ? STROKE_COLOR.red : a.kind === 'pass' ? STROKE_COLOR.yellow : STROKE_COLOR.white;
            const [x1, y1, x2, y2] = a.pts;
            return (
              <g key={i} opacity={a.kind === 'pass' || a.opp ? 1 : 0.75}>
                <path d={`M${x1},${y1} L${x2},${y2}`} stroke={c} strokeWidth={0.85} strokeLinecap="round" strokeDasharray={a.kind === 'run' ? '2.2 1.7' : undefined} />
                <polygon points={arrowHead([...a.pts])} fill={c} />
              </g>
            );
          })}
          {!play.noOpp &&
            oppsOf(play).map((id) => (
              <g key={id} role="img" aria-label="Vastustaja" {...grab(id)}>
                {ball?.target === id && <circle cx={frame[id][0]} cy={frame[id][1]} r={5.1} fill="none" stroke={STROKE_COLOR.yellow} strokeWidth={0.8} />}
                <circle cx={frame[id][0]} cy={frame[id][1]} r={4.7} fill="transparent" />
                <circle cx={frame[id][0]} cy={frame[id][1]} r={3.1} fill="#1e293b" stroke="#f8fafc" strokeWidth={0.5} />
              </g>
            ))}
          {rolesOf(play).map((r) => own(r, frame[r]))}
          <g role="img" aria-label="Pallo" {...(edit ? grab('ball') : { style: { pointerEvents: 'none' as const } })}>
            {edit && <circle cx={bx} cy={by} r={4.2} fill="transparent" />}
            <circle cx={bx} cy={by} r={edit ? 2 : 1.7} fill="#ffffff" stroke="#0b1712" strokeWidth={0.35} />
            <circle cx={bx} cy={by} r={0.6} fill="#0b1712" />
          </g>
        </g>
      </svg>
      {children}
    </div>
  );
}

/** Taktiikkanäkymien työkalurivin painikkeet: puhelimella kuvake ja teksti allekkain, leveällä rinnakkain. */
export const playBtn = 'press flex min-h-12 short:min-h-9 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-2xs font-semibold leading-tight disabled:opacity-35 sm:flex-row sm:gap-1.5 sm:px-4 sm:text-sm';
export const playBtnPlain = `${playBtn} bg-white/[0.06] text-white ring-1 ring-white/15 hover:bg-white/[0.1]`;
