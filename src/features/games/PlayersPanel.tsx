// Pelaajat-näkymä valmentajalle (2.12.2026, vaihe 1): koko joukkue yhdellä silmäyksellä ja nopeat muutokset.
// Vaihe 2: näkymät Yleiskuva, Taidot (kaikki pelaajat × taidot, napautus kiertää perustaso → vahvuus →
// kehityskohde) ja Kausi (pelipäivät, kenttäaika ja tasaosuus kuten peluutuksen Kausi-osiossa) sekä suodatin,
// joka näyttää vain yhden pelin tai turnauksen pelaajat.
// Taulukossa numero, nimi, pelipaikat, jalka, vahvuudet, kehityskohteet ja kommentti; pelipaikat ja jalka vaihtuvat
// suoraan riviltä. Rivin valinta avaa sivupaneeliin kaikki tiedot (PC: taulukon vieressä, puhelin: paneeli).
// Jokainen muutos tallentuu heti samaan pelaajariviin kuin Pelaajat-paneelissa (PlayersSheet), ja ilmoituksen Kumoa
// palauttaa edellisen. Oma lapsi on listalla aina: nimi ja pelinumero tulevat profiilista.
// 1.1.178 (käyttäjän toive, vahinkopainallukset puhelimella): kosketusnäytöllä Taidot-taulukko ja Yleiskuvan
// pelipaikka- ja jalkasirut ovat lukittuina, kunnes painetaan Muokkaa (Valmis lukitsee taas), ja koko näkymässä on
// napautussuoja: vierityksen aikana tai heti sen jälkeen osunut kosketus ei paina mitään (ui/tapGuard).

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo, type TeamEvent } from '../../db/repositories';
import { POSITION_LABEL, POSITIONS, seasonKey } from '../../domain/football';
import { eventPlayers, fairPercent, teamNotes, teamSeason, type OverviewSeasonRow as SeasonRow } from '../../domain/playersOverview';
import { displayTeamName } from '../../domain/opponent';
import { shortTeamName } from '../../domain/teamBreakdown';
import { invertedHint, playerInsights } from '../../domain/playerInsights';
import {
  FOOT_LABEL,
  MAX_PLAYERS,
  numberTakenBy,
  PLAYER_NAME_MAX,
  PLAYER_NOTE_MAX,
  PLAYER_SKILLS,
  playerName,
  playerNumber,
  POSITION_SHORT,
  revertPlayerChange,
  SKILL_LEVEL_LABEL,
  sortPlayers,
  type PlayerInput,
} from '../../domain/players';
import type { FieldPosition, Player, PlayerFoot, PlayerSkill, Profile, SkillLevel, Team, UUID } from '../../domain/types';
import { useBackClose } from '../../ui/backClose';
import { Segmented, ToggleChip } from '../../ui/controls';
import { dayLabel } from '../../ui/format';
import { useStoredChoice } from '../../ui/storedPref';
import { today as todayFn } from '../../ui/today';
import { inputClass } from '../../ui/components';
import { IconCheck, IconClose, IconPencil, IconPlus, IconUsers } from '../../ui/icons';
import { useTapGuard } from '../../ui/tapGuard';
import { lockScroll, Sheet, unlockScroll } from '../../ui/Sheet';
import { useToast } from '../../ui/Toast';
import { GameNotesList, type GameNote } from './GameNotes';

/** Oman lapsen rivi ennen ensimmäistä tallennusta (ei vielä tietokannassa). */
const SELF_DRAFT = 'self-draft';
const NEW = 'new';
const FOOT_SHORT_LETTER: Record<PlayerFoot, string> = { right: 'O', left: 'V', both: 'M' };
type View = 'overview' | 'skills' | 'season';
const VIEWS = ['overview', 'skills', 'season'] as const;
/** Taitotason kierto napautuksella (Taidot-näkymä). */
const NEXT_LEVEL: Record<SkillLevel | 'basic', SkillLevel | 'basic'> = { basic: 'strength', strength: 'develop', develop: 'basic' };
const eventLabel = (e: Pick<TeamEvent, 'date' | 'eventName' | 'opponent'>) => `${dayLabel(e.date)} · ${e.eventName ?? (e.opponent ? `vs ${displayTeamName(e.opponent)}` : 'Peli')}`;
const footText = (f: PlayerFoot) => (f === 'both' ? 'molemmat jalat' : `${FOOT_LABEL[f].toLowerCase()} jalka`);

/** Pelaajan tallennettavat tiedot (oma lapsi: numero profiilissa). */
const inputOf = (p: Player): PlayerInput => ({ self: p.self, name: p.name, number: p.self ? undefined : p.number, positions: p.positions, skills: p.skills, foot: p.foot, inverted: p.inverted, note: p.note });

function useMedia(q: string): boolean {
  const [wide, setWide] = useState(() => typeof window.matchMedia === 'function' && window.matchMedia(q).matches);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const m = window.matchMedia(q);
    const on = () => setWide(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [q]);
  return wide;
}

export function PlayersPanel({
  profile,
  teamId,
  onClose,
  onAdded,
}: {
  profile: Profile;
  teamId?: UUID;
  onClose: () => void;
  /** Uusi pelaaja lisätty (1.1.166, auditoinnin B2): peluutus merkitsee hänet mukaan. */
  onAdded?: (p: Player, teamId: UUID) => boolean;
}) {
  const toast = useToast();
  const wide = useMedia('(min-width: 64rem)');
  // Kommentti-sarake vasta leveällä näytöllä (1280 px:llä kommentti näkyy sivupaneelissa).
  const noteCol = useMedia('(min-width: 90rem)');
  // Kosketusnäytöllä suorat muutokset taulukosta vasta Muokkaa-painikkeen jälkeen (1.1.178).
  const touch = useMedia('(pointer: coarse)');
  const [editing, setEditing] = useState(false);
  const locked = touch && !editing;
  const guard = useTapGuard();
  const teams = useLiveQuery(() => repo.listTeams(profile.id), [profile.id]);
  const ownTeams = useMemo(() => (teams ?? []).filter((t) => t.kind !== 'group' && !t.archived), [teams]);
  const [pickedTeam, setPickedTeam] = useState<UUID | undefined>(teamId);
  const team: Team | undefined = ownTeams.find((t) => t.id === pickedTeam) ?? ownTeams[0];
  const stored = useLiveQuery(() => (team ? repo.listPlayers(team.id) : Promise.resolve([] as Player[])), [team?.id]);
  const events = useLiveQuery(() => (team ? repo.listTeamEvents(team.id) : Promise.resolve([] as TeamEvent[])), [team?.id]);
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useStoredChoice<View>('playersPanelView', VIEWS, 'overview');
  const [eventId, setEventId] = useState('');
  const today = todayFn();

  useBackClose(true, onClose);
  useEffect(() => {
    lockScroll();
    return unlockScroll;
  }, []);
  // Escape sulkee näkymän (kaappausvaiheessa, ettei alla oleva peluutus sulkeudu); puhelimen paneeli hoitaa omansa.
  const detailSheet = !wide && selected !== null;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || detailSheet) return;
      if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) return;
      e.stopImmediatePropagation();
      if (selected !== null) setSelected(null);
      else onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [detailSheet, selected, onClose]);
  // Joukkueen vaihto tyhjentää valinnan ja suodattimen.
  useEffect(() => {
    setSelected(null);
    setEventId('');
  }, [team?.id]);

  const selfRow: Player | undefined =
    stored && team && !team.coached && !stored.some((p) => p.self)
      ? { id: SELF_DRAFT, teamId: team.id, profileId: profile.id, self: true, name: '', positions: [], skills: {}, createdAt: '', updatedAt: '', updatedBy: '' }
      : undefined;
  const allPlayers = stored ? sortPlayers([...stored, ...(selfRow ? [selfRow] : [])], profile) : undefined;
  const event = events?.find((e) => e.planId === eventId);
  const only = eventPlayers(event);
  const players = only ? allPlayers?.filter((p) => only.has(p.id)) : allPlayers;
  const notesBy: Map<UUID, GameNote[]> = useMemo(() => teamNotes(events ?? []), [events]);
  const season = useMemo(() => teamSeason(events ?? [], today), [events, today]);
  const seasonName = seasonKey(today);
  const current = selected === NEW ? NEW : allPlayers?.find((p) => p.id === selected);

  /**
   * Tallentaa muutoksen heti; Kumoa palauttaa edellisen (uusi oma lapsi: poistetaan). Muutos lasketaan tuoreimmasta
   * tallennetusta rivistä, joten nopeat peräkkäiset napautukset eivät kumoa toisiaan.
   */
  // Tallennukset jonossa: seuraava muutos luetaan vasta, kun edellinen on tallessa.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  function enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = queue.current.then(job);
    queue.current = run.catch(() => undefined);
    return run;
  }
  const update = (p0: Player, change: Partial<PlayerInput> | ((cur: Player) => Partial<PlayerInput>), what: string | ((cur: Player) => string)) => enqueue(() => save(p0, change, what));
  async function save(p0: Player, change: Partial<PlayerInput> | ((cur: Player) => Partial<PlayerInput>), what0: string | ((cur: Player) => string)): Promise<boolean> {
    if (!team) return false;
    const name = playerName(p0, profile);
    try {
      const rows = await repo.listPlayers(team.id);
      const p = rows.find((x) => x.id === p0.id) ?? (p0.id === SELF_DRAFT ? rows.find((x) => x.self) : undefined) ?? p0;
      const patch = typeof change === 'function' ? change(p) : change;
      // Sama numero toisella pelaajalla: kerrotaan myös ilmoituksessa (B5), tallennus ei esty (kuten PlayersSheetissä).
      const dup = 'number' in patch ? numberTakenBy(rows, profile, patch.number, p.self ? rows.find((x) => x.self)?.id : p.id) : undefined;
      const what = (typeof what0 === 'function' ? what0(p) : what0) + (dup ? ` (sama numero kuin pelaajalla ${dup})` : '');
      const teamId = team.id;
      if (p.self && 'number' in patch) {
        const prevNum = profile.shirtNumber;
        await repo.updateProfile(profile.id, { shirtNumber: patch.number });
        toast(`${name}: ${what}`, { label: 'Kumoa', run: () => void enqueue(() => repo.updateProfile(profile.id, { shirtNumber: prevNum })) });
        return true;
      }
      const prev = p.id === SELF_DRAFT ? undefined : p;
      const saved = await repo.savePlayer(teamId, { ...inputOf(p), ...patch }, prev?.id);
      if (!prev) setSelected((s) => (s === SELF_DRAFT ? saved.id : s));
      // Kumoa palauttaa vain tämän muutoksen kentät tuoreimpaan riviin ja kulkee samassa jonossa (B4).
      const undo = () =>
        enqueue(async () => {
          if (!prev) return void (await repo.deletePlayer(saved.id));
          const cur = (await repo.listPlayers(teamId)).find((x) => x.id === saved.id);
          if (cur) await repo.savePlayer(teamId, revertPlayerChange(inputOf(prev), inputOf(saved), inputOf(cur)), cur.id);
        });
      toast(`${name}: ${what}`, { label: 'Kumoa', run: () => void undo() });
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
      return false;
    }
  }
  const togglePosition = (p: Player, pos: FieldPosition) => {
    const on = !p.positions.includes(pos);
    void update(p, (c) => ({ positions: on ? [...c.positions.filter((x) => x !== pos), pos] : c.positions.filter((x) => x !== pos) }), `${POSITION_LABEL[pos].toLowerCase()} ${on ? 'lisätty' : 'pois'}`);
  };
  const setFoot = (p: Player, f: PlayerFoot) => void update(p, { foot: p.foot === f ? undefined : f }, p.foot === f ? 'jalka pois' : footText(f));
  const cycleSkill = (p: Player, s: { id: PlayerSkill; label: string }) => {
    const nextOf = (c: Player) => NEXT_LEVEL[c.skills[s.id] ?? 'basic'];
    void update(
      p,
      (c) => {
        const next = nextOf(c);
        const skills = { ...c.skills };
        if (next === 'basic') delete skills[s.id];
        else skills[s.id] = next;
        return { skills };
      },
      (c) => `${s.label.toLowerCase()}: ${SKILL_LEVEL_LABEL[nextOf(c)].toLowerCase()}`,
    );
  };

  async function add(name: string, number: number | undefined) {
    if (!team) return;
    try {
      const saved = await repo.savePlayer(team.id, { name, number, positions: [], skills: {} });
      setSelected(saved.id);
      const inLineup = onAdded?.(saved, team.id) ?? false;
      toast(`${saved.name} lisätty${inLineup ? ' ja merkitty peluutukseen mukaan' : ''}`, { label: 'Kumoa', run: () => void repo.deletePlayer(saved.id) });
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    }
  }
  async function remove(p: Player) {
    const name = playerName(p, profile);
    await repo.deletePlayer(p.id);
    setSelected(null);
    toast(p.self ? `${name}: pelipaikat ja taidot tyhjennetty` : `${name} poistettu`, { label: 'Kumoa', run: () => repo.restorePlayer(p.id) });
  }

  const full = (stored?.length ?? 0) >= MAX_PLAYERS;
  /** Näkymässä voi muuttaa tietoja suoraan taulukosta (Taidot; Yleiskuva leveällä näytöllä). */
  const inlineEdit = view === 'skills' || (view === 'overview' && wide);
  const onLocked = () => toast('Paina ensin Muokkaa, niin voit vaihtaa suoraan taulukosta.');
  const detail =
    current === NEW ? (
      <NewPlayer players={allPlayers ?? []} profile={profile} full={full} onAdd={add} onCancel={() => setSelected(null)} />
    ) : current ? (
      <PlayerDetail key={current.id} p={current} players={allPlayers ?? []} profile={profile} notes={notesBy.get(current.id) ?? []} season={season.get(current.id)} seasonName={seasonName} update={update} onRemove={remove} />
    ) : null;

  return createPortal(
    <div ref={guard} className="scroll-thin fixed inset-0 z-[80] flex flex-col overflow-y-auto overscroll-contain bg-[var(--bg)] lg:overflow-hidden" role="dialog" aria-modal="true" aria-label="Pelaajat">
      {/* PC-sovelluksessa (window-controls-overlay) yläpalkki alkaa ikkunapainikkeiden alta; tumma tausta jatkuu niiden taakse (2.12.2026). */}
      <div className="sticky top-0 z-10 shrink-0 bg-[#173c48] pt-[var(--titlebar-h,0px)] text-[#ffffff] shadow-lg">
        <div className="flex flex-wrap items-center gap-2 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-bold uppercase tracking-[0.16em] opacity-80">Pelaajat</div>
            <div className="truncate text-sm font-semibold">
              {team ? `${shortTeamName(team, ownTeams)} · ${allPlayers?.length ?? 0} pelaajaa` : 'Ei joukkuetta'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelected(NEW)}
            disabled={!team || full}
            className="press inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#ffffff] px-4 text-sm font-bold text-[#173c48] disabled:opacity-60"
          >
            <IconPlus size="1rem" /> Lisää pelaaja
          </button>
          <button type="button" onClick={onClose} className="min-h-10 rounded-xl px-3 text-sm font-semibold text-[#ffffff]/90 ring-1 ring-[#ffffff]/30 hover:bg-[#ffffff]/10">
            Sulje
          </button>
        </div>
        {ownTeams.length > 1 && (
          <div className="scroll-thin flex gap-1.5 overflow-x-auto px-4 pb-3" role="radiogroup" aria-label="Joukkue">
            {ownTeams.map((t) => {
              const on = t.id === team?.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setPickedTeam(t.id)}
                  className={`press min-h-9 shrink-0 rounded-full px-3.5 text-sm font-semibold ${on ? 'bg-[#ffffff] text-[#173c48]' : 'text-[#ffffff]/85 ring-1 ring-[#ffffff]/30 hover:bg-[#ffffff]/10'}`}
                >
                  {displayTeamName(t.name)}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 p-3 sm:p-4">
        {!teams || !stored ? (
          <p className="py-10 text-center text-sm text-slate-500">Ladataan…</p>
        ) : !team ? (
          <p className="card mx-auto max-w-lg p-4 text-sm text-slate-700">Lisää ensin joukkue Jalkapallo-välilehden Joukkueet-näkymässä.</p>
        ) : (
          <div className={`grid grid-cols-[minmax(0,1fr)] gap-4 lg:h-full ${wide ? 'lg:grid-cols-[minmax(0,1fr)_368px] 2xl:grid-cols-[minmax(0,1fr)_400px]' : ''}`}>
            <div className="flex min-h-0 min-w-0 flex-col gap-3 lg:h-full">
              {/* Puhelimella näkymävalinta omalla rivillään ja suodatin sen alla, jotta tekstit eivät mene päällekkäin (2.12.2026). */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-full min-w-0 sm:w-auto sm:flex-none">
                  <Segmented<View>
                    label="Näkymä"
                    value={view}
                    onChange={setView}
                    options={[
                      { value: 'overview', label: 'Yleiskuva' },
                      { value: 'skills', label: 'Taidot' },
                      { value: 'season', label: 'Kausi' },
                    ]}
                  />
                </div>
                <label className="flex min-w-0 flex-1 basis-48 items-center gap-2 sm:max-w-xs">
                  <span className="sr-only">Näytä pelaajat</span>
                  <select className={`${inputClass} min-h-10 py-1.5`} value={event ? eventId : ''} onChange={(e) => setEventId(e.target.value)} aria-label="Näytä pelaajat">
                    <option value="">Kaikki pelaajat</option>
                    {(events ?? []).map((e) => (
                      <option key={e.planId} value={e.planId}>
                        {eventLabel(e)}
                        {e.skipped ? ' (väliin)' : e.date > today ? ' (tulossa)' : e.date === today ? ' (tänään)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
                {event && (
                  <span className="text-xs text-slate-500">
                    {players?.length ?? 0}/{allPlayers?.length ?? 0} mukana
                  </span>
                )}
                {touch && inlineEdit && (
                  <button
                    type="button"
                    aria-pressed={editing}
                    onClick={() => setEditing(!editing)}
                    className={`press inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-semibold ${editing ? 'bg-green-700 text-[#ffffff]' : 'bg-[var(--surface)] text-slate-800 ring-1 ring-[var(--line)]'}`}
                  >
                    {editing ? <IconCheck size="1rem" /> : <IconPencil size="1rem" />}
                    {editing ? 'Valmis' : 'Muokkaa'}
                  </button>
                )}
              </div>
              {events && events.length === 0 && view !== 'overview' && (
                <p className="text-xs text-slate-500">Peli- ja turnaussuodatin sekä kauden luvut täyttyvät, kun peleille tehdään peluutus.</p>
              )}
              <div className={`card scroll-thin min-h-0 flex-1 overflow-auto ${touch && editing && inlineEdit ? 'ring-2 ring-green-700' : ''}`}>
                {view === 'skills' ? (
                  <SkillsMatrix players={players ?? []} profile={profile} selected={selected} onSelect={setSelected} onCycle={locked ? onLocked : cycleSkill} />
                ) : view === 'season' ? (
                  <SeasonTable players={players ?? []} profile={profile} season={season} seasonName={seasonName} notesBy={notesBy} selected={selected} onSelect={setSelected} />
                ) : wide ? (
                  <PlayersTable players={players ?? []} profile={profile} notesBy={notesBy} noteCol={noteCol} selected={selected} onSelect={setSelected} onPosition={locked ? onLocked : togglePosition} onFoot={locked ? onLocked : setFoot} locked={locked} />
                ) : (
                  <PlayersList players={players ?? []} profile={profile} onSelect={setSelected} />
                )}
              </div>
              {/* Selite taulukon alla eikä sen sisällä: puhelimella taulukko vierii sivuttain ja teksti katkesi reunaan (2.12.2026). */}
              {view === 'skills' && (
                <p className="px-1 text-xs text-slate-500">
                  V = vahvuus, K = kehityskohde, · = perustaso. {locked ? 'Paina Muokkaa, niin napautus kiertää' : 'Napautus kiertää'} perustaso → vahvuus → kehityskohde ja tallentaa heti. Alarivillä vahvuudet / kehityskohteet joukkueessa.
                </p>
              )}
            </div>
            {wide && (
              <aside className="card scroll-thin min-h-0 overflow-y-auto p-4 lg:h-full" aria-label="Pelaajan tiedot">
                {detail ?? (
                  <div className="grid h-full place-items-center text-center text-sm text-slate-500">
                    <div>
                      <span className="mx-auto mb-2 grid size-11 place-items-center rounded-full bg-[var(--surface-sunk)] text-slate-500">
                        <IconUsers size="1.3rem" />
                      </span>
                      Valitse pelaaja, niin kaikki tiedot avautuvat tähän muokattaviksi.
                      <br />
                      Pelipaikat ja jalan voi vaihtaa suoraan riviltä.
                    </div>
                  </div>
                )}
              </aside>
            )}
          </div>
        )}
      </div>
      {!wide && (
        <Sheet open={selected !== null} onClose={() => setSelected(null)} title={current === NEW ? 'Uusi pelaaja' : current ? playerName(current, profile) : 'Pelaaja'} layer="z-[90]">
          {detail}
        </Sheet>
      )}
    </div>,
    document.body,
  );
}

// ---------- taulukko (PC) ----------

function Chip({ on, onClick, label, children, tone = 'pos' }: { on: boolean; onClick: () => void; label: string; children: ReactNode; tone?: 'pos' | 'foot' }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`press hit grid h-7 min-w-8 place-items-center rounded-full px-1.5 text-[11.5px] font-bold ${
        on ? (tone === 'pos' ? 'bg-green-700 text-white' : 'bg-slate-700 text-white dark:bg-slate-200 dark:text-slate-900') : 'bg-[var(--surface-sunk)] text-slate-500 shadow-[inset_0_0_0_1px_var(--line)] hover:text-slate-900'
      }`}
    >
      {children}
    </button>
  );
}

function SkillTags({ p, level }: { p: Player; level: SkillLevel }) {
  const list = PLAYER_SKILLS.filter((s) => p.skills[s.id] === level);
  if (!list.length) return <span className="text-slate-400">–</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {list.map((s) => (
        <span
          key={s.id}
          className={`max-w-full rounded-full px-2 py-0.5 text-[11.5px] font-semibold [overflow-wrap:anywhere] ${level === 'strength' ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200 dark:bg-[#12352a] dark:text-emerald-200 dark:ring-[#1f5a45]' : 'bg-amber-50 text-amber-900 ring-1 ring-amber-200 dark:bg-[#3a2a10] dark:text-amber-200 dark:ring-[#6b4a14]'}`}
        >
          {s.label}
        </span>
      ))}
    </span>
  );
}

function PlayersTable({
  players,
  profile,
  notesBy,
  noteCol,
  selected,
  onSelect,
  onPosition,
  onFoot,
  locked,
}: {
  players: Player[];
  profile: Profile;
  notesBy: Map<UUID, GameNote[]>;
  noteCol: boolean;
  selected: string | null;
  onSelect: (id: string) => void;
  onPosition: (p: Player, pos: FieldPosition) => void;
  onFoot: (p: Player, f: PlayerFoot) => void;
  /** Kosketusnäytöllä ennen Muokkaa-painiketta (1.1.178). */
  locked: boolean;
}) {
  return (
    <table className="w-full table-fixed border-collapse text-sm">
      <colgroup>
        <col className="w-12" />
        <col className="w-[9.5rem]" />
        <col className="w-[10rem]" />
        <col className="w-[7.25rem]" />
        <col />
        <col />
        {noteCol && <col className="w-[15%]" />}
        <col className="w-[4.5rem]" />
      </colgroup>
      <thead className="sticky top-0 z-[1] bg-[var(--surface)] text-left text-xs text-slate-500 shadow-[0_1px_0_var(--line)]">
        <tr>
          <th className="px-3 py-2.5 font-medium">#</th>
          <th className="px-2 py-2.5 font-medium">Nimi</th>
          <th className="px-2 py-2.5 font-medium">Pelipaikat</th>
          <th className="px-2 py-2.5 font-medium">Jalka</th>
          <th className="px-2 py-2.5 font-medium">Vahvuudet</th>
          <th className="px-2 py-2.5 font-medium">Kehityskohteet</th>
          {noteCol && <th className="px-2 py-2.5 font-medium">Kommentti</th>}
          <th className="px-2 py-2.5 text-right font-medium" title="Muistiinpanot peleistä">
            Muistiot
          </th>
        </tr>
      </thead>
      <tbody>
        {players.map((p) => {
          const on = selected === p.id;
          const name = playerName(p, profile);
          const n = notesBy.get(p.id)?.length ?? 0;
          return (
            <tr
              key={p.id}
              onClick={() => onSelect(p.id)}
              className={`cursor-pointer border-b border-[var(--line)] align-top last:border-b-0 ${on ? 'bg-[var(--sage)]' : 'hover:bg-[var(--surface-sunk)]'}`}
            >
              <td className="px-3 py-2.5 font-bold tabular-nums text-slate-800">{playerNumber(p, profile) ?? '–'}</td>
              <td className="px-2 py-2.5">
                <button type="button" className="block max-w-full truncate text-left font-semibold text-slate-900 hover:underline" onClick={(e) => (e.stopPropagation(), onSelect(p.id))} aria-label={`Avaa tiedot: ${name}`}>
                  {name}
                </button>
                {p.self && <span className="text-xs text-slate-500">oma lapsi</span>}
              </td>
              <td className="px-2 py-2">
                <span className="flex gap-1">
                  {POSITIONS.map((pos) => (
                    <Chip key={pos} on={p.positions.includes(pos)} onClick={() => onPosition(p, pos)} label={`${name}: ${POSITION_LABEL[pos]}`}>
                      {POSITION_SHORT[pos]}
                    </Chip>
                  ))}
                </span>
              </td>
              <td className="px-2 py-2">
                <span className="flex gap-1">
                  {(['left', 'right', 'both'] as const).map((f) => (
                    <Chip key={f} tone="foot" on={p.foot === f} onClick={() => onFoot(p, f)} label={`${name}: ${footText(f)}`}>
                      {FOOT_SHORT_LETTER[f]}
                    </Chip>
                  ))}
                </span>
                {p.inverted && <span className="mt-0.5 block text-[11px] text-slate-500">käänteinen laituri</span>}
              </td>
              <td className="px-2 py-2.5">
                <SkillTags p={p} level="strength" />
              </td>
              <td className="px-2 py-2.5">
                <SkillTags p={p} level="develop" />
              </td>
              {noteCol && (
                <td className="px-2 py-2.5 text-xs leading-snug text-slate-600">
                  <span className="line-clamp-2">{p.note || <span className="text-slate-400">–</span>}</span>
                </td>
              )}
              <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">{n || <span className="text-slate-400">–</span>}</td>
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={noteCol ? 8 : 7} className="px-3 py-2.5 text-xs text-slate-500">
            MV = maalivahti, P = puolustus, KK = keskikenttä, H = hyökkäys · Jalka: V = vasen, O = oikea, M = molemmat. {locked ? 'Paina Muokkaa, niin napautus vaihtaa ja tallentaa heti.' : 'Napautus vaihtaa ja tallentaa heti.'}
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

/** Kauden luvut yhdellä rivillä. */
function seasonLine(r: SeasonRow | undefined): string {
  if (!r || !r.days) return 'Ei vielä pelattuja pelipäiviä, joille on tehty peluutus.';
  const pct = fairPercent(r);
  const parts = [`${r.days} ${r.days === 1 ? 'pelipäivä' : 'pelipäivää'}`, `${r.field} min kentällä`];
  if (r.gkGames) parts.push(`maalivahtina ${r.gkGames} pelissä (${r.gk} min)`);
  if (pct !== undefined) parts.push(`peliaika ${pct} % tasaosuudesta`);
  return parts.join(' · ');
}

// ---------- taidot (kaikki pelaajat × taidot) ----------

/** Taulukon otsikot tavutettuina (kapeat sarakkeet). */
const SKILL_HEAD: Partial<Record<PlayerSkill, string>> = {
  goalkeeping: 'Maali­vahti­peli',
  defending: 'Puolus­taminen',
  ballControl: 'Pallon­hallinta',
  passing: 'Syöttä­minen',
  finishing: 'Maalin­teko',
  wingPlay: 'Laita­peli',
  oneVsOne: '1v1-hyökkää­minen',
  winningBall: 'Pallon­riisto',
  gameReading: 'Pelin­luku',
  movement: 'Vapaaksi liikku­minen',
  communication: 'Kommu­nikointi',
};

const LEVEL_CELL: Record<SkillLevel | 'basic', { text: string; cls: string }> = {
  strength: { text: 'V', cls: 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-[#06281c]' },
  develop: { text: 'K', cls: 'bg-amber-400 text-amber-950' },
  basic: { text: '·', cls: 'bg-[var(--surface-sunk)] text-slate-400 shadow-[inset_0_0_0_1px_var(--line)]' },
};

function SkillsMatrix({
  players,
  profile,
  selected,
  onSelect,
  onCycle,
}: {
  players: Player[];
  profile: Profile;
  selected: string | null;
  onSelect: (id: string) => void;
  onCycle: (p: Player, s: { id: PlayerSkill; label: string }) => void;
}) {
  return (
    <table className="w-full min-w-[46rem] table-fixed border-collapse text-sm">
      <thead className="sticky top-0 z-[2] bg-[var(--surface)] text-xs text-slate-500 shadow-[0_1px_0_var(--line)]">
        <tr>
          <th className="sticky left-0 z-[1] w-32 bg-[var(--surface)] px-3 py-2 text-left font-medium">Pelaaja</th>
          {PLAYER_SKILLS.map((s) => (
            <th key={s.id} className="px-0.5 py-2 text-center align-bottom text-[11px] font-medium leading-tight" title={s.label}>
              {SKILL_HEAD[s.id] ?? s.label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {players.map((p) => {
          const name = playerName(p, profile);
          const num = playerNumber(p, profile);
          return (
            <tr key={p.id} className={`border-b border-[var(--line)] last:border-b-0 ${selected === p.id ? 'bg-[var(--sage)]' : ''}`}>
              <th scope="row" className={`sticky left-0 z-[1] px-3 py-1.5 text-left font-semibold ${selected === p.id ? 'bg-[var(--sage)]' : 'bg-[var(--surface)]'}`}>
                <button type="button" onClick={() => onSelect(p.id)} className="block max-w-full truncate text-left text-slate-900 hover:underline" aria-label={`Avaa tiedot: ${name}`}>
                  {num !== undefined && <span className="mr-1.5 tabular-nums text-slate-500">{num}</span>}
                  {name}
                </button>
              </th>
              {PLAYER_SKILLS.map((s) => {
                const lv = p.skills[s.id] ?? 'basic';
                const c = LEVEL_CELL[lv];
                return (
                  <td key={s.id} className="px-1 py-1.5 text-center">
                    <button
                      type="button"
                      onClick={() => onCycle(p, s)}
                      aria-label={`${name}, ${s.label}: ${SKILL_LEVEL_LABEL[lv].toLowerCase()}. Napauta vaihtaaksesi.`}
                      title={`${s.label}: ${SKILL_LEVEL_LABEL[lv]}`}
                      className={`press hit mx-auto grid size-8 place-items-center rounded-full text-xs font-bold ${c.cls}`}
                    >
                      {c.text}
                    </button>
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
      <tfoot className="text-[11px] text-slate-500">
        <tr className="border-t border-[var(--line)]">
          <th scope="row" className="sticky left-0 bg-[var(--surface)] px-3 py-2 text-left font-medium">
            Joukkueessa
          </th>
          {PLAYER_SKILLS.map((s) => {
            const v = players.filter((p) => p.skills[s.id] === 'strength').length;
            const k = players.filter((p) => p.skills[s.id] === 'develop').length;
            return (
              <td key={s.id} className="px-1 py-2 text-center tabular-nums" aria-label={`${s.label}: ${v} vahvuutta, ${k} kehityskohdetta`}>
                <span className="text-emerald-700 dark:text-emerald-300">{v}</span> / <span className="text-amber-700 dark:text-amber-300">{k}</span>
              </td>
            );
          })}
        </tr>
      </tfoot>
    </table>
  );
}

// ---------- kausi ----------

function SeasonTable({
  players,
  profile,
  season,
  seasonName,
  notesBy,
  selected,
  onSelect,
}: {
  players: Player[];
  profile: Profile;
  season: Map<UUID, SeasonRow>;
  seasonName: string;
  notesBy: Map<UUID, GameNote[]>;
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const any = players.some((p) => season.get(p.id)?.days);
  return (
    <table className="w-full min-w-[34rem] border-collapse text-sm">
      <caption className="px-3 pb-1 pt-3 text-left text-xs text-slate-500">
        {seasonName}: pelatut pelipäivät, joille on tehty peluutus (pelikellon toteuma, kun vaihdot on kuitattu). Peliaika = kenttä + maali; tasaosuus = päivän peliaika jaettuna mukana olleille, 100 % on tasan.
      </caption>
      <thead className="sticky top-0 z-[1] bg-[var(--surface)] text-left text-xs text-slate-500 shadow-[0_1px_0_var(--line)]">
        <tr>
          <th className="w-12 px-3 py-2.5 font-medium">#</th>
          <th className="px-2 py-2.5 font-medium">Nimi</th>
          <th className="px-2 py-2.5 text-right font-medium">Pelipäivät</th>
          <th className="px-2 py-2.5 text-right font-medium">Kentällä</th>
          <th className="px-2 py-2.5 text-right font-medium">Maalivahtina</th>
          <th className="w-[28%] px-2 py-2.5 font-medium">Peliaika tasaosuudesta</th>
          <th className="px-3 py-2.5 text-right font-medium">Muistiot</th>
        </tr>
      </thead>
      <tbody>
        {players.map((p) => {
          const r = season.get(p.id);
          const pct = fairPercent(r);
          return (
            <tr key={p.id} onClick={() => onSelect(p.id)} className={`cursor-pointer border-b border-[var(--line)] last:border-b-0 ${selected === p.id ? 'bg-[var(--sage)]' : 'hover:bg-[var(--surface-sunk)]'}`}>
              <td className="px-3 py-2.5 font-bold tabular-nums text-slate-800">{playerNumber(p, profile) ?? '–'}</td>
              <td className="px-2 py-2.5 font-semibold text-slate-900">{playerName(p, profile)}</td>
              <td className="px-2 py-2.5 text-right tabular-nums">{r?.days || '–'}</td>
              <td className="px-2 py-2.5 text-right tabular-nums">{r?.days ? `${r.field} min` : '–'}</td>
              <td className="px-2 py-2.5 text-right tabular-nums">{r?.gkGames ? `${r.gkGames} ${r.gkGames === 1 ? 'peli' : 'peliä'} · ${r.gk} min` : '–'}</td>
              <td className="px-2 py-2.5">
                {pct === undefined ? (
                  <span className="text-slate-400">–</span>
                ) : (
                  <span className="flex items-center gap-2">
                    <span className="relative h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-sunk)] shadow-[inset_0_0_0_1px_var(--line)]" aria-hidden>
                      <span className={`absolute inset-y-0 left-0 rounded-full ${pct < 85 ? 'bg-amber-500' : 'bg-green-700'}`} style={{ width: `${Math.min(100, pct / 1.5)}%` }} />
                      <span className="absolute inset-y-0 w-px bg-slate-500" style={{ left: `${100 / 1.5}%` }} />
                    </span>
                    <span className={`w-11 text-right text-xs font-semibold tabular-nums ${pct < 85 ? 'text-amber-800 dark:text-amber-300' : 'text-slate-700'}`}>{pct} %</span>
                  </span>
                )}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums text-slate-600">{notesBy.get(p.id)?.length || '–'}</td>
            </tr>
          );
        })}
      </tbody>
      {!any && (
        <tfoot>
          <tr>
            <td colSpan={7} className="px-3 py-3 text-xs text-slate-500">
              Tällä kaudella ei vielä ole pelattuja pelipäiviä, joille on tehty peluutus. Luvut täyttyvät, kun peli kuitataan pelatuksi tai pelikello käynnistetään.
            </td>
          </tr>
        </tfoot>
      )}
    </table>
  );
}

// ---------- lista (puhelin) ----------

function PlayersList({ players, profile, onSelect }: { players: Player[]; profile: Profile; onSelect: (id: string) => void }) {
  return (
    <ul className="divide-y divide-[var(--line)]">
      {players.map((p) => {
        const strengths = PLAYER_SKILLS.filter((s) => p.skills[s.id] === 'strength').map((s) => s.label);
        const develop = PLAYER_SKILLS.filter((s) => p.skills[s.id] === 'develop').map((s) => s.label);
        return (
          <li key={p.id}>
            <button type="button" onClick={() => onSelect(p.id)} className="flex w-full items-start gap-3 px-3 py-3 text-left hover:bg-[var(--surface-sunk)]">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--surface-sunk)] text-sm font-bold tabular-nums text-slate-800 shadow-[inset_0_0_0_1px_var(--line)]">{playerNumber(p, profile) ?? '–'}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-slate-900">
                  {playerName(p, profile)}
                  {p.positions.length > 0 && <span className="ml-2 text-xs font-semibold text-green-800">{p.positions.map((x) => POSITION_SHORT[x]).join(' ')}</span>}
                </span>
                {strengths.length > 0 && <span className="block truncate text-xs text-emerald-800 dark:text-emerald-300">Vahvuudet: {strengths.join(', ')}</span>}
                {develop.length > 0 && <span className="block truncate text-xs text-amber-800 dark:text-amber-300">Kehityskohteet: {develop.join(', ')}</span>}
                {p.note && <span className="block truncate text-xs text-slate-500">{p.note}</span>}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// ---------- tiedot ----------

/** Tekstikenttä, joka tallentuu, kun kentästä poistutaan tai painetaan Enter. */
function BlurField({ label, value, onSave, hint, ...rest }: { label: string; value: string; onSave: (v: string) => Promise<boolean>; hint?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [v, setV0] = useState(value);
  // Viimeisin kirjoitettu ja viimeksi tallennettu arvo refeissä, jotta purkautuessa (esim. puhelimen takaisin-ele
  // sulkee paneelin ilman blur-tapahtumaa) kesken jäänyt teksti tallentuu (1.1.166, auditoinnin B3).
  const draft = useRef(value);
  const base = useRef(value);
  const saveRef = useRef(onSave);
  saveRef.current = onSave;
  const setV = (x: string) => {
    draft.current = x;
    setV0(x);
  };
  useEffect(() => {
    draft.current = value;
    base.current = value;
    setV0(value);
  }, [value]);
  useEffect(
    () => () => {
      if (draft.current.trim() !== base.current.trim()) void saveRef.current(draft.current);
    },
    [],
  );
  const commit = async () => {
    const x = draft.current;
    const prev = base.current;
    if (x.trim() === prev.trim()) return;
    base.current = x;
    if (!(await saveRef.current(x))) {
      base.current = prev;
      setV(prev);
    }
  };
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      <input
        {...rest}
        className={`${inputClass} ${rest.className ?? ''}`}
        value={v}
        onChange={(e) => setV(rest.inputMode === 'numeric' ? e.target.value.replace(/\D/g, '').slice(0, 2) : e.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'Escape') {
            setV(value);
            e.stopPropagation();
          }
        }}
      />
      {hint && <span className="mt-1 block text-xs text-amber-800 dark:text-amber-300">{hint}</span>}
    </label>
  );
}

function PlayerDetail({
  p,
  players,
  profile,
  notes,
  season,
  seasonName,
  update,
  onRemove,
}: {
  p: Player;
  players: Player[];
  profile: Profile;
  notes: GameNote[];
  season?: SeasonRow;
  seasonName: string;
  update: (p: Player, change: Partial<PlayerInput> | ((cur: Player) => Partial<PlayerInput>), what: string | ((cur: Player) => string)) => Promise<boolean>;
  onRemove: (p: Player) => void;
}) {
  const name = playerName(p, profile);
  const num = playerNumber(p, profile);
  const [numDraft, setNumDraft] = useState<number | undefined>(num);
  const taken = numberTakenBy(players, profile, numDraft, p.id);
  const insights = playerInsights(p);
  // Puhelimella tiedot ovat paneelissa (portaali), joten napautussuoja liitetään tähänkin (1.1.178).
  const guard = useTapGuard();
  return (
    <div ref={guard} className="space-y-4">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-green-700 text-base font-bold tabular-nums text-white">{num ?? '–'}</span>
        <div className="min-w-0">
          <div className="truncate text-lg font-semibold text-slate-900">{name}</div>
          {p.self && <div className="text-xs text-slate-500">Oma lapsi: nimi profiilista, numero sama kuin pelaajakortissa.</div>}
        </div>
      </div>
      {insights.length > 0 && (
        <div className="rounded-xl bg-[var(--sage)] p-3" aria-label="Huomiot">
          <div className="mb-1 text-xs font-bold uppercase tracking-[0.12em] text-[var(--focus)]">Huomiot</div>
          <ul className="space-y-1 text-[13px] leading-snug text-slate-800">
            {insights.map((h) => (
              <li key={h.text} className="flex gap-2">
                <span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[var(--focus)]" aria-hidden />
                {h.text}
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-[11.5px] text-slate-500">Sovelluksen ehdotuksia merkityistä tiedoista. Ne päivittyvät, kun muutat tietoja.</p>
        </div>
      )}
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        {p.self ? (
          <div />
        ) : (
          <BlurField label="Nimi" value={p.name} maxLength={PLAYER_NAME_MAX} onSave={(v) => update(p, { name: v }, 'nimi tallennettu')} />
        )}
        <BlurField
          label="Numero"
          value={num === undefined ? '' : String(num)}
          inputMode="numeric"
          placeholder="esim. 7"
          hint={taken ? `Numero on jo pelaajalla ${taken}` : undefined}
          onInput={(e) => {
            const t = (e.target as HTMLInputElement).value.replace(/\D/g, '');
            setNumDraft(t === '' ? undefined : Number(t));
          }}
          onSave={(v) => update(p, { number: v.trim() === '' ? undefined : Number(v) }, 'numero tallennettu')}
        />
      </div>
      <div>
        <div className="mb-1 text-sm font-medium text-slate-700">Pelipaikat</div>
        <div className="flex flex-wrap gap-1.5">
          {POSITIONS.map((pos) => {
            const on = p.positions.includes(pos);
            return (
              <button
                key={pos}
                type="button"
                aria-pressed={on}
                onClick={() => void update(p, { positions: on ? p.positions.filter((x) => x !== pos) : [...p.positions, pos] }, `${POSITION_LABEL[pos].toLowerCase()} ${on ? 'pois' : 'lisätty'}`)}
                className={`press hit min-h-9 rounded-full px-3 text-sm font-semibold ${on ? 'bg-green-700 text-white' : 'bg-[var(--surface-sunk)] text-slate-700 shadow-[inset_0_0_0_1px_var(--line)]'}`}
              >
                {POSITION_LABEL[pos]}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <div className="mb-1 text-sm font-medium text-slate-700">Vahvempi jalka</div>
        <Segmented<PlayerFoot | 'none'>
          label="Vahvempi jalka"
          value={p.foot ?? 'none'}
          onChange={(v) => void update(p, { foot: v === 'none' ? undefined : v }, v === 'none' ? 'jalka pois' : footText(v))}
          options={[
            { value: 'left', label: FOOT_LABEL.left },
            { value: 'right', label: FOOT_LABEL.right },
            { value: 'both', label: FOOT_LABEL.both },
            { value: 'none', label: 'Ei' },
          ]}
        />
        {(p.foot === 'left' || p.foot === 'right') && (
          <div className="mt-2">
            <ToggleChip compact on={!!p.inverted} onChange={(on) => void update(p, { inverted: on || undefined }, on ? 'käänteinen laituri' : 'laituri oman jalan puolella')}>
              Käänteinen laituri
            </ToggleChip>
            <p className="mt-1 text-xs text-slate-500">{invertedHint(p.foot)}</p>
          </div>
        )}
      </div>
      <div>
        <div className="mb-1.5 text-sm font-medium text-slate-700">Taidot</div>
        <div className="space-y-2">
          {PLAYER_SKILLS.map((s) => (
            <div key={s.id}>
              <div className="mb-0.5 text-[12.5px] text-slate-600">{s.label}</div>
              <Segmented<SkillLevel | 'basic'>
                label={s.label}
                value={p.skills[s.id] ?? 'basic'}
                onChange={(v) => {
                  const skills = { ...p.skills };
                  if (v === 'basic') delete skills[s.id];
                  else skills[s.id] = v;
                  void update(p, { skills }, `${s.label.toLowerCase()}: ${SKILL_LEVEL_LABEL[v].toLowerCase()}`);
                }}
                options={(['develop', 'basic', 'strength'] as const).map((v) => ({ value: v, label: SKILL_LEVEL_LABEL[v] }))}
              />
            </div>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-slate-500">Valmentajan muistiinpanoja: eivät näy jakokuvissa eivätkä penkkilistassa.</p>
      </div>
      <BlurField label="Kommentti" value={p.note ?? ''} maxLength={PLAYER_NOTE_MAX} placeholder="esim. rauhallinen, ohjaa muita" onSave={(v) => update(p, { note: v }, 'kommentti tallennettu')} />
      <div>
        <div className="mb-1 text-sm font-medium text-slate-700">Kausi ({seasonName})</div>
        <p className="text-[13px] text-slate-700">{seasonLine(season)}</p>
      </div>
      <div>
        <div className="mb-1 text-sm font-medium text-slate-700">Muistiinpanot peleistä</div>
        {notes.length ? <GameNotesList notes={notes} /> : <p className="text-xs text-slate-500">Ei vielä muistiinpanoja. Ne kirjoitetaan peluutuksen Muistiinpanot-kohdassa.</p>}
      </div>
      {p.id !== SELF_DRAFT && (
        <button type="button" onClick={() => onRemove(p)} className="press min-h-10 rounded-xl px-3 text-sm font-semibold text-red-700 ring-1 ring-[var(--line)] hover:bg-red-50 dark:text-red-300 dark:hover:bg-[#3a1515]">
          {p.self ? 'Tyhjennä pelipaikat ja taidot' : `Poista ${name}`}
        </button>
      )}
    </div>
  );
}

function NewPlayer({ players, profile, full, onAdd, onCancel }: { players: Player[]; profile: Profile; full: boolean; onAdd: (name: string, number: number | undefined) => Promise<void>; onCancel: () => void }) {
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const num = number === '' ? undefined : Number(number);
  const taken = numberTakenBy(players, profile, num);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void onAdd(name, num);
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="text-lg font-semibold text-slate-900">Uusi pelaaja</div>
        <button type="button" onClick={onCancel} className="grid size-9 place-items-center rounded-full text-slate-500 hover:bg-[var(--surface-sunk)]" aria-label="Peruuta">
          <IconClose size="1.1rem" />
        </button>
      </div>
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Nimi</span>
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={PLAYER_NAME_MAX} autoFocus placeholder="Etunimi tai lempinimi" />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Numero</span>
          <input className={inputClass} inputMode="numeric" value={number} onChange={(e) => setNumber(e.target.value.replace(/\D/g, '').slice(0, 2))} placeholder="esim. 7" />
        </label>
      </div>
      {taken && <p className="text-xs text-amber-800 dark:text-amber-300">Numero {num} on jo pelaajalla {taken}.</p>}
      <p className="text-xs text-slate-500">Pelipaikat, jalan ja taidot voit valita lisäämisen jälkeen.</p>
      <button type="submit" disabled={full || !name.trim()} className="press min-h-11 w-full rounded-xl bg-green-700 px-4 text-sm font-bold text-white disabled:opacity-60">
        Lisää
      </button>
      {full && <p className="text-xs text-slate-500">Joukkueessa voi olla enintään {MAX_PLAYERS} pelaajaa.</p>}
    </form>
  );
}
