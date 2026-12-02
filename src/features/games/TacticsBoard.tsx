// Taktiikkataulu (1.1.157): koko ruudun taulu ennen peliä ja pelin aikana. Oma kokoonpano peluutuksesta (pelin
// aikana kentällä oleva), vaihtopelaajat kentän alla, vastustaja ja pallo; merkkejä siirretään vetämällä ja
// piirretään kynällä, syöttönuolella ja juoksunuolella. Avataan pelikellosta (kello käy taustalla ja sen tila näkyy
// yläreunassa), peluutuksesta ja Pelipäivä-kortista. Taulu säilyy laitteella tapahtumakohtaisesti.

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo, type FixtureEntry } from '../../db/repositories';
import { roleOf, segmentStarts } from '../../domain/gameClock';
import { FIELD_COUNT } from '../../domain/lineup';
import { displayTeamName } from '../../domain/opponent';
import { playerName, playerNumber } from '../../domain/players';
import {
  addStroke,
  arrowHead,
  basisKey,
  eraseAt,
  loadBoard,
  moveToken,
  PITCH_H,
  pushPoint,
  rebase,
  resetOwn,
  saveBoard,
  STROKE_COLOR,
  VIEW_BOX,
  type BoardState,
  type BoardStroke,
  type BoardView,
  type OwnStart,
  type StrokeColor,
  type StrokeKind,
} from '../../domain/tacticsBoard';
import type { Profile } from '../../domain/types';
import { useBackClose } from '../../ui/backClose';
import { IconArrow, IconArrowDashed, IconClose, IconEraser, IconPencil, IconTrash, IconUndo, IconUsers } from '../../ui/icons';
import { lockScroll, unlockScroll } from '../../ui/Sheet';
import { dayPointNow } from './lineupEdit';
import { gamesOf } from './LineupView';
import { PitchMarkings, positionsFor, TOKEN_COLOR, type SimPlayer } from './LineupSimulation';

type Tool = StrokeKind | 'erase';

const TOOLS: { id: Tool; label: string; icon: ReactNode }[] = [
  { id: 'pen', label: 'Kynä', icon: <IconPencil size="1.2rem" /> },
  { id: 'pass', label: 'Syöttö', icon: <IconArrow size="1.2rem" /> },
  { id: 'run', label: 'Juoksu', icon: <IconArrowDashed size="1.2rem" /> },
  { id: 'erase', label: 'Kumi', icon: <IconEraser size="1.2rem" /> },
];
const COLORS: { id: StrokeColor; label: string }[] = [
  { id: 'white', label: 'Valkoinen' },
  { id: 'yellow', label: 'Keltainen' },
  { id: 'red', label: 'Punainen' },
];
const VIEWS: { id: BoardView; label: string }[] = [
  { id: 'full', label: 'Koko' },
  { id: 'attack', label: 'Hyökkäys' },
  { id: 'defend', label: 'Puolustus' },
];
const R_OWN = 3.4;
const R_OPP = 3.1;
const R_BALL = 1.7;
const HISTORY_MAX = 60;

export function TacticsBoard({
  profile,
  entry,
  start,
  strip,
  onClose,
}: {
  profile: Profile;
  entry: FixtureEntry;
  /** Kokoonpano pelikellosta (peli ja kentällä oleva jakso); muuten valitaan peli taulussa. */
  start?: { game: number; seg: number };
  /** Pelikellon tila yläreunaan (napautus palaa kelloon). */
  strip?: ReactNode;
  onClose: () => void;
}) {
  const planId = entry.plan.id;
  const lineup = useLiveQuery(() => repo.getLineup(planId), [planId]);
  const playersRaw = useLiveQuery(() => (lineup ? repo.listPlayers(lineup.teamId) : Promise.resolve(undefined)), [lineup?.teamId]);
  const teams = useLiveQuery(() => repo.listTeams(profile.id), [profile.id]);
  const labels = gamesOf(entry).map((g) => g.label);
  const title = entry.fixture?.eventName ?? (entry.fixture?.opponent ? `vs ${displayTeamName(entry.fixture.opponent)}` : 'Peli');

  useBackClose(true, onClose);
  useEffect(() => {
    lockScroll();
    return unlockScroll;
  }, []);
  // Escape sulkee taulun (pelikellon sisällä kello hoitaa Escapen ja sulkee taulun ensin).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  // Peli ja jakso: pelikellosta, tai pelipäivän kohdasta, tai ensimmäinen peli.
  const [pick, setPick] = useState<number | null>(null);
  const auto = useMemo(() => {
    const at = lineup ? dayPointNow(lineup, planId) : undefined;
    if (!at || !lineup) return { game: 0, seg: 0 };
    const starts = segmentStarts(lineup.games[at.game]);
    let seg = 0;
    starts.forEach((s, i) => {
      if (s <= at.sec) seg = i;
    });
    return { game: at.game, seg: Math.min(seg, lineup.games[at.game].segments.length - 1) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineup?.games, lineup?.progress, planId]);
  const gi = start?.game ?? pick ?? auto.game;
  const si = start ? start.seg : pick !== null && pick !== auto.game ? 0 : auto.seg;
  const game = lineup?.games[Math.min(gi, Math.max(0, (lineup?.games.length ?? 1) - 1))];
  const segment = game?.segments[Math.min(si, game.segments.length - 1)];

  const players: SimPlayer[] = useMemo(
    () =>
      lineup && playersRaw
        ? playersRaw
            .filter((p) => lineup.present.includes(p.id) && !lineup.left?.includes(p.id))
            .map((p) => ({ id: p.id, name: playerName(p, profile), number: playerNumber(p, profile), foot: p.foot }))
        : [],
    [lineup, playersRaw, profile],
  );
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const own: OwnStart[] = useMemo(() => {
    if (!segment) return players.map((p) => ({ id: p.id }));
    const order = new Map(players.map((p, i) => [p.id, i]));
    const pos = positionsFor(segment, players, order);
    return players.map((p) => {
      const at = pos.get(p.id);
      return at?.role ? { id: p.id, x: Math.round(at.x * 15) / 10, y: Math.round(at.y * 10) / 10 } : { id: p.id };
    });
  }, [segment, players]);
  const format = entry.fixture?.format ?? teams?.find((t) => t.id === lineup?.teamId)?.format ?? lineup?.format;
  const oppCount = format ? FIELD_COUNT[format] + 1 : Math.max(1, own.filter((o) => o.x !== undefined).length);
  const basis = basisKey(gi, si, segment);

  // Taulu: tallennettu (sama kokoonpano) tai uusi; tallennus jokaisesta muutoksesta.
  const [board, setBoard] = useState<BoardState>();
  const ownKey = JSON.stringify(own);
  useEffect(() => {
    if (!lineup || !playersRaw) return;
    setBoard((prev) => rebase(prev ?? loadBoard(planId), basis, own, oppCount));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basis, ownKey, oppCount, !!lineup, !!playersRaw, planId]);
  useEffect(() => {
    if (board) saveBoard(planId, board);
  }, [board, planId]);
  const boardRef = useRef(board);
  boardRef.current = board;
  const history = useRef<BoardState[]>([]);
  const commit = (next: BoardState) => {
    const cur = boardRef.current;
    if (!cur || next === cur) return;
    history.current = [...history.current, cur].slice(-HISTORY_MAX);
    setBoard(next);
  };
  const undo = () => {
    const prev = history.current.pop();
    if (prev) setBoard(prev);
  };

  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState<StrokeColor>('white');
  const [draft, setDraft] = useState<BoardStroke | null>(null);
  const [drag, setDrag] = useState<{ id: string; x?: number; y?: number } | null>(null);
  const erasing = useRef(false);
  const svgRef = useRef<SVGSVGElement>(null);
  // Kentän ryhmä: pystynäytöllä (puhelin) kenttä käännetään pystyyn, hyökkäyssuunta ylös.
  const pitchGroup = useRef<SVGGElement>(null);
  const pitchRect = useRef<SVGRectElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const [portrait, setPortrait] = useState(false);
  useEffect(() => {
    const el = areaRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setPortrait(e.contentRect.height > e.contentRect.width * 1.15));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const view = board?.view ?? 'full';
  const vb = VIEW_BOX[view];
  const viewBox = portrait ? [0, 150 - (vb[0] + vb[2]), PITCH_H, vb[2]] : vb;

  const toPitch = (cx: number, cy: number) => {
    const m = pitchGroup.current?.getScreenCTM();
    if (!m) return undefined;
    const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };
  const inView = (p: { x: number; y: number }) => p.x >= vb[0] && p.x <= vb[0] + vb[2] && p.y >= 0 && p.y <= PITCH_H;

  /** Merkin veto (kentältä tai vaihdosta); lyhyt napautus vaihtopelaajaan tuo hänet kentälle. */
  const startDrag = (id: string, e: ReactPointerEvent) => {
    if (!e.isPrimary) return;
    e.preventDefault();
    e.stopPropagation();
    const x0 = e.clientX;
    const y0 = e.clientY;
    let moved = false;
    const move = (ev: PointerEvent) => {
      if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 4) moved = true;
      const p = toPitch(ev.clientX, ev.clientY);
      setDrag(p && inView(p) ? { id, ...p } : { id });
    };
    const end = (ev: PointerEvent, cancel: boolean) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancelled);
      setDrag(null);
      const b = boardRef.current;
      const tok = b?.tokens.find((t) => t.id === id);
      if (!b || !tok || cancel) return;
      if (!moved) {
        if (tok.kind === 'own' && tok.x === undefined) {
          const n = b.tokens.filter((t) => t.kind === 'own' && t.x !== undefined).length;
          commit(moveToken(b, id, { x: vb[0] + vb[2] / 2, y: 14 + ((n * 9) % 50) }));
        }
        return;
      }
      const p = toPitch(ev.clientX, ev.clientY);
      if (!p) return;
      // Kentän alareuna ruudulla (puolikkaassa näkymässä näkyvän alueen alareuna).
      const r = pitchRect.current?.getBoundingClientRect();
      const s = svgRef.current?.getBoundingClientRect();
      const bottom = r && s ? Math.min(r.bottom, s.bottom) : undefined;
      if (inView(p)) commit(moveToken(b, id, p));
      else if (tok.kind === 'own' && bottom !== undefined && ev.clientY > bottom) commit(moveToken(b, id, undefined));
    };
    const up = (ev: PointerEvent) => end(ev, false);
    const cancelled = (ev: PointerEvent) => end(ev, true);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancelled);
    setDrag({ id });
  };

  // Piirto ja kumi kentän tyhjällä alueella.
  const onDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!e.isPrimary || !board) return;
    const p = toPitch(e.clientX, e.clientY);
    if (!p) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (tool === 'erase') {
      erasing.current = true;
      history.current = [...history.current, board].slice(-HISTORY_MAX);
      setBoard(eraseAt(board, p.x, p.y));
      return;
    }
    setDraft({ kind: tool, color, pts: [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10] });
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!e.isPrimary) return;
    const p = toPitch(e.clientX, e.clientY);
    if (!p) return;
    if (erasing.current) {
      setBoard((b) => (b ? eraseAt(b, p.x, p.y) : b));
      return;
    }
    setDraft((d) => (!d ? d : d.kind === 'pass' ? { ...d, pts: [d.pts[0], d.pts[1], Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10] } : { ...d, pts: pushPoint(d.pts, p.x, p.y) }));
  };
  const onUp = () => {
    if (erasing.current) {
      erasing.current = false;
      return;
    }
    if (draft && board) commit(addStroke(board, draft));
    setDraft(null);
  };

  const ready = !!board && !!lineup && !!playersRaw;
  const tokens = board?.tokens ?? [];
  const bench = tokens.filter((t) => t.kind === 'own' && t.x === undefined && byId.has(t.id) && drag?.id !== t.id);
  const onPitch = tokens.filter((t) => t.x !== undefined && (t.kind !== 'opp' || board?.opp) && drag?.id !== t.id);
  const dragged = drag && drag.x !== undefined ? tokens.find((t) => t.id === drag.id) : undefined;
  const setView = (v: BoardView) => board && setBoard({ ...board, view: v });

  const token = (t: { id: string; kind: 'own' | 'opp' | 'ball' }, x: number, y: number, ghost = false) => {
    const common = {
      onPointerDown: ghost ? undefined : (e: ReactPointerEvent) => startDrag(t.id, e),
      style: { cursor: ghost ? 'grabbing' : 'grab' },
      opacity: ghost ? 0.85 : 1,
    };
    if (t.kind === 'ball')
      return (
        <g key={t.id} {...common} role="img" aria-label="Pallo">
          <circle cx={x} cy={y} r={R_BALL + 2} fill="transparent" />
          <circle cx={x} cy={y} r={R_BALL} fill="#ffffff" stroke="#0b1712" strokeWidth={0.35} />
          <circle cx={x} cy={y} r={0.6} fill="#0b1712" />
        </g>
      );
    if (t.kind === 'opp')
      return (
        <g key={t.id} {...common} role="img" aria-label="Vastustaja">
          <circle cx={x} cy={y} r={R_OPP + 1.6} fill="transparent" />
          <circle cx={x} cy={y} r={R_OPP} fill="#1e293b" stroke="#f8fafc" strokeWidth={0.5} />
        </g>
      );
    const p = byId.get(t.id);
    if (!p) return null;
    const role = segment ? roleOf(segment, t.id) : undefined;
    const col = TOKEN_COLOR[role ?? 'bench'];
    return (
      <g key={t.id} {...common} role="img" aria-label={p.name}>
        <circle cx={x} cy={y} r={R_OWN + 1.6} fill="transparent" />
        <circle cx={x} cy={y} r={R_OWN} fill={col.bg} stroke="#ffffff" strokeWidth={0.55} style={{ filter: 'drop-shadow(0 0.4px 0.8px rgb(0 0 0 / 0.5))' }} />
        <g transform={portrait ? `rotate(90 ${x} ${y})` : undefined}>
        <text x={x} y={y + 0.15} textAnchor="middle" dominantBaseline="central" className="clock-face" fontSize={4.4} fill={col.ink} style={{ pointerEvents: 'none' }}>
          {p.number ?? p.name.slice(0, 1)}
        </text>
        <text x={x} y={y + R_OWN + 2.3} textAnchor="middle" fontSize={2.3} fontWeight={600} fill="#ffffff" stroke="#06140d" strokeWidth={0.7} paintOrder="stroke" style={{ pointerEvents: 'none' }}>
          {p.name}
        </text>
        </g>
      </g>
    );
  };

  const stroke = (s: BoardStroke, key: string | number) => {
    const d = s.pts.reduce((acc, v, i) => (i % 2 ? `${acc},${v}` : `${acc}${i ? ' L' : 'M'}${v}`), '');
    const c = STROKE_COLOR[s.color];
    const head = s.kind === 'pen' ? undefined : arrowHead(s.pts);
    return (
      <g key={key} style={{ pointerEvents: 'none' }}>
        <path d={d} fill="none" stroke={c} strokeWidth={0.85} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={s.kind === 'run' ? '2.2 1.7' : undefined} />
        {head && <polygon points={head} fill={c} />}
      </g>
    );
  };

  const pill = (on: boolean) => `press inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ring-1 ${on ? 'bg-white text-[#0b1712] ring-white' : 'bg-white/[0.06] text-white ring-white/15 hover:bg-white/[0.1]'}`;

  return createPortal(
    <div
      className="fixed inset-0 z-[96] flex flex-col bg-[#07110d] text-white [color-scheme:dark]"
      role="dialog"
      aria-modal="true"
      aria-label="Taktiikkataulu"
      style={{ paddingTop: 'max(env(safe-area-inset-top), var(--titlebar-h, 0px))', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <header className="flex items-center gap-2 px-3 pb-2 pt-2.5 sm:px-4">
        <div className={`min-w-0 ${strip ? 'hidden sm:block sm:max-w-[16rem]' : 'flex-1'}`}>
          <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/50">Taulu</div>
          <div className="truncate text-sm font-semibold">{lineup && lineup.games.length > 1 ? (labels[gi] ?? `Peli ${gi + 1}`) : title}</div>
        </div>
        {!start && lineup && lineup.games.length > 1 && (
          <select
            value={gi}
            onChange={(e) => setPick(Number(e.target.value))}
            aria-label="Kokoonpano pelistä"
            className="h-11 max-w-[9rem] shrink-0 rounded-xl bg-white/[0.07] px-2 text-sm font-semibold ring-1 ring-white/15"
          >
            {lineup.games.map((_, i) => (
              <option key={i} value={i} className="text-black">
                Peli {i + 1}
              </option>
            ))}
          </select>
        )}
        {strip && <div className="min-w-0 flex-1">{strip}</div>}
        <button type="button" onClick={onClose} aria-label="Sulje taulu" title="Sulje" className="press grid size-11 shrink-0 place-items-center rounded-xl bg-white/[0.07] ring-1 ring-white/15">
          <IconClose size="1.3rem" />
        </button>
      </header>

      <div ref={areaRef} className="relative min-h-0 flex-1 px-2 sm:px-4">
        {!ready ? (
          <p className="grid h-full place-items-center text-white/70">Ladataan…</p>
        ) : (
          <svg
            ref={svgRef}
            viewBox={viewBox.join(' ')}
            preserveAspectRatio="xMidYMid meet"
            className="h-full w-full touch-none select-none"
            style={{ cursor: tool === 'erase' ? 'cell' : 'crosshair' }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            aria-label="Kenttä"
          >
            <g ref={pitchGroup} transform={portrait ? 'matrix(0,-1,1,0,0,150)' : undefined}>
              <clipPath id="tb-clip">
                <rect x={0} y={0} width={150} height={PITCH_H} rx={1.8} />
              </clipPath>
              <g clipPath="url(#tb-clip)">
                <PitchMarkings />
              </g>
              <rect ref={pitchRect} x={0} y={0} width={150} height={PITCH_H} fill="none" />
              {board.strokes.map((s, i) => stroke(s, i))}
              {draft && stroke(draft, 'draft')}
              {onPitch.map((t) => token(t, t.x!, t.y!))}
              {dragged && drag && token(dragged, drag.x!, drag.y!, true)}
            </g>
          </svg>
        )}
      </div>

      {ready && (
        <>
          {/* Vaihtopelaajat: veto kentälle tai napautus; kentältä vedetty alas palaa tänne. */}
          <div className="flex min-h-14 items-center gap-2 overflow-x-auto px-3 py-1.5 sm:px-4" aria-label="Vaihdossa">
            <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.18em] text-white/50">Vaihdossa</span>
            {bench.length === 0 ? (
              <span className="text-xs text-white/45">Vedä pelaaja tänne kentän alle</span>
            ) : (
              bench.map((t) => {
                const p = byId.get(t.id)!;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onPointerDown={(e) => startDrag(t.id, e)}
                    className="press flex h-11 shrink-0 touch-none items-center gap-1.5 rounded-full bg-white/[0.08] pl-1 pr-3 text-sm font-semibold ring-1 ring-white/15"
                    aria-label={`${p.name}: vie kentälle`}
                  >
                    <span className="clock-face grid size-8 place-items-center rounded-full text-lg leading-none" style={{ background: TOKEN_COLOR.bench.bg, color: TOKEN_COLOR.bench.ink }}>
                      {p.number ?? p.name.slice(0, 1)}
                    </span>
                    {p.name}
                  </button>
                );
              })
            )}
          </div>

          {/* Työkalut */}
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 border-t border-white/10 px-3 py-2.5">
            <div className="flex gap-1" role="group" aria-label="Työkalu">
              {TOOLS.map((t) => (
                <button key={t.id} type="button" onClick={() => setTool(t.id)} aria-pressed={tool === t.id} className={pill(tool === t.id)}>
                  {t.icon}
                  <span className="hidden sm:inline">{t.label}</span>
                  <span className="sr-only sm:hidden">{t.label}</span>
                </button>
              ))}
            </div>
            <div className="flex gap-1.5" role="group" aria-label="Väri">
              {COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setColor(c.id);
                    if (tool === 'erase') setTool('pen');
                  }}
                  aria-pressed={color === c.id}
                  aria-label={c.label}
                  title={c.label}
                  className={`press grid size-11 place-items-center rounded-full ${color === c.id ? 'ring-2 ring-white' : 'ring-1 ring-white/15'}`}
                >
                  <span className="size-6 rounded-full" style={{ background: STROKE_COLOR[c.id] }} />
                </button>
              ))}
            </div>
            <div className="flex gap-1">
              <button type="button" onClick={undo} disabled={!history.current.length} className={`${pill(false)} disabled:opacity-40`} aria-label="Kumoa" title="Kumoa">
                <IconUndo size="1.2rem" />
                <span className="hidden md:inline">Kumoa</span>
              </button>
              <button type="button" onClick={() => commit({ ...board!, strokes: [] })} disabled={!board!.strokes.length} className={`${pill(false)} disabled:opacity-40`} aria-label="Pyyhi viivat" title="Pyyhi viivat">
                <IconTrash size="1.2rem" />
                <span className="hidden md:inline">Pyyhi viivat</span>
              </button>
              <button type="button" onClick={() => commit(resetOwn(board!, own))} className={pill(false)} aria-label="Palauta kokoonpano" title="Palauta kokoonpano: omat pelaajat peluutuksen paikoille">
                <IconUsers size="1.2rem" />
                <span className="hidden md:inline">Palauta</span>
              </button>
              <button type="button" onClick={() => commit({ ...board!, opp: !board!.opp })} aria-pressed={board!.opp} className={pill(board!.opp)}>
                <span className="size-3.5 rounded-full bg-[#1e293b] ring-2 ring-[#f8fafc]" /> Vastustaja
              </button>
            </div>
            <div className="flex gap-1" role="group" aria-label="Näkymä">
              {VIEWS.map((v) => (
                <button key={v.id} type="button" onClick={() => setView(v.id)} aria-pressed={view === v.id} className={pill(view === v.id)}>
                  {v.label}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}
