// Pelikello kentän laidalle (1.12.2026, peluutuksen vaihe 3): koko ruudun näkymä puhelimelle. Iso peliaika,
// seuraava vaihto ja aika siihen, SISÄÄN- ja ULOS-nimet paikkoineen. Ennakkovaroitus 30 s ennen (värinä +
// kaksi piippausta), vaihtohetkellä voimakkaampi värinä ja äänimerkki, muistutus 20 s välein kuittaukseen
// asti. Näyttö pysyy päällä (Wake Lock), kellon voi pysäyttää, ja tila säilyy laitteella.
// Ulkoasu 1.1.150: tulostaulun kello ja jaksojen aikajana, vaihdot pareina (ulos → sisään samalta paikalta),
// kenttäkortti pelipaikan väreillä ja yhden rivin ohjaimet; PC:llä kaksi palstaa.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo, type FixtureEntry } from '../../db/repositories';
import { ackChange, changePairs, clockView, gameSeconds, halfSeconds, loadClock, mmss, newClock, pauseClock, roleOf, saveClock, segmentStarts, startClock, startSecondHalf, toHalfTime, type ClockState } from '../../domain/gameClock';
import { halfSegment, isAway, LINES, type LineupSegment } from '../../domain/lineup';
import type { PlanPoint, SplitResult } from '../../domain/lineupReplan';
import { ackAfter, rebalanceNeed, saveAck, saveProgress, saveReplan, saveRewind, saveSwapNow } from './lineupEdit';
import { today } from '../../ui/today';
import { useToast } from '../../ui/Toast';
import { playerName, playerNumber, POSITION_SHORT } from '../../domain/players';
import type { FieldPosition, GameFormat, Lineup, Player, Profile, UUID } from '../../domain/types';
import { useBackClose } from '../../ui/backClose';
import { useDialogFocus } from '../../ui/dialogFocus';
import { IconBoard, IconCheck, IconChevronDown, IconChevronRight, IconClose, IconPause, IconPlay, IconRestart, IconSwap, IconUsers, IconVolume, IconVolumeOff } from '../../ui/icons';
import { lockScroll, unlockScroll } from '../../ui/Sheet';
import { playSound } from '../../ui/sound';
import { gamesOf } from './lineupShared';
import { TOKEN_COLOR } from './LineupSimulation';
import { TacticsBoard } from './TacticsBoard';

const ROLE_LONG: Record<FieldPosition, string> = { gk: 'maalivahti', def: 'puolustus', mid: 'keskikenttä', fwd: 'hyökkäys' };
const ROLE_TITLE: Record<FieldPosition, string> = { gk: 'Maalivahti', def: 'Puolustus', mid: 'Keskikenttä', fwd: 'Hyökkäys' };
const SOUND_KEY = 'clockSound';
// Vaihtoparien numeropallo; matalalla näytöllä pienempi, jotta kaikki mahtuu ilman vieritystä.
const PAIR_DISC = 'size-8 text-base lg:size-10 lg:text-lg';
const PAIR_DISC_DENSE = 'size-7 text-sm lg:size-10 lg:text-lg';

function readSoundPref(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

const vibrate = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p);
  } catch {
    // ei värinää
  }
};

export function GameClock({
  profile,
  entry,
  onClose,
  onLineup,
  startGame,
}: {
  profile: Profile;
  entry: FixtureEntry;
  onClose: () => void;
  /** Peluutus-painike yläpalkissa (1.1.153): avaa peluutuksen kellon tilalle tai palaa siihen. */
  onLineup?: () => void;
  /** Pelipäivä-kortista: aloita tästä pelistä, jos kellossa on vasta aiempi peli (päättynyt tai aloittamatta). */
  startGame?: number;
}) {
  const planId = entry.plan.id;
  const lineup = useLiveQuery(() => repo.getLineup(planId), [planId]);
  const playersRaw = useLiveQuery(() => (lineup ? repo.listPlayers(lineup.teamId) : Promise.resolve([] as Player[])), [lineup?.teamId]);
  const byId = useMemo(() => new Map((playersRaw ?? []).map((p) => [p.id, p])), [playersRaw]);
  const labels = gamesOf(entry).map((g) => g.label);
  const [state, setState] = useState<ClockState>(() => {
    const s = loadClock(planId);
    if (startGame !== undefined && (!s || (startGame > s.game && s.runningSince === null))) return newClock(startGame);
    return s ?? newClock();
  });
  const [now, setNow] = useState(() => Date.now());
  const [sound, setSound] = useState(readSoundPref);
  const [confirmReset, setConfirmReset] = useState(false);
  const fired = useRef(new Set<string>());
  const [changeOpen, setChangeOpen] = useState(false);
  const teams = useLiveQuery(() => repo.listTeams(profile.id), [profile.id]);
  const toast = useToast();
  const lastRemind = useRef(0);

  const update = (fn: (s: ClockState) => ClockState) =>
    setState((prev) => {
      const next = fn(prev);
      saveClock(planId, next);
      return next;
    });

  useBackClose(true, onClose);
  const changeOpenRef = useRef(false);
  changeOpenRef.current = changeOpen;
  // Taktiikkataulu kellon päällä (1.1.157): kello käy taustalla, hälytykset toimivat.
  const [boardOpen, setBoardOpen] = useState(false);
  const boardOpenRef = useRef(false);
  boardOpenRef.current = boardOpen;
  // Escape sulkee vain kellon (kaappausvaihe; auki oleva muutospaneeli ensin), sivun vieritys lukitaan.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Taulun päällä oleva paneeli (tilanteet, jakokuva) sulkeutuu ensin taulun omalla käsittelyllä.
      if (boardOpenRef.current && document.querySelector('[data-tb-layer]')) return;
      e.stopImmediatePropagation();
      if (boardOpenRef.current) setBoardOpen(false);
      else if (changeOpenRef.current) setChangeOpen(false);
      else onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  // Puhelimen tilapalkki samaan tummaan sävyyn kellon ajaksi (iPhonen koti-valikon sovellus), palautus suljettaessa.
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    const prev = meta?.getAttribute('content');
    meta?.setAttribute('content', '#07110d');
    return () => {
      if (meta && prev) meta.setAttribute('content', prev);
    };
  }, []);

  // Taustasivu ei vieritä kellon alla (iPhone), 1.1.151.
  useEffect(() => {
    lockScroll();
    return unlockScroll;
  }, []);

  // Kellon päivitys 4 kertaa sekunnissa.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  // Näyttö pysyy päällä; puhelimella koko näyttö.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const request = async () => {
      try {
        lock = (await navigator.wakeLock?.request('screen')) ?? null;
      } catch {
        lock = null;
      }
    };
    void request();
    const onVis = () => {
      if (document.visibilityState === 'visible') void request();
    };
    document.addEventListener('visibilitychange', onVis);
    let entered = false;
    try {
      if (window.matchMedia('(pointer: coarse)').matches && !document.fullscreenElement && document.documentElement.requestFullscreen) {
        entered = true;
        void document.documentElement.requestFullscreen().catch(() => (entered = false));
      }
    } catch {
      entered = false;
    }
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      void lock?.release().catch(() => undefined);
      if (entered && document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, []);

  const games = lineup?.games ?? [];
  const gi = Math.min(state.game, Math.max(0, games.length - 1));
  const game = games[gi];
  const view = game ? clockView(game, state, now) : undefined;
  const running = state.runningSince !== null;

  // Hälytykset: ennakkovaroitus kerran, vaihtohetki kerran ja muistutus 20 s välein kuittaukseen asti.
  useEffect(() => {
    if (!view || !running) return;
    // Puoliaika: kello pysähtyy, ja toinen puoliaika alkaa vasta painikkeesta.
    if (view.atHalf && game) {
      update((s) => toHalfTime(game, s, Date.now()));
      if (lineup) void saveProgress(lineup, gi, view.t).catch(() => undefined);
      vibrate([800]);
      if (sound) playSound('subWarn', 0, { force: true, volume: 0.35 });
      return;
    }
    const c = view.change;
    if (c) {
      const k = `${gi}:${c.toSeg}`;
      if (view.warn && !fired.current.has(`w${k}`)) {
        fired.current.add(`w${k}`);
        vibrate([200, 120, 200]);
        if (sound) playSound('subWarn', 0, { force: true, volume: 0.35 });
      }
      if (view.due) {
        if (!fired.current.has(`n${k}`)) {
          fired.current.add(`n${k}`);
          lastRemind.current = now;
          vibrate([500, 200, 500, 200, 500]);
          if (sound) playSound('subNow', 0, { force: true, volume: 0.5 });
        } else if (now - lastRemind.current > 20_000) {
          lastRemind.current = now;
          vibrate([300, 150, 300]);
          if (sound) playSound('subNow', 0, { force: true, volume: 0.5 });
        }
      }
    }
    if (view.ended) {
      update((s) => pauseClock(s, Date.now()));
      vibrate([800]);
      if (sound) playSound('subWarn', 0, { force: true, volume: 0.35 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view?.warn, view?.due, view?.change?.toSeg, view?.ended, view?.atHalf, now, running, gi, sound]);

  const name = (id: UUID) => {
    const p = byId.get(id);
    return p ? playerName(p, profile) : '?';
  };
  const num = (id: UUID) => {
    const p = byId.get(id);
    return p ? playerNumber(p, profile) : undefined;
  };
  // Numeropallo: kiinteät värit (tumma teema muuttaa bg-white-luokan tummaksi pinnaksi). Pelipaikan väri kuten Kenttä-näkymässä.
  const disc = (id: UUID, role: FieldPosition | 'bench' | 'plain', size = 'size-8 text-base lg:size-10 lg:text-lg') => {
    const col = role === 'plain' ? { bg: '#ffffff', ink: '#0b1712' } : TOKEN_COLOR[role];
    return (
      <span className={`clock-face grid shrink-0 place-items-center rounded-full leading-none ring-2 ring-[#07110d] ${size}`} style={{ background: col.bg, color: col.ink }}>
        {num(id) ?? name(id).slice(0, 1)}
      </span>
    );
  };

  // Kentällä nyt -rivin otsake: koko nimi (Hyökkäys, Keskikenttä…), matalalla näytöllä lyhenne (1.1.151).
  const roleLabel = (role: FieldPosition) =>
    dense >= 2 ? (
      <span className="w-7 shrink-0 text-xs font-bold text-white/60 lg:w-32 lg:text-sm">{POSITION_SHORT[role]}</span>
    ) : (
      <span className="w-[5.5rem] shrink-0 text-xs font-semibold text-white/60 lg:w-32 lg:text-sm">{ROLE_TITLE[role]}</span>
    );

  const toggleSound = () => {
    const v = !sound;
    setSound(v);
    try {
      localStorage.setItem(SOUND_KEY, v ? 'on' : 'off');
    } catch {
      // valinta voimassa tämän istunnon
    }
  };

  const field = game && view ? game.segments[view.fieldSeg] : undefined;
  const benchIds = field && lineup ? lineup.present.filter((id) => byId.has(id) && !lineup.left?.includes(id) && !isAway(lineup.gameAway, gi, id) && ![field.gk, ...field.def, ...field.mid, ...field.fwd].includes(id)) : [];
  const c = view?.change;
  const starts = game ? segmentStarts(game) : [];

  // Vaihtoparit: ulos lähtevä ja hänen paikalleen tuleva samalta pelipaikalta, loput järjestyksessä (changePairs).
  const pairs = c && game ? changePairs(game.segments[c.fromSeg], c.change) : [];

  // Tila: normaali / ennakko / vaihda nyt / ei vaihtoja / päättynyt.
  const mode: 'next' | 'warn' | 'due' | 'half' | 'none' | 'ended' = !view ? 'none' : view.atHalf ? 'half' : view.ended ? 'ended' : view.due ? 'due' : c && view.warn ? 'warn' : c ? 'next' : 'none';
  const tone = {
    next: { head: 'bg-white/[0.07] text-white', kicker: 'text-[#86efac]', bar: '#4ade80' },
    warn: { head: 'bg-[#f59e0b] text-[#1c1407]', kicker: 'text-[#1c1407]/75', bar: '#1c1407' },
    due: { head: 'anim-due bg-[#16a34a] text-white', kicker: 'text-white/85', bar: '#ffffff' },
    half: { head: 'bg-[#0369a1] text-white', kicker: 'text-white/85', bar: '#ffffff' },
    none: { head: 'bg-white/[0.07] text-white', kicker: 'text-white/60', bar: '#4ade80' },
    ended: { head: 'bg-white/[0.07] text-white', kicker: 'text-white/60', bar: '#4ade80' },
  }[mode];
  // Ennakon edistyminen: edellisestä vaihtopisteestä tähän vaihtoon.
  const prevAt = c ? (starts[c.toSeg - 1] ?? 0) : 0;
  const changeProgress = c && view ? Math.min(1, Math.max(0, (view.t - prevAt) / Math.max(1, c.at - prevAt))) : 0;
  const halfAt = game ? halfSeconds(game) : undefined;
  const halfSeg = halfSegment(game);
  // Seuraava vaihto tehdään puoliajalla.
  const atBreak = !!c && !!view && view.period === 1 && c.at === halfAt;
  const breakSec = state.breakFrom === undefined ? 0 : Math.max(0, (now - state.breakFrom) / 1000);
  const late = view?.untilChange !== undefined && view.untilChange < 0 ? -view.untilChange : 0;

  // Puhelimella kaikki tiedot mahtuvat ilman vieritystä (1.1.152): jos sisältö ei mahdu, näkymää tiivistetään
  // portaittain (1: pienempi kello, ei Kentällä nyt -otsikkoa; 2: lyhenteet ja pienemmät vaihtoparit;
  // 3: tiiviit kenttärivit; 4: kentältä näytetään vain vaihtopelaajat, kentällä olevat näkyvät vaihtopareista). Taso nollautuu, kun vaihto, tila tai ikkunan koko muuttuu.
  const scrollRef = useRef<HTMLDivElement>(null);
  const [dense, setDense] = useState(0);
  const fitKey = `${gi}:${c?.toSeg ?? -1}:${mode}:${pairs.length}:${c?.change.moves.length ?? 0}:${benchIds.length}`;
  const [fitFor, setFitFor] = useState(fitKey);
  if (fitFor !== fitKey) {
    setFitFor(fitKey);
    setDense(0);
  }
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || getComputedStyle(el).display === 'contents') return;
    if (el.scrollHeight > el.clientHeight + 1 && dense < 4) setDense(dense + 1);
  });
  useEffect(() => {
    const onResize = () => setDense(0);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const status = !view ? '' : view.ended ? 'Päättyi' : view.atHalf ? 'Puoliaika' : running ? 'Käy' : view.t > 0 ? 'Tauko' : 'Valmis';
  const statusCls = running ? 'text-[#86efac]' : view?.ended ? 'text-white/60' : view && view.t > 0 ? 'text-[#fcd34d]' : 'text-white/70';

  const resetBtn = (
    <button
      type="button"
      onClick={() => {
        if (!confirmReset) {
          setConfirmReset(true);
          window.setTimeout(() => setConfirmReset(false), 4000);
          return;
        }
        setConfirmReset(false);
        fired.current.clear();
        update((s) => newClock(s.game));
        // Pisimmälle edenneen pelin nollaus poistaa myös sen edistymisen ja toteuman (auditoinnin H1, L1).
        if (lineup) void saveRewind(lineup, gi).catch(() => undefined);
      }}
      aria-label={confirmReset ? 'Vahvista: kello alkuun' : 'Kello alkuun'}
      title="Kello alkuun"
      className={`press grid h-14 shrink-0 place-items-center rounded-full text-sm font-bold transition-[width,background-color] ${confirmReset ? 'w-28 bg-[#dc2626] text-white' : 'w-14 bg-white/[0.08] text-white ring-1 ring-white/20'}`}
    >
      {confirmReset ? 'Vahvista' : <IconRestart size="1.4rem" />}
    </button>
  );
  // Toteuma (1.1.153): seuraavaan peliin siirryttäessä loppupäivä tasataan pelattujen pelien todellisilla minuuteilla.
  const balancing = useRef(false);
  const rebalanceNext = async (next: number, sig: string, key: string) => {
    const format = entry.fixture?.format ?? teams?.find((t) => t.id === lineup?.teamId)?.format ?? lineup?.format;
    if (!lineup || !playersRaw || !format || balancing.current) return;
    balancing.current = true;
    const prev = lineup;
    try {
      await saveReplan(lineup, playersRaw, format, { game: next, sec: 0 }, {});
      // Merkintä vasta onnistuneen tasauksen jälkeen; uusi toteuma (eri tunniste) tasataan uudelleen (auditoinnin H2).
      try {
        localStorage.setItem(key, sig);
      } catch {
        // Ilman laitteen muistia tasaus voi toistua; se on harmitonta (sama tulos).
      }
      toast(`${labels[next] ?? `Peli ${next + 1}`} tasattiin toteuman mukaan`, { label: 'Kumoa', run: () => void repo.saveLineup(prev) });
    } catch {
      // Suunnitelma pysyy ennallaan.
    } finally {
      balancing.current = false;
    }
  };
  // Uuden, vielä aloittamattoman pelin alussa (kello 0:00) tasaus, kun pelatuissa peleissä on eroja.
  const atStart = !!view && view.t === 0 && !running;
  useEffect(() => {
    // Pelaajalista on hetken tyhjä ennen latautumista: tasataan vasta, kun joukkueen pelaajat ovat tiedossa.
    // Lukittu suunnitelma (1.1.198) ei tasaudu itsestään; pelinaikaiset muutokset tehdään Muutos-valikosta.
    if (!lineup || lineup.locked || !playersRaw?.some((p) => lineup.present.includes(p.id)) || !atStart) return;
    const sig = rebalanceNeed(lineup, gi);
    if (!sig) return;
    const key = `lineupBalanced:${planId}:${gi}`;
    try {
      if (localStorage.getItem(key) === sig) return;
    } catch {
      // jatketaan
    }
    void rebalanceNext(gi, sig, key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gi, atStart, lineup, playersRaw]);
  // Pelin loppu kirjataan edistymiseen (seuraava peli alkaa tasauksen ja peluutuksen kannalta).
  useEffect(() => {
    if (lineup && game && view?.ended) void saveProgress(lineup, gi, gameSeconds(game)).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view?.ended, gi, !!lineup]);
  // Pelivalikosta katsottu, jo pelattu peli: muutokset vain pelattavana olevaan peliin.
  const behind = !!lineup?.progress && lineup.progress.date === today() && gi < lineup.progress.game;
  // Muutokset kesken pelin (1.1.153): nopea vaihto, pois loppupäiväksi ja mukaan.
  const changeBtn = (
    <button
      type="button"
      disabled={!game || !lineup || behind}
      onClick={() => setChangeOpen(true)}
      aria-label="Muutos"
      title={behind ? 'Peli on jo pelattu: muutokset tehdään pelattavana olevaan peliin' : 'Muutos: vaihda nyt, pois loppupäiväksi tai mukaan'}
      className="press grid size-14 shrink-0 place-items-center rounded-full bg-white/[0.08] text-white ring-1 ring-white/20 disabled:opacity-40"
    >
      <IconSwap size="1.4rem" />
    </button>
  );
  const soundBtn = (
    <button
      type="button"
      onClick={toggleSound}
      aria-pressed={sound}
      aria-label={sound ? 'Ääni päällä' : 'Ääni pois'}
      title={sound ? 'Ääni päällä' : 'Ääni pois'}
      className={`press grid size-14 shrink-0 place-items-center rounded-full ring-1 ${sound ? 'bg-white/[0.08] text-white ring-white/20' : 'bg-transparent text-white/55 ring-white/15'}`}
    >
      {sound ? <IconVolume size="1.4rem" /> : <IconVolumeOff size="1.4rem" />}
    </button>
  );
  const playBtn = (wide: boolean) => (
    <button
      type="button"
      disabled={view?.ended}
      onClick={() => {
        update((s) => (s.runningSince === null ? startClock(s, Date.now()) : pauseClock(s, Date.now())));
        // Käynnistys ja tauko kirjaavat päivän edistymisen (pelipäivä alkanut, mihin asti pelattu).
        if (lineup && view) void saveProgress(lineup, gi, view.t).catch(() => undefined);
      }}
      aria-label={running ? 'Tauko' : view && view.t > 0 ? 'Jatka' : 'Käynnistä'}
      className={`press flex h-14 items-center justify-center gap-2 rounded-full text-lg font-bold disabled:opacity-40 ${wide ? 'min-w-0 flex-1 max-[359px]:text-base' : 'w-14 shrink-0'} ${
        running ? 'bg-white/[0.08] text-white ring-1 ring-white/25' : 'bg-[#fff] text-[#07110d] shadow-[0_8px_30px_-8px_rgba(255,255,255,0.45)]'
      }`}
    >
      {/* Alle 360 px leveällä leveässä painikkeessa vain teksti, jotta se mahtuu (1.1.264). */}
      <span className={wide ? 'hidden min-[360px]:block' : ''}>{running ? <IconPause size="1.4rem" /> : <IconPlay size="1.4rem" />}</span>
      {wide && <span>{running ? 'Tauko' : view && view.t > 0 ? 'Jatka' : 'Käynnistä'}</span>}
    </button>
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[90] grid grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] text-white [color-scheme:dark] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-rows-[auto_minmax(0,1fr)_auto_auto_minmax(0,1fr)] lg:gap-x-10"
      role="dialog"
      aria-modal="true"
      aria-label="Pelikello"
      style={{
        paddingTop: 'max(env(safe-area-inset-top), var(--titlebar-h, 0px))',
        paddingBottom: 'env(safe-area-inset-bottom)',
        background: 'radial-gradient(120% 55% at 50% -8%, rgba(34,197,94,0.22) 0%, rgba(34,197,94,0) 60%), radial-gradient(90% 50% at 50% 110%, rgba(56,189,248,0.08) 0%, rgba(56,189,248,0) 60%), #07110d',
      }}
    >
      {/* Yläpalkki: peli, tila ja sulkeminen */}
      <header className="flex items-center gap-1.5 px-3 pb-2 pt-3 sm:gap-2 sm:px-4 lg:col-span-2 lg:px-10 lg:pt-5">
        <label className="relative flex h-12 min-w-0 flex-1 items-center gap-1 rounded-2xl bg-white/[0.07] px-2.5 ring-1 sm:gap-2 sm:px-3.5 ring-white/10 lg:max-w-md">
          <span className="min-w-0 flex-1">
            {/* Puhelimella tila (Valmis, Käy …) tässä otsikkorivillä, jotta pelin nimelle jää tilaa (2.12.2026). */}
            <span className="hidden text-2xs font-bold uppercase leading-tight tracking-[0.2em] text-white/50 sm:block">Pelikello</span>
            <span className={`flex items-center gap-1 truncate text-2xs font-bold uppercase leading-tight tracking-[0.16em] sm:hidden ${status ? statusCls : 'text-white/50'}`}>
              {status && <span className={`size-1.5 shrink-0 rounded-full bg-current ${running ? 'live-dot' : ''}`} />}
              {status || 'Pelikello'}
            </span>
            <span className="block truncate text-sm font-semibold leading-tight">{labels[gi] ?? `Peli ${gi + 1}`}</span>
          </span>
          {games.length > 1 && !running && <IconChevronDown size="1.1rem" className="shrink-0 text-white/60" />}
          <select
            className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default"
            value={gi}
            disabled={running || games.length < 2}
            onChange={(e) => {
              fired.current.clear();
              update(() => newClock(Number(e.target.value)));
            }}
            aria-label="Peli"
            style={{ colorScheme: 'dark' }}
          >
            {games.map((_, i) => (
              <option key={i} value={i} className="bg-[#0f1d17] text-[#ffffff]">
                {labels[i] ?? `Peli ${i + 1}`}
              </option>
            ))}
          </select>
        </label>
        {status && (
          <span className={`hidden h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-white/[0.05] px-3 text-xs font-bold uppercase tracking-[0.14em] ring-1 ring-white/10 sm:flex ${statusCls}`}>
            <span className={`size-2 rounded-full bg-current ${running ? 'live-dot' : ''}`} />
            {status}
          </span>
        )}
        {game && view && (
          <button type="button" onClick={() => setBoardOpen(true)} aria-label="Taktiikkataulu" title="Taktiikkataulu" className="press flex h-12 min-w-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl bg-white/[0.07] px-1 text-2xs font-bold leading-tight text-white ring-1 ring-white/15 sm:min-w-0 sm:flex-row sm:gap-2 sm:px-4 sm:text-sm">
            <IconBoard size="1.25rem" />
            <span>Taulu</span>
          </button>
        )}
        {onLineup && (
          <button type="button" onClick={onLineup} aria-label="Peluutus" title="Avaa peluutus" className="press flex h-12 min-w-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl bg-white/[0.07] px-1 text-2xs font-bold leading-tight text-white ring-1 ring-white/15 sm:min-w-0 sm:flex-row sm:gap-2 sm:px-4 sm:text-sm">
            <IconUsers size="1.25rem" />
            <span>Peluutus</span>
          </button>
        )}
        <button type="button" onClick={onClose} aria-label="Sulje pelikello" title="Sulje" className="press grid size-12 shrink-0 place-items-center rounded-2xl bg-white/[0.07] text-white ring-1 ring-white/15">
          <IconClose size="1.35rem" />
        </button>
      </header>

      {!lineup || !playersRaw ? (
        <p className="m-auto text-white/70 lg:col-span-2">{lineup === undefined || !playersRaw ? 'Ladataan…' : ''}</p>
      ) : !game || !view ? (
        <p className="m-auto px-6 text-center text-white/80 lg:col-span-2">Peluutusta ei ole vielä laskettu. Tee suunnitelma ensin Peluutus-näkymässä.</p>
      ) : (
        <>
          {/* Sisältö: puhelimella yksi palsta (mitoitus näytön korkeuden mukaan), PC:llä kello vasemmalla ja vaihdot oikealla. */}
          <div ref={scrollRef} className={`scroll-thin flex min-h-0 flex-col overflow-y-auto overscroll-contain px-4 pb-1 lg:contents ${dense >= 3 ? 'gap-[0.8dvh]' : 'gap-[1.4dvh]'}`}>
            {/* Tulostaulu */}
            <section className="mt-auto pt-[1dvh] lg:col-start-1 lg:row-start-3 lg:m-0 lg:pl-10 lg:pt-0" aria-label="Peliaika">
              <div className={`clock-face text-center leading-[0.82] lg:text-[clamp(7rem,min(17vw,30dvh),17rem)] ${dense >= 1 ? 'text-[clamp(3.25rem,10dvh,5.5rem)]' : 'text-[clamp(4rem,min(32vw,15dvh),16rem)]'}`} aria-live="off">
                {mmss(view.t)}
              </div>
              {/* Aikajana: jaksot ja vaihtokohdat */}
              <div className="mx-auto mt-[1.4dvh] max-w-xl">
                <div className="flex h-2 gap-[3px] lg:h-2.5">
                  {game.segments.map((sg, i) => {
                    const st = starts[i];
                    const len = sg.minutes * 60;
                    const f = Math.min(1, Math.max(0, (view.t - st) / len));
                    return (
                      <div key={i} className={`relative overflow-hidden rounded-full bg-white/[0.12] ${i === halfSeg ? 'ml-3' : ''}`} style={{ flexGrow: sg.minutes, flexBasis: 0 }}>
                        <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${f * 100}%`, background: i === view.seg && !view.ended ? '#4ade80' : 'rgba(255,255,255,0.8)' }} />
                      </div>
                    );
                  })}
                </div>
                <div className="mt-1.5 flex justify-between text-2xs font-semibold uppercase tracking-[0.16em] text-white/55 lg:text-xs">
                  <span>
                    {view.period && halfSeg !== undefined
                      ? view.atHalf
                        ? 'Puoliaika'
                        : `${view.period}. puoliaika · jakso ${view.period === 2 ? view.seg - halfSeg + 1 : view.seg + 1}/${view.period === 2 ? game.segments.length - halfSeg : halfSeg}`
                      : `Jakso ${view.seg + 1}/${game.segments.length}`}
                  </span>
                  <span className="tabular-nums">{halfAt !== undefined && halfAt * 2 === view.total ? `2 × ${mmss(halfAt)}` : `Peliaika ${mmss(view.total)}`}</span>
                </div>
              </div>
            </section>

            <div className="scroll-thin my-auto flex flex-col gap-[1.3dvh] lg:col-start-2 lg:row-span-4 lg:row-start-2 lg:justify-center lg:gap-5 lg:overflow-y-auto lg:py-6 lg:pr-10">
              {/* Vaihtokortti */}
              <section className="overflow-hidden rounded-3xl bg-white/[0.04] ring-1 ring-white/10" aria-live="polite" aria-label="Vaihto">
                <div className={`relative px-4 pb-3 pt-2.5 lg:px-6 lg:pb-4 lg:pt-4 ${tone.head}`}>
                  <div className="flex items-end justify-between gap-3">
                    <div className="min-w-0">
                      <div className={`text-2xs font-bold uppercase tracking-[0.2em] lg:text-xs ${tone.kicker}`}>
                        {mode === 'due' ? `Suunniteltu ${mmss(c?.at ?? 0)}` : mode === 'warn' ? 'Valmistele vaihto' : mode === 'next' ? 'Seuraava vaihto' : mode === 'half' ? 'Puoliaika' : mode === 'ended' ? 'Peli' : 'Vaihdot'}
                      </div>
                      <div className="clock-face mt-1 text-[clamp(1.9rem,min(10vw,5.2dvh),3.75rem)] leading-none [overflow-wrap:anywhere]">
                        {mode === 'due' ? 'Vaihda nyt' : mode === 'ended' ? 'Päättyi' : mode === 'none' ? 'Ei enää vaihtoja' : mode === 'half' ? `Tauko ${mmss(breakSec)}` : atBreak ? 'Puoliajalla' : `Kello ${mmss(c?.at ?? 0)}`}
                      </div>
                    </div>
                    {(mode === 'next' || mode === 'warn') && (
                      <div className="shrink-0 text-right">
                        <div className={`text-2xs font-bold uppercase tracking-[0.18em] ${tone.kicker}`}>Aikaa</div>
                        <div className="clock-face text-[clamp(2.4rem,min(13vw,6.5dvh),4.5rem)] leading-[0.85]">{mmss(view.untilChange ?? 0)}</div>
                      </div>
                    )}
                    {mode === 'due' && late >= 5 && (
                      <div className="shrink-0 text-right">
                        <div className="text-2xs font-bold uppercase tracking-[0.18em] text-white/85">Myöhässä</div>
                        <div className="clock-face text-[clamp(2rem,min(11vw,5.5dvh),3.75rem)] leading-[0.85]">+{mmss(late)}</div>
                      </div>
                    )}
                  </div>
                  {(mode === 'next' || mode === 'warn') && (
                    <div className="absolute inset-x-0 bottom-0 h-1 bg-black/20">
                      <div className="h-full" style={{ width: `${changeProgress * 100}%`, background: tone.bar }} />
                    </div>
                  )}
                </div>

                {c && pairs.length > 0 && mode !== 'ended' && (
                  <div className="px-3 py-2.5 lg:px-6 lg:py-4">
                    <div className="mb-1.5 grid grid-cols-[minmax(0,1fr)_1.5rem_minmax(0,1fr)] gap-1.5 px-1 text-2xs font-bold uppercase tracking-[0.2em] lg:text-xs">
                      <span className="text-[#fca5a5]">Ulos</span>
                      <span />
                      <span className="text-[#86efac]">Sisään</span>
                    </div>
                    <ul className="space-y-1.5 lg:space-y-2">
                      {pairs.map((p, i) => (
                        <li key={i} className="grid grid-cols-[minmax(0,1fr)_1.5rem_minmax(0,1fr)] items-center gap-1.5">
                          {p.out ? (
                            <span className="flex min-w-0 items-center gap-2 rounded-2xl bg-[#f87171]/[0.12] py-1 pl-1 pr-2.5 ring-1 ring-[#f87171]/25 lg:py-1.5">
                              {disc(p.out, 'plain', dense >= 2 ? PAIR_DISC_DENSE : PAIR_DISC)}
                              <span className="truncate text-base font-semibold lg:text-xl">{name(p.out)}</span>
                            </span>
                          ) : (
                            <span />
                          )}
                          <IconSwap size="1.25rem" className="mx-auto text-white/45" />
                          {p.in ? (
                            <span className="flex min-w-0 items-center gap-2 rounded-2xl bg-[#4ade80]/[0.12] py-1 pl-1 pr-1.5 ring-1 ring-[#4ade80]/30 lg:py-1.5">
                              {disc(p.in.id, 'plain', dense >= 2 ? PAIR_DISC_DENSE : PAIR_DISC)}
                              <span className="min-w-0 flex-1 truncate text-base font-semibold lg:text-xl">{name(p.in.id)}</span>
                              <span
                                className="shrink-0 rounded-lg px-1.5 py-0.5 text-xs font-extrabold lg:text-sm"
                                style={{ background: TOKEN_COLOR[p.in.role].bg, color: TOKEN_COLOR[p.in.role].ink }}
                                title={ROLE_LONG[p.in.role]}
                              >
                                {POSITION_SHORT[p.in.role]}
                              </span>
                            </span>
                          ) : (
                            <span />
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {c && c.change.moves.length > 0 && mode !== 'ended' && (
                  <div className={`flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 pb-3 lg:px-6 lg:pb-4 ${pairs.length ? '' : 'pt-3'}`}>
                    <span className="text-2xs font-bold uppercase tracking-[0.2em] text-[#fcd34d] lg:text-xs">Paikka vaihtuu</span>
                    {c.change.moves.map((m) => (
                      <span key={m.id} className="flex items-center gap-1.5 text-sm font-semibold lg:text-base">
                        {disc(m.id, 'plain', 'size-6 text-sm')}
                        {name(m.id)}
                        <span className="font-bold text-white/70">
                          {POSITION_SHORT[m.from]}→{POSITION_SHORT[m.to]}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
                {mode === 'half' && !c && <p className="px-4 py-3 text-sm text-white/70 lg:px-6">Ei vaihtoja puoliajalla: sama kokoonpano jatkaa.</p>}
                {mode === 'none' && <p className="px-4 py-3 text-sm text-white/70 lg:px-6">Kokoonpano pysyy samana pelin loppuun.</p>}
                {mode === 'ended' && <p className="px-4 py-3 text-sm text-white/70 lg:px-6">{gi + 1 < games.length ? 'Valitse seuraava peli alta.' : 'Turnauksen viimeinen peli on pelattu.'}</p>}
              </section>

              {/* Kentällä nyt: rivit hyökkäyksestä maalivahtiin, numerot pelipaikan väreillä */}
              {field && (
                <section className={`rounded-3xl bg-white/[0.04] px-4 ring-1 ring-white/10 lg:px-6 lg:py-4 ${dense >= 3 ? 'py-1.5' : 'py-2.5'}`} aria-label="Kentällä nyt">
                  <div className={`mb-1 text-2xs font-bold uppercase tracking-[0.2em] text-white/50 lg:mb-2 lg:block lg:text-xs ${dense >= 1 ? 'hidden' : ''}`}>{mode === 'half' ? 'Toinen puoliaika alkaa' : 'Kentällä nyt'}</div>
                  <ul className={`lg:space-y-2 ${dense >= 3 ? 'space-y-0.5' : 'space-y-[0.6dvh]'}`}>
                    {dense < 4 && [...LINES].reverse().filter((l) => field[l].length).map((l) => (
                      <li key={l} className="flex min-w-0 items-center gap-2">
                        {roleLabel(l)}
                        <span className="flex min-w-0 flex-wrap gap-x-3 gap-y-1">
                          {field[l].map((id) => (
                            <span key={id} className="flex min-w-0 items-center gap-1.5 text-sm text-white/90 lg:text-base">
                              {disc(id, l, 'size-6 text-sm lg:size-7 lg:text-base')}
                              <span className="truncate">{name(id)}</span>
                            </span>
                          ))}
                        </span>
                      </li>
                    ))}
                    {dense < 4 && field.gk && (
                      <li className="flex items-center gap-2">
                        {roleLabel('gk')}
                        <span className="flex items-center gap-1.5 text-sm text-white/90 lg:text-base">
                          {disc(field.gk, 'gk', 'size-6 text-sm lg:size-7 lg:text-base')}
                          {name(field.gk)}
                        </span>
                      </li>
                    )}
                    {benchIds.length > 0 && (
                      // Vaihtopelaajat selvästi omana rivinään: harmaat numeropallot ja nimet (1.1.151).
                      <li className={`flex min-w-0 items-center gap-2 lg:border-t lg:border-dashed lg:border-white/15 lg:pt-2.5 ${dense < 4 ? 'border-t border-dashed border-white/15 pt-[0.8dvh]' : ''}`}>
                        <span className={`shrink-0 text-xs font-bold uppercase tracking-[0.08em] text-[#e2e8f0] lg:w-32 lg:text-sm ${dense >= 2 ? '' : 'w-[5.5rem]'}`}>Vaihdossa</span>
                        <span className="flex min-w-0 flex-wrap gap-x-3 gap-y-1">
                          {benchIds.map((id) => (
                            <span key={id} className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-white lg:text-base">
                              {disc(id, 'bench', 'size-6 text-sm lg:size-7 lg:text-base')}
                              <span className="truncate">{name(id)}</span>
                            </span>
                          ))}
                        </span>
                      </li>
                    )}
                  </ul>
                </section>
              )}
            </div>
          </div>

          {/* Ohjaimet: yksi rivi. Vaihdon aikaan pääpainike on Vaihto tehty, pelin päätyttyä Seuraava peli. */}
          <div className="flex items-center gap-3 px-4 pb-3 pt-2 lg:col-start-1 lg:row-start-4 lg:mx-auto lg:mt-[4dvh] lg:w-full lg:max-w-xl lg:pb-0 lg:pl-10">
            {c && (mode === 'due' || mode === 'warn') ? (
              <>
                {playBtn(false)}
                <button
                  type="button"
                  onClick={() => {
                    if (lineup) void saveAck(planId, gi, state.acked, c.toSeg, view?.t ?? 0).catch(() => toast('Vaihdon aikaa ei saatu tallennettua toteumaan'));
                    update((s) => ackChange(s, c.toSeg));
                  }}
                  className="press flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-[#22c55e] text-lg font-extrabold text-[#052e16] shadow-[0_10px_34px_-8px_rgba(34,197,94,0.7)]"
                >
                  <IconCheck size="1.5rem" strokeWidth={2.6} />
                  Vaihto tehty
                </button>
              </>
            ) : view.atHalf ? (
              <>
                {resetBtn}
                <button
                  type="button"
                  onClick={() => {
                    const h = halfSegment(game);
                    if (lineup && h !== undefined) void (state.acked < h ? saveAck(planId, gi, state.acked, h, view.t) : saveProgress(lineup, gi, view.t)).catch(() => toast('Puoliajan aloitusta ei saatu tallennettua'));
                    update((s) => startSecondHalf(game, s, Date.now()));
                  }}
                  className="press flex h-14 min-w-0 flex-1 items-center justify-center gap-2 rounded-full bg-[#22c55e] px-3 text-base font-extrabold leading-tight text-[#052e16] sm:text-lg"
                >
                  <IconPlay size="1.4rem" className="shrink-0 max-[359px]:hidden" />
                  Aloita 2. puoliaika
                </button>
              </>
            ) : view.ended && gi + 1 < games.length ? (
              <>
                {resetBtn}
                <button
                  type="button"
                  onClick={() => {
                    fired.current.clear();
                    update(() => newClock(gi + 1));
                  }}
                  className="press flex h-14 min-w-0 flex-1 items-center justify-center gap-2 truncate rounded-full bg-[#fff] px-4 text-base font-bold text-[#07110d]"
                >
                  <span className="truncate">Seuraava: {labels[gi + 1] ?? `Peli ${gi + 2}`}</span>
                  <IconChevronRight size="1.25rem" className="shrink-0" />
                </button>
              </>
            ) : (
              <>
                {resetBtn}
                {playBtn(true)}
              </>
            )}
            {changeBtn}
            {/* Puoliajalla äänipainike pois puhelimelta, jotta aloituspainikkeen teksti mahtuu. */}
            <span className={view.atHalf ? 'max-sm:hidden' : 'contents'}>{soundBtn}</span>
          </div>
        </>
      )}
      {changeOpen && lineup && game && playersRaw && (
        <ChangePanel
          profile={profile}
          lineup={lineup}
          players={playersRaw}
          field={field}
          format={entry.fixture?.format ?? teams?.find((t) => t.id === lineup.teamId)?.format ?? lineup.format}
          at={{ game: gi, sec: view?.t ?? 0 }}
          onClose={() => setChangeOpen(false)}
          onDone={(r, done, msg) => {
            fired.current.clear();
            update((s) => (s.game === gi ? ackAfter(s, r, done) : s));
            setChangeOpen(false);
            toast(msg, undefined, 'success');
          }}
          onError={(m) => toast(m)}
          onHalf={
            view && view.period === 1 && !view.atHalf && view.t > 0
              ? () => {
                  const prev = state;
                  const wasRunning = running;
                  update((s) => toHalfTime(game, s, Date.now(), true));
                  setChangeOpen(false);
                  toast('Ensimmäinen puoliaika päättyi', { label: 'Kumoa', run: () => update((s) => (s.game === prev.game && !s.second ? { ...prev, runningSince: wasRunning ? prev.runningSince : null } : s)) });
                }
              : undefined
          }
        />
      )}
      {boardOpen && game && view && (
        <TacticsBoard
          profile={profile}
          entry={entry}
          start={{ game: gi, seg: view.fieldSeg }}
          onClose={() => setBoardOpen(false)}
          strip={
            <button
              type="button"
              onClick={() => setBoardOpen(false)}
              aria-label="Takaisin pelikelloon"
              className={`press flex h-11 w-full min-w-0 items-center gap-2.5 rounded-xl px-3 text-left ring-1 ${mode === 'due' ? 'bg-[#dc2626] text-white ring-white/30' : mode === 'warn' ? 'bg-[#f59e0b] text-[#1c1407] ring-black/10' : 'bg-white/[0.07] text-white ring-white/15'}`}
            >
              <span className={`size-2 shrink-0 rounded-full bg-current ${running ? 'live-dot' : 'opacity-60'}`} />
              <span className="clock-face text-2xl leading-none">{mmss(view.t)}</span>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                {mode === 'half' ? 'Puoliaika' : mode === 'due' ? 'Vaihto nyt!' : mode === 'warn' ? `Vaihto ${mmss(view.untilChange ?? 0)}` : mode === 'next' ? `Vaihtoon ${mmss(view.untilChange ?? 0)}` : view.ended ? 'Peli päättyi' : running ? 'Käy' : 'Tauko'}
              </span>
              <span className="hidden shrink-0 text-2xs font-bold uppercase tracking-[0.14em] opacity-75 sm:inline">Kelloon</span>
            </button>
          }
        />
      )}
    </div>,
    document.body,
  );
}

type Step = { kind: 'menu' } | { kind: 'swapOut' } | { kind: 'swapIn'; out: UUID } | { kind: 'leave' } | { kind: 'join' };

/** Muutospaneeli pelikellossa: nopea vaihto, pois loppupäiväksi ja mukaan (1.1.153). */
function ChangePanel({
  profile,
  lineup,
  players,
  field,
  format,
  at,
  onClose,
  onDone,
  onError,
  onHalf,
}: {
  profile: Profile;
  lineup: Lineup;
  players: Player[];
  field?: LineupSegment;
  format?: GameFormat;
  at: PlanPoint;
  onClose: () => void;
  onDone: (r: SplitResult, done: boolean, msg: string) => void;
  onError: (msg: string) => void;
  /** Ensimmäinen puoliaika vihellettiin poikki ennen kellon täyttymistä. */
  onHalf?: () => void;
}) {
  const [step, setStep] = useState<Step>({ kind: 'menu' });
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  useDialogFocus(dialog);
  const byId = new Map(players.map((p) => [p.id, p]));
  const label = (id: UUID) => {
    const p = byId.get(id);
    return p ? playerName(p, profile) : '?';
  };
  const num = (id: UUID) => {
    const p = byId.get(id);
    return p ? playerNumber(p, profile) : undefined;
  };
  const left = new Set(lineup.left ?? []);
  const onField = field ? ([field.gk, ...field.def, ...field.mid, ...field.fwd].filter(Boolean) as UUID[]) : [];
  const active = lineup.present.filter((id) => byId.has(id) && !left.has(id));
  // Tästä pelistä poissa olevaksi merkityt (27.12.2026) eivät ole vaihdossa, mutta voivat tulla mukaan.
  const awayNow = (id: UUID) => isAway(lineup.gameAway, at.game, id);
  const bench = active.filter((id) => !onField.includes(id) && !awayNow(id));
  const joinable = players.filter((p) => !lineup.present.includes(p.id) || left.has(p.id) || awayNow(p.id)).map((p) => p.id);

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  const row = (id: UUID, onClick: () => void, extra?: string) => {
    const role = field ? roleOf(field, id) : undefined;
    const col = TOKEN_COLOR[role ?? 'bench'];
    return (
      <button key={id} type="button" disabled={busy} onClick={onClick} className="press flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white/[0.06] px-3 text-left ring-1 ring-white/10 hover:bg-white/[0.1] disabled:opacity-50">
        <span className="clock-face grid size-9 shrink-0 place-items-center rounded-full text-lg leading-none" style={{ background: col.bg, color: col.ink }}>
          {num(id) ?? label(id).slice(0, 1)}
        </span>
        <span className="min-w-0 flex-1 truncate text-base font-semibold">{label(id)}</span>
        <span className="shrink-0 text-xs font-bold uppercase tracking-[0.12em] text-white/55">{extra ?? (role ? POSITION_SHORT[role] : 'Vaihdossa')}</span>
      </button>
    );
  };
  const title =
    step.kind === 'menu' ? 'Muutos' : step.kind === 'swapOut' ? 'Vaihda nyt: kuka tulee pois?' : step.kind === 'swapIn' ? `Kuka tilalle: ${label(step.out)}?` : step.kind === 'leave' ? 'Pois loppupäiväksi' : 'Mukaan kesken päivän';
  const needFormat = () => {
    if (!format) throw new Error('Pelimuoto puuttuu: valitse se peluutuksessa');
    return format;
  };

  return (
    <div className="fixed inset-0 z-[95] flex flex-col justify-end bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="scroll-thin mx-auto max-h-[85dvh] w-full max-w-lg overflow-y-auto outline-none overscroll-contain rounded-t-3xl bg-[#0d1a14] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] ring-1 ring-white/10 sm:mb-6 sm:rounded-3xl"
        ref={dialog}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="mb-3 flex items-center gap-2">
          {step.kind !== 'menu' && (
            <button type="button" onClick={() => setStep({ kind: 'menu' })} className="press grid size-10 place-items-center rounded-full bg-white/[0.08]" aria-label="Takaisin">
              <IconChevronDown size="1.2rem" className="rotate-90" />
            </button>
          )}
          <h2 className="min-w-0 flex-1 truncate text-lg font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="press grid size-10 place-items-center rounded-full bg-white/[0.08]" aria-label="Sulje">
            <IconClose size="1.2rem" />
          </button>
        </div>

        {step.kind === 'menu' && (
          <div className="grid gap-2">
            {onHalf && <MenuItem title="Puoliaika nyt" text="Tuomari vihelsi puoliajan ennen kuin kello ehti täyteen. Kello siirtyy puoliaikaan ja tauko alkaa." onClick={onHalf} />}
            <MenuItem title="Vaihda nyt" text="Teit vaihdon, jota ei ollut suunnitelmassa. Muuttaa vain tämän jakson loppuosan; seuraavat vaihdot pysyvät." onClick={() => setStep({ kind: 'swapOut' })} />
            <MenuItem title="Pois loppupäiväksi" text="Loukkaantui tai lähti. Pelattu osa pysyy, ja loppupäivä lasketaan uudelleen muille tasan." onClick={() => setStep({ kind: 'leave' })} />
            <MenuItem title="Mukaan kesken päivän" text="Myöhästyi tai palasi. Loppupäivä lasketaan uudelleen hänet mukaan lukien." onClick={() => setStep({ kind: 'join' })} disabled={!joinable.length} />
          </div>
        )}
        {step.kind === 'swapOut' && <div className="grid gap-1.5">{onField.map((id) => row(id, () => setStep({ kind: 'swapIn', out: id })))}</div>}
        {step.kind === 'swapIn' && (
          <div className="grid gap-1.5">
            {[...bench, ...onField.filter((id) => id !== step.out)].map((id) =>
              row(id, () =>
                run(async () => {
                  const r = await saveSwapNow(lineup, at, step.out, id);
                  onDone(r, true, `Vaihto kirjattu: ${label(step.out)} ⇄ ${label(id)}`);
                }),
              ),
            )}
          </div>
        )}
        {step.kind === 'leave' && (
          <div className="grid gap-1.5">
            {active.map((id) =>
              row(id, () =>
                run(async () => {
                  const r = await saveReplan(lineup, players, needFormat(), at, { left: [...left, id] });
                  // Maalivahti pois ilman vaihtopelaajaa: kenttäpelaaja siirtyi maaliin (auditoinnin L2).
                  onDone(
                    r,
                    false,
                    r.gkFrom
                      ? `${label(id)} pois loppupäiväksi. Vaihtopelaajaa ei ollut, joten ${label(r.gkFrom)} siirtyi maaliin ja kentällä pelataan yhtä vähemmällä. Voit vaihtaa maalivahdin kohdasta Vaihda nyt.`
                      : `${label(id)} pois loppupäiväksi; loppupäivä laskettiin uudelleen`,
                  );
                }),
              ),
            )}
          </div>
        )}
        {step.kind === 'join' && (
          <div className="grid gap-1.5">
            {joinable.map((id) =>
              row(
                id,
                () =>
                  run(async () => {
                    const present = lineup.present.includes(id) ? lineup.present : [...lineup.present, id];
                    const r = await saveReplan(lineup, players, needFormat(), at, { present, left: [...left].filter((x) => x !== id), gameAway: lineup.gameAway?.map((g, i) => (i === at.game ? (g?.filter((x) => x !== id) ?? null) : g)) });
                    onDone(r, false, `${label(id)} mukaan; loppupäivä laskettiin uudelleen`);
                  }),
                left.has(id) ? 'Lähti' : awayNow(id) ? 'Ei tässä pelissä' : 'Ei mukana',
              ),
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function MenuItem({ title, text, onClick, disabled }: { title: string; text: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="press flex min-h-16 w-full items-center gap-3 rounded-2xl bg-white/[0.06] px-4 py-3 text-left ring-1 ring-white/10 hover:bg-white/[0.1] disabled:opacity-40">
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold">{title}</span>
        <span className="mt-0.5 block text-sm leading-snug text-white/65">{text}</span>
      </span>
      <IconChevronRight size="1.2rem" className="shrink-0 text-white/50" />
    </button>
  );
}
