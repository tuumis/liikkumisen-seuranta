// Taktiikat (1.1.266): valmiit 5v5-kuviot taulun päällä. Kuvio toistetaan alusta loppuun tai vaihe kerrallaan, ja
// merkeissä ovat joukkueen omat pelaajat (domain/tacticPlays). Oma taulu säilyy alla muuttumattomana.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { arrowHead, STROKE_COLOR } from '../../domain/tacticsBoard';
import {
  arrowsFor,
  between,
  frameAt,
  OPP_IDS,
  pickRole,
  PLAY_ROLES,
  PLAYS,
  ROLE_LABEL,
  ROLE_LINE,
  ROLE_SHORT,
  type PlayRole,
  type Pt,
  type RoleMap,
} from '../../domain/tacticPlays';
import type { UUID } from '../../domain/types';
import { useBackClose } from '../../ui/backClose';
import { IconChevronLeft, IconChevronRight, IconClose, IconPause, IconPlay, IconRestart, IconSwap, IconUsers } from '../../ui/icons';
import { prefersReducedMotion } from '../../ui/motion';
import { readStoredJson, writeStoredJson } from '../../ui/storedPref';
import { PitchMarkings, TOKEN_COLOR, type SimPlayer } from './LineupSimulation';

const STEP_MS = 1700;
/** Tauko vaiheiden välissä: teksti ehditään lukea ja selittää. */
const HOLD_MS = 1500;

/** Itse valitut tehtävät ja taulun ehdotus, jonka päälle ne valittiin: kun taulu muuttuu, valinta ei enää päde. */
interface Picked {
  auto: string;
  roles: RoleMap;
}
const cleanPicked = (v: Partial<Picked>): Picked => ({
  auto: typeof v.auto === 'string' ? v.auto : '',
  roles: Object.fromEntries(PLAY_ROLES.filter((r) => typeof v.roles?.[r] === 'string').map((r) => [r, v.roles![r]])),
});

const NONE: Picked = { auto: '', roles: {} };

export function TacticPlays({
  players,
  suggested,
  teamId,
  strip,
  onClose,
}: {
  players: SimPlayer[];
  /** Pelaajat tehtäviin taulun paikoista (domain/tacticPlays rolesFromBoard). */
  suggested: RoleMap;
  teamId?: UUID;
  /** Pelikellon tila yläreunaan (kun taulu on avattu kellosta). */
  strip?: ReactNode;
  onClose: () => void;
}) {
  const [playIndex, setPlayIndex] = useState(0);
  const play = PLAYS[playIndex];
  const last = play.steps.length;
  const [mirror, setMirror] = useState(false);
  const [move, setMove] = useState({ from: 0, to: 0, run: 0 });
  const [t, setT] = useState(1);
  const [playing, setPlaying] = useState(false);
  const [rolesOpen, setRolesOpen] = useState(false);
  useBackClose(true, onClose);
  useBackClose(rolesOpen, () => setRolesOpen(false));

  // Escape sulkee ensin pelaajien valinnan, sitten taktiikat; taulu jää auki.
  const esc = useRef(() => {});
  esc.current = () => (rolesOpen ? setRolesOpen(false) : onClose());
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      esc.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  // Pelaajat rooleissa: taulun paikoista. Itse valitut muistetaan laitteella joukkueittain (vain tunnisteet, ei nimiä).
  const key = teamId ? `tacticRoles:${teamId}` : undefined;
  const [picked, setPicked] = useState<Picked>(() => (key ? readStoredJson<Picked>(key, NONE, cleanPicked) : NONE));
  const auto = PLAY_ROLES.map((r) => suggested[r] ?? '').join('|');
  const custom = picked.auto === auto;
  const roles = custom ? picked.roles : suggested;
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const choose = (role: PlayRole, id: UUID) => {
    const next: Picked = { auto, roles: pickRole(roles, role, id) };
    setPicked(next);
    if (key) writeStoredJson(key, next);
  };

  const resetRoles = () => {
    setPicked(NONE);
    if (key) writeStoredJson(key, NONE);
  };

  // ---------- toisto ----------
  const go = (to: number) => {
    setT(prefersReducedMotion() ? 1 : 0);
    setMove((m) => ({ from: m.to, to, run: m.run + 1 }));
  };
  const goRef = useRef(go);
  goRef.current = go;
  const reset = () => {
    setPlaying(false);
    setT(1);
    setMove((m) => ({ from: 0, to: 0, run: m.run + 1 }));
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

  const toggle = () => {
    if (playing) setPlaying(false);
    else {
      if (move.to >= last) reset();
      setPlaying(true);
    }
  };
  const stepTo = (to: number) => {
    setPlaying(false);
    if (to >= 0 && to <= last) go(to);
  };

  const frame = useMemo(() => between(frameAt(play, move.from, mirror), frameAt(play, move.to, mirror), t), [play, move, mirror, t]);
  const arrows = useMemo(() => arrowsFor(play, move.to, mirror), [play, move.to, mirror]);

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

  const own = (r: PlayRole, [x, y]: Pt) => {
    const p = roles[r] ? byId.get(roles[r]!) : undefined;
    const col = TOKEN_COLOR[ROLE_LINE[r]];
    const label = p ? (p.number ?? p.name.slice(0, 1)) : ROLE_SHORT[r];
    return (
      <g key={r} role="img" aria-label={`${ROLE_LABEL[r]}${p ? `: ${p.name}` : ''}`} onClick={() => setRolesOpen(true)} style={{ cursor: 'pointer' }}>
        <circle cx={x} cy={y} r={3.4} fill={col.bg} stroke="#ffffff" strokeWidth={0.55} />
        <g transform={portrait ? `rotate(90 ${x} ${y})` : undefined} style={{ pointerEvents: 'none' }}>
          <text x={x} y={y + 0.15} textAnchor="middle" dominantBaseline="central" className="clock-face" fontSize={p ? 4.4 : 3.4} fill={col.ink}>
            {label}
          </text>
          <text x={x} y={y + 5.7} textAnchor="middle" fontSize={2.3} fontWeight={600} fill="#ffffff" stroke="#06140d" strokeWidth={0.7} strokeLinejoin="round" paintOrder="stroke">
            {p ? p.name : ROLE_LABEL[r]}
          </text>
        </g>
      </g>
    );
  };

  const btn = 'press flex min-h-12 short:min-h-9 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-2xs font-semibold leading-tight disabled:opacity-35 sm:flex-row sm:gap-1.5 sm:px-4 sm:text-sm';
  const plain = `${btn} bg-white/[0.06] text-white ring-1 ring-white/15 hover:bg-white/[0.1]`;

  return (
    <div
      className="absolute inset-0 z-20 flex flex-col bg-[#07110d]"
      role="dialog"
      aria-label="Taktiikat"
      style={{ paddingTop: 'max(env(safe-area-inset-top), var(--titlebar-h, 0px))', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <header className="flex items-center gap-2 px-3 pb-2 pt-2.5 short:pb-1 short:pt-1.5 sm:px-4">
        <div className={`min-w-0 ${strip ? 'hidden sm:block' : 'flex-1'}`}>
          <div className="text-2xs font-bold uppercase tracking-[0.2em] text-white/50">Taktiikat</div>
          <div className="text-sm font-semibold leading-tight">5v5-kuviot</div>
        </div>
        {strip && <div className="min-w-0 flex-1">{strip}</div>}
        <button type="button" onClick={onClose} className="press inline-flex min-h-11 short:min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white/[0.07] px-3 text-sm font-semibold ring-1 ring-white/15">
          <IconClose size="1.2rem" /> Taululle
        </button>
      </header>

      <div className="grid grid-cols-2 gap-1.5 px-3 pb-2 short:flex short:pb-1 sm:flex sm:justify-center" role="group" aria-label="Kuvio">
        {PLAYS.map((p, i) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={i === playIndex}
            onClick={() => {
              setPlayIndex(i);
              reset();
            }}
            className={`press min-h-10 short:min-h-8 rounded-full px-3 text-sm font-semibold ring-1 sm:px-4 ${i === playIndex ? 'bg-[#ffffff] text-[#0b1712] ring-white' : 'bg-white/[0.06] text-white/85 ring-white/15 hover:bg-white/[0.1]'}`}
          >
            {p.name}
          </button>
        ))}
      </div>

      <div ref={area} className="relative min-h-0 flex-1 px-2 sm:px-4">
        <svg viewBox={portrait ? '0 0 78 150' : '0 0 150 78'} preserveAspectRatio="xMidYMid meet" className="h-full w-full select-none" aria-label={`Kenttä: ${play.name}`}>
          <g transform={portrait ? 'matrix(0,-1,1,0,0,150)' : undefined}>
            <clipPath id="tp-clip">
              <rect x={0} y={0} width={150} height={78} rx={1.8} />
            </clipPath>
            <g clipPath="url(#tp-clip)">
              <PitchMarkings />
            </g>
            {arrows.map((a, i) => {
              const c = a.kind === 'pass' ? STROKE_COLOR.yellow : STROKE_COLOR.white;
              const [x1, y1, x2, y2] = a.pts;
              return (
                <g key={i} opacity={a.kind === 'pass' ? 1 : 0.75}>
                  <path d={`M${x1},${y1} L${x2},${y2}`} stroke={c} strokeWidth={0.85} strokeLinecap="round" strokeDasharray={a.kind === 'run' ? '2.2 1.7' : undefined} />
                  <polygon points={arrowHead([...a.pts])} fill={c} />
                </g>
              );
            })}
            {OPP_IDS.map((id) => (
              <circle key={id} role="img" aria-label="Vastustaja" cx={frame[id][0]} cy={frame[id][1]} r={3.1} fill="#1e293b" stroke="#f8fafc" strokeWidth={0.5} />
            ))}
            {PLAY_ROLES.map((r) => own(r, frame[r]))}
            <g role="img" aria-label="Pallo" style={{ pointerEvents: 'none' }}>
              <circle cx={frame.ball[0]} cy={frame.ball[1]} r={1.7} fill="#ffffff" stroke="#0b1712" strokeWidth={0.35} />
              <circle cx={frame.ball[0]} cy={frame.ball[1]} r={0.6} fill="#0b1712" />
            </g>
          </g>
        </svg>
        {rolesOpen && (
          <div
            role="dialog"
            aria-label="Pelaajat kuviossa"
            className="absolute inset-x-2 bottom-2 z-10 flex max-h-full flex-col overflow-y-auto rounded-2xl bg-[#0f1d17]/95 p-4 pt-3 shadow-2xl ring-1 ring-white/15 backdrop-blur-md sm:inset-x-auto sm:bottom-auto sm:right-4 sm:top-0 sm:w-[22rem]"
          >
            <div className="flex items-center gap-2">
              <div className="flex-1 text-sm font-semibold">Pelaajat kuviossa</div>
              <button type="button" onClick={() => setRolesOpen(false)} aria-label="Sulje pelaajat" className="press grid size-10 shrink-0 place-items-center rounded-xl bg-white/[0.07] ring-1 ring-white/15">
                <IconClose size="1.1rem" />
              </button>
            </div>
            {players.length === 0 && <p className="mt-1 text-sm text-white/65">Joukkueella ei ole vielä pelaajia. Lisää heidät Pelaajat-näkymässä.</p>}
            {players.length > 0 && <p className="mt-1 text-xs leading-snug text-white/65">Mukana ovat taululla kentällä olevat pelaajat paikkojensa mukaan. Voit vaihtaa heitä tästä.</p>}
            <div className="mt-2 grid gap-2">
              {PLAY_ROLES.map((r) => (
                <label key={r} className="flex items-center gap-2.5 text-sm">
                  <span className="size-3.5 shrink-0 rounded-full" style={{ background: TOKEN_COLOR[ROLE_LINE[r]].bg }} aria-hidden />
                  <span className="w-28 shrink-0 text-white/80">{ROLE_LABEL[r]}</span>
                  <select
                    value={roles[r] ?? ''}
                    disabled={!players.length}
                    onChange={(e) => e.target.value && choose(r, e.target.value)}
                    className="h-11 min-w-0 flex-1 rounded-xl bg-white/[0.07] px-2 font-semibold ring-1 ring-white/15 disabled:opacity-40"
                    style={{ colorScheme: 'dark' }}
                  >
                    {!roles[r] && <option value="" className="bg-[#0f1d17] text-[#ffffff]">Ei pelaajaa</option>}
                    {players.map((p) => (
                      <option key={p.id} value={p.id} className="bg-[#0f1d17] text-[#ffffff]">
                        {p.number !== undefined ? `${p.number} ` : ''}
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            {custom && (
              <button type="button" onClick={resetRoles} className="press mt-3 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-white/[0.07] px-4 text-sm font-semibold ring-1 ring-white/15">
                <IconRestart size="1.1rem" /> Taulun mukaan
              </button>
            )}
          </div>
        )}
      </div>

      <div className="px-4 pt-2 text-center short:pt-1">
        <div className="flex justify-center gap-1.5" aria-hidden>
          {play.steps.map((_, i) => (
            <span key={i} className={`h-1.5 w-7 rounded-full ${i < move.to ? 'bg-[#facc15]' : 'bg-white/20'}`} />
          ))}
        </div>
        <p className="mx-auto mt-1.5 flex min-h-12 max-w-2xl items-center justify-center text-base font-semibold leading-snug short:min-h-6 short:text-sm sm:min-h-8" aria-live="polite">
          {move.to === 0 ? play.intro : play.steps[move.to - 1].text}
        </p>
      </div>

      <div className="grid grid-cols-5 gap-1.5 px-2 pb-2.5 pt-1.5 short:py-1 sm:flex sm:justify-center">
        <button type="button" onClick={() => stepTo(move.to - 1)} disabled={move.to === 0} className={plain} aria-label="Edellinen vaihe">
          <IconChevronLeft size="1.2rem" /> Edellinen
        </button>
        <button type="button" onClick={toggle} className={`${btn} bg-[#ffffff] text-[#0b1712]`}>
          {playing ? <IconPause size="1.2rem" /> : move.to >= last ? <IconRestart size="1.2rem" /> : <IconPlay size="1.2rem" />}
          {playing ? 'Tauko' : move.to >= last ? 'Uudelleen' : 'Toista'}
        </button>
        <button type="button" onClick={() => stepTo(move.to + 1)} disabled={move.to >= last} className={plain} aria-label="Seuraava vaihe">
          <IconChevronRight size="1.2rem" /> Seuraava
        </button>
        <button type="button" onClick={() => setMirror((m) => !m)} aria-pressed={mirror} className={mirror ? `${btn} bg-white/[0.2] text-white ring-1 ring-white/50` : plain} title="Sama kuvio toisella laidalla">
          <IconSwap size="1.2rem" /> Toinen laita
        </button>
        <button type="button" onClick={() => setRolesOpen((o) => !o)} aria-expanded={rolesOpen} className={plain}>
          <IconUsers size="1.2rem" /> Pelaajat
        </button>
      </div>
    </div>
  );
}
