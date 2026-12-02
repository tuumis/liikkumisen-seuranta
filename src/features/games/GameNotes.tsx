// Pelimuistiinpanot (1.1.153, jatkosuunnitelman vaihe 4e): valmentajan pelaajakohtaiset muistiinpanot peluutuksesta.
// Kirjoitetaan peluutuksen Muistiinpanot-osiossa; luetaan pelaajan tiedoissa ja oman lapsen pelaajakortissa.
// Eivät näy jakokuvissa eivätkä tulosteissa.

import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo } from '../../db/repositories';
import { seasonKey } from '../../domain/football';
import { displayTeamName } from '../../domain/opponent';
import { LINEUP_NOTE_MAX } from '../../domain/players';
import type { ISODate, UUID } from '../../domain/types';
import { useBackClose } from '../../ui/backClose';
import { dayLabel } from '../../ui/format';

export type GameNote = { playerId: UUID; date: ISODate; eventName?: string; opponent?: string; note: string };

export const gameNoteTitle = (n: Pick<GameNote, 'date' | 'eventName' | 'opponent'>) =>
  `${dayLabel(n.date)} · ${n.eventName ?? (n.opponent ? `vs ${displayTeamName(n.opponent)}` : 'Peli')}`;

/** Pelaajan (tai oman lapsen, kun playerId puuttuu) muistiinpanot; season = "Syksy 2026" rajaa kauteen. */
export function useGameNotes(profileId: UUID, playerId?: UUID, season?: string): GameNote[] | undefined {
  const all = useLiveQuery(() => repo.listGameNotes(profileId, playerId), [profileId, playerId]);
  return season ? all?.filter((n) => seasonKey(n.date) === season) : all;
}

export function GameNotesList({ notes, initial = 4 }: { notes: GameNote[]; initial?: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? notes : notes.slice(0, initial);
  return (
    <>
      <ul className="space-y-2" aria-label="Muistiinpanot peleistä">
        {shown.map((n, i) => (
          <li key={`${n.date}-${i}`} className="rounded-xl bg-[var(--surface-sunk)] px-3 py-2">
            <div className="truncate text-xs font-semibold text-slate-600">{gameNoteTitle(n)}</div>
            <p className="whitespace-pre-line text-sm text-slate-800">{n.note}</p>
          </li>
        ))}
      </ul>
      {notes.length > shown.length && (
        <button type="button" onClick={() => setAll(true)} className="press mt-1.5 min-h-9 text-sm font-semibold text-green-800">
          Näytä kaikki ({notes.length})
        </button>
      )}
    </>
  );
}

/** Peluutuksen Muistiinpanot-osio: pelaaja kerrallaan, tallennus painikkeella. */
export function NotesPanel({
  players,
  notes,
  editing,
  onEdit,
  onSave,
}: {
  players: { id: UUID; name: string }[];
  notes: Partial<Record<UUID, string>>;
  editing: UUID | null;
  onEdit: (id: UUID | null) => void;
  onSave: (id: UUID, text: string) => Promise<void>;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  // Takaisin-ele muokkauksen aikana sulkee vain tekstikentän ja tallentaa muutetun tekstin (auditoinnin L8).
  const latest = useRef({ editing, text, notes, onSave, onEdit });
  latest.current = { editing, text, notes, onSave, onEdit };
  useBackClose(editing !== null, () => {
    const { editing: id, text: t, notes: n, onSave: save, onEdit: edit } = latest.current;
    if (id === null) return;
    if (t.trim() === (n[id] ?? '').trim()) edit(null);
    else void save(id, t).then(() => edit(null));
  });
  const open = (id: UUID) => {
    setText(notes[id] ?? '');
    onEdit(id);
  };
  const save = async (id: UUID) => {
    setBusy(true);
    try {
      await onSave(id, text);
      onEdit(null);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-1.5">
      {players.map((p) =>
        editing === p.id ? (
          <div key={p.id} className="rounded-2xl bg-[var(--surface-sunk)] p-2.5">
            <label className="block">
              <span className="text-sm font-semibold text-slate-900">{p.name}</span>
              <textarea
                className="mt-1.5 block w-full resize-y rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-green-600"
                rows={3}
                value={text}
                maxLength={LINEUP_NOTE_MAX}
                autoFocus
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.preventDefault();
                    onEdit(null);
                  }
                }}
                placeholder="esim. hyvä sijoittuminen puolustuksessa, harjoitellaan vasenta jalkaa"
              />
            </label>
            <div className="mt-2 flex items-center gap-2">
              <button type="button" disabled={busy} onClick={() => void save(p.id)} className="press min-h-9 rounded-full bg-green-800 px-4 text-sm font-semibold text-white disabled:opacity-50">
                Tallenna
              </button>
              <button type="button" onClick={() => onEdit(null)} className="press min-h-9 rounded-full px-3 text-sm font-semibold text-slate-700">
                Peruuta
              </button>
              <span className="ml-auto text-xs tabular-nums text-slate-500">
                {text.length}/{LINEUP_NOTE_MAX}
              </span>
            </div>
          </div>
        ) : (
          <button key={p.id} type="button" onClick={() => open(p.id)} className="press flex min-h-10 w-full items-start gap-2 rounded-xl px-2 py-1.5 text-left hover:bg-[var(--surface-sunk)]">
            <span className="w-24 shrink-0 truncate text-sm font-medium text-slate-800">{p.name}</span>
            {notes[p.id] ? <span className="line-clamp-2 min-w-0 flex-1 text-sm text-slate-700">{notes[p.id]}</span> : <span className="flex-1 text-sm text-slate-400">Lisää muistiinpano</span>}
          </button>
        ),
      )}
      <p className="pt-1 text-xs text-slate-500">Näkyvät pelaajan tiedoissa ja oman lapsen pelaajakortissa. Eivät näy jakokuvissa eivätkä tulosteissa.</p>
    </div>
  );
}
