// Taktiikat (1.1.266): valmiit kuviot (5v5, 7v7 ja 8v8) ja omat kuviot (1.1.268) taulun päällä. Kuvio toistetaan alusta loppuun tai
// vaihe kerrallaan, ja merkeissä ovat taulun omat pelaajat (domain/tacticPlays). Oma taulu säilyy alla muuttumattomana.

import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { repo } from '../../db/repositories';
import { assignRoles, copyPlay, isDefence, lineOf, newPlay, pickRole, PLAY_FORMATS, PLAY_ROLES, playFormat, PLAYS, playersToSave, playsFor, roleLabel, rolesByStart, rolesFromBoard, rolesOf, savedRoles, stepText, type PlacedPlayer, type PlayFormat, type PlayRole, type RoleMap, type TacticPlay } from '../../domain/tacticPlays';
import type { LineupSegment } from '../../domain/lineup';
import type { FieldPosition, UUID } from '../../domain/types';
import { useBackClose } from '../../ui/backClose';
import { IconChevronLeft, IconChevronRight, IconClose, IconPause, IconPencil, IconPlay, IconPlus, IconRestart, IconShare, IconSwap, IconUsers } from '../../ui/icons';
import { readStoredJson, writeStoredJson } from '../../ui/storedPref';
import { useToast } from '../../ui/Toast';
import { drawPlayImage, playClip, type PlayImage } from '../share/drawPlay';
import { ShareImageSheet } from '../share/ShareSheet';
import { Switch } from '../settings/DesktopSection';
import { TOKEN_COLOR, type SimPlayer } from './LineupSimulation';
import { PlayPitch, playBtn, playBtnPlain, usePlayback } from './PlayPitch';
import { TacticPlayEditor, type PlayDraft } from './TacticPlayEditor';

/** Itse valitut tehtävät ja taulun ehdotus, jonka päälle ne valittiin: kun taulu muuttuu, valinta ei enää päde. */
interface Picked {
  auto: string;
  roles: RoleMap;
}
/** Valinnat: saman pelimuodon valmiilla kuvioilla yhteinen, omilla kuviokohtainen. */
type Picks = Record<string, Picked>;
const COMMON = 'common';
const cleanPicks = (v: Partial<Record<string, unknown>>): Picks => {
  const out: Picks = {};
  for (const [k, raw] of Object.entries(v)) {
    const p = raw as Partial<Picked> | null;
    if (!p || typeof p !== 'object' || typeof p.auto !== 'string') continue;
    out[k] = { auto: p.auto, roles: Object.fromEntries(PLAY_ROLES.filter((r) => typeof p.roles?.[r] === 'string').map((r) => [r, p.roles![r]])) };
  }
  return out;
};

export function TacticPlays({
  players,
  positions,
  placed,
  segment,
  format: startFormat,
  teamId,
  strip,
  teamName,
  names,
  onNames,
  onClose,
}: {
  players: SimPlayer[];
  positions: ReadonlyMap<UUID, FieldPosition[]>;
  /** Taululla kentällä olevat omat pelaajat. */
  placed: (PlacedPlayer & { line?: FieldPosition })[];
  segment?: LineupSegment;
  /** Pelin tai joukkueen pelimuoto: näiden kuviot avautuvat ensin. */
  format: PlayFormat;
  teamId?: UUID;
  /** Pelikellon tila yläreunaan (kun taulu on avattu kellosta). */
  strip?: ReactNode;
  /** Jakokuvan väri muistetaan joukkueelle. */
  teamName?: string;
  /** Nimet jakokuvassa ja -videossa (sama valinta kuin taulussa). */
  names: boolean;
  onNames: (on: boolean) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const saved = useLiveQuery(() => (teamId ? repo.listTacticPlays(teamId) : Promise.resolve([])), [teamId]);
  const own: TacticPlay[] = useMemo(() => (saved ?? []).map((b) => ({ ...b.play, id: b.id, name: b.name })), [saved]);
  const [playId, setPlayId] = useState(() => playsFor(startFormat)[0].id);
  const play = [...PLAYS, ...own].find((p) => p.id === playId) ?? playsFor(startFormat)[0];
  const format = playFormat(play);
  const isOwn = own.includes(play);
  const last = play.steps.length;
  const pb = usePlayback(last);
  const step = Math.min(pb.to, last);
  const [mirror, setMirror] = useState(false);
  const [rolesOpen, setRolesOpen] = useState(false);
  const [sharing, setSharing] = useState(false);
  const sharingRef = useRef(false);
  sharingRef.current = sharing;
  const [editing, setEditing] = useState<PlayDraft | null>(null);
  const draft = useRef<PlayDraft | null>(null);
  const clean = useRef('');
  const select = (id: string) => {
    setPlayId(id);
    pb.jump(0);
  };

  // ---------- oman kuvion muokkaus ----------
  const open = (d: PlayDraft, original = d) => {
    draft.current = d;
    clean.current = JSON.stringify([original.name, original.play]);
    setRolesOpen(false);
    setMirror(false);
    pb.jump(0);
    setEditing(d);
  };
  const cancelEdit = () => {
    const d = draft.current;
    const original = JSON.parse(clean.current) as [string, PlayDraft['play']];
    setEditing(null);
    if (d && JSON.stringify([d.name, d.play]) !== clean.current) toast('Kuviota ei tallennettu', { label: 'Jatka muokkausta', run: () => open(d, { ...d, name: original[0], play: original[1] }) });
  };
  const save = async (d: PlayDraft) => {
    if (!teamId) return;
    try {
      const row = await repo.saveTacticPlay(teamId, { ...d, play: { ...d.play, players: playersToSave(editRoles, own.find((p) => p.id === d.id)?.players, has) } });
      setEditing(null);
      select(row.id);
      toast(`Kuvio tallennettu: ${row.name}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    }
  };
  const remove = async (id: UUID, name: string) => {
    await repo.deleteTacticBoard(id);
    setEditing(null);
    select(playsFor(format)[0].id);
    toast(`Poistettu: ${name}`, { label: 'Kumoa', run: () => repo.restoreTacticBoard(id) });
  };
  const freeName = (base: string) => {
    const used = new Set(own.map((p) => p.name.toLocaleLowerCase('fi')));
    let name = `${base} (oma)`;
    for (let n = 2; used.has(name.toLocaleLowerCase('fi')); n++) name = `${base} (oma ${n})`;
    return name;
  };
  const startEdit = () => open(isOwn ? { id: play.id, name: play.name, play: copyPlay(play) } : { name: freeName(play.name), play: copyPlay(play) });

  useBackClose(true, onClose);
  useBackClose(rolesOpen, () => setRolesOpen(false));
  useBackClose(!!editing, cancelEdit);

  // Escape sulkee ensin muokkauksen tai pelaajien valinnan, sitten taktiikat; taulu jää auki.
  const esc = useRef(() => {});
  esc.current = () => (editing ? cancelEdit() : rolesOpen ? setRolesOpen(false) : onClose());
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Jakopaneeli sulkee itse itsensä.
      if (e.key !== 'Escape' || sharingRef.current) return;
      e.stopImmediatePropagation();
      esc.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  // Pelaajat tehtäviin taulun paikoista. Itse valitut muistetaan laitteella joukkueittain (vain tunnisteet, ei nimiä).
  const key = teamId ? `tacticRoles:${teamId}` : undefined;
  const [picks, setPicksState] = useState<Picks>(() => (key ? readStoredJson<Picks>(key, {}, cleanPicks) : {}));
  const setPicks = (next: Picks) => {
    setPicksState(next);
    if (key) writeStoredJson(key, next);
  };
  const rolesFor = (p: TacticPlay | PlayDraft['play']): RoleMap =>
    !placed.length ? assignRoles(players.map((x) => ({ id: x.id, positions: positions.get(x.id) ?? [] })), segment, p) : p.lines ? rolesByStart(p, placed) : rolesFromBoard(placed, playFormat(p));
  const auto = rolesFor(play);
  const autoKey = rolesOf(play).map((r) => auto[r] ?? '').join('|');
  const pickKey = play.lines ? play.id : format === '5v5' ? COMMON : `${COMMON}:${format}`;
  // Omassa kuviossa ovat siihen tallennetut pelaajat, samat kaikilla laitteilla. Ennen 1.1.270 tallennetussa ei ole heitä.
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const has = (id: UUID) => byId.has(id);
  const custom = !play.players && picks[pickKey]?.auto === autoKey;
  const roles = play.players ? savedRoles(play, placed, has) : custom ? picks[pickKey].roles : auto;
  const editRoles = editing ? (editing.id === play.id ? roles : rolesFor(editing.play)) : roles;
  const savePlayers = async (next: RoleMap) => {
    if (!teamId) return;
    try {
      const { id, name, intro: _intro, ...data } = play;
      await repo.saveTacticPlay(teamId, { id, name, play: { ...data, players: next } });
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    }
  };
  const choose = (role: PlayRole, id: UUID) => {
    if (isOwn) void savePlayers(playersToSave(pickRole(roles, role, id), play.players, has, role));
    else pickHere(role, id);
  };
  const pickHere = (role: PlayRole, id: UUID) => setPicks({ ...picks, [pickKey]: { auto: autoKey, roles: pickRole(roles, role, id) } });
  /** Taulun pelaajat: omaan kuvioon tallennetaan, valmiissa poistetaan oma valinta. */
  const boardDiffers = isOwn && !!play.players && placed.length > 0 && PLAY_ROLES.some((r) => auto[r] && auto[r] !== roles[r]);
  const resetRoles = () => (isOwn ? void savePlayers(auto) : clearPicks());
  const clearPicks = () => setPicks(Object.fromEntries(Object.entries(picks).filter(([k]) => k !== pickKey)));

  // Hyökkäys- ja puolustuskuviot erikseen; omat kuviot valmiiden perässä.
  const groupsOf = (f: PlayFormat) => {
    const all = [...playsFor(f), ...own.filter((p) => playFormat(p) === f)];
    return [
      { label: 'Hyökkäys', plays: all.filter((p) => !isDefence(p)) },
      { label: 'Puolustus', plays: all.filter(isDefence) },
    ];
  };
  const image: PlayImage = { play, mirror, roles, players: byId, names };

  const small = 'press inline-flex min-h-11 short:min-h-8 shrink-0 items-center gap-1 rounded-xl bg-white/[0.07] px-2.5 text-xs font-semibold ring-1 ring-white/15 hover:bg-white/[0.1] sm:min-h-10 sm:rounded-full sm:px-4 sm:text-sm';

  return (
    <div
      className="absolute inset-0 z-20 flex flex-col bg-[#07110d]"
      role="dialog"
      aria-label={editing ? 'Oma kuvio' : 'Taktiikat'}
      style={{ paddingTop: 'max(env(safe-area-inset-top), var(--titlebar-h, 0px))', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {editing ? (
        <TacticPlayEditor
          initial={editing}
          roles={editRoles}
          byId={byId}
          onDraft={(d) => (draft.current = d)}
          onSave={save}
          onDelete={editing.id ? () => void remove(editing.id!, play.name) : undefined}
          onCancel={cancelEdit}
        />
      ) : (
        <>
          <header className="flex items-center gap-2 px-3 pb-2 pt-2.5 short:pb-1 short:pt-1.5 sm:px-4">
            {/* Pelimuoto (1.1.271). Kellosta avattuna puhelimella tilan vie pelin tila; pelimuodot ovat silloin kuviovalikossa. */}
            <div className={`min-w-0 items-center gap-3 ${strip ? 'hidden sm:flex' : 'flex flex-1'}`}>
              <div className="hidden text-2xs font-bold uppercase tracking-[0.2em] text-white/50 md:block">Taktiikat</div>
              <div className="flex rounded-xl bg-white/[0.06] p-1 ring-1 ring-white/15" role="group" aria-label="Pelimuoto">
                {PLAY_FORMATS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={f === format}
                    onClick={() => f !== format && select(playsFor(f)[0].id)}
                    className={`press min-h-9 rounded-lg px-2.5 text-sm font-semibold short:min-h-7 max-[359px]:px-2 sm:px-3 ${f === format ? 'bg-[#ffffff] text-[#0b1712]' : 'text-white/80 hover:bg-white/[0.08]'}`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>
            {strip && <div className="min-w-0 flex-1">{strip}</div>}
            <button
              type="button"
              onClick={() => {
                if (pb.playing) pb.toggle();
                setRolesOpen(false);
                setSharing(true);
              }}
              title="Jaa kuvio videona tai kuvana"
              className={`press inline-flex min-h-11 short:min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white/[0.07] px-3 text-sm font-semibold ring-1 ring-white/15 ${strip ? 'max-[359px]:hidden' : ''}`}
            >
              <IconShare size="1.1rem" className="max-[399px]:hidden" /> Jaa
            </button>
            <button type="button" onClick={onClose} className="press inline-flex min-h-11 short:min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white/[0.07] px-3 text-sm font-semibold ring-1 ring-white/15">
              <IconClose size="1.2rem" className="max-[399px]:hidden" /> Taululle
            </button>
          </header>

          {/* Puhelimella valikko, jotta kentälle jää tilaa, kun omia kuvioita on useita; leveällä kaikki näkyvissä. */}
          <div className="flex items-center gap-1.5 px-3 pb-2 short:pb-1 sm:flex-wrap sm:justify-center">
            <select
              value={play.id}
              onChange={(e) => select(e.target.value)}
              aria-label="Kuvio"
              className="h-11 min-w-0 flex-1 rounded-xl bg-[#ffffff] px-2.5 text-sm font-semibold text-[#0b1712] short:block short:h-9 short:max-w-64 sm:hidden short:sm:block"
              style={{ colorScheme: 'light' }}
            >
              {/* Valittu pelimuoto ensin; muut ovat valikossa perässä. */}
              {[format, ...PLAY_FORMATS.filter((f) => f !== format)].flatMap((f) =>
                groupsOf(f).map((g) => (
                  <optgroup key={f + g.label} label={`${f} · ${g.label}`}>
                    {g.plays.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </optgroup>
                )),
              )}
            </select>
            <div className="hidden min-w-0 max-w-full flex-col gap-1.5 sm:flex short:sm:hidden">
              {groupsOf(format).map((g) => (
                <div key={g.label} className="flex items-start gap-3" role="group" aria-label={g.label}>
                  <span className="w-20 shrink-0 pt-2.5 text-xs font-semibold text-white/60">{g.label}</span>
                  <div className="flex min-w-0 flex-wrap gap-1.5">
                    {g.plays.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={p === play}
                        onClick={() => select(p.id)}
                        className={`press min-h-9 max-w-full truncate rounded-full px-4 text-sm font-semibold ring-1 ${p === play ? 'bg-[#ffffff] text-[#0b1712] ring-white' : 'bg-white/[0.06] text-white/85 ring-white/15 hover:bg-white/[0.1]'}`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            {teamId && (
              <>
                <button type="button" onClick={startEdit} title={isOwn ? 'Muokkaa kuviota' : 'Tee tästä oma kopio ja muokkaa sitä'} className={`${small} sm:ml-2`}>
                  <IconPencil size="1rem" className="max-[359px]:hidden" /> Muokkaa
                </button>
                <button type="button" onClick={() => open({ name: '', play: newPlay(placed, format) })} title={`Uusi oma ${format}-kuvio taulun pelaajista`} className={small}>
                  <IconPlus size="1rem" className="max-[359px]:hidden" /> Uusi
                </button>
              </>
            )}
          </div>

          <PlayPitch play={play} name={play.name} pb={pb} roles={roles} byId={byId} mirror={mirror} onToken={() => setRolesOpen(true)}>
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
                {players.length > 0 && <p className="mt-1 text-xs leading-snug text-white/65">{play.players ? 'Pelaajat on tallennettu kuvioon, joten he ovat samat kaikilla laitteilla. Voit vaihtaa heitä tästä.' : 'Mukana ovat taululla kentällä olevat pelaajat paikkojensa mukaan. Voit vaihtaa heitä tästä.'}</p>}
                <div className="mt-2 grid gap-2">
                  {rolesOf(play).map((r) => (
                    <label key={r} className="flex items-center gap-2.5 text-sm">
                      <span className="size-3.5 shrink-0 rounded-full" style={{ background: TOKEN_COLOR[lineOf(play, r, mirror)].bg }} aria-hidden />
                      <span className="w-28 shrink-0 text-white/80">{roleLabel(play, r, mirror)}</span>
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
                {(custom || boardDiffers) && (
                  <button type="button" onClick={resetRoles} className="press mt-3 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-white/[0.07] px-4 text-sm font-semibold ring-1 ring-white/15">
                    <IconRestart size="1.1rem" /> {isOwn ? 'Vaihda taulun pelaajiin' : 'Taulun mukaan'}
                  </button>
                )}
              </div>
            )}
          </PlayPitch>

          <div className="px-4 pt-2 text-center short:pt-1">
            <div className="flex justify-center gap-1.5" aria-hidden>
              {play.steps.map((_, i) => (
                <span key={i} className={`h-1.5 w-7 rounded-full ${i < step ? 'bg-[#facc15]' : 'bg-white/20'}`} />
              ))}
            </div>
            <p className="mx-auto mt-1.5 flex min-h-12 max-w-2xl items-center justify-center text-base font-semibold leading-snug [overflow-wrap:anywhere] short:min-h-6 short:text-sm sm:min-h-8" aria-live="polite">
              {step === 0 ? (play.intro ?? 'Alkuasetelma') : stepText(play, step, mirror)}
            </p>
          </div>

          <div className="grid grid-cols-5 gap-1.5 px-2 pb-2.5 pt-1.5 short:py-1 sm:flex sm:justify-center">
            <button type="button" onClick={() => pb.stepTo(step - 1)} disabled={step === 0} className={playBtnPlain} aria-label="Edellinen vaihe">
              <IconChevronLeft size="1.2rem" /> Edellinen
            </button>
            <button type="button" onClick={pb.toggle} className={`${playBtn} bg-[#ffffff] text-[#0b1712]`}>
              {pb.playing ? <IconPause size="1.2rem" /> : step >= last ? <IconRestart size="1.2rem" /> : <IconPlay size="1.2rem" />}
              {pb.playing ? 'Tauko' : step >= last ? 'Uudelleen' : 'Toista'}
            </button>
            <button type="button" onClick={() => pb.stepTo(step + 1)} disabled={step >= last} className={playBtnPlain} aria-label="Seuraava vaihe">
              <IconChevronRight size="1.2rem" /> Seuraava
            </button>
            <button type="button" onClick={() => setMirror((m) => !m)} aria-pressed={mirror} className={mirror ? `${playBtn} bg-white/[0.2] text-white ring-1 ring-white/50` : playBtnPlain} title="Sama kuvio toisella laidalla">
              <IconSwap size="1.2rem" /> Toinen laita
            </button>
            <button type="button" onClick={() => setRolesOpen((o) => !o)} aria-expanded={rolesOpen} className={playBtnPlain}>
              <IconUsers size="1.2rem" /> Pelaajat
            </button>
          </div>
          {sharing && (
            <ShareImageSheet
              open
              onClose={() => setSharing(false)}
              title="Jaa kuvio"
              alt="Taktiikkakuvion esikatselu"
              teamName={teamName}
              layer="z-[98]"
              video
              clip={async (o) => {
                const make = playClip(image, o);
                return (t) => make(t.tempo);
              }}
              render={async (o) => drawPlayImage(image, step, o)}
              renderKey={JSON.stringify([play, mirror, roles, names, step, players])}
              fileName={`kuvio-${play.name.toLocaleLowerCase('fi').replace(/[^a-z0-9åäö]+/g, '-').replace(/^-|-$/g, '') || 'oma'}.png`}
              prefsKey="boardSharePrefs"
            >
              <Switch on={names} onChange={onNames} label="Näytä nimet" text="Video ja kuva ovat julkisia, kun jaat ne. Ilman nimiä niissä ovat pelinumerot ja tehtävät." />
              <p className="text-xs text-slate-500">Videossa on koko kuvio. Kuvassa on vaihe, joka oli näkyvissä: {step ? `vaihe ${step}` : 'alkuasetelma'}.</p>
            </ShareImageSheet>
          )}
        </>
      )}
    </div>
  );
}
