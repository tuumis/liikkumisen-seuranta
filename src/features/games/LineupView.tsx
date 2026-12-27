// Peluutussuunnitelma (1.12.2026, vaihe 2): koko näytön näkymä tulevalle pelille tai turnaukselle. Valinnat
// (mukana, peliaika, vaihtoväli, muodostelma, maalivahdit, kehityskohteet), laskettu kokoonpano taulukkona
// (pelaajat × jaksot), käsin vaihto napauttamalla ja tulostettava penkkilista (ei taitotietoja).
// Avautuu pelin tiedoista, kun profiilin asetus "Valmennan joukkuetta" on päällä.

import { clockText } from '../../domain/clock';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTapGuard } from '../../ui/tapGuard';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo, type FixtureEntry } from '../../db/repositories';
import {
  computeLineup,
  fullGamePlayers,
  EMPHASIS_LABEL,
  FIELD_COUNT,
  formationLabel,
  formationsFor,
  gameLengthText,
  halfSegment,
  hasKeeper,
  intervalCandidates,
  LINES,
  limitChoices,
  limitIssues,
  lineupStats,
  lockConflicts,
  lockCrowding,
  parseFormation,
  parseGameFormations,
  resolveLocks,
  roleIn,
  segmentRanges,
  swapInSegment,
  WEIGHT_LABEL,
  type Emphasis,
  type Formation,
  type LineupGame,
  type PlayWeight,
  inGameOf,
  isAway,
  partGamesText,
} from '../../domain/lineup';
import { allPlaced, carrySides, clearSides, hasFixedSides, lineOf, placeSides, swapSides, type ShownOrder, type SideScope } from '../../domain/lineupSides';
import { displayTeamName } from '../../domain/opponent';
import { playerName, playerNumber, POSITION_SHORT, sortPlayers } from '../../domain/players';
import { defaultGameLength } from '../../domain/tournamentTime';
import { GAME_FORMATS, HOME_AWAY_LABEL } from '../../domain/football';
import type { FieldPosition, GameFormat, ISODate, Lineup, Player, Profile, UUID } from '../../domain/types';
import { useBackClose } from '../../ui/backClose';
import { useStoredChoice } from '../../ui/storedPref';
import { today } from '../../ui/today';
import { lineOrder, LineupSimulation, positionsFor, SIDE_SHORT, SIDE_TEXT, sideSpot, type SideSpot, type SimPlayer } from './LineupSimulation';
import { LineupPlanPrint } from './LineupPrint';
import { drawLineupImage, type LineupImage } from '../share/drawLineup';
import { ShareImageSheet } from '../share/ShareSheet';
import { usePrint } from '../share/PrintHost';
import { currentInstallPlatform } from '../settings/install';
import { gameSheet, gameSheetText, sheetTimes } from '../../domain/gameSheet';
import { KIND_OF_TYPE } from '../../domain/monthCalendar';
import { GameSheetPrint } from './GameSheetPrint';
import { plannedChanges } from '../../domain/gameClock';
import { actualAdjust, dayPointNow, loadSeasonRows, restartDay, saveReplan, seasonPriorOf } from './lineupEdit';
import { playPercent, type PlayRow } from '../../domain/lineupSeason';
import { NotesPanel } from './GameNotes';
import { GameClock } from './GameClock';
import { gamesOf } from './lineupShared';
import { GameWalkthroughSheet } from './GameWalkthrough';
import { TacticsBoard } from './TacticsBoard';
import { PlayersSheet, type PlayersSheetStart } from './PlayersSheet';
import { PlayersPanel } from './PlayersPanel';
import { LineupAttendance } from './LineupAttendance';
import { LineupLocks, lockedPlayers, lockIn, lockIssueText, lockText } from './LineupLocks';
import { IconBall, IconBoard, IconCalendarClock, IconChart, IconChevronDown, IconHistory, IconLock, IconNotebook, IconChevronLeft, IconChevronRight, IconClock, IconPlus, IconRepeat, IconShare, IconStopwatch, IconTarget, IconUsers } from '../../ui/icons';
import { Collapse, useCollapsible } from '../../ui/Collapse';
import { Button } from '../../ui/components';
import { Segmented, ToggleChip } from '../../ui/controls';
import { dayLabel } from '../../ui/format';
import { useToast } from '../../ui/Toast';
import { lockScroll, Sheet, unlockScroll } from '../../ui/Sheet';
import { Switch } from '../settings/DesktopSection';
import { currentReportPalette } from '../analysis/reportPalette';

// Samat värit kuin kentällä, pelikellossa ja tulosteissa (TOKEN_COLOR), vaaleampina (27.12.2026). Kiinteät arvot:
// sovelluksen teemaväri muuttaa green-sävyt, jolloin keskikenttä ja puolustus menivät sekaisin.
const ROLE_CLASS: Record<FieldPosition, string> = {
  gk: 'bg-[#fdeab8] text-[#5f3a05] dark:bg-[#4a3512] dark:text-[#fcd97a]',
  def: 'bg-[#d3e2fe] text-[#1b3a8f] dark:bg-[#1b3468] dark:text-[#c3d8ff]',
  mid: 'bg-[#dcf3ab] text-[#33500d] dark:bg-[#33480f] dark:text-[#d5f58e]',
  fwd: 'bg-[#fdd5dc] text-[#8f1034] dark:bg-[#561a2b] dark:text-[#ffc2cd]',
};
const ROLE_NAME: Record<FieldPosition, string> = { gk: 'Maalivahti', def: 'Puolustus', mid: 'Keskikenttä', fwd: 'Hyökkäys' };

type Selected = { game: number; seg: number; id: UUID };

/** Pelin muodostelma ensimmäisen jakson kentällisestä (myös käsin muokatussa), esim. "2-1-1". */
/** "Päivitetty 2.12. klo 14.05" suunnitelman muutosajasta (paikallinen aika). */
export function updatedLabel(iso: string): string | undefined {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  return `Päivitetty ${d.getDate()}.${d.getMonth() + 1}. klo ${d.getHours()}.${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Pituuden vaihtoehdot (min): yksi jakso ja puoliaika. */
const PERIOD_CHOICES = { 1: [10, 12, 15, 20, 25, 30, 40, 50, 60], 2: [10, 12, 15, 20, 25, 30, 35, 40, 45] } as const;
/** Puoliajan raja taulukossa. */
const HALF_BORDER = 'border-l-2 border-slate-400 pl-0.5';

const formationOf = (g: LineupGame): string => {
  const s = g.segments[0];
  return s ? `${s.def.length}-${s.mid.length}-${s.fwd.length}` : '';
};

export function LineupView({ profile, entry, onClose }: { profile: Profile; entry: FixtureEntry; onClose: () => void }) {
  const toast = useToast();
  // Napautussuoja (1.1.178): vierityksen aikana tai heti sen jälkeen osunut kosketus ei vaihda pelaajia.
  const guard = useTapGuard();
  const planId = entry.plan.id;
  const teams = useLiveQuery(() => repo.listTeams(profile.id), [profile.id]);
  const team = teams?.find((t) => t.id === entry.fixture?.teamId) ?? (teams?.length === 1 ? teams[0] : undefined);
  const stored = useLiveQuery(async () => ({ row: await repo.getLineup(planId) }), [planId]);
  const playersRaw = useLiveQuery(() => (team ? repo.listPlayers(team.id) : Promise.resolve([] as Player[])), [team?.id]);
  const players = useMemo(() => (playersRaw ? sortPlayers(playersRaw, profile) : undefined), [playersRaw, profile]);
  const [selected, setSelected] = useState<Selected | null>(null);
  // Valintapaneeli PC:llä auki tai pienennettynä kuvakekiskoksi (1.1.153); valinta muistetaan laitteella.
  const [panelState, setPanelState] = useStoredChoice<'open' | 'closed'>('lineupPanel', ['open', 'closed'], 'open');
  const panelOpen = panelState === 'open';
  const setPanelOpen = (o: boolean) => setPanelState(o ? 'open' : 'closed');
  const [focusSection, setFocusSection] = useState<string | null>(null);
  const [clockOpen, setClockOpen] = useState(false);
  // Taktiikkataulu (1.1.157).
  const [boardOpen, setBoardOpen] = useState(false);
  // Taulukko tai kentän simulaatio (1.12.2026); valinta muistetaan laitteella.
  const [view, setView] = useStoredChoice<'table' | 'pitch'>('lineupView', ['table', 'pitch'], 'table');
  // Taulukko peleittäin (8.12.2026): kaikki pelit rinnakkain tai yksi peli leveänä; valinta muistetaan laitteella.
  const [tableMode, setTableMode] = useStoredChoice<'all' | 'game'>('lineupTable', ['all', 'game'], 'all');
  const [tableGame, setTableGame] = useState<number | null>(null);
  const ensured = useRef(false);

  useBackClose(true, onClose);
  // Pelaajien muokkaus peluutuksen päällä (1.1.152); auki ollessa Escape sulkee vain paneelin.
  const [playersSheet, setPlayersSheet] = useState<PlayersSheetStart | null>(null);
  // Koko joukkueen Pelaajat-näkymä peluutuksen päällä (2.12.2026).
  const [playersPanel, setPlayersPanel] = useState(false);
  // Jaa ja tulosta (1.1.153): PDF-suunnitelma, penkkilista ja jakokuva pelistä.
  const [outOpen, setOutOpen] = useState(false);
  const [printMode, setPrintMode] = useState<'bench' | 'plan' | 'list'>('bench');
  const [shareGame, setShareGame] = useState<number | null>(null);
  // Jakokuvan nimet oletuksena pois; valinta muistetaan laitteella (auditoinnin L4).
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
  // Pohja (1.1.153, vaihe 4d): aiemman peluutuksen asetukset uuteen.
  const [templateOpen, setTemplateOpen] = useState(false);
  // Pelimuistiinpanon muokkaus (1.1.153, vaihe 4e); auki ollessa Escape peruu vain muokkauksen.
  const [noteEdit, setNoteEdit] = useState<UUID | null>(null);
  // Pelin kulku selkokielellä (1.1.207): avattavan pelin numero.
  const [walkGame, setWalkGame] = useState<number | null>(null);
  const sheetOpen = useRef(false);
  // Pelikello ja taulu hoitavat Escapen itse (muuten peluutus sulkeutuisi niiden alta).
  sheetOpen.current = playersSheet !== null || playersPanel || outOpen || shareGame !== null || templateOpen || noteEdit !== null || clockOpen || boardOpen || walkGame !== null;
  useEffect(() => {
    document.body.classList.add('print-report-open');
    // Kaappausvaiheessa: Escape sulkee vain tämän näkymän, ei alla olevaa pelin tiedot -paneelia.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || sheetOpen.current) return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.body.classList.remove('print-report-open');
      window.removeEventListener('keydown', onKey, true);
    };
  }, [onClose]);
  // Oma lapsi tarvitsee pelaajarivin peluutukseen.
  useEffect(() => {
    if (team && !team.coached && playersRaw && !playersRaw.some((p) => p.self) && !ensured.current) {
      ensured.current = true;
      void repo.ensureSelfPlayer(team.id);
    }
  }, [team, playersRaw]);

  const lineup = stored?.row;
  // Oliko suunnitelma jo tehty, kun näkymä avattiin (27.12.2026): silloin puhelimella näkyy ensin suunnitelma ja
  // valintojen osiot ovat kiinni. Ei muutu kesken: ensimmäinen valinta laskee suunnitelman, eivätkä valinnat saa sulkeutua.
  const readyRef = useRef<boolean | null>(null);
  if (readyRef.current === null && stored) readyRef.current = !!stored.row?.games.length;
  const wasReady = readyRef.current === true;
  const [phonePanel, setPhonePanel] = useState<boolean | null>(null);
  const phoneOpen = (phonePanel ?? !wasReady) || !lineup?.games.length;
  const headerRef = useRef<HTMLDivElement>(null);
  const showPlan = () => {
    setPhonePanel(false);
    requestAnimationFrame(() => headerRef.current?.parentElement?.scrollTo({ top: 0 }));
  };
  const format: GameFormat | undefined = entry.fixture?.format ?? team?.format ?? lineup?.format;
  const games = gamesOf(entry);
  // Pituus pelin tiedoista tai pelimuodon oletus. Yksittäisen pelin oletus on puoliajan pituus, turnauspelin koko pelin.
  const baseLen = entry.fixture?.gameLengthMin ?? defaultGameLength(format);
  const defaultPart = (periods: Lineup['periods']) => (periods !== 2 || (games.length === 1 && entry.fixture?.gameLengthMin === undefined) ? baseLen : Math.floor(baseLen / 2));
  const partOf = (s: Pick<Lineup, 'periods' | 'periodMin'>) => s.periodMin ?? defaultPart(s.periods);
  const lengthOf = (s: Pick<Lineup, 'periods' | 'periodMin'>) => partOf(s) * (s.periods ?? 1);
  // Puoliajat (27.12.2026): vaihtovälit ja rajat sovitetaan puoliajan pituuteen.
  const halves = lineup?.periods === 2;
  const partLen = partOf(lineup ?? {});
  const gameLen = lengthOf(lineup ?? {});
  const lengthText = halves ? `2 × ${partLen} min` : `${gameLen} min`;
  const byId = useMemo(() => new Map((players ?? []).map((p) => [p.id, p])), [players]);
  const present = (lineup?.present ?? players?.map((p) => p.id) ?? []).filter((id) => byId.has(id));
  const presentPlayers = (players ?? []).filter((p) => present.includes(p.id));
  const name = (id: UUID) => {
    const p = byId.get(id);
    return p ? playerName(p, profile) : '?';
  };
  const numberOf = (id: UUID) => {
    const p = byId.get(id);
    return p ? playerNumber(p, profile) : undefined;
  };

  type Settings = Pick<Lineup, 'present' | 'left' | 'gameAway' | 'weights' | 'intervalMin' | 'formation' | 'gameFormations' | 'keepers' | 'keepers2' | 'periods' | 'periodMin' | 'emphasis' | 'locks' | 'gameLocks' | 'develop' | 'format' | 'season' | 'restEach' | 'maxStint' | 'maxBench'>;
  const current: Settings = {
    present,
    left: lineup?.left,
    gameAway: lineup?.gameAway,
    weights: lineup?.weights,
    intervalMin: lineup?.intervalMin,
    formation: lineup?.formation,
    keepers: lineup?.keepers,
    keepers2: lineup?.keepers2,
    periods: lineup?.periods,
    periodMin: lineup?.periodMin,
    emphasis: lineup?.emphasis,
    gameFormations: lineup?.gameFormations,
    locks: lineup?.locks,
    gameLocks: lineup?.gameLocks,
    develop: lineup?.develop ?? true,
    format: lineup?.format,
    season: lineup?.season,
    restEach: lineup?.restEach,
    maxStint: lineup?.maxStint,
    maxBench: lineup?.maxBench,
  };
  // Kauden aiemmat peluutukset (1.1.153, vaihe 4c): näkyvät Kausi-osiossa ja tasaavat, kun valinta on päällä.
  const season = useLiveQuery(() => (team ? loadSeasonRows(planId, team.id) : Promise.resolve(new Map<UUID, PlayRow>())), [planId, team?.id]);
  const seasonCount = season ? Math.max(0, ...[...season.values()].map((r) => r.days)) : 0;
  const templates = useLiveQuery(() => (team ? repo.listTeamLineups(planId, team.id) : Promise.resolve([])), [planId, team?.id]);

  /** Laskee ja tallentaa; käsin tehdyt muutokset korvautuvat (Kumoa palauttaa). */
  /** Pelikellon kohta: päivä on alkanut, joten muutokset koskevat vain loppupäivää (1.1.153). */
  const midDay = () => dayPointNow(lineup, planId);
  // Lukittu suunnitelma (1.1.198): vahingossa tehty napautus ei muuta tehtyä suunnitelmaa.
  const locked = !!lineup?.locked;
  const lockedNote = () => toast('Suunnitelma on lukittu. Avaa lukitus, jos haluat muuttaa sitä.');
  async function setLocked(on: boolean) {
    if (!lineup) return;
    setSelected(null);
    await repo.updateLineup(planId, (cur) => ({ ...(cur ?? lineup), locked: on ? true : undefined }));
    toast(on ? 'Suunnitelma lukittu' : 'Lukitus avattu');
  }

  async function recompute(next: Settings) {
    if (!team) return;
    if (locked) return lockedNote();
    const fmt = entry.fixture?.format ?? team.format ?? next.format;
    if (!fmt) return;
    const at = midDay();
    if (at && lineup && players) {
      const prev = lineup;
      try {
        await saveReplan(lineup, players, fmt, at, next);
        toast('Loppupäivä laskettiin uudelleen; pelattu osa pysyi ennallaan', { label: 'Kumoa', run: () => void repo.saveLineup(prev) });
      } catch (e) {
        toast(e instanceof Error ? e.message : String(e));
      }
      return;
    }
    next = { ...next, left: undefined };
    const ps = (players ?? []).filter((p) => next.present.includes(p.id));
    const lengths = games.map(() => lengthOf(next));
    const formation = parseFormation(next.formation, fmt);
    const r = computeLineup({
      players: ps,
      away: next.gameAway,
      weights: next.weights,
      games: lengths,
      format: fmt,
      intervalMin: next.intervalMin,
      formation,
      gameFormations: parseGameFormations(next.gameFormations, fmt),
      keepers: next.keepers?.map((k) => k ?? undefined),
      halves: next.periods === 2,
      keepers2: next.keepers2?.map((k) => k ?? undefined),
      emphasis: next.emphasis?.map((e) => e ?? undefined),
      locks: resolveLocks(next.locks, next.gameLocks, lengths.length),
      develop: next.develop,
      restEach: next.restEach,
      maxStint: next.maxStint,
      maxBench: next.maxBench,
      ...(next.season && season ? seasonPriorOf(season, ps.map((p) => p.id), lengths, fmt) : {}),
    });
    const prev = lineup;
    const kept = carrySides(prev?.games ?? [], r.games);
    try {
      // Tuoreimman rivin päälle: muistiinpanot säilyvät; päivä ei ole alkanut, joten toteumaa ja edistymistä ei ole.
      const teamId = team.id;
      await repo.updateLineup(planId, (cur) => ({
        ...cur,
        plannedSessionId: planId,
        teamId,
        ...next,
        formation: formation ? next.formation : undefined,
        gameLengths: lengths,
        games: kept.games,
        edited: false,
        actual: undefined,
        progress: undefined,
      }));
      if (prev?.edited) toast('Suunnitelma laskettiin uudelleen; käsin tehdyt vaihdot korvautuivat', { label: 'Kumoa', run: () => void repo.saveLineup(prev) });
      else if (prev && kept.lost) toast('Suunnitelma laskettiin uudelleen; osa käsin valituista laidoista palautui automaattisiksi', { label: 'Kumoa', run: () => void repo.saveLineup(prev) });
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    }
  }
  const change = (patch: Partial<Settings>) => void recompute({ ...current, ...patch });

  /** Kaikki pelaajat mukaan tai kaikki pois yhdellä painalluksella (26.12.2026); painotukset ja lukitukset säilyvät. */
  async function selectPlayers(ids: UUID[], text: string) {
    if (locked) return lockedNote();
    const prev = lineup;
    const before = current;
    await recompute({ ...current, present: ids, left: undefined });
    toast(text, { label: 'Kumoa', run: () => void (prev ? repo.saveLineup(prev) : recompute(before)) });
  }

  /** Pohjaksi aiempi peluutus: pelaajat (jotka yhä joukkueessa), painotukset, vaihtoväli, muodostelma ja valinnat. */
  async function applyTemplate(t: Lineup, label: string) {
    const ids = new Set((players ?? []).map((p) => p.id));
    const present = t.present.filter((id) => ids.has(id));
    const weights = Object.fromEntries(Object.entries(t.weights ?? {}).filter(([id]) => ids.has(id)));
    // Kaikkien pelien lukitukset siirtyvät pohjasta (pelaajan paikka); pelikohtaiset eivät (eri pelit).
    const locks = Object.fromEntries(Object.entries(t.locks ?? {}).filter(([id, v]) => ids.has(id) && v));
    const fmt = format ?? t.format;
    // Pelin pituus siirtyy pohjasta, kun pelejä on yhtä monta (sarjapelistä sarjapeliin, turnauksesta turnaukseen).
    const length = t.games.length === games.length && (t.periods || t.periodMin) ? { periods: t.periods, periodMin: t.periodMin } : { periods: current.periods, periodMin: current.periodMin };
    const interval = t.intervalMin === 0 || (t.intervalMin !== undefined && intervalCandidates(partOf(length)).includes(t.intervalMin)) ? t.intervalMin : undefined;
    const formation = fmt && t.formation && parseFormation(t.formation, fmt) ? t.formation : undefined;
    const prev = lineup;
    setTemplateOpen(false);
    await recompute({
      ...current,
      present: present.length ? present : current.present,
      left: undefined,
      gameAway: undefined,
      weights: Object.keys(weights).length ? weights : undefined,
      intervalMin: interval,
      formation,
      ...length,
      keepers: undefined,
      keepers2: undefined,
      emphasis: undefined,
      gameFormations: undefined,
      locks: Object.keys(locks).length ? locks : undefined,
      gameLocks: undefined,
      develop: t.develop,
      season: t.season,
      restEach: t.restEach,
      maxStint: t.maxStint,
      maxBench: t.maxBench,
      format: current.format ?? t.format,
    });
    toast(`Pohjana ${label}`, prev ? { label: 'Kumoa', run: () => void repo.saveLineup(prev) } : undefined);
  }
  const templateLabel = (t: { date: ISODate; eventName?: string; opponent?: string }) =>
    `${t.eventName ?? (t.opponent ? `vs ${displayTeamName(t.opponent)}` : 'Peli')} ${dayLabel(t.date)}`;

  // Ehdotusten perustelut lasketaan näkyviin (samat valinnat kuin tallennetussa).
  const preview = useMemo(() => {
    if (!format || !presentPlayers.length) return undefined;
    return computeLineup({
      players: presentPlayers,
      away: current.gameAway,
      weights: current.weights,
      games: games.map(() => gameLen),
      format,
      intervalMin: current.intervalMin,
      formation: parseFormation(current.formation, format),
      keepers: current.keepers?.map((k) => k ?? undefined),
      halves,
      keepers2: current.keepers2?.map((k) => k ?? undefined),
      emphasis: current.emphasis?.map((e) => e ?? undefined),
      locks: resolveLocks(current.locks, current.gameLocks, games.length),
      develop: current.develop,
      restEach: current.restEach,
      maxStint: current.maxStint,
      maxBench: current.maxBench,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [format, presentPlayers.map((p) => p.id).join(), JSON.stringify(current), gameLen, games.length]);

  const plan: LineupGame[] | undefined = lineup?.games;
  // Pelikohtaiset poissaolot (27.12.2026): kuka on mukana missäkin pelissä.
  const gameAway = games.length > 1 ? current.gameAway : undefined;
  const awayIn = (gi: number, id: UUID) => isAway(gameAway, gi, id);
  const partText = (id: UUID) => partGamesText(gameAway, games.length, id);
  const partPlayers = presentPlayers.filter((p) => partText(p.id));
  const stats = plan ? lineupStats(plan, presentPlayers, current.weights, current.restEach, current.maxStint, gameAway) : undefined;
  // Vaihteluväli koko päivän mukana olevista; osan päivää mukana olevat kerrotaan erikseen.
  const wholeDay = partPlayers.length < presentPlayers.length ? presentPlayers.filter((p) => !partPlayers.includes(p)) : presentPlayers;
  const fieldMins = stats ? wholeDay.map((p) => stats.totals.get(p.id)!.field) : [];

  async function swap(sel: Selected, other: UUID) {
    if (!lineup) return;
    if (locked) return lockedNote();
    const sameLine = (s: LineupGame['segments'][number] | undefined) => !!s && !!lineOf(s, sel.id) && lineOf(s, sel.id) === lineOf(s, other);
    await repo.updateLineup(planId, (cur) => {
      const base = cur ?? lineup;
      const games = base.games.map((g, gi) => (gi !== sel.game ? g : { ...g, segments: g.segments.map((s, si) => (si !== sel.seg ? s : sameLine(s) ? swapSides(s, sel.id, other, shownOrder(base)) : swapInSegment(s, sel.id, other))) }));
      // Saman linjan pelaajat vaihtavat vain laitaa: kokoonpano ei muutu.
      return { ...base, games, edited: base.edited || !sameLine(base.games[sel.game]?.segments[sel.seg]) };
    });
    setSelected(null);
  }

  const midDayNow = midDay();
  // Toteuma pelatuista peleistä (pelikellon kuittaukset), 1.1.153.
  const adjust = lineup && midDayNow ? actualAdjust(lineup, midDayNow.game) : {};
  const pal = currentReportPalette();
  const title = entry.fixture?.eventName ?? (entry.fixture?.opponent ? `vs ${displayTeamName(entry.fixture.opponent)}` : 'Peli');
  const when = dayLabel(entry.plan.date);
  // Tulosteisiin ja jakokuvaan suunnitelman muutosaika, jotta vanhentunut paperi huomataan (auditoinnin L9).
  const stamp = lineup ? updatedLabel(lineup.updatedAt) : undefined;
  const startPrint = usePrint();
  const print = async (mode: 'bench' | 'plan' | 'list') => {
    setOutOpen(false);
    setPrintMode(mode);
    // Numerot Bebas-fontilla: ladataan ennen tulostusta, ja sivu piirretään valitulla sisällöllä.
    await document.fonts?.load('1em "Bebas Neue"').catch(() => undefined);
    await new Promise((r) => setTimeout(r, 350));
    // Selaimen oma tulostus (Ctrl+P) tulostaa jatkossa taas penkkilistan (auditoinnin L5).
    startPrint(`${mode === 'list' ? 'Pelit ja pelaajat' : 'Peluutus'} ${title} ${entry.plan.date}`, () => setPrintMode('bench'));
  };

  const formations = format ? formationsFor(format) : [];
  const times = games.map((_, i) => entry.fixture?.games?.[i]?.time ?? (i === 0 ? entry.plan.startTime : undefined));
  const simPlayers: SimPlayer[] = presentPlayers.map((p) => ({ id: p.id, name: playerName(p, profile), number: playerNumber(p, profile), foot: p.foot, inverted: p.inverted, side: lineup?.sides?.[p.id] }));
  // Pelit ja pelaajat (27.12.2026): perustiedot ja pelaajalista ilman kokoonpanoa.
  const sheet = gameSheet({
    title,
    when,
    team: team ? displayTeamName(team.name) : undefined,
    series: entry.fixture?.series,
    format,
    times: sheetTimes(
      KIND_OF_TYPE[entry.plan.activityTypeId] ?? 'game',
      entry.plan,
      entry.fixture,
      games.map((_, i) => ({ time: entry.fixture?.games?.[i]?.time, minutes: plan?.[i] ? plan[i].segments.reduce((s, x) => s + x.minutes, 0) : gameLen })),
    ),
    location: entry.fixture?.location,
    games: games.map((g, i) => {
      const row = entry.fixture?.games?.[i];
      const ha = row?.homeAway ?? (games.length === 1 ? entry.fixture?.homeAway : undefined);
      return { name: g.label, time: times[i], location: row?.location, homeAway: ha && HOME_AWAY_LABEL[ha], length: plan?.[i] ? gameLengthText(plan[i]) : lengthText };
    }),
    players: simPlayers.map((p) => ({ ...p, games: partText(p.id) })),
  });
  const onPhone = currentInstallPlatform() !== 'desktop';
  // Ei odotuksia ennen jakoa: iPhone vaatii jaon suoraan napautuksesta.
  const shareText = () => {
    const text = gameSheetText(sheet);
    const copy = () =>
      navigator.clipboard
        ?.writeText(text)
        .then(() => toast('Lista kopioitu', undefined, 'success'))
        .catch(() => toast('Kopiointi ei onnistunut'));
    if (onPhone && navigator.share) {
      navigator.share({ text }).catch((e: unknown) => {
        if (!(e instanceof DOMException && e.name === 'AbortError')) void copy();
      });
    } else void copy();
  };
  const simById = new Map(simPlayers.map((p) => [p.id, p]));
  const simOrder = new Map(simPlayers.map((p, i) => [p.id, i]));
  // Yhden pelin taulukko: valittu peli tai pelipäivänä käynnissä oleva peli.
  const shownGame = plan ? Math.min(plan.length - 1, Math.max(0, tableGame ?? (lineup?.progress && lineup.progress.date === today() ? lineup.progress.game : 0))) : 0;
  const wide = !!plan && (plan.length === 1 || tableMode === 'game');
  const shownIdx = plan ? (plan.length > 1 && tableMode === 'game' ? [shownGame] : plan.map((_, gi) => gi)) : [];
  const gameField = (g: LineupGame, id: UUID) => g.segments.reduce((a, s) => a + (LINES.some((l) => s[l].includes(id)) ? s.minutes : 0), 0);
  const footText = (id: UUID) => {
    const p = presentPlayers.find((x) => x.id === id);
    if (!p?.foot || p.foot === 'both') return p?.foot === 'both' ? 'molemmat jalat' : undefined;
    return `${p.foot === 'left' ? 'vasen' : 'oikea'} jalka${p.inverted ? ', käänteinen laituri' : ''}`;
  };
  /** Linjan järjestys vasemmalta oikealle peluutuksen laidoilla (päivän laidat ja jaksojen käsin asetetut). */
  const shownOrder = (l: Pick<Lineup, 'sides'>): ShownOrder => {
    const by = new Map(simPlayers.map((p) => [p.id, { ...p, side: l.sides?.[p.id] }]));
    return (s, line) => lineOrder(s, line, by, simOrder);
  };
  /**
   * Laita käsin (27.12.2026): napautettu jakso, koko peli tai kaikki pelit. Linjan toinen pelaaja siirtyy vastapuolelle.
   * Kaikki pelit muistetaan myös päivän laitana (Lineup.sides), joten se pysyy uudelleenlaskennassa. Ei muuta kokoonpanoja.
   */
  async function setSide(id: UUID, spot: SideSpot, scope: SideScope) {
    if (!lineup) return;
    if (locked) return lockedNote();
    await repo.updateLineup(planId, (cur) => {
      const base = cur ?? lineup;
      const games = placeSides(base.games, id, spot, scope, shownOrder(base));
      if (scope.game !== undefined) return { ...base, games };
      const sides = { ...(base.sides ?? {}) };
      if (spot === 'center') delete sides[id];
      else sides[id] = spot;
      return { ...base, games, sides };
    });
    if (scope.seg === undefined) toast(`${name(id)}: ${SIDE_TEXT[spot]} ${scope.game === undefined ? 'kaikissa peleissä' : 'koko pelissä'}`, undefined, 'success');
  }
  async function resetSides() {
    if (!lineup) return;
    if (locked) return lockedNote();
    const prev = lineup;
    await repo.updateLineup(planId, (cur) => ({ ...(cur ?? prev), games: clearSides((cur ?? prev).games), sides: undefined }));
    toast('Kaikki laidat ovat taas vahvemman jalan mukaan', { label: 'Kumoa', run: () => void repo.saveLineup(prev) });
  }
  const lineupImageOf = (g: LineupGame, gi: number): LineupImage => {
    const order = new Map(simPlayers.map((p, i) => [p.id, i]));
    const here = inGameOf(simPlayers, gameAway, gi);
    const pos = g.segments[0] ? positionsFor(g.segments[0], here, order) : new Map();
    const byPid = new Map(simPlayers.map((p) => [p.id, p]));
    const tag = (id: UUID) => {
      const p = byPid.get(id);
      if (!p) return '?';
      return shareNames ? `${p.number !== undefined ? `${p.number} ` : ''}${p.name}` : p.number !== undefined ? `#${p.number}` : p.name.slice(0, 1);
    };
    return {
      kicker: games.length > 1 ? `Peluutus · Peli ${gi + 1} / ${games.length}` : 'Peluutus',
      title: games.length > 1 ? (games[gi]?.label.replace(/^Peli \d+ · /, '') ?? title) : title,
      sub: [when, times[gi] ? `klo ${clockText(times[gi]!)}` : undefined, team ? displayTeamName(team.name) : undefined].filter(Boolean).join(' · '),
      formation: g.segments[0] ? formationOf(g) : '',
      stamp,
      tokens: here.flatMap((p) => {
        const at = pos.get(p.id);
        return at ? [{ label: p.number !== undefined ? String(p.number) : p.name.slice(0, 1), name: shareNames ? p.name : undefined, role: at.role, x: at.x, y: at.y }] : [];
      }),
      changes: plannedChanges(g).map((c) => ({
        minute: c.minute,
        text: [
          c.half ? 'Puoliaika' : '',
          c.change.outs.length ? `Ulos ${c.change.outs.map(tag).join(', ')}` : '',
          c.change.ins.length ? `Sisään ${c.change.ins.map((x) => `${tag(x.id)} (${POSITION_SHORT[x.role]})`).join(', ')}` : '',
          c.change.moves.length ? `Paikka: ${c.change.moves.map((m) => `${tag(m.id)} ${POSITION_SHORT[m.from]}→${POSITION_SHORT[m.to]}`).join(', ')}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
      })),
    };
  };
  const intervalChoices = intervalCandidates(partLen).filter((i) => i > 0);

  // Osioiden yhteenvedot otsikkoriville ja pienennetyn paneelin kuvakkeille (1.1.153).
  const weighted = present.filter((id) => current.weights?.[id]).length;
  const firstSeg = (plan ?? preview?.games)?.[0]?.segments;
  const suggestedInterval = firstSeg && firstSeg.length > (halves ? 2 : 1) ? firstSeg[0].minutes : undefined;
  const noSubsText = halves ? 'Vain puoliajalla' : 'Ei vaihtoja';
  const formationNow = [...new Set((plan ?? preview?.games ?? []).map(formationOf).filter(Boolean))].join(' / ');
  const emphasized = (current.emphasis ?? []).filter(Boolean).length;
  const fixedKeepers = games.filter((_, i) => current.keepers?.[i] || (halves && current.keepers2?.[i])).length;
  const fixedFormations = format ? (parseGameFormations(current.gameFormations, format) ?? []).filter(Boolean).length : 0;
  // Lukitut paikat (1.1.173): yhteenveto ja rikkeet (lukitus ei toteutunut, esim. pelaajia ei riittänyt tai käsin vaihdettu).
  const lockedIds = lockedPlayers(current.locks, current.gameLocks, presentPlayers.map((p) => p.id), games.length);
  const lockSummary = (() => {
    if (!lockedIds.length) return 'Ei lukituksia';
    const perGame = !!current.gameLocks?.some(Boolean);
    if (lockedIds.length <= 2 && !perGame) return lockedIds.map((id) => `${name(id)} ${lockText(lockIn(current.locks, undefined, 0, id))}`.trim()).join(' · ');
    return `${lockedIds.length} ${lockedIds.length === 1 ? 'pelaaja' : 'pelaajaa'}${perGame ? ' · pelikohtaisia' : ''}`;
  })();
  // Kesken päivän vain jäljellä oleva osa: pelattua ei voi enää muuttaa.
  const lockable = (id: UUID) => present.includes(id) && !current.left?.includes(id);
  const planLocks = plan ? resolveLocks(current.locks, current.gameLocks, plan.length)?.map((m, gi) => m && Object.fromEntries(Object.entries(m).filter(([id]) => lockable(id) && !awayIn(gi, id)))) : undefined;
  const lockIssues = plan ? lockConflicts(plan, planLocks, midDayNow).filter((c) => c.reason !== 'keeperTaken' || (format && hasKeeper(format))) : [];
  // Kaikki käyvät vaihdossa (8.12.2026): ketkä ovat silti kentällä koko pelin (vaihtopelaajia liian vähän tai käsin vaihdettu).
  // Kesken päivän lähteneet eivät kasvata vaihtopelaajien määrää (ei aiheetonta ilmoitusta).
  const restIssues = plan && current.restEach ? fullGamePlayers(plan, presentPlayers.filter((p) => !current.left?.includes(p.id)).map((p) => p.id), gameAway) : [];
  // Rajat (27.12.2026): pisimmät yhtäjaksoiset ajat, jotka silti ylittävät rajan. Ilman vaihtoja raja ei ole käytössä.
  const limitOver = plan && current.intervalMin !== 0 ? limitIssues(plan, presentPlayers.filter((p) => !current.left?.includes(p.id)).map((p) => p.id), current.maxStint, current.maxBench, gameAway) : [];
  const limitWorst = (['field', 'bench'] as const)
    .map((kind) => ({ kind, min: Math.max(0, ...limitOver.filter((r) => r.kind === kind).map((r) => r.minutes)) }))
    .filter((x) => x.min)
    .map((x) => `${x.min} min ${x.kind === 'field' ? 'kentällä' : 'vaihdossa'}`)
    .join(' ja ');
  const limitOptions = (value: number | undefined) => [...new Set([...limitChoices(partLen, current.intervalMin), ...(value ? [value] : [])])].sort((a, b) => a - b);
  const limitText = (l: Pick<Lineup, 'maxStint' | 'maxBench'>) => l.maxStint && l.maxBench ? [`rajat ${l.maxStint} / ${l.maxBench} min`] : [l.maxStint ? `kentällä enint. ${l.maxStint} min` : '', l.maxBench ? `vaihdossa enint. ${l.maxBench} min` : ''].filter(Boolean);
  const ICON = '1.3rem';
  const railItems: { id: string; title: string; short: string; summary: string; icon: ReactNode }[] = [
    {
      id: 'players',
      title: 'Pelaajat',
      short: 'Pelaajat',
      summary: `${present.length - (current.left?.length ?? 0)}/${players?.length ?? 0} mukana${current.left?.length ? ` · ${current.left.length} lähti` : ''}`,
      icon: <IconUsers size={ICON} />,
    },
    ...(games.length > 1
      ? [
          {
            id: 'attendance',
            title: 'Mukana peleissä',
            short: 'Mukana',
            summary: !partPlayers.length ? 'Kaikki joka pelissä' : partPlayers.length <= 2 ? partPlayers.map((p) => `${playerName(p, profile)} ${partText(p.id)}`).join(' · ') : `${partPlayers.length} pelaajaa osan päivästä`,
            icon: <IconCalendarClock size={ICON} />,
          },
        ]
      : []),
    { id: 'length', title: 'Pelin pituus', short: 'Pituus', summary: halves ? `2 puoliaikaa · ${lengthText}` : `Yksi jakso · ${lengthText}`, icon: <IconStopwatch size={ICON} /> },
    { id: 'weights', title: 'Peliaika', short: 'Peliaika', summary: weighted ? `Painotettu · ${weighted}` : 'Tasan kaikille', icon: <IconClock size={ICON} /> },
    {
      id: 'season',
      title: 'Kausi',
      short: 'Kausi',
      summary: current.season ? `Tasaus päällä · ${seasonCount} aiempaa` : seasonCount ? `${seasonCount} aiempaa peluutusta` : 'Ei aiempia peluutuksia',
      icon: <IconChart size={ICON} />,
    },
    {
      id: 'interval',
      title: 'Vaihtoväli',
      short: 'Vaihdot',
      summary: [current.intervalMin === 0 ? noSubsText : current.intervalMin ? `${current.intervalMin} min` : `Ehdotus${suggestedInterval ? ` · ${suggestedInterval} min` : ''}`, current.restEach && current.intervalMin !== 0 ? 'kaikki vaihdossa' : '', ...(current.intervalMin !== 0 ? limitText(current) : [])]
        .filter(Boolean)
        .join(' · '),
      icon: <IconRepeat size={ICON} />,
    },
    ...(format
      ? [
          { id: 'formation', title: 'Muodostelma', short: 'Muoto', summary: current.formation ?? `Ehdotus${formationNow ? ` · ${formationNow}` : ''}`, icon: <IconTarget size={ICON} /> },
          {
            id: 'games',
            title: 'Pelit',
            short: 'Pelit',
            summary: [`${games.length} ${games.length === 1 ? 'peli' : 'peliä'}`, fixedFormations ? `muodostelma ${fixedFormations}` : '', emphasized ? `painotus ${emphasized}` : '', fixedKeepers ? `MV ${fixedKeepers}` : ''].filter(Boolean).join(' · '),
            icon: <IconBall size={ICON} />,
          },
        ]
      : []),
    ...(format ? [{ id: 'locks', title: 'Lukitut paikat', short: 'Lukot', summary: lockSummary, icon: <IconLock size={ICON} /> }] : []),
    {
      id: 'notes',
      title: 'Muistiinpanot',
      short: 'Muistiot',
      summary: (() => {
        const n = present.filter((id) => lineup?.notes?.[id]).length;
        return n ? `${n} pelaajalle` : 'Ei muistiinpanoja';
      })(),
      icon: <IconNotebook size={ICON} />,
    },
  ];
  const railById = Object.fromEntries(railItems.map((r) => [r.id, r])) as Record<string, (typeof railItems)[number]>;

  const dayRunning = midDayNow && lineup ? (
    <DayRunning
      label={games[midDayNow.game]?.label ?? `Peli ${midDayNow.game + 1}`}
      onRestart={async () => {
        if (locked) return lockedNote();
        try {
          const undo = await restartDay(lineup);
          toast('Pelipäivä palautettiin alkuun', { label: 'Kumoa', run: () => void undo() });
        } catch (e) {
          toast(e instanceof Error ? e.message : String(e));
        }
      }}
    />
  ) : null;

  // Taustasivu ei vieritä peluutuksen alla (iPhone: body kiinnitetään paikalleen), 1.1.151.
  useEffect(() => {
    lockScroll();
    return unlockScroll;
  }, []);

  return createPortal(
    <div ref={guard} className="print-report scroll-thin fixed inset-0 z-[70] overflow-y-auto overscroll-contain bg-[var(--bg)] lg:flex lg:flex-col lg:overflow-hidden" role="dialog" aria-modal="true" aria-label={`Peluutus – ${title}`}>
      <div ref={headerRef} className="print-hide sticky top-0 z-10 shadow-lg lg:shrink-0" style={{ background: pal.header }}>
        {/* Puhelimella otsikko omalla rivillään ja painikkeet sen alla, jotta ne eivät mene päällekkäin (1.1.151). */}
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 text-[#ffffff] max-[359px]:gap-1.5 max-[359px]:[&_button]:px-2">
          <div className="w-full min-w-0 sm:w-auto sm:flex-1">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] opacity-80">Peluutus</div>
            <div className="truncate text-sm font-semibold">
              {title} · {when}
              {team ? ` · ${displayTeamName(team.name)}` : ''}
            </div>
          </div>
          <button type="button" onClick={() => setClockOpen(true)} disabled={!plan} className="press min-h-10 flex-1 rounded-xl bg-[#22c55e] px-4 text-sm font-bold text-[#052e16] disabled:opacity-60 sm:flex-none">
            Pelikello
          </button>
          <button type="button" onClick={() => setBoardOpen(true)} disabled={!plan} className="press inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl px-3 text-sm font-bold text-[#ffffff] ring-1 ring-[#ffffff]/40 hover:bg-[#ffffff]/10 disabled:opacity-60" aria-label="Taktiikkataulu" title="Taktiikkataulu">
            <IconBoard size="1.15rem" /> Taulu
          </button>
          <button type="button" onClick={() => setOutOpen(true)} disabled={!plan && !presentPlayers.length} aria-label="Jaa ja tulosta" className="press min-h-10 flex-1 rounded-xl bg-[#ffffff] px-4 text-sm font-bold disabled:opacity-60 sm:flex-none" style={{ color: pal.header }}>
            Jaa<span className="max-sm:hidden"> ja tulosta</span>
          </button>
          <button type="button" onClick={onClose} className="min-h-10 rounded-xl px-3 text-sm font-semibold text-[#ffffff]/90 ring-1 ring-[#ffffff]/30 hover:bg-[#ffffff]/10">
            Sulje
          </button>
        </div>
      </div>

      {/* PC (lg, 1.1.151): valinnat sivupalkkina vasemmassa reunassa koko korkeudelta yläpalkin alta alas,
          sivupalkki ja suunnitelma vierittyvät kumpikin omana palstanaan. */}
      <div className="print-hide mx-auto max-w-[1920px] px-4 py-4 lg:mx-0 lg:min-h-0 lg:w-full lg:max-w-none lg:flex-1 lg:p-4">
        {!teams || !players || !stored ? (
          <p className="py-10 text-center text-sm text-slate-500">Ladataan…</p>
        ) : !team ? (
          <p className="card p-4 text-sm text-slate-700">Valitse peliin joukkue pelin tiedoissa, niin peluutus käyttää sen pelaajalistaa.</p>
        ) : (
          <div className={`grid gap-4 lg:h-full ${panelOpen ? 'lg:grid-cols-[minmax(340px,410px)_1fr]' : 'lg:grid-cols-[4.75rem_1fr]'}`}>
            {/* ---------- valinnat (1.1.153): kelluva kortti, osiot otsikoin ja yhteenvedoin; PC:llä pienennettävä kuvakekiskoksi ---------- */}
            {!panelOpen && (
              <nav className="card scroll-thin hidden h-full flex-col items-center gap-1 overflow-y-auto px-1.5 py-3 lg:flex" aria-label="Valinnat (pienennetty)">
                <button type="button" onClick={() => setPanelOpen(true)} className="press mb-2 grid size-10 place-items-center rounded-full bg-[var(--surface-sunk)] text-slate-700 hover:text-slate-900" aria-label="Avaa valinnat" title="Avaa valinnat">
                  <IconChevronRight size="1.2rem" />
                </button>
                {railItems.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setPanelOpen(true);
                      setFocusSection(r.id);
                    }}
                    className="press relative flex w-full flex-col items-center gap-0.5 rounded-xl px-1 py-2 text-slate-600 hover:bg-[var(--surface-sunk)] hover:text-slate-900"
                    title={`${r.title}: ${r.summary}`}
                  >
                    {r.icon}
                    <span className="max-w-full truncate text-[10px] font-semibold leading-tight">{r.short}</span>
                  </button>
                ))}
              </nav>
            )}
            {/* Puhelin (27.12.2026): valmiissa peluutuksessa suunnitelma heti ylhäällä, valinnat avautuvat tästä. */}
            {!phoneOpen && (
              <button type="button" onClick={() => setPhonePanel(true)} aria-expanded={false} className="card press flex min-h-14 w-full items-center gap-3 px-3 py-2 text-left lg:hidden">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-green-50 text-green-800 dark:bg-[#12301f] dark:text-green-300">
                  <IconUsers size="1.3rem" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-base font-semibold leading-tight text-slate-900">Valinnat</span>
                  <span className="block text-xs leading-snug text-slate-500">
                    {[railById.players.summary, railById.interval.summary, formationNow].filter(Boolean).map((t, i) => (
                      <span key={i}>
                        {i > 0 && ' · '}
                        <span className="whitespace-nowrap">{t}</span>
                      </span>
                    ))}
                  </span>
                </span>
                <IconChevronDown size="1.1rem" className="shrink-0 text-slate-500" />
              </button>
            )}
            <section className={`card scroll-thin p-4 lg:h-full lg:overflow-y-auto lg:overscroll-contain lg:p-5 ${phoneOpen ? '' : 'max-lg:hidden'} ${panelOpen ? '' : 'lg:hidden'}`} aria-label="Valinnat">
              <div className="mb-3 flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-lg font-semibold text-slate-900">Valinnat</h2>
                  <p className="text-xs text-slate-500">
                    {games.length} {games.length === 1 ? 'peli' : 'peliä'} {halves ? '·' : '×'} {lengthText}{format ? ` · ${format}` : ''}
                    {format ? ` · kentällä ${FIELD_COUNT[format]}${hasKeeper(format) ? ' + maalivahti' : ''}` : ''}
                  </p>
                </div>
                {!midDayNow && !locked && templates && templates.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTemplateOpen(true)}
                    className="press inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-slate-700 ring-1 ring-[var(--line)] hover:bg-[var(--surface-sunk)]"
                    title="Käytä pohjana aiempaa peluutusta"
                  >
                    <IconHistory size="1rem" /> Pohja
                  </button>
                )}
                {plan && (
                  <button type="button" onClick={showPlan} aria-expanded className="press grid size-9 shrink-0 place-items-center rounded-full bg-[var(--surface-sunk)] text-slate-600 hover:text-slate-900 lg:hidden" aria-label="Sulje valinnat" title="Sulje valinnat">
                    <IconChevronDown size="1.15rem" className="rotate-180" />
                  </button>
                )}
                <button type="button" onClick={() => setPanelOpen(false)} className="press hidden size-9 shrink-0 place-items-center rounded-full bg-[var(--surface-sunk)] text-slate-600 hover:text-slate-900 lg:grid" aria-label="Pienennä valinnat" title="Pienennä valinnat">
                  <IconChevronLeft size="1.15rem" />
                </button>
              </div>
              {locked && (
                <div className="mb-3 rounded-2xl bg-[var(--surface-sunk)] p-3 text-xs leading-relaxed text-slate-700 ring-1 ring-[var(--line)]">
                  <div className="flex items-center gap-2">
                    <IconLock size="1rem" className="shrink-0 text-slate-900" />
                    <strong className="min-w-0 flex-1 text-sm text-slate-900">Suunnitelma on lukittu</strong>
                    <button type="button" onClick={() => void setLocked(false)} className="press min-h-9 shrink-0 rounded-full px-3 text-xs font-semibold text-green-800 ring-1 ring-[var(--line)] hover:bg-[var(--surface)]">
                      Avaa lukitus
                    </button>
                  </div>
                  <p className="mt-1">Valinnat, taulukon vaihdot ja Pelipäivä-kortin Paikalla?-rivi eivät muuta suunnitelmaa, eikä pelikello tasaa sitä itsestään. Pelinaikaiset muutokset tehdään pelikellon Muutos-valikosta.</p>
                </div>
              )}
              {dayRunning}
              {!entry.fixture?.format && !team.format && (
                <div>
                  <div className="mb-1 text-sm font-medium text-slate-700">Pelimuoto</div>
                  <div className="flex flex-wrap gap-2">
                    {GAME_FORMATS.map((f) => (
                      <ToggleChip compact key={f} on={format === f} onChange={() => change({ format: f, formation: undefined, gameFormations: undefined })}>
                        {f}
                      </ToggleChip>
                    ))}
                  </div>
                </div>
              )}

              <PanelSection id="players" ready={wasReady} title="Pelaajat" summary={railById.players.summary} icon={railById.players.icon} focus={focusSection} onFocused={() => setFocusSection(null)}>
                {/* Aina samassa kohdassa, ettei rivi hypi valintojen mukana. Ei kesken pelipäivän: silloin pois otettu merkitään lähteneeksi. */}
                {!midDayNow && !locked && players.length > 1 && (
                  <div className="mb-2 flex flex-wrap gap-x-4">
                    <button
                      type="button"
                      disabled={presentPlayers.length === 0}
                      onClick={() => void selectPlayers([], 'Kaikki valinnat poistettu')}
                      className="press hit min-h-8 text-xs font-semibold text-green-800 hover:underline disabled:opacity-40 disabled:no-underline"
                    >
                      Poista valinnat
                    </button>
                    <button
                      type="button"
                      disabled={presentPlayers.length === players.length}
                      onClick={() => void selectPlayers(players.map((p) => p.id), 'Kaikki pelaajat valittu')}
                      className="press hit min-h-8 text-xs font-semibold text-green-800 hover:underline disabled:opacity-40 disabled:no-underline"
                    >
                      Valitse kaikki
                    </button>
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {players.map((p) => (
                    <ToggleChip
                      compact
                      key={p.id}
                      on={present.includes(p.id) && !current.left?.includes(p.id)}
                      onChange={(on) => {
                        const left = current.left ?? [];
                        // Kesken päivän pois otettu jää tilastoihin (pelatut minuutit) ja merkitään lähteneeksi.
                        if (midDay()) {
                          if (on) change(left.includes(p.id) ? { left: left.filter((x) => x !== p.id) } : { present: [...present, p.id] });
                          else change({ left: [...left, p.id] });
                        } else change({ present: on ? [...present, p.id] : present.filter((x) => x !== p.id), left: left.filter((x) => x !== p.id) });
                      }}
                    >
                      {playerNumber(p, profile) !== undefined ? `${playerNumber(p, profile)} ` : ''}
                      {playerName(p, profile)}
                    </ToggleChip>
                  ))}
                </div>
                {/* Pelaajalistan toiminnot yhdellä rivillä valintojen alla (27.12.2026); kapeassa paneelissa lyhyet tekstit. */}
                <div className="@container mt-2.5">
                  <div className="flex gap-1.5">
                    {(
                      [
                        ['Lisää', ' pelaaja', () => setPlayersSheet('new')],
                        ['Muokkaa', ' pelaajia', () => setPlayersSheet('list')],
                        ['Kaikki pelaajat', '', () => setPlayersPanel(true)],
                      ] as const
                    ).map(([short, rest, run]) => (
                      <button
                        key={short}
                        type="button"
                        onClick={run}
                        aria-label={`${short}${rest}`}
                        className="press inline-flex min-h-9 flex-auto items-center justify-center gap-1 whitespace-nowrap rounded-full px-2 text-xs font-semibold text-green-800 ring-1 ring-[var(--line)] hover:bg-[var(--surface-sunk)]"
                      >
                        {short === 'Lisää' && <IconPlus size="0.9rem" />}
                        <span>
                          {short}
                          {rest && <span className="hidden @min-[20.5rem]:inline">{rest}</span>}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </PanelSection>
              {games.length > 1 && (
                <PanelSection id="attendance" ready={wasReady} title="Mukana peleissä" summary={railById.attendance.summary} icon={railById.attendance.icon} defaultOpen={false} focus={focusSection} onFocused={() => setFocusSection(null)}>
                  <LineupAttendance
                    players={presentPlayers.filter((p) => !current.left?.includes(p.id)).map((p) => ({ id: p.id, name: playerName(p, profile) }))}
                    games={games}
                    away={current.gameAway}
                    closedTo={midDayNow ? midDayNow.game + (midDayNow.sec > 0 ? 1 : 0) : 0}
                    disabled={locked}
                    onChange={(next, gi, id) => {
                      // Käsin valittu maalivahti, joka ei ole pelissä: vuoro palaa sovelluksen valittavaksi.
                      const drop = <T,>(list: (T | null)[] | undefined) => (isAway(next, gi, id) ? list?.map((k, i) => (i === gi && k === id ? null : k)) : list);
                      return recompute({ ...current, gameAway: next, keepers: drop(current.keepers), keepers2: drop(current.keepers2) });
                    }}
                    onLast={(id) => toast(`${name(id)} on enää yhdessä pelissä. Jos hän ei tule lainkaan, poista hänet Pelaajat-kohdasta.`)}
                  />
                </PanelSection>
              )}
              <PanelSection id="length" ready={wasReady} title="Pelin pituus" summary={railById.length.summary} icon={railById.length.icon} defaultOpen={games.length === 1} focus={focusSection} onFocused={() => setFocusSection(null)}>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Jaksot">
                  {([undefined, 2] as const).map((p) => (
                    <ToggleChip compact key={p ?? 1} on={current.periods === p} onChange={() => (current.periods === p ? undefined : midDayNow ? toast('Pelin pituutta ei voi muuttaa kesken pelipäivän') : change({ periods: p, periodMin: undefined, ...(p ? {} : { keepers2: undefined }) }))}>
                      {p ? '2 puoliaikaa' : 'Yksi jakso'}
                    </ToggleChip>
                  ))}
                </div>
                <p className="mb-1.5 mt-3 text-sm font-medium text-slate-700">{halves ? 'Puoliajan pituus' : 'Pelin pituus'}</p>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label={halves ? 'Puoliajan pituus' : 'Pelin pituus'}>
                  {[...new Set([...PERIOD_CHOICES[halves ? 2 : 1], defaultPart(current.periods), partLen])]
                    .sort((a, b) => a - b)
                    .map((m) => (
                      <ToggleChip compact key={m} on={partLen === m} onChange={() => (partLen === m ? undefined : midDayNow ? toast('Pelin pituutta ei voi muuttaa kesken pelipäivän') : change({ periodMin: m === defaultPart(current.periods) ? undefined : m }))}>
                        {m} min
                      </ToggleChip>
                    ))}
                </div>
                <p className="mt-1.5 text-xs text-slate-500">
                  {halves ? 'Vaihdot suunnitellaan puoliajoittain, pelikello pysähtyy puoliajalle, ja maalivahti voi vaihtua (Pelit-osio).' : 'Sarjapelissä voit valita kaksi puoliaikaa: silloin pelikello pysähtyy puoliajalle ja maalivahti voi vaihtua.'}
                  {games.length > 1 ? ' Koskee kaikkia päivän pelejä.' : ''}
                </p>
              </PanelSection>
              <PanelSection id="weights" ready={wasReady} title="Peliaika" summary={railById.weights.summary} icon={railById.weights.icon} defaultOpen={false} focus={focusSection} onFocused={() => setFocusSection(null)}>
                <div className="space-y-1.5">
                    {presentPlayers.map((p) => (
                      <div key={p.id} className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <span className="min-w-[5rem] flex-1 truncate text-sm font-medium text-slate-800">{playerName(p, profile)}</span>
                        <Segmented<PlayWeight | 'even'>
                          label={`Peliaika: ${playerName(p, profile)}`}
                          value={current.weights?.[p.id] ?? 'even'}
                          onChange={(v) => {
                            const w = { ...(current.weights ?? {}) };
                            if (v === 'even') delete w[p.id];
                            else w[p.id] = v;
                            change({ weights: w });
                          }}
                          options={(['less', 'even', 'more'] as const).map((v) => ({ value: v, label: WEIGHT_LABEL[v] }))}
                        />
                      </div>
                    ))}
                    <p className="text-xs text-slate-500">Vähemmän ≈ 3/4 ja Enemmän ≈ 5/4 tasaosuudesta.</p>
                </div>
              </PanelSection>
              <PanelSection id="season" ready={wasReady} title="Kausi" summary={railById.season.summary} icon={railById.season.icon} defaultOpen={false} focus={focusSection} onFocused={() => setFocusSection(null)}>
                <SeasonPanel
                  rows={season}
                  count={seasonCount}
                  players={presentPlayers.map((p) => ({ id: p.id, name: playerName(p, profile) }))}
                  on={current.season === true}
                  onChange={(on) => change({ season: on || undefined })}
                />
              </PanelSection>
              <PanelSection id="interval" ready={wasReady} title="Vaihtoväli" summary={railById.interval.summary} icon={railById.interval.icon} focus={focusSection} onFocused={() => setFocusSection(null)}>
                <div className="flex flex-wrap gap-1.5">
                  <ToggleChip compact on={current.intervalMin === undefined} onChange={() => change({ intervalMin: undefined })}>
                    Ehdotus
                  </ToggleChip>
                  {intervalChoices.map((i) => (
                    <ToggleChip compact key={i} on={current.intervalMin === i} onChange={() => change({ intervalMin: i })}>
                      {i} min
                    </ToggleChip>
                  ))}
                  <ToggleChip compact on={current.intervalMin === 0} onChange={() => change({ intervalMin: 0 })}>
                    {noSubsText}
                  </ToggleChip>
                </div>
                {current.intervalMin === undefined && preview?.intervalReason && <p className="mt-1 text-xs text-slate-600">Ehdotus {preview.intervalReason}</p>}
                <div className="mt-1">
                  <Switch
                    on={current.restEach === true}
                    onChange={(on) => change({ restEach: on || undefined })}
                    label="Kaikki käyvät vaihdossa"
                    text={
                      current.intervalMin === 0 && !halves
                        ? 'Valitse vaihtoväli: ilman vaihtoja kaikki pelaavat koko pelin.'
                        : 'Kukaan kenttäpelaaja ei pelaa koko peliä: jokainen on vaihdossa vähintään kerran joka pelissä. Maalivahti pysyy maalissa koko pelin.'
                    }
                  />
                </div>
                {current.intervalMin !== 0 && (
                  <div className="mt-3 space-y-3 border-t border-[var(--line)] pt-3">
                    {(
                      [
                        ['maxStint', 'Enintään yhtäjaksoisesti kentällä'],
                        ['maxBench', 'Enintään yhtäjaksoisesti vaihdossa'],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key} role="group" aria-label={label}>
                        <p className="mb-1.5 text-sm font-medium text-slate-700">{label}</p>
                        <div className="flex flex-wrap gap-1.5">
                          <ToggleChip compact on={!current[key]} onChange={() => change({ [key]: undefined })}>
                            Ei rajaa
                          </ToggleChip>
                          {limitOptions(current[key]).map((m) => (
                            <ToggleChip compact key={m} on={current[key] === m} onChange={() => change({ [key]: m })}>
                              {m} min
                            </ToggleChip>
                          ))}
                        </div>
                      </div>
                    ))}
                    <p className="text-xs text-slate-500">Rajat koskevat yhtä peliä kerrallaan eivätkä maalivahtia{halves ? ', ja puoliaika katkaisee ajan' : ''}. Jos raja ei onnistu, suunnitelman yläpuolella kerrotaan, kenellä se ylittyy.</p>
                  </div>
                )}
              </PanelSection>
              {format && (
                <PanelSection id="formation" ready={wasReady} title="Muodostelma" summary={railById.formation.summary} icon={railById.formation.icon} defaultOpen={false} focus={focusSection} onFocused={() => setFocusSection(null)}>
                  <p className="mb-1.5 text-xs text-slate-500">Puolustus–keskikenttä–hyökkäys</p>
                  <div className="flex flex-wrap gap-1.5">
                    <ToggleChip compact on={!current.formation} onChange={() => change({ formation: undefined })}>
                      Ehdotus
                    </ToggleChip>
                    {formations.map((f: Formation) => (
                      <ToggleChip compact key={formationLabel(f)} on={current.formation === formationLabel(f)} onChange={() => change({ formation: formationLabel(f) })}>
                        {formationLabel(f)}
                      </ToggleChip>
                    ))}
                  </div>
                  {!current.formation && preview?.formationReason && <p className="mt-1 text-xs text-slate-600">Ehdotus {preview.formationReason}</p>}
                  <p className="mt-1 text-xs text-slate-500">Yksittäiselle pelille voi valita oman muodostelman kohdasta Pelit.</p>
                </PanelSection>
              )}
              {format && (
                <PanelSection id="games" ready={wasReady} title="Pelit" summary={railById.games.summary} icon={railById.games.icon} defaultOpen={false} focus={focusSection} onFocused={() => setFocusSection(null)}>
                  <div className="space-y-3">
                    {games.map((g, gi) => (
                      <div key={gi} className="space-y-1.5 rounded-xl bg-[var(--surface-sunk)] p-2.5">
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="truncate font-medium text-slate-800">{g.label}</span>
                          {plan?.[gi] && <span className="shrink-0 text-xs tabular-nums text-slate-500">{formationOf(plan[gi])}</span>}
                        </div>
                        <label className="grid grid-cols-[5.25rem_1fr] items-center gap-1.5 text-sm">
                          <span className="text-xs text-slate-600">Muodostelma</span>
                          <select
                            className="min-h-9 w-full min-w-0 rounded-lg bg-[var(--surface)] px-2 text-sm text-slate-900 ring-1 ring-[var(--line)]"
                            value={parseFormation(current.gameFormations?.[gi] ?? undefined, format) ? current.gameFormations![gi]! : ''}
                            onChange={(ev) => {
                              const f = games.map((_, i) => current.gameFormations?.[i] ?? null);
                              f[gi] = ev.target.value || null;
                              change({ gameFormations: f });
                            }}
                          >
                            <option value="">
                              {current.formation ? 'Yhteinen' : 'Ehdotus'}
                              {preview?.formations[gi] ? ` (${formationLabel(preview.formations[gi])})` : ''}
                            </option>
                            {formations.map((f: Formation) => (
                              <option key={formationLabel(f)} value={formationLabel(f)}>
                                {formationLabel(f)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="grid grid-cols-[5.25rem_1fr] items-center gap-1.5 text-sm">
                          <span className="text-xs text-slate-600">Painotus</span>
                          <select
                            className="min-h-9 w-full min-w-0 rounded-lg bg-[var(--surface)] px-2 text-sm text-slate-900 ring-1 ring-[var(--line)]"
                            value={current.emphasis?.[gi] ?? ''}
                            onChange={(ev) => {
                              const e = games.map((_, i) => current.emphasis?.[i] ?? null);
                              e[gi] = (ev.target.value || null) as Emphasis | null;
                              change({ emphasis: e });
                            }}
                          >
                            <option value="defend">{EMPHASIS_LABEL.defend}</option>
                            <option value="">{EMPHASIS_LABEL.balanced}</option>
                            <option value="attack">{EMPHASIS_LABEL.attack}</option>
                          </select>
                        </label>
                        {hasKeeper(format) && (
                      <label className="grid grid-cols-[5.25rem_1fr] items-center gap-1.5 text-sm">
                        <span className="text-xs text-slate-600">Maalivahti</span>
                        <select
                          className="min-h-9 w-full min-w-0 rounded-lg bg-[var(--surface)] px-2 text-sm text-slate-900 ring-1 ring-[var(--line)]"
                          value={current.keepers?.[gi] ?? ''}
                          onChange={(e) => {
                            const k = games.map((_, i) => current.keepers?.[i] ?? null);
                            k[gi] = e.target.value || null;
                            change({ keepers: k });
                          }}
                        >
                          <option value="">Vuorotellen{plan?.[gi]?.segments[0]?.gk ? ` (${name(plan[gi].segments[0].gk!)})` : ''}</option>
                          {inGameOf(presentPlayers, gameAway, gi).map((p) => (
                            <option key={p.id} value={p.id}>
                              {playerName(p, profile)}
                            </option>
                          ))}
                        </select>
                      </label>
                        )}
                        {hasKeeper(format) && halves && (
                          <label className="grid grid-cols-[5.25rem_1fr] items-center gap-1.5 text-sm">
                            <span className="text-xs text-slate-600">2. puoliaika</span>
                            <select
                              className="min-h-9 w-full min-w-0 rounded-lg bg-[var(--surface)] px-2 text-sm text-slate-900 ring-1 ring-[var(--line)]"
                              aria-label={`Maalivahti toisella puoliajalla: ${g.label}`}
                              value={current.keepers2?.[gi] ?? ''}
                              onChange={(e) => {
                                const k = games.map((_, i) => current.keepers2?.[i] ?? null);
                                k[gi] = e.target.value || null;
                                change({ keepers2: k });
                              }}
                            >
                              <option value="">Sama maalivahti</option>
                              <option value="auto">Toinen vuorotellen{current.keepers2?.[gi] === 'auto' && plan?.[gi]?.segments.at(-1)?.gk ? ` (${name(plan[gi].segments.at(-1)!.gk!)})` : ''}</option>
                              {inGameOf(presentPlayers, gameAway, gi).map((p) => (
                                <option key={p.id} value={p.id}>
                                  {playerName(p, profile)}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Muodostelma: oma valinta koskee vain tätä peliä. Puolustus tai Hyökkääminen muuttaa ehdotettua muodostelmaa ja sijoittaa linjalle siihen vahvimmat.
                    {hasKeeper(format) ? ' Vuorotellen: maalivahdiksi sopivat kiertävät. Maalivahtiaikaa ei lasketa kenttäaikaan.' : ''}
                  </p>
                </PanelSection>
              )}
              {format && (
                <PanelSection id="locks" ready={wasReady} title="Lukitut paikat" summary={railById.locks.summary} icon={railById.locks.icon} defaultOpen={false} focus={focusSection} onFocused={() => setFocusSection(null)}>
                  <LineupLocks
                    players={presentPlayers.filter((p) => !current.left?.includes(p.id)).map((p) => ({ id: p.id, name: playerName(p, profile) }))}
                    games={games}
                    keeper={hasKeeper(format)}
                    locks={current.locks}
                    gameLocks={current.gameLocks}
                    issues={lockIssues}
                    crowding={plan ? lockCrowding(plan, planLocks, gameAway) : []}
                    away={gameAway}
                    edited={!!lineup?.edited}
                    disabled={locked}
                    onChange={(locks, gameLocks) => recompute({ ...current, locks, gameLocks })}
                  />
                </PanelSection>
              )}
              <PanelSection id="notes" ready={wasReady} title="Muistiinpanot" summary={railById.notes.summary} icon={railById.notes.icon} defaultOpen={false} focus={focusSection} onFocused={() => setFocusSection(null)}>
                {lineup ? (
                  <NotesPanel
                    players={presentPlayers.map((p) => ({ id: p.id, name: playerName(p, profile) }))}
                    notes={lineup.notes ?? {}}
                    editing={noteEdit}
                    onEdit={setNoteEdit}
                    onSave={async (id, text) => {
                      await repo.updateLineup(planId, (cur) => {
                        const base = cur ?? lineup;
                        return { ...base, notes: { ...(base.notes ?? {}), [id]: text } };
                      });
                      toast(text.trim() ? 'Muistiinpano tallennettu' : 'Muistiinpano poistettu', undefined, 'success');
                    }}
                  />
                ) : (
                  <p className="text-sm text-slate-600">Laske suunnitelma ensin; sitten voit kirjoittaa pelaajakohtaisia muistiinpanoja tästä pelistä.</p>
                )}
              </PanelSection>
              <div className="border-t border-[var(--line)] px-1 pt-3">
                <Switch on={current.develop} onChange={(develop) => change({ develop })} label="Kehityskohteet" text="Jokainen pelaa kerran turnauksessa linjalla, jonka taito on hänen kehityskohteensa." />
              </div>
              {plan && (
                <div className="sticky bottom-3 z-[2] mt-3 lg:hidden">
                  <Button className="w-full shadow-lg" onClick={showPlan}>
                    Näytä suunnitelma
                  </Button>
                </div>
              )}
              {!plan && (
                <Button className="mt-3 w-full" disabled={!format || !presentPlayers.length} onClick={() => void recompute(current)}>
                  Laske suunnitelma
                </Button>
              )}
              {!plan && templates?.[0] && (
                <button
                  type="button"
                  onClick={() => void applyTemplate(templates[0].lineup, templateLabel(templates[0]))}
                  className="press mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl px-3 text-sm font-semibold text-slate-700 ring-1 ring-[var(--line)] hover:bg-[var(--surface-sunk)]"
                >
                  <IconHistory size="1rem" /> <span className="truncate">Pohjana {templateLabel(templates[0])}</span>
                </button>
              )}
            </section>

            {/* ---------- suunnitelma ---------- */}
            <section className="scroll-thin min-w-0 space-y-3 lg:h-full lg:overflow-y-auto lg:overscroll-contain lg:px-1 lg:pb-1" aria-label="Suunnitelma">
              {!plan ? (
                <div className="card p-6 text-center text-sm text-slate-600">{format ? 'Valitse mukana olevat ja laske suunnitelma.' : 'Valitse ensin pelimuoto.'}</div>
              ) : (
                <>
                  {!phoneOpen && dayRunning && <div className="lg:hidden">{dayRunning}</div>}
                  <div className="card flex flex-wrap items-center gap-x-4 gap-y-1 p-3 text-sm text-slate-700">
                    <span>
                      Kenttäaika <strong className="tabular-nums text-slate-900">{Math.min(...fieldMins)}–{Math.max(...fieldMins)} min</strong>
                    </span>
                    <span>
                      Ero <strong className="tabular-nums text-slate-900">{stats!.spread} min</strong>
                    </span>
                    <span>
                      Vaihtoja noin <strong className="tabular-nums text-slate-900">{Math.round(stats!.changesPerGame)}</strong> per peli
                    </span>
                    {partPlayers.length > 0 && (
                      <span className="basis-full text-xs text-slate-600">
                        Mukana osan päivästä: {partPlayers.map((p) => `${playerName(p, profile)} (${partText(p.id)}, kentällä ${stats!.totals.get(p.id)!.field} min)`).join(', ')}. Aika on osuus omista peleistä{partPlayers.length < presentPlayers.length ? ', eikä se näy kenttäajan vaihteluvälissä' : ''}.
                      </span>
                    )}
                    {Object.keys(adjust).length > 0 && (
                      <span className="basis-full text-xs text-slate-600" title="Pelikellon Vaihto tehty -kuittausten mukaan">
                        Toteuma: {Object.keys(adjust).length} pelaajan kenttäaika poikkesi pelatuissa peleissä suunnitelmasta (luku Kenttä-sarakkeessa). {locked ? 'Suunnitelma on lukittu, joten erot eivät tasaudu itsestään.' : 'Loppupäivä tasaa erot, kun pelikellossa siirrytään seuraavaan peliin.'}
                      </span>
                    )}
                    {lockIssues.length > 0 && (
                      <span className="basis-full text-xs text-amber-800 dark:text-amber-300">
                        <IconLock size="0.8rem" className="mr-1 inline -translate-y-px" />
                        <strong className="font-semibold">Ristiriita lukituissa paikoissa.</strong>
                        {lockIssues.map((c) => (
                          <span key={`${c.id}${c.reason}${c.allowed.join()}`} className="mt-0.5 block">
                            {lockIssueText(c, name, plan.length, !!lineup?.edited)}
                          </span>
                        ))}
                      </span>
                    )}
                    {restIssues.length > 0 && (
                      <span className="basis-full text-xs text-amber-800 dark:text-amber-300">
                        Koko pelin kentällä:{' '}
                        {restIssues.map((r) => `${name(r.id)}${plan.length > 1 ? ` (${r.games.length === 1 ? 'peli' : 'pelit'} ${r.games.map((g) => g + 1).join(', ')})` : ''}`).join(' · ')}
                        . {lineup?.edited ? 'Syy: käsin tehty vaihto, tai vaihtopelaajia on liian vähän, jotta kaikki ehtisivät vaihtoon.' : 'Syy: vaihtopelaajia on liian vähän, jotta kaikki ehtisivät vaihtoon. Lyhyempi vaihtoväli auttaa.'}
                      </span>
                    )}
                    {limitOver.length > 0 && (
                      <span className="basis-full text-xs text-amber-800 dark:text-amber-300">
                        {limitOver.length <= 3
                          ? `Raja ylittyy: ${limitOver.map((r) => `${name(r.id)} ${r.minutes} min ${r.kind === 'field' ? 'kentällä' : 'vaihdossa'}${plan.length > 1 ? ` (${r.games.length === 1 ? 'peli' : 'pelit'} ${r.games.map((g) => g + 1).join(', ')})` : ''}`).join(' · ')}. `
                          : `Raja ylittyy ${new Set(limitOver.map((r) => r.id)).size} pelaajalla, pisimmillään ${limitWorst}. `}
                        {lineup?.edited ? 'Syy: käsin tehty vaihto tai muutos kesken päivän, tai raja on liian tiukka tälle pelaajamäärälle.' : 'Raja on liian tiukka tälle pelaajamäärälle ja vaihtovälille, tai lukitut paikat estävät vaihdon. Väljempi raja tai lyhyempi vaihtoväli auttaa.'}
                      </span>
                    )}
                    {lineup?.edited && !locked && (
                      <span className="flex items-center gap-2">
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">Muokattu käsin</span>
                        <button type="button" className="text-xs font-semibold text-green-800 hover:underline" onClick={() => void recompute(current)}>
                          Laske uudelleen
                        </button>
                      </span>
                    )}
                    {/* Puhelimella näkymän valinta koko leveydellä ja painikkeet tasan sen alla (27.12.2026). */}
                    <span className="ml-auto grid grid-cols-2 gap-2 max-sm:mt-2 max-sm:w-full sm:flex sm:flex-wrap sm:items-center sm:justify-end">
                      <button
                        type="button"
                        onClick={() => setWalkGame(shownGame)}
                        title="Aloituskokoonpano ja vaihdot pelikohtaisesti selkokielellä"
                        className="press inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-green-700 px-3 text-xs font-semibold text-white"
                      >
                        <IconRepeat size="0.95rem" /> Pelin kulku
                      </button>
                      <button
                        type="button"
                        onClick={() => void setLocked(!locked)}
                        aria-pressed={locked}
                        title={locked ? 'Avaa lukitus' : 'Lukitse suunnitelma, ettei vahingossa tehty napautus muuta sitä'}
                        className={`press inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold ring-1 ${locked ? 'bg-green-700 text-white ring-green-700' : 'text-slate-700 ring-[var(--line)] hover:bg-[var(--surface-sunk)]'}`}
                      >
                        <IconLock size="0.95rem" /> {locked ? 'Lukittu' : 'Lukitse'}
                      </button>
                      <span className="max-sm:order-first max-sm:col-span-2">
                        <Segmented<'table' | 'pitch'> label="Näkymä" value={view} onChange={(v) => { setView(v); setSelected(null); }} options={[{ value: 'table', label: 'Taulukko' }, { value: 'pitch', label: 'Kenttä' }]} />
                      </span>
                    </span>
                  </div>
                  {view === 'table' ? (
                    <>
                  {plan.length > 1 && (
                    <div className="mb-2! flex flex-wrap gap-1.5" role="group" aria-label="Taulukon pelit">
                      <ToggleChip compact on={tableMode === 'all'} onChange={() => { setTableMode('all'); setSelected(null); }}>
                        Kaikki pelit
                      </ToggleChip>
                      {plan.map((_, gi) => (
                        <ToggleChip compact key={gi} on={tableMode === 'game' && shownGame === gi} onChange={() => { setTableMode('game'); setTableGame(gi); setSelected(null); }}>
                          Peli {gi + 1}
                        </ToggleChip>
                      ))}
                    </div>
                  )}
                  {selected && (
                    <SwapPanel
                      sel={selected}
                      game={plan[selected.game]}
                      presentIds={inGameOf(presentPlayers, gameAway, selected.game).map((p) => p.id)}
                      name={name}
                      onSwap={(o) => void swap(selected, o)}
                      onCancel={() => setSelected(null)}
                      label={games[selected.game]?.label ?? ''}
                      spot={plan[selected.game]?.segments[selected.seg] ? sideSpot(plan[selected.game].segments[selected.seg], selected.id, simById, simOrder) : undefined}
                      hasCenter={(() => {
                        const s = plan[selected.game]?.segments[selected.seg];
                        const line = s && lineOf(s, selected.id);
                        return !!line && s[line].length > 2;
                      })()}
                      footText={footText(selected.id)}
                      placed={(spot, scope) => allPlaced(plan, selected.id, spot, scope, shownOrder(lineup!))}
                      games={plan.length}
                      onSide={(spot, scope) => void setSide(selected.id, spot, scope)}
                      onReset={hasFixedSides(plan) || Object.keys(lineup?.sides ?? {}).length ? () => void resetSides() : undefined}
                    />
                  )}
                  <div className="card overflow-x-auto p-0">
                    {/* Kiinteä asettelu: jaksosarakkeet jakavat leveyden tasan, jolloin koko turnaus mahtuu yhteen
                        näkymään PC:llä; kapealla näytöllä vähimmäisleveys ja vaakavieritys. Yhden pelin näkymässä
                        (8.12.2026) sarakkeet ovat leveät: jakson aika kokonaan ja laita (V/K/O) pelipaikan perässä. */}
                    <table className="w-full table-fixed border-collapse text-sm" style={{ minWidth: `calc(9.5rem + ${shownIdx.reduce((n, gi) => n + plan[gi].segments.length, 0)} * ${wide ? 4.25 : 1.6}rem + ${(wide && plan.length > 1 ? 3.5 : 0) + (format && hasKeeper(format) ? 6 : 3.5)}rem)` }}>
                      <colgroup>
                        <col style={{ width: '9.5rem' }} />
                        {shownIdx.map((gi) => plan[gi].segments.map((_, si) => <col key={`${gi}-${si}`} />))}
                        {wide && plan.length > 1 && <col style={{ width: '3.5rem' }} />}
                        <col style={{ width: '3.5rem' }} />
                        {format && hasKeeper(format) && <col style={{ width: '2.5rem' }} />}
                      </colgroup>
                      <thead>
                        <tr>
                          <th className="sticky left-0 z-[1] bg-[var(--surface)] px-3 py-2 text-left text-xs font-semibold text-slate-500" rowSpan={2}>
                            Pelaaja
                          </th>
                          {shownIdx.map((gi) => (
                            <th key={gi} colSpan={plan[gi].segments.length} className={`border-l border-[var(--line)] px-1.5 pt-2 text-left align-bottom font-semibold leading-tight text-slate-700 ${wide ? 'text-sm' : 'text-xs'}`} title={games[gi]?.label}>
                              {/* 1.1.182 (L5): kapeassa sarakkeessa pelin nimi ja muodostelma kahdelle riville. */}
                              <span className="line-clamp-2 [overflow-wrap:anywhere]">
                                {games[gi]?.label ?? `Peli ${gi + 1}`} · {formationOf(plan[gi])}
                                {wide && times[gi] ? <span className="font-normal text-slate-500"> · klo {clockText(times[gi]!)}</span> : null}
                              </span>
                            </th>
                          ))}
                          {wide && plan.length > 1 && (
                            <th className="border-l border-[var(--line)] px-2 pt-2 text-right text-xs font-semibold text-slate-700" rowSpan={2} title="Kenttäaika tässä pelissä">
                              Peli
                            </th>
                          )}
                          <th className={`${wide && plan.length > 1 ? '' : 'border-l border-[var(--line)]'} px-2 pt-2 text-right text-xs font-semibold text-slate-700`} rowSpan={2} title={plan.length > 1 ? 'Kenttäaika kaikissa peleissä' : 'Kenttäaika'}>
                            {wide && plan.length > 1 ? 'Yht.' : 'Kenttä'}
                          </th>
                          {format && hasKeeper(format) && (
                            <th className="pr-2 pt-2 text-right text-xs font-semibold text-slate-700" rowSpan={2}>
                              MV
                            </th>
                          )}
                        </tr>
                        <tr>
                          {shownIdx.map((gi) =>
                            segmentRanges(plan[gi]).map((r, si) => (
                              <th key={`${gi}-${si}`} className={`px-0 pb-2 text-center font-normal tabular-nums text-slate-500 ${wide ? 'text-xs' : 'text-[11px]'} ${si === 0 ? 'border-l border-[var(--line)]' : si === halfSegment(plan[gi]) ? HALF_BORDER : ''}`} title={`${r} min${si === halfSegment(plan[gi]) ? ', 2. puoliaika alkaa' : ''}`}>
                                {wide ? `${r}′` : `${r.split('–')[0]}′`}
                              </th>
                            )),
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {presentPlayers.map((p) => {
                          const t = stats!.totals.get(p.id)!;
                          return (
                            <tr key={p.id} className="border-t border-[var(--line)]">
                              <th scope="row" className="sticky left-0 z-[1] truncate bg-[var(--surface)] px-3 py-1.5 text-left font-medium text-slate-900">
                                <span className="mr-1.5 inline-block w-5 text-right text-xs tabular-nums text-slate-500">{playerNumber(p, profile) ?? ''}</span>
                                <button type="button" className="hover:underline" onClick={() => setPlayersSheet({ edit: p.id })} title="Pelaajan tiedot">
                                  {playerName(p, profile)}
                                </button>
                                {lockedIds.includes(p.id) && (
                                  <span
                                    className="ml-1 inline-flex -translate-y-px align-middle text-slate-400"
                                    title={`Lukittu: ${plan.map((_, gi) => lockIn(current.locks, current.gameLocks, gi, p.id)).map((v) => lockText(v) || 'vapaa').join(' · ')}`}
                                  >
                                    <IconLock size="0.8rem" />
                                    <span className="sr-only">lukittu paikka</span>
                                  </span>
                                )}
                                {current.left?.includes(p.id) && <span className="ml-1 text-[11px] font-normal text-slate-500">lähti</span>}
                              </th>
                              {shownIdx.map((gi) =>
                                awayIn(gi, p.id) ? (
                                  <td key={gi} colSpan={plan[gi].segments.length} className="border-l border-[var(--line)] px-0.5 py-1 text-center">
                                    <span className={`flex items-center justify-center truncate rounded-md bg-[var(--surface-sunk)] text-slate-500 ${wide ? 'min-h-9 text-xs' : 'min-h-8 text-[11px]'}`} title={`Ei mukana: ${games[gi]?.label ?? ''}`}>
                                      {wide || plan[gi].segments.length > 2 ? 'Ei mukana' : <><span aria-hidden className="lg:hidden">✕</span><span className="max-lg:sr-only">Ei mukana</span></>}
                                    </span>
                                  </td>
                                ) : plan[gi].segments.map((s, si) => {
                                  const g = plan[gi];
                                  const role = roleIn(s, p.id);
                                  const spot = wide && role && role !== 'gk' ? sideSpot(s, p.id, simById, simOrder) : undefined;
                                  const on = selected && selected.game === gi && selected.seg === si && selected.id === p.id;
                                  return (
                                    <td key={`${gi}-${si}`} className={`px-[1px] py-1 text-center ${si === 0 ? 'border-l border-[var(--line)] pl-0.5' : si === halfSegment(g) ? HALF_BORDER : ''}`}>
                                      <button
                                        type="button"
                                        onClick={() => (locked ? lockedNote() : setSelected(on ? null : { game: gi, seg: si, id: p.id }))}
                                        className={`press w-full rounded-md px-0 font-bold ${wide ? 'min-h-9 text-xs' : 'min-h-8 text-[11px]'} ${role ? ROLE_CLASS[role] : 'text-slate-400 hover:bg-[var(--surface-sunk)]'} ${on ? 'ring-2 ring-green-700' : ''}`}
                                        aria-label={`${games[gi]?.label ?? ''}, ${segmentRanges(g)[si]} min: ${playerName(p, profile)} ${role ? ROLE_NAME[role] : 'vaihdossa'}${spot ? `, ${SIDE_TEXT[spot]}` : ''}. Vaihda`}
                                      >
                                        {role ? POSITION_SHORT[role] : '–'}
                                        {spot && (
                                          <span className="ml-1 font-semibold opacity-80" aria-hidden>
                                            {SIDE_SHORT[spot]}
                                          </span>
                                        )}
                                        {spot && (s.fixed?.includes(role as (typeof LINES)[number]) || lineup?.sides?.[p.id]) && <span className="ml-px align-super text-[9px] opacity-80" aria-hidden>•</span>}
                                      </button>
                                    </td>
                                  );
                                }),
                              )}
                              {wide && plan.length > 1 && (
                                <td className="border-l border-[var(--line)] px-2 text-right tabular-nums font-semibold text-slate-900">{awayIn(shownIdx[0], p.id) ? '–' : gameField(plan[shownIdx[0]], p.id)}</td>
                              )}
                              <td className={`${wide && plan.length > 1 ? 'text-slate-600' : 'border-l border-[var(--line)] font-semibold text-slate-900'} px-2 text-right tabular-nums`}>
                                {t.field}
                                {adjust[p.id] ? (
                                  <sup className={`ml-0.5 text-[10px] ${adjust[p.id] > 0 ? 'text-amber-700' : 'text-sky-700'}`} title={`Toteuma ${adjust[p.id] > 0 ? '+' : '−'}${Math.abs(adjust[p.id])} min pelatuissa peleissä`}>
                                    {adjust[p.id] > 0 ? '+' : '−'}
                                    {Math.abs(adjust[p.id])}
                                  </sup>
                                ) : null}
                              </td>
                              {format && hasKeeper(format) && <td className="pr-2 text-right tabular-nums text-slate-600">{t.gk || ''}</td>}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-xs text-slate-500">
                    Napauta ruutua vaihtaaksesi pelaajan paikkaa tai laitaa. MV = maalivahti, P = puolustus, KK = keskikenttä, H = hyökkäys, – = vaihdossa.{partPlayers.length > 0 && <span className="lg:hidden"> ✕ = ei mukana pelissä.</span>}
                    {wide ? ' Laita hyökkäyssuuntaan katsottuna: V = vasen, K = keski, O = oikea; • = valittu käsin.' : plan.length > 1 ? ' Laidat näkyvät, kun valitset yhden pelin.' : ''}
                    {plan.some((g) => halfSegment(g) !== undefined) ? ' Paksu pystyviiva = puoliaika.' : ''}
                  </p>
                    </>
                  ) : (
                    <LineupSimulation games={plan} labels={games.map((g) => g.label)} players={simPlayers} away={gameAway} />
                  )}
                  <details className="card p-3 text-sm text-slate-700">
                    <summary className="cursor-pointer font-medium text-slate-900">Miten suunnitelma lasketaan?</summary>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed">
                      <li>Peli jaetaan vaihtoväliin tasaisiksi jaksoiksi (esim. 15 min ja 5 min → 3 jaksoa).</li>
                      <li>Kun peli on kahdessa puoliajassa, kumpikin jaetaan jaksoihin erikseen, joten vaihdot osuvat myös puoliajalle.</li>
                      <li>Maalivahti pysyy samana koko pelin, ellei toiselle puoliajalle valita toista (Pelit-osio). Vuorotellen-valinnalla maalivahdiksi sopivat kiertävät: vähiten vuoroja saanut ensin, tasatilanteessa maalivahtipelin vahvuus.</li>
                      <li>Jakson kentälle valitaan ne, joiden kenttäaika on eniten jäljessä omasta tavoitteestaan koko turnauksen ajalta (tasan tai painotettuna). Maalivahtiaikaa ei lasketa kenttäaikaan.</li>
                      {games.length > 1 && <li>Pelaaja, joka on mukana vain osassa peleistä (Mukana peleissä -osio), saa osuutensa niistä peleistä, joissa hän on. Poissa oltua peliä ei hyvitetä muissa peleissä.</li>}
                      <li>Pelipaikat jaetaan niin, että pelaajat ovat mahdollisimman paljon heille sopivilla paikoilla ja vahvuudet omilla linjoillaan; sama linja kuin edellisessä jaksossa on pieni etu.</li>
                      <li>Jos yhtäjaksoiselle ajalle on valittu raja, koko pelin vaihdot suunnitellaan kerralla: ensin rajat, sitten tasainen kenttäaika ja viimeisenä mahdollisimman vähän vaihtoja. Lukitut paikat menevät rajojen edelle.</li>
                      <li>Kehityskohteet: jokainen pelaa kerran linjalla, jonka taito on hänen kehityskohteensa.</li>
                      <li>Ero-luvussa eivät ole mukana pelaajat, jotka pelasivat kentällä kaiken maalivahtivuoroilta vapaan ajan.</li>
                    </ul>
                  </details>
                </>
              )}
            </section>
          </div>
        )}
      </div>

      {/* ---------- tulostettava penkkilista (ei taitotietoja) ---------- */}
      {plan && (
        <article className={`report-paper hidden bg-[#ffffff] text-[11px] leading-snug ${printMode === 'bench' ? 'print:block' : ''}`} style={{ color: pal.ink }}>
          <header className="mb-3 rounded-xl px-4 py-2 text-[#ffffff]" style={{ background: pal.header }}>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: pal.headerKicker }}>
              Peluutus
            </div>
            <h1 className="font-display text-[18px] font-semibold">
              {title} · {when}
            </h1>
            {team && <div className="text-[11px] opacity-90">{displayTeamName(team.name)}{format ? ` · ${format}` : ''}</div>}
            {stamp && <div className="text-[10px] opacity-75">{stamp}</div>}
          </header>
          {plan.map((g, gi) => (
            <section key={gi} className="mb-3 break-inside-avoid">
              <h2 className="mb-1 text-[13px] font-semibold">
                {games[gi]?.label ?? `Peli ${gi + 1}`} · {formationOf(g)} · {gameLengthText(g)}
              </h2>
              <table className="w-full border-collapse">
                <thead>
                  <tr style={{ borderBottom: `1px solid ${pal.line}` }}>
                    <th className="py-1 pr-2 text-left">Min</th>
                    {format && hasKeeper(format) && <th className="py-1 pr-2 text-left">MV</th>}
                    {LINES.map((l) => (
                      <th key={l} className="py-1 pr-2 text-left">
                        {ROLE_NAME[l]}
                      </th>
                    ))}
                    <th className="py-1 text-left">Vaihdossa</th>
                  </tr>
                </thead>
                <tbody>
                  {g.segments.map((s, si) => {
                    const onIds = new Set([s.gk, ...s.def, ...s.mid, ...s.fwd].filter(Boolean) as UUID[]);
                    const label = (id: UUID) => `${numberOf(id) !== undefined ? `${numberOf(id)} ` : ''}${name(id)}`;
                    return (
                      <tr key={si} style={{ borderBottom: `1px solid ${pal.line}`, ...(si === halfSegment(g) ? { borderTop: `2px solid ${pal.ink}` } : {}) }}>
                        <td className="py-1 pr-2 tabular-nums">{segmentRanges(g)[si]}{si === halfSegment(g) ? <span className="block text-[9px] font-semibold">2. puoliaika</span> : null}</td>
                        {format && hasKeeper(format) && <td className="py-1 pr-2">{s.gk ? label(s.gk) : ''}</td>}
                        {LINES.map((l) => (
                          <td key={l} className="py-1 pr-2">
                            {s[l].map(label).join(', ')}
                          </td>
                        ))}
                        <td className="py-1" style={{ color: pal.soft }}>
                          {present.filter((id) => !onIds.has(id) && !awayIn(gi, id)).map(label).join(', ')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          ))}
        </article>
      )}
      {printMode === 'list' && <GameSheetPrint sheet={sheet} pal={pal} />}
      {plan && printMode === 'plan' && (
        <LineupPlanPrint title={title} when={when} teamName={team ? displayTeamName(team.name) : undefined} format={format} labels={games.map((g) => g.label)} times={times} plan={plan} players={simPlayers} away={gameAway} pal={pal} stamp={stamp} />
      )}
      <Sheet open={templateOpen} onClose={() => setTemplateOpen(false)} title="Käytä pohjana" layer="z-[75]">
        <p className="mb-3 text-sm text-slate-600">
          Aiemman peluutuksen pelaajat (jotka ovat yhä joukkueessa), painotukset, vaihtoväli, muodostelma ja valinnat kopioidaan, ja suunnitelma lasketaan näille peleille. Maalivahdit, pelikohtainen muodostelma ja painotus valitaan uudelleen.
        </p>
        <ul className="space-y-1.5">
          {(templates ?? []).map((t) => {
            const lineupTpl = t.lineup;
            const parts = [
              `${lineupTpl.present.filter((id) => byId.has(id)).length} pelaajaa`,
              lineupTpl.intervalMin === 0 ? 'ei vaihtoja' : lineupTpl.intervalMin ? `vaihto ${lineupTpl.intervalMin} min` : 'vaihtoväli ehdotus',
              lineupTpl.formation ?? 'muodostelma ehdotus',
              lineupTpl.weights && Object.keys(lineupTpl.weights).length ? `painotus ${Object.keys(lineupTpl.weights).length}` : '',
              lineupTpl.season ? 'kauden tasaus' : '',
              lineupTpl.restEach ? 'kaikki vaihdossa' : '',
              ...limitText(lineupTpl),
            ].filter(Boolean);
            return (
              <li key={lineupTpl.plannedSessionId}>
                <button
                  type="button"
                  onClick={() => void applyTemplate(lineupTpl, templateLabel(t))}
                  className="press flex w-full items-center gap-3 rounded-2xl bg-[var(--surface-sunk)] px-3 py-2.5 text-left hover:ring-1 hover:ring-[var(--line)]"
                >
                  <IconHistory size="1.1rem" className="shrink-0 text-slate-500" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">{templateLabel(t)}</span>
                    <span className="block truncate text-xs text-slate-600">{parts.join(' · ')}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>
      <Sheet open={outOpen} onClose={() => setOutOpen(false)} title="Jaa ja tulosta" layer="z-[75]">
        <div className="space-y-3">
          {plan && <OutRow title="Suunnitelma PDF:nä" text={`A4 vaaka: ${games.length > 1 ? 'etusivulla pelit ja minuutit, sitten ' : ''}jokaisesta pelistä oma sivu: aloituskokoonpano kentällä, vaihdot taulukkona ja aikajana pelaajittain.${onPhone ? '' : ' Valitse tulostuksessa Tallenna PDF:nä.'}`} action="Tee PDF" onClick={() => void print('plan')} />}
          {plan && <OutRow title="Penkkilista" text="Yksi sivu: jaksot taulukkona, numerot, nimet ja paikat." action={onPhone ? 'Tee PDF' : 'Tulosta'} onClick={() => void print('bench')} />}
          <div className="rounded-2xl bg-[var(--surface-sunk)] p-3">
            <div className="text-sm font-semibold text-slate-900">Pelit ja pelaajat</div>
            <p className="mt-0.5 text-xs text-slate-600">Perustiedot, pelien ajat, kentät ja kesto sekä mukana olevat pelaajat. Ei kokoonpanoa eikä vaihtoja. Listassa on pelaajien nimet.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button onClick={() => void print('list')}>{onPhone ? 'Tee PDF' : 'Tulosta'}</Button>
              <Button variant="secondary" onClick={shareText}>
                {onPhone ? 'Jaa tekstinä' : 'Kopioi teksti'}
              </Button>
            </div>
          </div>
          {plan && <div className="rounded-2xl bg-[var(--surface-sunk)] p-3">
            <div className="text-sm font-semibold text-slate-900">Jakokuva</div>
            <p className="mt-0.5 text-xs text-slate-600">Kuva pelistä joukkueen viestiryhmään: aloituskokoonpano ja vaihdot. Ei taitotietoja.</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {games.map((_, gi) => (
                <button
                  key={gi}
                  type="button"
                  onClick={() => {
                    setOutOpen(false);
                    setShareGame(gi);
                  }}
                  className="press inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[var(--surface)] px-3 text-sm font-semibold text-slate-800 ring-1 ring-[var(--line)]"
                >
                  <IconShare size="0.95rem" /> {games.length > 1 ? `Peli ${gi + 1}` : 'Tee kuva'}
                </button>
              ))}
            </div>
          </div>}
        </div>
      </Sheet>
      {plan && shareGame !== null && plan[shareGame] && (
        <ShareImageSheet
          open
          onClose={() => setShareGame(null)}
          title={games.length > 1 ? `Jaa: ${games[shareGame]?.label ?? ''}` : 'Jaa peluutus'}
          alt="Peluutuksen jakokuvan esikatselu"
          teamName={team?.name}
          layer="z-[75]"
          render={async (o) => drawLineupImage(lineupImageOf(plan[shareGame], shareGame), o)}
          renderKey={JSON.stringify([shareGame, shareNames, plan[shareGame], simPlayers, stamp])}
          fileName={`peluutus-${entry.plan.date}-peli-${shareGame + 1}.png`}
          prefsKey="lineupSharePrefs"
        >
          <Switch on={shareNames} onChange={setShareNames} label="Näytä nimet" text="Kuva on julkinen, kun jaat sen. Ilman nimiä kuvassa ovat vain pelinumerot." />
        </ShareImageSheet>
      )}
      {plan && walkGame !== null && (
        <GameWalkthroughSheet plan={plan} first={walkGame} labels={games.map((x) => x.label)} times={times} players={simPlayers} present={simPlayers.map((p) => p.id)} away={gameAway} onClose={() => setWalkGame(null)} />
      )}
      {clockOpen && <GameClock profile={profile} entry={entry} onClose={() => setClockOpen(false)} onLineup={() => setClockOpen(false)} />}
      {boardOpen && <TacticsBoard profile={profile} entry={entry} onClose={() => setBoardOpen(false)} />}
      {playersPanel && team && (
        <PlayersPanel
          profile={profile}
          teamId={team.id}
          onClose={() => setPlayersPanel(false)}
          // Uusi pelaaja mukaan peluutukseen kuten Lisää pelaaja -sirusta (1.1.166, auditoinnin B2).
          onAdded={(p, teamId) => {
            if (teamId !== team.id) return false;
            if (!present.includes(p.id)) change({ present: [...present, p.id] });
            return true;
          }}
        />
      )}
      {playersSheet !== null && team && (
        <PlayersSheet
          team={team}
          profile={profile}
          start={playersSheet}
          layer="z-[75]"
          onClose={() => setPlayersSheet(null)}
          onSaved={(p, isNew) => {
            if (isNew && !present.includes(p.id)) change({ present: [...present, p.id] });
          }}
        />
      )}
    </div>,
    document.body,
  );
}

/** Valitun ruudun vaihto: muut mukana olevat pelaajat ja heidän roolinsa samassa jaksossa. */
/** Valintapaneelin osio (1.1.153): otsikko, yhteenveto ja avautuva sisältö. Auki/kiinni muistetaan laitteella;
 *  pienennetyn paneelin kuvake avaa osion ja vierittää sen näkyviin (focus). */
/** Kauden peliaika pelaajittain suhteessa tasaosuuteen ja tasausvalinta (1.1.153, vaihe 4c). */
/** Pelipäivä käynnissä (1.1.153) ja sen nollaus (1.1.162): pelikello ja pelatut minuutit pois vahvistuksen jälkeen. */
function DayRunning({ label, onRestart }: { label: string; onRestart: () => Promise<void> }) {
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <div className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 ring-1 ring-amber-200 dark:bg-[#3a2a10] dark:text-amber-200 dark:ring-[#6b4a14]">
      <p>Pelipäivä on käynnissä ({label}). Muutokset koskevat vain loppupäivää: pelattu osa pysyy, ja poistettu pelaaja merkitään lähteneeksi.</p>
      {ask ? (
        <div className="mt-2">
          <p className="font-semibold">Nollataanko pelikello ja pelatut minuutit? Suunnitelma ei muutu.</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await onRestart();
                } finally {
                  setBusy(false);
                  setAsk(false);
                }
              }}
              className="hit press rounded-full bg-amber-600 px-3 py-1 font-semibold text-[#ffffff] hover:bg-amber-700 disabled:opacity-60"
            >
              Aloita alusta
            </button>
            <button type="button" onClick={() => setAsk(false)} className="hit press rounded-full px-3 py-1 font-semibold ring-1 ring-amber-300 hover:bg-amber-100 dark:ring-[#6b4a14] dark:hover:bg-[#4a3614]">
              Peruuta
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAsk(true)} className="hit press mt-1.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ring-1 ring-amber-300 hover:bg-amber-100 dark:ring-[#6b4a14] dark:hover:bg-[#4a3614]">
          <IconRepeat size="0.9rem" /> Aloita päivä alusta
        </button>
      )}
    </div>
  );
}

function SeasonPanel({
  rows,
  count,
  players,
  on,
  onChange,
}: {
  rows: Map<UUID, PlayRow> | undefined;
  count: number;
  players: { id: UUID; name: string }[];
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  const list = players
    // Peliaika (kenttä + maali) kuten Pelaajat-näkymässä (1.1.166, auditoinnin B1).
    .map((p) => {
      const pct = playPercent(rows?.get(p.id));
      return { ...p, row: rows?.get(p.id), ratio: pct === undefined ? undefined : pct / 100 };
    })
    .sort((a, b) => (a.ratio ?? 9) - (b.ratio ?? 9) || a.name.localeCompare(b.name, 'fi'));
  return (
    <div className="space-y-2.5">
      <Switch
        on={on}
        onChange={onChange}
        label="Tasaa kauden peliaikaa"
        text="Kauden aiemmissa peleissä vähemmän pelanneet saavat hieman enemmän (ero enintään noin 30 % päivän tasaosuudesta), ja maalivuorot kiertävät kauden yli."
      />
      {!rows ? null : count === 0 ? (
        <p className="text-sm text-slate-600">Tämän kauden aiempia peluutuksia ei vielä ole. Pelatut peluutukset kertyvät tähän.</p>
      ) : (
        <>
          <ul className="space-y-1" aria-label="Kauden peliaika">
            {list.map((p) => (
              <li key={p.id} className="grid grid-cols-[minmax(0,1fr)_5.5rem_3rem] items-center gap-2 text-sm">
                <span className="truncate font-medium text-slate-800">{p.name}</span>
                <span className="h-2 overflow-hidden rounded-full bg-[var(--surface-sunk)]" aria-hidden>
                  {p.ratio !== undefined && (
                    <span
                      className={`block h-full rounded-full ${p.ratio < 0.85 ? 'bg-amber-500' : p.ratio > 1.15 ? 'bg-sky-600' : 'bg-green-600'}`}
                      style={{ width: `${Math.min(100, (p.ratio / 1.5) * 100)}%` }}
                    />
                  )}
                </span>
                <span className="text-right text-xs font-semibold tabular-nums text-slate-700" title={p.row ? `${p.row.play} min peliaikaa (kentällä ${p.row.field}${p.row.gk ? `, maalissa ${p.row.gk}` : ''}), tasaosuus ${p.row.fairPlay} min, ${p.row.days} pv` : undefined}>
                  {p.ratio !== undefined ? `${Math.round(p.ratio * 100)} %` : 'uusi'}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-500">
            Peliaika (kenttä + maali) kauden {count} aiemmassa peluutuksessa suhteessa tasaosuuteen (100 % = tasan; toteuma, kun pelikello on kirjannut vaihdot). Sama luku näkyy Pelaajat-näkymän Kausi-kohdassa. Tasaus jakaa kenttäaikaa, ja maalivuorot kiertävät erikseen.
          </p>
        </>
      )}
    </div>
  );
}

function PanelSection({
  id,
  title,
  summary,
  icon,
  defaultOpen = true,
  ready,
  focus,
  onFocused,
  children,
}: {
  id: string;
  title: string;
  summary: string;
  icon: ReactNode;
  defaultOpen?: boolean;
  /** Peluutus oli jo tehty avattaessa: osiot ovat oletuksena kiinni, ja avaukset muistetaan erikseen (27.12.2026). */
  ready: boolean;
  focus: string | null;
  onFocused: () => void;
  children: ReactNode;
}) {
  const [open, toggle] = useCollapsible(ready ? `lineup-ready-${id}` : `lineup-${id}`, ready ? false : defaultOpen);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focus !== id) return;
    if (!open) toggle();
    onFocused();
    requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);
  return (
    <div ref={ref} className="scroll-mt-2 border-t border-[var(--line)] py-1">
      <button type="button" onClick={toggle} aria-expanded={open} className="press flex min-h-12 w-full items-center gap-3 rounded-xl px-1 text-left hover:bg-[var(--surface-sunk)]">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-green-50 text-green-800 dark:bg-[#12301f] dark:text-green-300">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-tight text-slate-900">{title}</span>
          <span className="block truncate text-xs text-slate-500">{summary}</span>
        </span>
        <IconChevronDown size="1.1rem" className={`shrink-0 text-slate-500 transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
      </button>
      <Collapse open={open}>
        <div className="px-1 pb-3 pt-2">{children}</div>
      </Collapse>
    </div>
  );
}

function SwapPanel({
  sel,
  game,
  presentIds,
  name,
  onSwap,
  onCancel,
  label,
  spot,
  hasCenter,
  footText,
  placed,
  games,
  onSide,
  onReset,
}: {
  sel: Selected;
  game: LineupGame;
  presentIds: UUID[];
  name: (id: UUID) => string;
  onSwap: (other: UUID) => void;
  onCancel: () => void;
  label: string;
  /** Kohta linjassa tässä jaksossa (laita näytetään, kun linjalla on useampi). */
  spot?: SideSpot;
  /** Linjalla on kolme tai useampi: myös keskikohta on valittavissa. */
  hasCenter: boolean;
  footText?: string;
  /** Onko pelaaja jo tässä kohdassa kaikissa laajuuden jaksoissa? */
  placed: (spot: SideSpot, scope: SideScope) => boolean;
  games: number;
  onSide: (spot: SideSpot, scope: SideScope) => void;
  /** Kaikki laidat automaattisiksi; puuttuu, kun mitään ei ole valittu käsin. */
  onReset?: () => void;
}) {
  const seg = game.segments[sel.seg];
  if (!seg) return null;
  const mine = roleIn(seg, sel.id);
  const others = presentIds.filter((id) => id !== sel.id);
  const roleText = (r: FieldPosition | undefined) => (r ? ROLE_NAME[r].toLocaleLowerCase('fi') : 'vaihdossa');
  return (
    <div className="card sticky top-[4.5rem] z-[2] space-y-2 p-3" role="region" aria-label="Vaihda pelaaja">
      <div className="flex items-start gap-2 text-sm">
        <div className="min-w-0 flex-1 text-slate-700">
          {label}, {segmentRanges(game)[sel.seg]} min: <strong className="text-slate-900">{name(sel.id)}</strong> ({roleText(mine)})
        </div>
        <button type="button" className="text-sm font-medium text-slate-600 hover:underline" onClick={onCancel}>
          Peruuta
        </button>
      </div>
      {spot && (
        <div className="flex flex-wrap items-center gap-1.5 border-b border-[var(--line)] pb-2">
          <span className="mr-1 text-sm text-slate-700">Laita tässä:</span>
          {(hasCenter ? (['left', 'center', 'right'] as const) : (['left', 'right'] as const)).map((v) => (
            <ToggleChip compact key={v} on={spot === v} onChange={() => (spot === v ? undefined : onSide(v, { game: sel.game, seg: sel.seg }))}>
              {v === 'left' ? 'Vasen' : v === 'center' ? 'Keski' : 'Oikea'}
            </ToggleChip>
          ))}
          {(game.segments.length > 1 || games > 1) && (
            <span className="flex flex-wrap items-center gap-1.5 max-sm:basis-full sm:ml-3">
              <span className="mr-1 text-sm text-slate-700">{SIDE_TEXT[spot][0].toLocaleUpperCase('fi') + SIDE_TEXT[spot].slice(1)} myös:</span>
              {game.segments.length > 1 && (
                <ToggleChip compact on={placed(spot, { game: sel.game })} onChange={() => (placed(spot, { game: sel.game }) ? undefined : onSide(spot, { game: sel.game }))}>
                  Koko peliin
                </ToggleChip>
              )}
              {games > 1 && (
                <ToggleChip compact on={placed(spot, {})} onChange={() => (placed(spot, {}) ? undefined : onSide(spot, {}))}>
                  Kaikkiin peleihin
                </ToggleChip>
              )}
            </span>
          )}
          <span className="basis-full text-xs text-slate-500">
            {footText ? `${name(sel.id)}: ${footText}. ` : ''}Linjan toinen pelaaja siirtyy vastapuolelle. Valitsemattomat laidat menevät vahvemman jalan mukaan.
            {onReset && (
              <button type="button" className="hit ml-1.5 font-semibold text-slate-700 underline decoration-dotted underline-offset-2" onClick={onReset}>
                Palauta kaikki laidat jalan mukaan
              </button>
            )}
          </span>
        </div>
      )}
      <div className="text-sm text-slate-700">Vaihda paikkaa:</div>
      <div className="flex flex-wrap gap-1.5">
        {others.map((id) => {
          const r = roleIn(seg, id);
          if (!r && !mine) return null; // kaksi vaihtopelaajaa: ei muutosta
          return (
            <button key={id} type="button" onClick={() => onSwap(id)} className={`press min-h-9 rounded-full px-3 text-sm font-semibold max-sm:min-h-8 max-sm:px-2.5 max-sm:text-xs ${r ? ROLE_CLASS[r] : 'bg-[var(--surface-sunk)] text-slate-700 ring-1 ring-[var(--line)]'}`}>
              {name(id)} · {roleText(r)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function OutRow({ title, text, action, onClick }: { title: string; text: string; action: string; onClick: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-[var(--surface-sunk)] p-3">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-slate-900">{title}</div>
        <p className="mt-0.5 text-xs text-slate-600">{text}</p>
      </div>
      <Button className="shrink-0" onClick={onClick}>
        {action}
      </Button>
    </div>
  );
}
