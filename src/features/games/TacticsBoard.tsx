// Taktiikkataulu (1.1.157): koko ruudun taulu ennen peliä ja pelin aikana. Oma kokoonpano peluutuksesta (pelin
// aikana kentällä oleva), vaihtopelaajat kentän alla, vastustaja ja pallo; merkkejä siirretään vetämällä ja
// piirretään kynällä, syöttönuolella ja juoksunuolella. Avataan pelikellosta (kello käy taustalla ja sen tila näkyy
// yläreunassa), peluutuksesta ja Pelipäivä-kortista. Taulu säilyy laitteella tapahtumakohtaisesti.
// Vaihe 2 (2.12.2026): nimetyt tilanteet joukkueelle (synkronoituvat), taulu jakokuvana ja vapaa taulu
// Joukkueet-näkymästä ilman peliä (joukkueen pelaajat pelimuodon tavallisimpaan muodostelmaan).

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo, type FixtureEntry } from '../../db/repositories';
import { segmentStarts } from '../../domain/gameClock';
import { FIELD_COUNT, isAway } from '../../domain/lineup';
import { displayTeamName } from '../../domain/opponent';
import { playerName, playerNumber, sortPlayers } from '../../domain/players';
import {
  addStroke,
  applySituation,
  arrowHead,
  basisKey,
  boardKey,
  eraseAt,
  freeSegment,
  loadBoard,
  moveToken,
  PITCH_H,
  pushPoint,
  clearOwn,
  rebase,
  resetOwn,
  saveBoard,
  situationOf,
  STROKE_COLOR,
  teamBoardKey,
  VIEW_BOX,
  type BoardState,
  type BoardStroke,
  type BoardView,
  type OwnStart,
  type StrokeColor,
  type StrokeKind,
  tokenRole,
} from '../../domain/tacticsBoard';
import type { Profile, Team } from '../../domain/types';
import { TACTIC_BOARD_NAME_MAX } from '../../db/repositories';
import { useBackClose } from '../../ui/backClose';
import { IconArrow, IconArrowDashed, IconBookmark, IconClose, IconEraser, IconPencil, IconPlay, IconShare, IconToBench, IconTrash, IconUndo, IconUsers } from '../../ui/icons';
import { lockScroll, unlockScroll } from '../../ui/Sheet';
import { useToast } from '../../ui/Toast';
import { drawBoardImage, type BoardImageToken } from '../share/drawBoard';
import { ShareImageSheet } from '../share/ShareSheet';
import { Switch } from '../settings/DesktopSection';
import { dayPointNow } from './lineupEdit';
import { gamesOf } from './lineupShared';
import { assignRoles, rolesFromBoard } from '../../domain/tacticPlays';
import { TacticPlays } from './TacticPlays';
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
  team,
  start,
  strip,
  onClose,
}: {
  profile: Profile;
  /** Peli tai turnaus (kokoonpano peluutuksesta); ilman sitä `team` = vapaa taulu. */
  entry?: FixtureEntry;
  team?: Team;
  /** Kokoonpano pelikellosta (peli ja kentällä oleva jakso); muuten valitaan peli taulussa. */
  start?: { game: number; seg: number };
  /** Pelikellon tila yläreunaan (napautus palaa kelloon). */
  strip?: ReactNode;
  onClose: () => void;
}) {
  const planId = entry?.plan.id;
  const free = !entry && !!team;
  const lineup = useLiveQuery(() => (planId ? repo.getLineup(planId) : Promise.resolve(undefined)), [planId]);
  const teamId = team?.id ?? lineup?.teamId;
  const playersRaw = useLiveQuery(() => (teamId ? repo.listPlayers(teamId) : Promise.resolve(undefined)), [teamId]);
  const teams = useLiveQuery(() => repo.listTeams(profile.id), [profile.id]);
  const saved = useLiveQuery(() => (teamId ? repo.listTacticBoards(teamId) : Promise.resolve(undefined)), [teamId]);
  const teamRow = team ?? teams?.find((t) => t.id === teamId);
  const labels = entry ? gamesOf(entry).map((g) => g.label) : [];
  const title = entry
    ? (entry.fixture?.eventName ?? (entry.fixture?.opponent ? `vs ${displayTeamName(entry.fixture.opponent)}` : 'Peli'))
    : displayTeamName(team?.name ?? '');
  const storeKey = planId ? boardKey(planId) : teamBoardKey(team?.id ?? '-');
  const toast = useToast();
  // Vapaa taulu: oma lapsi joukkueen pelaajaksi (kuten peluutuksessa).
  useEffect(() => {
    if (free && team) void repo.ensureSelfPlayer(team.id).catch(() => undefined);
  }, [free, team]);

  // Tilanteet-paneeli tai jakokuva taulun päällä.
  const [layer, setLayer] = useState<'saved' | 'share' | 'plays' | null>(null);
  const layerRef = useRef(layer);
  layerRef.current = layer;
  useBackClose(layer === 'saved', () => setLayer(null));
  useBackClose(true, onClose);
  useEffect(() => {
    lockScroll();
    return unlockScroll;
  }, []);
  // Escape sulkee taulun (pelikellon sisällä kello hoitaa Escapen ja sulkee taulun ensin).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Jakokuvan paneeli ja taktiikat sulkevat itse itsensä.
      if (layerRef.current === 'share' || layerRef.current === 'plays') return;
      e.stopImmediatePropagation();
      if (layerRef.current === 'saved') setLayer(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  // Peli ja jakso: pelikellosta, tai pelipäivän kohdasta, tai ensimmäinen peli.
  const [pick, setPick] = useState<number | null>(null);
  const auto = useMemo(() => {
    const at = lineup && planId ? dayPointNow(lineup, planId) : undefined;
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
  const pool = useMemo(
    () => (playersRaw ? (free ? sortPlayers(playersRaw, profile) : lineup ? playersRaw.filter((p) => lineup.present.includes(p.id) && !lineup.left?.includes(p.id) && !isAway(lineup.gameAway, gi, p.id)) : []) : []),
    [free, lineup, playersRaw, profile, gi],
  );
  const format = entry?.fixture?.format ?? teamRow?.format ?? lineup?.format ?? (free ? '7v7' : undefined);
  const freeSeg = useMemo(() => (free && format ? freeSegment(pool, format) : undefined), [free, format, pool]);
  const segment = freeSeg ?? game?.segments[Math.min(si, game.segments.length - 1)];

  // Peluutuksen käsin valitut laidat (8.12.2026); vapaalla taululla vain jalan mukaan.
  const sides = free ? undefined : lineup?.sides;
  const players: SimPlayer[] = useMemo(() => pool.map((p) => ({ id: p.id, name: playerName(p, profile), number: playerNumber(p, profile), foot: p.foot, inverted: p.inverted, side: sides?.[p.id] })), [pool, profile, sides]);
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const positionsOf = useMemo(() => new Map(pool.map((p) => [p.id, p.positions])), [pool]);
  const own: OwnStart[] = useMemo(() => {
    if (!segment) return players.map((p) => ({ id: p.id }));
    const order = new Map(players.map((p, i) => [p.id, i]));
    const pos = positionsFor(segment, players, order);
    return players.map((p) => {
      const at = pos.get(p.id);
      return at?.role ? { id: p.id, x: Math.round(at.x * 15) / 10, y: Math.round(at.y * 10) / 10 } : { id: p.id };
    });
  }, [segment, players]);
  const oppCount = format ? FIELD_COUNT[format] + 1 : Math.max(1, own.filter((o) => o.x !== undefined).length);
  const invertedIds = useMemo(() => new Set(players.filter((p) => p.inverted).map((p) => p.id)), [players]);
  const basis = free ? `free:${basisKey(0, 0, segment, invertedIds)}` : basisKey(gi, si, segment, invertedIds);

  // Taulu: tallennettu (sama kokoonpano) tai uusi; tallennus jokaisesta muutoksesta.
  const [board, setBoard] = useState<BoardState>();
  const ownKey = JSON.stringify(own);
  useEffect(() => {
    if ((!lineup && !free) || !playersRaw) return;
    setBoard((prev) => rebase(prev ?? loadBoard(storeKey), basis, own, oppCount));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basis, ownKey, oppCount, !!lineup, free, !!playersRaw, storeKey]);
  useEffect(() => {
    if (board) saveBoard(storeKey, board);
  }, [board, storeKey]);
  const boardRef = useRef(board);
  boardRef.current = board;
  const history = useRef<BoardState[]>([]);
  // Taktiikoissa liikkuvat ne pelaajat, jotka ovat taululla kentällä, paikkojensa mukaan (1.1.267).
  const placed = useMemo(
    () =>
      (board?.tokens ?? []).flatMap((t) => {
        if (t.kind !== 'own' || t.x === undefined || t.y === undefined || !byId.has(t.id)) return [];
        const positions = positionsOf.get(t.id) ?? [];
        const line = tokenRole(segment, t.id, positions);
        return [{ id: t.id, x: t.x, y: t.y, positions, line, keeper: line === 'gk' }];
      }),
    [board, byId, positionsOf, segment],
  );
  const playRoles = useMemo(
    () => (placed.length ? rolesFromBoard(placed) : assignRoles(players.map((p) => ({ id: p.id, positions: positionsOf.get(p.id) ?? [] })), segment)),
    [placed, positionsOf, segment, players],
  );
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
  /** Puhelimen värivalinta auki (Väri-painike avaa kolme väriä riviksi työkalujen yläpuolelle). */
  const [colorOpen, setColorOpen] = useState(false);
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
    // Viive (hystereesi): pieni korkeuden muutos (esim. paneeli tai osoiterivi) ei käännä kenttää edestakaisin (2.12.2026).
    const ro = new ResizeObserver(([e]) => {
      const { width: w, height: h } = e.contentRect;
      setPortrait((was) => (was ? h > w * 0.95 : h > w * 1.15));
    });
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
  const startDrag = (id: string, e: ReactPointerEvent, scrollable = false) => {
    if (!e.isPrimary) return;
    // Vaihtopenkin sirulla (1.1.184) ei estetä selaimen vaakavieritystä: sivuttainen pyyhkäisy vierittää riviä
    // (selain lähettää pointercancel, jolloin veto perutaan), ylöspäin veto vie pelaajan kentälle.
    if (!scrollable) e.preventDefault();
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
    setColorOpen(false);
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

  const ready = !!board && (!!lineup || free) && !!playersRaw;

  // ---------- tallennetut tilanteet ----------
  const [name, setName] = useState('');
  /** Viimeksi tallennettu tai avattu tilanne (jakokuvan alaotsikko ja tallennuksen oletusnimi). */
  const [current, setCurrent] = useState<string>();
  const trimmed = name.trim();
  const replaces = !!trimmed && !!saved?.some((s) => s.name.toLocaleLowerCase('fi') === trimmed.toLocaleLowerCase('fi'));
  const saveSituation = async () => {
    if (!board || !teamId || !trimmed) return;
    try {
      const row = await repo.saveTacticBoard(teamId, { name: trimmed, ...situationOf(board) });
      setCurrent(row.name);
      setName('');
      toast(replaces ? `Tilanne päivitetty: ${row.name}` : `Tilanne tallennettu: ${row.name}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    }
  };
  const openSituation = (s: NonNullable<typeof saved>[number]) => {
    if (!board) return;
    commit(applySituation(board, s, own, oppCount));
    setCurrent(s.name);
    setLayer(null);
    toast(`Avattu: ${s.name}`, { label: 'Kumoa', run: undo });
  };
  const removeSituation = async (s: NonNullable<typeof saved>[number]) => {
    await repo.deleteTacticBoard(s.id);
    if (current === s.name) setCurrent(undefined);
    toast(`Poistettu: ${s.name}`, { label: 'Kumoa', run: () => repo.restoreTacticBoard(s.id) });
  };

  // ---------- jakokuva ----------
  const [shareNames, setShareNamesState] = useState(() => {
    try {
      return localStorage.getItem('lineupShareNames') === '1';
    } catch {
      return false;
    }
  });
  const setShareNames = (on: boolean) => {
    setShareNamesState(on);
    try {
      localStorage.setItem('lineupShareNames', on ? '1' : '0');
    } catch {
      // Ilman laitteen muistia valinta on voimassa tämän kerran.
    }
  };
  const imageTokens = (): BoardImageToken[] =>
    (board?.tokens ?? []).flatMap((t): BoardImageToken[] => {
      if (t.x === undefined || t.y === undefined || (t.kind === 'opp' && !board?.opp)) return [];
      if (t.kind !== 'own') return [{ kind: t.kind, x: t.x, y: t.y }];
      const p = byId.get(t.id);
      if (!p) return [];
      return [{ kind: 'own', x: t.x, y: t.y, label: p.number !== undefined ? String(p.number) : p.name.slice(0, 1), name: shareNames ? p.name : undefined, role: tokenRole(segment, t.id, positionsOf.get(t.id)) }];
    });
  const imageSub = [current, !free && lineup && lineup.games.length > 1 ? (labels[gi] ?? `Peli ${gi + 1}`) : undefined].filter(Boolean).join(' · ') || undefined;
  const tokens = board?.tokens ?? [];
  const bench = tokens.filter((t) => t.kind === 'own' && t.x === undefined && byId.has(t.id) && drag?.id !== t.id);
  const onPitch = tokens.filter((t) => t.x !== undefined && (t.kind !== 'opp' || board?.opp) && drag?.id !== t.id);
  const ownOnPitch = tokens.some((t) => t.kind === 'own' && t.x !== undefined);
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
    const role = tokenRole(segment, t.id, positionsOf.get(t.id));
    const col = TOKEN_COLOR[role ?? 'bench'];
    return (
      <g key={t.id} {...common} role="img" aria-label={p.name}>
        <circle cx={x} cy={y} r={R_OWN + 1.6} fill="transparent" />
        <circle cx={x} cy={y} r={R_OWN} fill={col.bg} stroke="#ffffff" strokeWidth={0.55} style={{ filter: 'drop-shadow(0 0.4px 0.8px rgb(0 0 0 / 0.5))' }} />
        <g transform={portrait ? `rotate(90 ${x} ${y})` : undefined}>
        <text x={x} y={y + 0.15} textAnchor="middle" dominantBaseline="central" className="clock-face" fontSize={4.4} fill={col.ink} style={{ pointerEvents: 'none' }}>
          {p.number ?? p.name.slice(0, 1)}
        </text>
        <text x={x} y={y + R_OWN + 2.3} textAnchor="middle" fontSize={2.3} fontWeight={600} fill="#ffffff" stroke="#06140d" strokeWidth={0.7} strokeLinejoin="round" strokeLinecap="round" paintOrder="stroke" style={{ pointerEvents: 'none' }}>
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

  // Puhelimen työkalupalkki (2.12.2026): kuvake ja nimi allekkain; toiminnot kevyempinä.
  const tile = (on: boolean) =>
    `press flex min-h-12 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl text-2xs font-semibold ${on ? 'bg-[#ffffff] text-[#0b1712]' : 'text-white/80 hover:bg-white/[0.06]'}`;
  const act = (on = false) =>
    `press flex min-h-11 min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl text-2xs font-semibold disabled:opacity-35 ${on ? 'bg-white/[0.14] text-white ring-1 ring-white/20' : 'text-white/70 hover:bg-white/[0.06]'}`;
  const pickColor = (c: StrokeColor) => {
    setColor(c);
    if (tool === 'erase') setTool('pen');
    setColorOpen(false);
  };
  // 1.1.183 (L8): matalalla vaakanäytöllä (puhelin vaakatasossa) painikkeet matalampina ja ilman nimiä, jotta
  // työkalut mahtuvat yhdelle riville ja kentälle jää korkeutta.
  const pill = (on: boolean) => `press inline-flex min-h-11 short:min-h-9 items-center gap-1.5 rounded-xl px-3 short:px-2.5 text-sm font-semibold ring-1 ${on ? 'bg-[#ffffff] text-[#0b1712] ring-white' : 'bg-white/[0.06] text-white ring-white/15 hover:bg-white/[0.1]'}`;

  return createPortal(
    <div
      className="fixed inset-0 z-[96] flex flex-col bg-[#07110d] text-white [color-scheme:dark]"
      role="dialog"
      aria-modal="true"
      aria-label="Taktiikkataulu"
      data-tb-layer={layer ? '' : undefined}
      style={{ paddingTop: 'max(env(safe-area-inset-top), var(--titlebar-h, 0px))', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <header className="flex items-center gap-2 px-3 pb-2 pt-2.5 short:pb-1 short:pt-1.5 sm:px-4">
        <div className={`min-w-0 ${strip ? 'hidden sm:block sm:max-w-[16rem]' : 'flex-1'}`}>
          <div className="text-2xs font-bold uppercase tracking-[0.2em] text-white/50">Taulu</div>
          {/* 1.1.182 (L5): pitkä pelin nimi (esim. vastustaja) kahdelle riville katkeamisen sijaan. */}
          <div className="line-clamp-2 text-sm font-semibold leading-tight [overflow-wrap:anywhere]">{current ?? (lineup && lineup.games.length > 1 ? (labels[gi] ?? `Peli ${gi + 1}`) : title)}</div>
        </div>
        {!start && lineup && lineup.games.length > 1 && (
          <select
            value={gi}
            onChange={(e) => setPick(Number(e.target.value))}
            aria-label="Kokoonpano pelistä"
            className="h-11 max-w-[9rem] shrink-0 rounded-xl bg-white/[0.07] px-2 text-sm font-semibold ring-1 ring-white/15"
            style={{ colorScheme: 'dark' }}
          >
            {/* Valikko tummana myös vaaleassa teemassa: aiemmin musta teksti tummalla pohjalla (2.12.2026). */}
            {lineup.games.map((_, i) => (
              <option key={i} value={i} className="bg-[#0f1d17] text-[#ffffff]">
                Peli {i + 1}
              </option>
            ))}
          </select>
        )}
        {strip && <div className="min-w-0 flex-1">{strip}</div>}
        {ready && (
          <button type="button" onClick={() => setLayer('plays')} title="Valmiit 5v5-kuviot liikkuvina" className={`${pill(false)} shrink-0 max-sm:hidden`}>
            <IconPlay size="1.1rem" /> Taktiikat
          </button>
        )}
        {ready && teamId && (
          <button
            type="button"
            onClick={() => setLayer(layer === 'saved' ? null : 'saved')}
            aria-pressed={layer === 'saved'}
            aria-label="Tilanteet"
            title="Tallennetut tilanteet"
            className={`${pill(layer === 'saved')} shrink-0 px-2.5 sm:px-3`}
          >
            <IconBookmark size="1.2rem" />
            <span className="hidden md:inline">Tilanteet</span>
          </button>
        )}
        {ready && (
          <button type="button" onClick={() => setLayer('share')} aria-label="Jaa kuvana" title="Jaa kuvana" className={`${pill(false)} shrink-0 px-2.5 sm:px-3`}>
            <IconShare size="1.2rem" />
            <span className="hidden md:inline">Jaa</span>
          </button>
        )}
        <button type="button" onClick={onClose} aria-label="Sulje taulu" title="Sulje" className="press grid size-11 shrink-0 place-items-center rounded-xl bg-white/[0.07] ring-1 ring-white/15">
          <IconClose size="1.3rem" />
        </button>
      </header>

      {/* Puhelimella näkymä on yhtenä valitsimena kentän yläpuolella (PC:llä työkalurivillä). */}
      {ready && (
        <div className="flex items-center justify-center gap-2 px-3 pb-1.5 sm:hidden">
          <div className="grid min-w-0 max-w-[17rem] flex-1 grid-cols-3 gap-0.5 rounded-full bg-white/[0.07] p-0.5 ring-1 ring-white/10" role="group" aria-label="Näkymä">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setView(v.id)}
                aria-pressed={view === v.id}
                className={`hit press min-h-8 rounded-full text-xs font-semibold ${view === v.id ? 'bg-[#ffffff] text-[#0b1712]' : 'text-white/75'}`}
              >
                {v.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => setLayer('plays')} className="hit press inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full bg-white/[0.07] px-2.5 text-xs font-semibold ring-1 ring-white/15">
            <IconPlay size="0.95rem" /> Taktiikat
          </button>
        </div>
      )}

      <div ref={areaRef} className="relative min-h-0 flex-1 px-2 sm:px-4">
        {!ready ? (
          <p className="grid h-full place-items-center text-white/70">Ladataan…</p>
        ) : (
          <svg
            ref={svgRef}
            viewBox={viewBox.join(' ')}
            preserveAspectRatio="xMidYMid meet"
            className="h-full w-full touch-none select-none overflow-hidden"
            style={{ cursor: tool === 'erase' ? 'cell' : 'crosshair' }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            aria-label="Kenttä"
          >
            <g ref={pitchGroup} transform={portrait ? 'matrix(0,-1,1,0,0,150)' : undefined}>
              <clipPath id="tb-clip">
                <rect x={vb[0]} y={0} width={vb[2]} height={PITCH_H} rx={1.8} />
              </clipPath>
              {/* Puolikas näkymä: vain valittu pää näkyy, keskellä ja koko alueen korkuisena (PC:n leveä ruutu). */}
              <clipPath id="tb-view">
                <rect x={vb[0]} y={-6} width={vb[2]} height={PITCH_H + 12} />
              </clipPath>
              <g clipPath="url(#tb-clip)">
                <PitchMarkings />
              </g>
              <rect ref={pitchRect} x={0} y={0} width={150} height={PITCH_H} fill="none" />
              <g clipPath={view === 'full' ? undefined : 'url(#tb-view)'}>
                {board.strokes.map((s, i) => stroke(s, i))}
                {draft && stroke(draft, 'draft')}
                {onPitch.map((t) => token(t, t.x!, t.y!))}
                {dragged && drag && token(dragged, drag.x!, drag.y!, true)}
              </g>
            </g>
          </svg>
        )}
        {layer === 'saved' && (
          <SavedPanel
            teamName={teamRow ? displayTeamName(teamRow.name) : undefined}
            items={saved ?? []}
            current={current}
            name={name}
            onName={setName}
            replaces={replaces}
            onSave={() => void saveSituation()}
            onOpen={openSituation}
            onDelete={(s) => void removeSituation(s)}
            onClose={() => setLayer(null)}
          />
        )}
      </div>

      {ready && (
        <>
          {/* Vaihtopelaajat: veto kentälle tai napautus; kentältä vedetty alas palaa tänne. */}
          <div className="flex min-h-14 short:min-h-10 items-center gap-2 overflow-x-auto overscroll-x-contain px-3 py-1.5 short:py-0.5 sm:px-4" aria-label="Vaihdossa">
            <span className="shrink-0 text-2xs font-bold uppercase tracking-[0.18em] text-white/50">Vaihdossa</span>
            {bench.length === 0 ? (
              <span className="text-xs text-white/45">Vedä pelaaja tänne kentän alle</span>
            ) : (
              bench.map((t) => {
                const p = byId.get(t.id)!;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onPointerDown={(e) => startDrag(t.id, e, true)}
                    className="press flex h-11 short:h-9 shrink-0 touch-pan-x items-center gap-1.5 rounded-full bg-white/[0.08] pl-1 pr-3 text-sm font-semibold ring-1 ring-white/15"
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

          {/* Työkalut puhelimella: piirtotyökalut nimineen yhtenä palkkina (väri avautuu riviksi), toiminnot omana rivinään. */}
          <div className="relative border-t border-white/10 px-2 pb-2 pt-2 sm:hidden">
            {/* Värit avautuvat palkin yläpuolelle kentän päälle: taulun korkeus ei muutu, joten kenttä ei käänny. */}
            {colorOpen && (
              <div className="absolute bottom-full right-2 z-10 mb-1.5 flex gap-2.5 rounded-full bg-[#0f1d17]/95 p-1.5 shadow-2xl ring-1 ring-white/15 backdrop-blur-md" role="group" aria-label="Väri">
                {COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => pickColor(c.id)}
                    aria-pressed={color === c.id}
                    aria-label={c.label}
                    className={`press grid size-11 place-items-center rounded-full ${color === c.id ? 'ring-2 ring-white' : 'ring-1 ring-white/15'}`}
                  >
                    <span className="size-7 rounded-full" style={{ background: STROKE_COLOR[c.id] }} />
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-5 gap-1 rounded-2xl bg-white/[0.04] p-1 ring-1 ring-white/10" role="group" aria-label="Piirtotyökalut">
              {TOOLS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTool(t.id);
                    setColorOpen(false);
                  }}
                  aria-pressed={tool === t.id}
                  className={tile(tool === t.id)}
                >
                  {t.icon}
                  {t.label}
                </button>
              ))}
              <button type="button" onClick={() => setColorOpen((o) => !o)} aria-expanded={colorOpen} aria-label={`Väri: ${COLORS.find((c) => c.id === color)?.label}`} className={tile(colorOpen)}>
                <span className={`size-5 rounded-full ring-2 ${colorOpen ? 'ring-[#0b1712]/60' : 'ring-white/90'}`} style={{ background: STROKE_COLOR[color] }} />
                Väri
              </button>
            </div>
            <div className="mt-1 grid grid-cols-5 gap-1">
              <button type="button" onClick={undo} disabled={!history.current.length} className={act()}>
                <IconUndo size="1.15rem" />
                Kumoa
              </button>
              <button type="button" onClick={() => commit({ ...board!, opp: !board!.opp })} aria-pressed={board!.opp} className={act(board!.opp)}>
                <span className="my-0.5 size-3.5 rounded-full bg-[#1e293b] ring-2 ring-[#f8fafc]" />
                Vastustaja
              </button>
              <button type="button" onClick={() => commit(resetOwn(board!, own))} className={act()} aria-label="Palauta kokoonpano">
                <IconUsers size="1.15rem" />
                Palauta
              </button>
              <button type="button" onClick={() => commit(clearOwn(board!))} disabled={!ownOnPitch} className={act()} aria-label="Kaikki pelaajat vaihtoon">
                <IconToBench size="1.15rem" />
                Vaihtoon
              </button>
              <button type="button" onClick={() => commit({ ...board!, strokes: [] })} disabled={!board!.strokes.length} className={act()} aria-label="Pyyhi viivat">
                <IconTrash size="1.15rem" />
                Pyyhi
              </button>
            </div>
          </div>

          {/* Työkalut PC:llä ja tabletilla yhdellä rivillä */}
          <div className="hidden flex-wrap items-center justify-center sm:flex gap-x-3 short:gap-x-2 gap-y-2 border-t border-white/10 px-3 py-2.5 short:py-1">
            <div className="flex gap-1" role="group" aria-label="Työkalu">
              {TOOLS.map((t) => (
                <button key={t.id} type="button" onClick={() => setTool(t.id)} aria-pressed={tool === t.id} aria-label={t.label} title={t.label} className={pill(tool === t.id)}>
                  {t.icon}
                  <span className="hidden sm:inline short:hidden">{t.label}</span>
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
                  className={`press grid size-11 short:size-9 place-items-center rounded-full ${color === c.id ? 'ring-2 ring-white' : 'ring-1 ring-white/15'}`}
                >
                  <span className="size-6 short:size-5 rounded-full" style={{ background: STROKE_COLOR[c.id] }} />
                </button>
              ))}
            </div>
            <div className="flex gap-1">
              <button type="button" onClick={undo} disabled={!history.current.length} className={`${pill(false)} disabled:opacity-40`} aria-label="Kumoa" title="Kumoa">
                <IconUndo size="1.2rem" />
                <span className="hidden md:inline short:hidden">Kumoa</span>
              </button>
              <button type="button" onClick={() => commit({ ...board!, strokes: [] })} disabled={!board!.strokes.length} className={`${pill(false)} disabled:opacity-40`} aria-label="Pyyhi viivat" title="Pyyhi viivat">
                <IconTrash size="1.2rem" />
                <span className="hidden md:inline short:hidden">Pyyhi</span>
              </button>
              <button type="button" onClick={() => commit(resetOwn(board!, own))} className={pill(false)} aria-label="Palauta kokoonpano" title="Palauta kokoonpano: omat pelaajat peluutuksen paikoille">
                <IconUsers size="1.2rem" />
                <span className="hidden md:inline short:hidden">Palauta</span>
              </button>
              <button type="button" onClick={() => commit(clearOwn(board!))} disabled={!ownOnPitch} className={`${pill(false)} disabled:opacity-40`} aria-label="Kaikki pelaajat vaihtoon" title="Kaikki pelaajat pois kentältä vaihtoon">
                <IconToBench size="1.2rem" />
                <span className="hidden md:inline short:hidden">Vaihtoon</span>
              </button>
              <button type="button" onClick={() => commit({ ...board!, opp: !board!.opp })} aria-pressed={board!.opp} aria-label="Vastustaja" title="Vastustaja" className={pill(board!.opp)}>
                <span className="size-3.5 rounded-full bg-[#1e293b] ring-2 ring-[#f8fafc]" /> <span className="short:hidden">Vastustaja</span>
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
      {layer === 'plays' && <TacticPlays players={players} positions={positionsOf} placed={placed} segment={segment} suggested={playRoles} teamId={teamId} strip={strip} onClose={() => setLayer(null)} />}
      {layer === 'share' && board && (
        <ShareImageSheet
          open
          onClose={() => setLayer(null)}
          title="Jaa taulu"
          alt="Taktiikkataulun jakokuvan esikatselu"
          teamName={teamRow?.name}
          layer="z-[98]"
          render={async (o) => drawBoardImage({ kicker: 'Taktiikkataulu', title, sub: imageSub, view: board.view, tokens: imageTokens(), strokes: board.strokes }, o)}
          renderKey={JSON.stringify([board, shareNames, imageSub, title, players, [...positionsOf]])}
          fileName={`taulu-${(current ?? title).toLocaleLowerCase('fi').replace(/[^a-z0-9åäö]+/g, '-').replace(/^-|-$/g, '') || 'taulu'}.png`}
          prefsKey="boardSharePrefs"
        >
          <Switch on={shareNames} onChange={setShareNames} label="Näytä nimet" text="Kuva on julkinen, kun jaat sen. Ilman nimiä kuvassa ovat vain pelinumerot." />
        </ShareImageSheet>
      )}
    </div>,
    document.body,
  );
}

type SavedRow = { id: string; name: string; updatedAt: string };

/** Tallennetut tilanteet: tallennus nimellä, avaus ja poisto (taulun päällä; puhelimella alhaalla, PC:llä oikealla). */
function SavedPanel<T extends SavedRow>({
  teamName,
  items,
  current,
  name,
  onName,
  replaces,
  onSave,
  onOpen,
  onDelete,
  onClose,
}: {
  teamName?: string;
  items: T[];
  current?: string;
  name: string;
  onName: (v: string) => void;
  replaces: boolean;
  onSave: () => void;
  onOpen: (s: T) => void;
  onDelete: (s: T) => void;
  onClose: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    // PC:llä kirjoitus heti; puhelimella näppäimistö ei aukea itsestään.
    if (window.matchMedia?.('(pointer: fine)').matches) input.current?.focus();
  }, []);
  return (
    <div
      role="dialog"
      aria-label="Tilanteet"
      className="absolute inset-x-2 bottom-2 z-10 flex max-h-[min(30rem,85%)] flex-col rounded-2xl bg-[#0f1d17]/95 shadow-2xl ring-1 ring-white/15 backdrop-blur-md sm:inset-x-auto sm:bottom-auto sm:right-4 sm:top-0 sm:w-[22rem]"
    >
      <div className="flex items-center gap-2 px-4 pb-1 pt-3">
        <div className="min-w-0 flex-1">
          <div className="text-2xs font-bold uppercase tracking-[0.2em] text-white/50">Tilanteet</div>
          {teamName && <div className="truncate text-sm font-semibold">{teamName}</div>}
        </div>
        <button type="button" onClick={onClose} aria-label="Sulje tilanteet" className="press grid size-10 shrink-0 place-items-center rounded-xl bg-white/[0.07] ring-1 ring-white/15">
          <IconClose size="1.1rem" />
        </button>
      </div>
      <form
        className="flex gap-2 px-4 pt-2"
        onSubmit={(e) => {
          e.preventDefault();
          onSave();
        }}
      >
        <input
          ref={input}
          value={name}
          onChange={(e) => onName(e.target.value)}
          maxLength={TACTIC_BOARD_NAME_MAX}
          placeholder={current ? `esim. ${current}` : 'Nimi, esim. Kulmapotku'}
          aria-label="Tilanteen nimi"
          enterKeyHint="done"
          className="h-11 min-w-0 flex-1 rounded-xl bg-white/[0.07] px-3 text-base text-white ring-1 ring-white/15 placeholder:text-white/40 focus:outline-none focus:ring-2 focus:ring-white/60 sm:text-sm"
        />
        <button type="submit" disabled={!name.trim()} className="press h-11 shrink-0 rounded-xl bg-[#ffffff] px-4 text-sm font-semibold text-[#0b1712] disabled:opacity-40">
          {replaces ? 'Korvaa' : 'Tallenna'}
        </button>
      </form>
      <p className="px-4 pt-1.5 text-xs leading-snug text-white/55">Tallentaa merkit ja viivat joukkueelle. Tilanteet siirtyvät synkronoinnissa toiselle laitteelle.</p>
      <ul className="scroll-thin mt-2 min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {items.length === 0 ? (
          <li className="px-2 py-3 text-sm text-white/55">Ei vielä tallennettuja tilanteita.</li>
        ) : (
          items.map((s) => (
            <li key={s.id} className="flex items-center gap-1">
              <button type="button" onClick={() => onOpen(s)} className="press flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl px-2 text-left hover:bg-white/[0.06]">
                <IconBookmark size="1rem" />
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{s.name}</span>
                {current === s.name && <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-2xs text-white/70">auki</span>}
              </button>
              <button type="button" onClick={() => onDelete(s)} aria-label={`Poista: ${s.name}`} title="Poista" className="press grid size-11 shrink-0 place-items-center rounded-xl text-white/60 hover:bg-white/[0.06] hover:text-white">
                <IconTrash size="1.05rem" />
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
