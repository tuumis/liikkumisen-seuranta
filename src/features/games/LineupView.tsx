// Peluutussuunnitelma (1.12.2026, vaihe 2): koko näytön näkymä tulevalle pelille tai turnaukselle. Valinnat
// (mukana, peliaika, vaihtoväli, muodostelma, maalivahdit, kehityskohteet), laskettu kokoonpano taulukkona
// (pelaajat × jaksot), käsin vaihto napauttamalla ja tulostettava penkkilista (ei taitotietoja).
// Avautuu pelin tiedoista, kun profiilin asetus "Valmennan joukkuetta" on päällä.

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo, type FixtureEntry } from '../../db/repositories';
import {
  computeLineup,
  EMPHASIS_LABEL,
  FIELD_COUNT,
  formationLabel,
  formationsFor,
  hasKeeper,
  intervalCandidates,
  LINES,
  lineupStats,
  parseFormation,
  roleIn,
  segmentRanges,
  swapInSegment,
  WEIGHT_LABEL,
  type Emphasis,
  type Formation,
  type LineupGame,
  type PlayWeight,
} from '../../domain/lineup';
import { displayTeamName } from '../../domain/opponent';
import { playerName, playerNumber, POSITION_SHORT, sortPlayers } from '../../domain/players';
import { defaultGameLength } from '../../domain/tournamentTime';
import { GAME_FORMATS } from '../../domain/football';
import type { FieldPosition, GameFormat, Lineup, Player, Profile, UUID } from '../../domain/types';
import { useBackClose } from '../../ui/backClose';
import { useStoredChoice } from '../../ui/storedPref';
import { LineupSimulation } from './LineupSimulation';
import { GameClock } from './GameClock';
import { PlayersSheet, type PlayersSheetStart } from './PlayersSheet';
import { IconPlus, IconUsers } from '../../ui/icons';
import { Button } from '../../ui/components';
import { Segmented, ToggleChip } from '../../ui/controls';
import { dayLabel } from '../../ui/format';
import { useToast } from '../../ui/Toast';
import { lockScroll, unlockScroll } from '../../ui/Sheet';
import { Switch } from '../settings/DesktopSection';
import { currentReportPalette } from '../analysis/reportPalette';

const ROLE_CLASS: Record<FieldPosition, string> = {
  gk: 'bg-amber-100 text-amber-900',
  def: 'bg-sky-100 text-sky-900 dark:bg-[#12303b] dark:text-sky-200',
  mid: 'bg-green-100 text-green-900',
  fwd: 'bg-rose-100 text-rose-900 dark:bg-[#3a1a22] dark:text-rose-200',
};
const ROLE_NAME: Record<FieldPosition, string> = { gk: 'Maalivahti', def: 'Puolustus', mid: 'Keskikenttä', fwd: 'Hyökkäys' };

/** Pelien määrä ja nimet tapahtumasta: turnauksen otteluohjelma, harjoituspelin vastustajat, muuten yksi peli. */
export function gamesOf(entry: FixtureEntry): { label: string }[] {
  const f = entry.fixture;
  const kind = entry.plan.activityTypeId;
  const rows = f?.games ?? [];
  const count = kind === 't:football_game' ? 1 : Math.max(1, rows.length, f?.gamesCount ?? 0);
  return Array.from({ length: count }, (_, i) => {
    const opp = kind === 't:football_game' ? f?.opponent : rows[i]?.opponent;
    return { label: `Peli ${i + 1}${opp ? ` · ${displayTeamName(opp)}` : ''}` };
  });
}

type Selected = { game: number; seg: number; id: UUID };

/** Tapahtumat, joilla on peluutus (vain valmentajalle); muuten tyhjä. */
export function useLineupIds(profile: Profile): Set<UUID> | undefined {
  const coach = profile.coach === true;
  return useLiveQuery(() => (coach ? repo.lineupPlanIds(profile.id) : Promise.resolve(new Set<UUID>())), [coach, profile.id]);
}

/** Pelin muodostelma ensimmäisen jakson kentällisestä (myös käsin muokatussa), esim. "2-1-1". */
const formationOf = (g: LineupGame): string => {
  const s = g.segments[0];
  return s ? `${s.def.length}-${s.mid.length}-${s.fwd.length}` : '';
};

export function LineupView({ profile, entry, onClose }: { profile: Profile; entry: FixtureEntry; onClose: () => void }) {
  const toast = useToast();
  const planId = entry.plan.id;
  const teams = useLiveQuery(() => repo.listTeams(profile.id), [profile.id]);
  const team = teams?.find((t) => t.id === entry.fixture?.teamId) ?? (teams?.length === 1 ? teams[0] : undefined);
  const stored = useLiveQuery(async () => ({ row: await repo.getLineup(planId) }), [planId]);
  const playersRaw = useLiveQuery(() => (team ? repo.listPlayers(team.id) : Promise.resolve([] as Player[])), [team?.id]);
  const players = useMemo(() => (playersRaw ? sortPlayers(playersRaw, profile) : undefined), [playersRaw, profile]);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [showWeights, setShowWeights] = useState(false);
  const [clockOpen, setClockOpen] = useState(false);
  // Taulukko tai kentän simulaatio (1.12.2026); valinta muistetaan laitteella.
  const [view, setView] = useStoredChoice<'table' | 'pitch'>('lineupView', ['table', 'pitch'], 'table');
  const ensured = useRef(false);

  useBackClose(true, onClose);
  // Pelaajien muokkaus peluutuksen päällä (1.1.152); auki ollessa Escape sulkee vain paneelin.
  const [playersSheet, setPlayersSheet] = useState<PlayersSheetStart | null>(null);
  const sheetOpen = useRef(false);
  sheetOpen.current = playersSheet !== null;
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
    if (team && playersRaw && !playersRaw.some((p) => p.self) && !ensured.current) {
      ensured.current = true;
      void repo.ensureSelfPlayer(team.id);
    }
  }, [team, playersRaw]);

  const lineup = stored?.row;
  const format: GameFormat | undefined = entry.fixture?.format ?? team?.format ?? lineup?.format;
  const games = gamesOf(entry);
  const gameLen = entry.fixture?.gameLengthMin ?? defaultGameLength(format);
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

  type Settings = Pick<Lineup, 'present' | 'weights' | 'intervalMin' | 'formation' | 'keepers' | 'emphasis' | 'develop' | 'format'>;
  const current: Settings = {
    present,
    weights: lineup?.weights,
    intervalMin: lineup?.intervalMin,
    formation: lineup?.formation,
    keepers: lineup?.keepers,
    emphasis: lineup?.emphasis,
    develop: lineup?.develop ?? true,
    format: lineup?.format,
  };

  /** Laskee ja tallentaa; käsin tehdyt muutokset korvautuvat (Kumoa palauttaa). */
  async function recompute(next: Settings) {
    if (!team) return;
    const fmt = entry.fixture?.format ?? team.format ?? next.format;
    if (!fmt) return;
    const ps = (players ?? []).filter((p) => next.present.includes(p.id));
    const lengths = games.map(() => gameLen);
    const formation = parseFormation(next.formation, fmt);
    const r = computeLineup({
      players: ps,
      weights: next.weights,
      games: lengths,
      format: fmt,
      intervalMin: next.intervalMin,
      formation,
      keepers: next.keepers?.map((k) => k ?? undefined),
      emphasis: next.emphasis?.map((e) => e ?? undefined),
      develop: next.develop,
    });
    const prev = lineup;
    try {
      await repo.saveLineup({ plannedSessionId: planId, teamId: team.id, ...next, formation: formation ? next.formation : undefined, gameLengths: lengths, games: r.games, edited: false });
      if (prev?.edited) toast('Suunnitelma laskettiin uudelleen; käsin tehdyt vaihdot korvautuivat', { label: 'Kumoa', run: () => void repo.saveLineup(prev) });
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    }
  }
  const change = (patch: Partial<Settings>) => void recompute({ ...current, ...patch });

  // Ehdotusten perustelut lasketaan näkyviin (samat valinnat kuin tallennetussa).
  const preview = useMemo(() => {
    if (!format || !presentPlayers.length) return undefined;
    return computeLineup({
      players: presentPlayers,
      weights: current.weights,
      games: games.map(() => gameLen),
      format,
      intervalMin: current.intervalMin,
      formation: parseFormation(current.formation, format),
      keepers: current.keepers?.map((k) => k ?? undefined),
      emphasis: current.emphasis?.map((e) => e ?? undefined),
      develop: current.develop,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [format, presentPlayers.map((p) => p.id).join(), JSON.stringify(current), gameLen, games.length]);

  const plan: LineupGame[] | undefined = lineup?.games;
  const stats = plan ? lineupStats(plan, presentPlayers, current.weights) : undefined;
  const fieldMins = stats ? presentPlayers.map((p) => stats.totals.get(p.id)!.field) : [];

  async function swap(sel: Selected, other: UUID) {
    if (!lineup) return;
    const next = lineup.games.map((g, gi) => (gi !== sel.game ? g : { segments: g.segments.map((s, si) => (si !== sel.seg ? s : swapInSegment(s, sel.id, other))) }));
    await repo.saveLineup({ ...lineup, games: next, edited: true });
    setSelected(null);
  }

  const pal = currentReportPalette();
  const title = entry.fixture?.eventName ?? (entry.fixture?.opponent ? `vs ${displayTeamName(entry.fixture.opponent)}` : 'Peli');
  const when = dayLabel(entry.plan.date);
  const print = () => {
    const old = document.title;
    document.title = `Peluutus ${title} ${entry.plan.date}`.replace(/[\\/:*?"<>|]/g, '-');
    const restore = () => {
      document.title = old;
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.print();
  };

  const formations = format ? formationsFor(format) : [];
  const intervalChoices = intervalCandidates(gameLen).filter((i) => i > 0);

  // Taustasivu ei vieritä peluutuksen alla (iPhone: body kiinnitetään paikalleen), 1.1.151.
  useEffect(() => {
    lockScroll();
    return unlockScroll;
  }, []);

  return createPortal(
    <div className="print-report fixed inset-0 z-[70] overflow-y-auto overscroll-contain bg-[var(--bg)] lg:flex lg:flex-col lg:overflow-hidden" role="dialog" aria-modal="true" aria-label={`Peluutus – ${title}`}>
      <div className="print-hide sticky top-0 z-10 shadow-lg lg:shrink-0" style={{ background: pal.header }}>
        {/* Puhelimella otsikko omalla rivillään ja painikkeet sen alla, jotta ne eivät mene päällekkäin (1.1.151). */}
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 text-[#ffffff]">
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
          <button type="button" onClick={print} disabled={!plan} className="press min-h-10 flex-1 rounded-xl bg-[#ffffff] px-4 text-sm font-bold disabled:opacity-60 sm:flex-none" style={{ color: pal.header }}>
            <span className="sm:hidden">Tulosta</span>
            <span className="hidden sm:inline">Tulosta penkkilista</span>
          </button>
          <button type="button" onClick={onClose} className="min-h-10 rounded-xl px-3 text-sm font-semibold text-[#ffffff]/90 ring-1 ring-[#ffffff]/30 hover:bg-[#ffffff]/10">
            Sulje
          </button>
        </div>
      </div>

      {/* PC (lg, 1.1.151): valinnat sivupalkkina vasemmassa reunassa koko korkeudelta yläpalkin alta alas,
          sivupalkki ja suunnitelma vierittyvät kumpikin omana palstanaan. */}
      <div className="print-hide mx-auto max-w-[1920px] px-4 py-4 lg:mx-0 lg:min-h-0 lg:w-full lg:max-w-none lg:flex-1 lg:p-0">
        {!teams || !players || !stored ? (
          <p className="py-10 text-center text-sm text-slate-500">Ladataan…</p>
        ) : !team ? (
          <p className="card p-4 text-sm text-slate-700 lg:m-4">Valitse peliin joukkue pelin tiedoissa, niin peluutus käyttää sen pelaajalistaa.</p>
        ) : (
          <div className="grid gap-4 lg:h-full lg:grid-cols-[minmax(300px,380px)_1fr] lg:gap-0 2xl:grid-cols-[minmax(480px,520px)_1fr]">
            {/* ---------- valinnat ---------- */}
            <section className="card space-y-4 p-4 lg:h-full lg:overflow-y-auto lg:overscroll-contain lg:rounded-none lg:p-5 lg:shadow-[inset_-1px_0_0_var(--line)] 2xl:grid 2xl:grid-cols-2 2xl:content-start 2xl:items-start 2xl:gap-x-4 2xl:space-y-0" aria-label="Valinnat">
              {/* Leveällä näytöllä valinnat kahdessa palstassa, jotta koko näkymä mahtuu ruudun korkeuteen (1.12.2026). */}
              <div className="space-y-4">
              {!entry.fixture?.format && !team.format && (
                <div>
                  <div className="mb-1 text-sm font-medium text-slate-700">Pelimuoto</div>
                  <div className="flex flex-wrap gap-2">
                    {GAME_FORMATS.map((f) => (
                      <ToggleChip compact key={f} on={format === f} onChange={() => change({ format: f, formation: undefined })}>
                        {f}
                      </ToggleChip>
                    ))}
                  </div>
                </div>
              )}
              <p className="text-sm text-slate-600">
                {games.length} {games.length === 1 ? 'peli' : 'peliä'} × {gameLen} min{format ? ` · ${format}` : ''}
                {format ? ` · kentällä ${FIELD_COUNT[format]}${hasKeeper(format) ? ' + maalivahti' : ''}` : ''}
              </p>
              <div>
                <div className="mb-1 flex items-center gap-2 text-sm font-medium text-slate-700">
                  <span>Mukana</span>
                  <span className="ml-auto text-xs font-normal text-slate-500">
                    {present.length}/{players.length}
                  </span>
                  <button type="button" onClick={() => setPlayersSheet('list')} className="press inline-flex min-h-8 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-green-800 ring-1 ring-[var(--line)] hover:bg-[var(--surface-sunk)]">
                    <IconUsers size="0.95rem" /> Pelaajat
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {players.map((p) => (
                    <ToggleChip compact key={p.id} on={present.includes(p.id)} onChange={(on) => change({ present: on ? [...present, p.id] : present.filter((x) => x !== p.id) })}>
                      {playerNumber(p, profile) !== undefined ? `${playerNumber(p, profile)} ` : ''}
                      {playerName(p, profile)}
                    </ToggleChip>
                  ))}
                  <button type="button" onClick={() => setPlayersSheet('new')} className="press inline-flex min-h-8 items-center gap-1 rounded-full border border-dashed border-slate-400 px-2.5 text-xs font-semibold text-slate-700 hover:bg-[var(--surface-sunk)]">
                    <IconPlus size="0.9rem" /> Lisää pelaaja
                  </button>
                </div>
              </div>
              <div>
                <button type="button" className="text-sm font-medium text-green-800 hover:underline" onClick={() => setShowWeights(!showWeights)} aria-expanded={showWeights}>
                  Peliaika: {current.weights && Object.keys(current.weights).length ? 'painotettu' : 'tasan'} {showWeights ? '▴' : '▾'}
                </button>
                {showWeights && (
                  <div className="mt-2 space-y-1.5">
                    {presentPlayers.map((p) => (
                      <div key={p.id} className="grid grid-cols-[1fr_auto] items-center gap-2">
                        <span className="truncate text-sm text-slate-800">{playerName(p, profile)}</span>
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
                )}
              </div>
              <div>
                <div className="mb-1 text-sm font-medium text-slate-700">Vaihtoväli</div>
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
                    Ei vaihtoja
                  </ToggleChip>
                </div>
                {current.intervalMin === undefined && preview?.intervalReason && <p className="mt-1 text-xs text-slate-600">Ehdotus {preview.intervalReason}</p>}
              </div>
              {format && (
                <div>
                  <div className="mb-1 text-sm font-medium text-slate-700">Muodostelma (puolustus–keskikenttä–hyökkäys)</div>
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
                </div>
              )}
              </div>
              <div className="space-y-4">
              {format && (
                <div>
                  <div className="mb-1 text-sm font-medium text-slate-700">Pelit: painotus{hasKeeper(format) ? ' ja maalivahti' : ''}</div>
                  <div className="space-y-3">
                    {games.map((g, gi) => (
                      <div key={gi} className="space-y-1.5 rounded-xl bg-[var(--surface-sunk)] p-2.5">
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="truncate font-medium text-slate-800">{g.label}</span>
                          {plan?.[gi] && <span className="shrink-0 text-xs tabular-nums text-slate-500">{formationOf(plan[gi])}</span>}
                        </div>
                        <label className="grid grid-cols-[4.25rem_1fr] items-center gap-1.5 text-sm">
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
                      <label className="grid grid-cols-[4.25rem_1fr] items-center gap-1.5 text-sm">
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
                          {presentPlayers.map((p) => (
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
                    Puolustus tai Hyökkääminen muuttaa ehdotettua muodostelmaa ja sijoittaa linjalle siihen vahvimmat.
                    {hasKeeper(format) ? ' Vuorotellen: maalivahdiksi sopivat kiertävät. Maalivahtiaikaa ei lasketa kenttäaikaan.' : ''}
                  </p>
                </div>
              )}
              <div className="divide-y divide-slate-100">
                <Switch on={current.develop} onChange={(develop) => change({ develop })} label="Kehityskohteet" text="Jokainen pelaa kerran turnauksessa linjalla, jonka taito on hänen kehityskohteensa." />
              </div>
              {!plan && (
                <Button className="w-full" disabled={!format || !presentPlayers.length} onClick={() => void recompute(current)}>
                  Laske suunnitelma
                </Button>
              )}
              </div>
            </section>

            {/* ---------- suunnitelma ---------- */}
            <section className="min-w-0 space-y-3 lg:h-full lg:overflow-y-auto lg:overscroll-contain lg:p-4 2xl:px-6" aria-label="Suunnitelma">
              {!plan ? (
                <div className="card p-6 text-center text-sm text-slate-600">{format ? 'Valitse mukana olevat ja laske suunnitelma.' : 'Valitse ensin pelimuoto.'}</div>
              ) : (
                <>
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
                    {lineup?.edited && (
                      <span className="flex items-center gap-2">
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900">Muokattu käsin</span>
                        <button type="button" className="text-xs font-semibold text-green-800 hover:underline" onClick={() => void recompute(current)}>
                          Laske uudelleen
                        </button>
                      </span>
                    )}
                    <span className="ml-auto">
                      <Segmented<'table' | 'pitch'> label="Näkymä" value={view} onChange={(v) => { setView(v); setSelected(null); }} options={[{ value: 'table', label: 'Taulukko' }, { value: 'pitch', label: 'Kenttä' }]} />
                    </span>
                  </div>
                  {view === 'table' ? (
                    <>
                  {selected && <SwapPanel sel={selected} game={plan[selected.game]} presentIds={presentPlayers.map((p) => p.id)} name={name} onSwap={(o) => void swap(selected, o)} onCancel={() => setSelected(null)} label={games[selected.game]?.label ?? ''} />}
                  <div className="card overflow-x-auto p-0">
                    {/* Kiinteä asettelu: jaksosarakkeet jakavat leveyden tasan, jolloin koko turnaus mahtuu yhteen
                        näkymään PC:llä; kapealla näytöllä vähimmäisleveys ja vaakavieritys. */}
                    <table className="w-full table-fixed border-collapse text-sm" style={{ minWidth: `calc(9.5rem + ${plan.reduce((n, g) => n + g.segments.length, 0)} * 1.6rem + ${format && hasKeeper(format) ? 6 : 3.5}rem)` }}>
                      <colgroup>
                        <col style={{ width: '9.5rem' }} />
                        {plan.map((g, gi) => g.segments.map((_, si) => <col key={`${gi}-${si}`} />))}
                        <col style={{ width: '3.5rem' }} />
                        {format && hasKeeper(format) && <col style={{ width: '2.5rem' }} />}
                      </colgroup>
                      <thead>
                        <tr>
                          <th className="sticky left-0 z-[1] bg-[var(--surface)] px-3 py-2 text-left text-xs font-semibold text-slate-500" rowSpan={2}>
                            Pelaaja
                          </th>
                          {plan.map((g, gi) => (
                            <th key={gi} colSpan={g.segments.length} className="truncate border-l border-[var(--line)] px-1.5 pt-2 text-left text-xs font-semibold text-slate-700" title={games[gi]?.label}>
                              {games[gi]?.label ?? `Peli ${gi + 1}`} · {formationOf(g)}
                            </th>
                          ))}
                          <th className="border-l border-[var(--line)] px-2 pt-2 text-right text-xs font-semibold text-slate-700" rowSpan={2}>
                            Kenttä
                          </th>
                          {format && hasKeeper(format) && (
                            <th className="pr-2 pt-2 text-right text-xs font-semibold text-slate-700" rowSpan={2}>
                              MV
                            </th>
                          )}
                        </tr>
                        <tr>
                          {plan.map((g, gi) =>
                            segmentRanges(g).map((r, si) => (
                              <th key={`${gi}-${si}`} className={`px-0 pb-2 text-center text-[11px] font-normal tabular-nums text-slate-500 ${si === 0 ? 'border-l border-[var(--line)]' : ''}`} title={`${r} min`}>
                                {r.split('–')[0]}′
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
                              </th>
                              {plan.map((g, gi) =>
                                g.segments.map((s, si) => {
                                  const role = roleIn(s, p.id);
                                  const on = selected && selected.game === gi && selected.seg === si && selected.id === p.id;
                                  return (
                                    <td key={`${gi}-${si}`} className={`px-[1px] py-1 text-center ${si === 0 ? 'border-l border-[var(--line)] pl-0.5' : ''}`}>
                                      <button
                                        type="button"
                                        onClick={() => setSelected(on ? null : { game: gi, seg: si, id: p.id })}
                                        className={`press min-h-8 w-full rounded-md px-0 text-[11px] font-bold ${role ? ROLE_CLASS[role] : 'text-slate-400 hover:bg-[var(--surface-sunk)]'} ${on ? 'ring-2 ring-green-700' : ''}`}
                                        aria-label={`${games[gi]?.label ?? ''}, ${segmentRanges(g)[si]} min: ${playerName(p, profile)} ${role ? ROLE_NAME[role] : 'vaihdossa'}. Vaihda`}
                                      >
                                        {role ? POSITION_SHORT[role] : '–'}
                                      </button>
                                    </td>
                                  );
                                }),
                              )}
                              <td className="border-l border-[var(--line)] px-2 text-right tabular-nums font-semibold text-slate-900">{t.field}</td>
                              {format && hasKeeper(format) && <td className="pr-2 text-right tabular-nums text-slate-600">{t.gk || ''}</td>}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="text-xs text-slate-500">Napauta ruutua vaihtaaksesi pelaajan paikkaa tai tuodaksesi vaihdosta pelaajan tilalle. MV = maalivahti, P = puolustus, KK = keskikenttä, H = hyökkäys, – = vaihdossa.</p>
                    </>
                  ) : (
                    <LineupSimulation games={plan} labels={games.map((g) => g.label)} players={presentPlayers.map((p) => ({ id: p.id, name: playerName(p, profile), number: playerNumber(p, profile), foot: p.foot }))} />
                  )}
                  <details className="card p-3 text-sm text-slate-700">
                    <summary className="cursor-pointer font-medium text-slate-900">Miten suunnitelma lasketaan?</summary>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed">
                      <li>Peli jaetaan vaihtoväliin tasaisiksi jaksoiksi (esim. 15 min ja 5 min → 3 jaksoa).</li>
                      <li>Maalivahti pysyy samana koko pelin. Vuorotellen-valinnalla maalivahdiksi sopivat kiertävät: vähiten vuoroja saanut ensin, tasatilanteessa maalivahtipelin vahvuus.</li>
                      <li>Jakson kentälle valitaan ne, joiden kenttäaika on eniten jäljessä omasta tavoitteestaan koko turnauksen ajalta (tasan tai painotettuna). Maalivahtiaikaa ei lasketa kenttäaikaan.</li>
                      <li>Pelipaikat jaetaan niin, että pelaajat ovat mahdollisimman paljon heille sopivilla paikoilla ja vahvuudet omilla linjoillaan; sama linja kuin edellisessä jaksossa on pieni etu.</li>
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
        <article className="report-paper hidden bg-[#ffffff] text-[11px] leading-snug print:block" style={{ color: pal.ink }}>
          <header className="mb-3 rounded-xl px-4 py-2 text-[#ffffff]" style={{ background: pal.header }}>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: pal.headerKicker }}>
              Peluutus
            </div>
            <h1 className="font-display text-[18px] font-semibold">
              {title} · {when}
            </h1>
            {team && <div className="text-[11px] opacity-90">{displayTeamName(team.name)}{format ? ` · ${format}` : ''}</div>}
          </header>
          {plan.map((g, gi) => (
            <section key={gi} className="mb-3 break-inside-avoid">
              <h2 className="mb-1 text-[13px] font-semibold">
                {games[gi]?.label ?? `Peli ${gi + 1}`} · {formationOf(g)}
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
                      <tr key={si} style={{ borderBottom: `1px solid ${pal.line}` }}>
                        <td className="py-1 pr-2 tabular-nums">{segmentRanges(g)[si]}</td>
                        {format && hasKeeper(format) && <td className="py-1 pr-2">{s.gk ? label(s.gk) : ''}</td>}
                        {LINES.map((l) => (
                          <td key={l} className="py-1 pr-2">
                            {s[l].map(label).join(', ')}
                          </td>
                        ))}
                        <td className="py-1" style={{ color: pal.soft }}>
                          {present.filter((id) => !onIds.has(id)).map(label).join(', ')}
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
      {clockOpen && <GameClock profile={profile} entry={entry} onClose={() => setClockOpen(false)} />}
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
function SwapPanel({
  sel,
  game,
  presentIds,
  name,
  onSwap,
  onCancel,
  label,
}: {
  sel: Selected;
  game: LineupGame;
  presentIds: UUID[];
  name: (id: UUID) => string;
  onSwap: (other: UUID) => void;
  onCancel: () => void;
  label: string;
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
          {label}, {segmentRanges(game)[sel.seg]} min: <strong className="text-slate-900">{name(sel.id)}</strong> ({roleText(mine)}). Vaihda paikkaa:
        </div>
        <button type="button" className="text-sm font-medium text-slate-600 hover:underline" onClick={onCancel}>
          Peruuta
        </button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {others.map((id) => {
          const r = roleIn(seg, id);
          if (!r && !mine) return null; // kaksi vaihtopelaajaa: ei muutosta
          return (
            <button key={id} type="button" onClick={() => onSwap(id)} className={`press min-h-9 rounded-full px-3 text-sm font-semibold ${r ? ROLE_CLASS[r] : 'bg-[var(--surface-sunk)] text-slate-700 ring-1 ring-[var(--line)]'}`}>
              {name(id)} · {roleText(r)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
