// Joukkueen pelaajat valmentajalle (1.12.2026, peluutussuunnitelman vaihe 1): pelinumero, pelipaikat ja taidot.
// Näkyy, kun profiilin asetus "Valmennan joukkuetta" on päällä. Oma lapsi on listalla aina: nimi ja pelinumero
// profiilista (numeron muutos päivittää pelaajakortin numeron).

import { useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo } from '../../db/repositories';
import { POSITION_LABEL, POSITIONS } from '../../domain/football';
import { invertedHint } from '../../domain/playerInsights';
import { displayTeamName } from '../../domain/opponent';
import {
  MAX_PLAYERS,
  numberTakenBy,
  PLAYER_NAME_MAX,
  PLAYER_NOTE_MAX,
  PLAYER_SKILLS,
  FOOT_LABEL,
  FOOT_SHORT,
  playerName,
  playerNumber,
  POSITION_SHORT,
  skillSummary,
  SKILL_LEVEL_LABEL,
  sortPlayers,
} from '../../domain/players';
import type { FieldPosition, Player, PlayerFoot, PlayerSkill, Profile, SkillLevel, Team, UUID } from '../../domain/types';
import { Button, Field, inputClass } from '../../ui/components';
import { Segmented, ToggleChip } from '../../ui/controls';
import { IconPencil, IconPlus } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { GameNotesList, useGameNotes } from './GameNotes';
import { useToast } from '../../ui/Toast';

/** Oman lapsen rivi ennen ensimmäistä tallennusta (ei vielä tietokannassa). */
const SELF_DRAFT_ID = 'self-draft';

type Draft = { id?: string; self: boolean; name: string; number: string; positions: FieldPosition[]; skills: Partial<Record<PlayerSkill, SkillLevel>>; foot?: PlayerFoot; inverted?: boolean; note: string };

const draftOf = (p: Player | null, profile: Profile, self = false): Draft =>
  p
    ? { id: p.id === SELF_DRAFT_ID ? undefined : p.id, self: !!p.self, name: p.name, number: String(playerNumber(p, profile) ?? ''), positions: p.positions, skills: p.skills, foot: p.foot, inverted: p.inverted, note: p.note ?? '' }
    : { self, name: '', number: self ? String(profile.shirtNumber ?? '') : '', positions: [], skills: {}, note: '' };

/** Avaus suoraan muokkaukseen tai uuden lisäämiseen (peluutuksesta, 1.1.152). */
export type PlayersSheetStart = 'list' | 'new' | { edit: UUID };

export function PlayersSheet({
  team,
  profile,
  onClose,
  start = 'list',
  onSaved,
  layer,
}: {
  team: Team | null;
  profile: Profile;
  onClose: () => void;
  start?: PlayersSheetStart;
  /** Tallennuksen jälkeen (esim. peluutus lisää uuden pelaajan mukaan). */
  onSaved?: (player: Player, isNew: boolean) => void;
  layer?: string;
}) {
  const toast = useToast();
  const stored = useLiveQuery(() => (team ? repo.listPlayers(team.id) : Promise.resolve([] as Player[])), [team?.id]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  // Oma lapsi on listalla aina; ennen tallennusta näytetään luonnosrivi.
  const selfRow: Player | undefined =
    stored && team && !team.coached && !stored.some((p) => p.self)
      ? { id: SELF_DRAFT_ID, teamId: team.id, profileId: profile.id, self: true, name: '', positions: [], skills: {}, createdAt: '', updatedAt: '', updatedBy: '' }
      : undefined;
  const players = stored ? sortPlayers([...stored, ...(selfRow ? [selfRow] : [])], profile) : undefined;

  const close = () => {
    setDraft(null);
    onClose();
  };
  // Suoraan lomakkeeseen avattaessa Tallenna ja Peruuta sulkevat koko paneelin (ei paluuta listaan).
  const direct = start !== 'list';
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !team || !players || start === 'list') return;
    started.current = true;
    if (start === 'new') setDraft(draftOf(null, profile));
    else {
      const p = players.find((x) => x.id === start.edit);
      if (p) setDraft(draftOf(p, profile));
    }
  }, [team, players, start, profile]);
  const done = () => (direct ? close() : setDraft(null));

  async function save() {
    if (!team || !draft) return;
    const num = draft.number.trim() === '' ? undefined : Number(draft.number);
    setSaving(true);
    try {
      if (draft.self) {
        if (num !== undefined && !(Number.isInteger(num) && num >= 0 && num <= 99)) throw new Error('Pelinumero on 0–99');
        if (num !== profile.shirtNumber) await repo.updateProfile(profile.id, { shirtNumber: num });
      }
      const input = { self: draft.self, name: draft.name, number: draft.self ? undefined : num, positions: draft.positions, skills: draft.skills, foot: draft.foot, inverted: draft.inverted, note: draft.note };
      const saved = await repo.savePlayer(team.id, input, draft.id);
      toast(draft.id ? 'Pelaaja tallennettu' : 'Pelaaja lisätty');
      onSaved?.(saved, !draft.id);
      done();
    } catch (e) {
      toast(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!draft?.id) return;
    const id = draft.id;
    const name = draft.self ? profile.name : draft.name;
    await repo.deletePlayer(id);
    done();
    toast(draft.self ? 'Pelipaikat ja taidot tyhjennetty' : `${name} poistettu`, { label: 'Kumoa', run: () => repo.restorePlayer(id) });
  }

  const title = team ? `Pelaajat · ${displayTeamName(team.name)}` : 'Pelaajat';
  const num = draft && draft.number.trim() !== '' ? Number(draft.number) : undefined;
  const taken = draft && players ? numberTakenBy(players, profile, num, draft.self && !draft.id ? SELF_DRAFT_ID : draft.id) : undefined;
  const full = (stored?.length ?? 0) >= MAX_PLAYERS;

  return (
    <Sheet open={!!team} onClose={close} title={title} layer={layer}>
      {draft ? (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          {draft.self ? (
            <p className="text-sm text-slate-700">
              <strong className="font-semibold text-slate-900">{profile.name}</strong> on aina joukkueen listalla. Nimi tulee profiilista; pelinumero on sama kuin pelaajakortissa.
            </p>
          ) : (
            <Field label="Nimi" hint="Etunimi tai lempinimi riittää.">
              <input className={inputClass} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} maxLength={PLAYER_NAME_MAX} autoFocus={!draft.id} />
            </Field>
          )}
          <Field label="Pelinumero" hint={taken ? `Numero ${num} on jo pelaajalla ${taken}.` : undefined}>
            <input className={`${inputClass} w-24`} inputMode="numeric" value={draft.number} onChange={(e) => setDraft({ ...draft, number: e.target.value.replace(/\D/g, '').slice(0, 2) })} placeholder="esim. 7" />
          </Field>
          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">Pelipaikat</div>
            <div className="flex flex-wrap gap-2">
              {POSITIONS.map((pos) => (
                <ToggleChip key={pos} on={draft.positions.includes(pos)} onChange={(on) => setDraft({ ...draft, positions: on ? [...draft.positions, pos] : draft.positions.filter((x) => x !== pos) })}>
                  {POSITION_LABEL[pos]}
                </ToggleChip>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-500">Paikat, joille pelaaja sopii. Maalivahti = voi pelata maalivahtina.</p>
          </div>
          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">Vahvempi jalka</div>
            <div className="flex flex-wrap gap-2">
              {(['right', 'left', 'both'] as const).map((f) => (
                <ToggleChip key={f} on={draft.foot === f} onChange={(on) => setDraft({ ...draft, foot: on ? f : undefined })}>
                  {FOOT_LABEL[f]}
                </ToggleChip>
              ))}
            </div>
            {(draft.foot === 'left' || draft.foot === 'right') && (
              <div className="mt-2">
                <ToggleChip on={!!draft.inverted} onChange={(on) => setDraft({ ...draft, inverted: on || undefined })}>
                  Käänteinen laituri
                </ToggleChip>
                <p className="mt-1 text-xs text-slate-500">{invertedHint(draft.foot)}</p>
              </div>
            )}
          </div>
          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">Taidot</div>
            <div className="space-y-2">
              {PLAYER_SKILLS.map((s) => (
                <div key={s.id} className="sm:grid sm:grid-cols-[9rem_1fr] sm:items-center sm:gap-3">
                  <div className="mb-1 text-sm text-slate-700 sm:mb-0">{s.label}</div>
                  <Segmented<SkillLevel | 'basic'>
                    label={s.label}
                    value={draft.skills[s.id] ?? 'basic'}
                    onChange={(v) => {
                      const skills = { ...draft.skills };
                      if (v === 'basic') delete skills[s.id];
                      else skills[s.id] = v;
                      setDraft({ ...draft, skills });
                    }}
                    options={(['develop', 'basic', 'strength'] as const).map((v) => ({ value: v, label: SKILL_LEVEL_LABEL[v] }))}
                  />
                </div>
              ))}
            </div>
            <p className="mt-1 text-xs text-slate-500">Valmentajan muistiinpanoja: eivät näy jakokuvissa eivätkä penkkilistassa.</p>
          </div>
          <Field label="Muistiinpano (valinnainen)">
            <input className={inputClass} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} maxLength={PLAYER_NOTE_MAX} placeholder="esim. hyvä pääpeli" />
          </Field>
          {draft.id && <PlayerGameNotes profileId={profile.id} playerId={draft.id} />}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className="flex-1" disabled={saving}>
              Tallenna
            </Button>
            <Button variant="ghost" onClick={done}>
              Peruuta
            </Button>
            {draft.id && (
              <Button variant="ghost" className="text-red-700" onClick={() => void remove()}>
                {draft.self ? 'Tyhjennä' : 'Poista'}
              </Button>
            )}
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-600">Pelipaikat ja taidot pohjaksi peluutukselle. Ne ovat valmentajan muistiinpanoja, eivätkä näy jakokuvissa.</p>
          <ul className="divide-y divide-slate-100">
            {players?.map((p) => {
              const n = playerNumber(p, profile);
              const summary = skillSummary(p);
              return (
                <li key={p.id}>
                  <button type="button" className="flex w-full items-center gap-3 py-2.5 text-left" onClick={() => setDraft(draftOf(p, profile))} aria-label={`Muokkaa: ${playerName(p, profile)}`}>
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--surface-sunk)] text-sm font-bold tabular-nums text-slate-800 shadow-[inset_0_0_0_1px_var(--line)]">{n ?? '–'}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-slate-900">
                        {playerName(p, profile)}
                        {p.self && <span className="ml-1.5 text-xs font-normal text-slate-500">oma lapsi</span>}
                      </span>
                      <span className="block truncate text-xs text-slate-500">
                        {[p.positions.map((x) => POSITION_SHORT[x]).join(', '), p.foot ? FOOT_SHORT[p.foot] : '', summary].filter(Boolean).join(' · ') || (p.id === SELF_DRAFT_ID ? 'Lisää pelipaikat ja taidot' : 'Ei pelipaikkoja')}
                      </span>
                    </span>
                    <span className="text-slate-400" aria-hidden>
                      <IconPencil size="1rem" />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <Button variant="secondary" className="w-full" disabled={full || !stored} onClick={() => setDraft(draftOf(null, profile))}>
            <IconPlus size="1rem" /> Lisää pelaaja
          </Button>
          {full && <p className="text-xs text-slate-500">Joukkueessa voi olla enintään {MAX_PLAYERS} pelaajaa.</p>}
          {players && <p className="text-xs text-slate-500">MV = maalivahti, P = puolustus, KK = keskikenttä, H = hyökkäys.</p>}
        </div>
      )}
    </Sheet>
  );
}

/** Pelaajan muistiinpanot peleistä (1.1.153): luetaan peluutuksista, kirjoitetaan peluutuksen Muistiinpanot-osiossa. */
function PlayerGameNotes({ profileId, playerId }: { profileId: string; playerId: string }) {
  const notes = useGameNotes(profileId, playerId);
  if (!notes?.length) return null;
  return (
    <div>
      <div className="mb-1 text-sm font-medium text-slate-700">Muistiinpanot peleistä</div>
      <GameNotesList notes={notes} />
    </div>
  );
}
