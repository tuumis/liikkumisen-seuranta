// Kalenterimerkintä (27.11.2026): arjen muu tapahtuma (nimi, päivä, valinnainen aika, profiili tai koko perhe).
// Ei vaikuta liikuntamääriin. Uusi merkintä avautuu lisäysvalikoista, olemassa oleva päivän rivistä.
// Toistuva merkintä (28.11.2026): joka viikko tai joka toinen viikko viimeiseen päivään asti; sarjan kerran
// muutos koskee vain sitä tai sitä ja tulevia, poisto myös koko sarjaa.

import { useState } from 'react';
import type { CalendarNote, ISODate, Profile } from '../../domain/types';
import { defaultRepeatUntil, NOTE_MEMO_MAX, NOTE_PLACE_MAX, NOTE_TITLE_MAX, noteError, repeatDates, repeatText, type NoteRepeat } from '../../domain/calendarNotes';
import { IconRepeat } from '../../ui/icons';
import { repo } from '../../db/repositories';
import { Button, Field, inputClass } from '../../ui/components';
import { ToggleChip } from '../../ui/controls';
import { DateInput } from '../../ui/DateInput';
import { dayLabel } from '../../ui/format';
import { Sheet } from '../../ui/Sheet';
import { TimeField } from '../../ui/TimeField';
import { DepartField } from '../sleep/DepartField';
import { useToast } from '../../ui/Toast';

export type NoteDraft = { date: ISODate; note?: undefined } | { note: CalendarNote; date?: undefined };

export function CalendarNoteSheet({ profile, draft, onClose }: { profile: Profile; draft: NoteDraft | null; onClose: () => void }) {
  return (
    <Sheet open={!!draft} onClose={onClose} title={draft?.note ? 'Kalenterimerkintä' : 'Uusi kalenterimerkintä'}>
      {draft && <NoteForm key={draft.note?.id ?? draft.date} profile={profile} draft={draft} onClose={onClose} />}
    </Sheet>
  );
}

function NoteForm({ profile, draft, onClose }: { profile: Profile; draft: NoteDraft; onClose: () => void }) {
  const toast = useToast();
  const note = draft.note;
  const [title, setTitle] = useState(note?.title ?? '');
  const [date, setDate] = useState<ISODate>(note?.date ?? draft.date!);
  const [start, setStart] = useState(note?.startTime ?? '');
  const [end, setEnd] = useState(note?.endTime ?? '');
  const [depart, setDepart] = useState(note?.departTime ?? '');
  const [place, setPlace] = useState(note?.location ?? '');
  const [memo, setMemo] = useState(note?.memo ?? '');
  // Uusi merkintä valitulle profiilille; koko perheen merkintä näkyy kaikilla profiileilla.
  const [family, setFamily] = useState(note ? !note.profileId : false);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const series = !!note?.seriesId;
  // Sarjan kerta: muutos vain tälle tai tälle ja tuleville (toisto muutettavissa vain jälkimmäisessä).
  const [scope, setScope] = useState<'one' | 'following'>('one');
  const [every, setEvery] = useState<0 | 1 | 2>(note?.repeatEvery ?? 0);
  // Loppu seuraa päivää, kunnes sitä muutetaan itse.
  const [untilPick, setUntilPick] = useState<ISODate | undefined>(note?.repeatUntil);
  const until = untilPick ?? defaultRepeatUntil(date);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const showRepeat = !series || scope === 'following';
  const repeat: NoteRepeat | undefined = showRepeat && every ? { every, until } : undefined;
  const dates = repeat && !noteError({ date, title: 'x', repeat }) ? repeatDates(date, repeat) : undefined;

  async function save() {
    const input = { profileId: family ? undefined : profile.id, date, title, startTime: start || undefined, endTime: end || undefined, departTime: depart || undefined, location: place, memo, repeat };
    const err = noteError(input);
    if (err) return setError(err);
    setSaving(true);
    try {
      await repo.saveCalendarNote(input, note?.id, series ? scope : repeat ? 'following' : 'one');
      const many = dates && dates.length > 1 ? `${dates.length} kertaa ${every === 2 ? 'joka toinen viikko' : 'joka viikko'}` : '';
      toast(note ? (many ? `Merkintä tallennettu: ${many}` : 'Merkintä tallennettu') : many ? `Toistuva merkintä lisätty: ${many}` : `Merkintä lisätty: ${dayLabel(date)}`, undefined, 'success');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    const id = note!.id;
    await repo.deleteCalendarNote(id);
    onClose();
    toast(`Poistettu: ${note!.title}`, { label: 'Kumoa', run: () => repo.restoreCalendarNote(id) });
  }

  async function removeSeries(which: 'following' | 'all') {
    const ids = await repo.deleteCalendarNotes(note!.id, which);
    onClose();
    toast(`Poistettu: ${note!.title} (${ids.length} ${ids.length === 1 ? 'kerta' : 'kertaa'})`, { label: 'Kumoa', run: () => repo.restoreCalendarNotes(ids) });
  }

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <p className="text-sm text-slate-600">Arjen muu tapahtuma kalenteriin, esim. lääkäri tai kyläily. Se ei vaikuta liikuntamääriin.</p>
      {series && (
        <div className="space-y-2 rounded-2xl bg-[var(--surface-sunk)] p-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
            <IconRepeat size="1rem" /> Toistuva merkintä: {repeatText(note!)}
            {note!.repeatUntil ? `, viimeinen kerta enintään ${dayLabel(note!.repeatUntil)}` : ''}
          </p>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Muutos koskee">
            <ToggleChip on={scope === 'one'} onChange={() => setScope('one')}>
              Vain tätä kertaa
            </ToggleChip>
            <ToggleChip on={scope === 'following'} onChange={() => setScope('following')}>
              Tätä ja tulevia
            </ToggleChip>
          </div>
          {scope === 'following' && <p className="text-xs text-slate-500">Tämän ja tulevien kertojen tilalle tulevat uudet kerrat alla olevilla tiedoilla. Aiemmat kerrat säilyvät.</p>}
        </div>
      )}
      <Field label="Mikä">
        <input
          className={inputClass}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={NOTE_TITLE_MAX}
          placeholder="esim. Hammaslääkäri"
          autoComplete="off"
          autoFocus={!note}
        />
      </Field>
      <Field label={repeat ? 'Ensimmäinen kerta' : 'Päivä'}>
        <DateInput className={inputClass} value={date} onChange={setDate} aria-label="Merkinnän päivä" />
      </Field>
      {/* Alku ja loppu rinnakkain (27.11.2026); molemmat valinnaisia, loppu vain alun kanssa. */}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Alkaa">
          <TimeField label="Alkaa" value={start} onChange={setStart} />
        </Field>
        <Field label="Päättyy">
          <TimeField label="Päättyy" value={end} onChange={setEnd} />
        </Field>
      </div>
      {(profile.sleep || note?.departTime || depart) && <DepartField value={depart} onChange={setDepart} start={start} />}
      {showRepeat && (
        <div>
          <div className="mb-1.5 text-[13px] font-semibold text-slate-700">Toistuu</div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Toistuu">
            {(
              [
                [0, 'Ei toistu'],
                [1, 'Joka viikko'],
                [2, 'Joka toinen viikko'],
              ] as const
            ).map(([v, label]) => (
              <ToggleChip key={v} on={every === v} onChange={() => setEvery(v)}>
                {label}
              </ToggleChip>
            ))}
          </div>
          {every > 0 && (
            <div className="mt-3">
              <Field label="Viimeinen kerta enintään">
                <DateInput className={inputClass} value={until} onChange={setUntilPick} aria-label="Toiston viimeinen päivä" />
              </Field>
              <p className="mt-1.5 text-xs text-slate-500">
                {dates
                  ? `${dates.length} ${dates.length === 1 ? 'kerta' : 'kertaa'} (viimeinen ${dayLabel(dates[dates.length - 1])}). Yksittäisen kerran voi myöhemmin muuttaa tai poistaa.`
                  : 'Viimeinen kerta enintään vuoden päähän ensimmäisestä.'}
              </p>
            </div>
          )}
        </div>
      )}
      <Field label="Paikka (valinnainen)">
        <input className={inputClass} value={place} onChange={(e) => setPlace(e.target.value)} maxLength={NOTE_PLACE_MAX} placeholder="esim. Terveyskeskus" autoComplete="off" />
      </Field>
      <Field label="Muistiinpanot (valinnainen)">
        <textarea
          className={`${inputClass} min-h-16 py-2`}
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          maxLength={NOTE_MEMO_MAX}
          rows={2}
          placeholder="esim. Kela-kortti mukaan"
        />
      </Field>
      <div>
        <div className="mb-1.5 text-[13px] font-semibold text-slate-700">Kenelle</div>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kenelle">
          <ToggleChip on={!family} onChange={() => setFamily(false)}>
            {profile.name}
          </ToggleChip>
          <ToggleChip on={family} onChange={() => setFamily(true)}>
            Koko perhe
          </ToggleChip>
        </div>
        <p className="mt-1.5 text-xs text-slate-500">Koko perheen merkintä näkyy kaikilla profiileilla.</p>
      </div>
      {error && (
        <p className="text-sm font-medium text-red-700" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" className="flex-1" disabled={saving}>
          {note ? 'Tallenna' : 'Lisää merkintä'}
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Peruuta
        </Button>
      </div>
      {note && !confirmDelete && (
        <button
          type="button"
          onClick={() => (series ? setConfirmDelete(true) : void remove())}
          className="press min-h-11 w-full rounded-xl bg-[var(--surface-raised)] px-4 text-sm font-semibold text-red-700 shadow-xs ring-1 ring-red-200 hover:bg-red-50"
        >
          Poista merkintä
        </button>
      )}
      {note && confirmDelete && (
        <div className="space-y-2 rounded-2xl p-3 ring-1 ring-red-200">
          <div className="text-sm font-semibold text-slate-800">Mitkä kerrat poistetaan?</div>
          <div className="grid gap-2 sm:grid-cols-3">
            {(
              [
                ['Vain tämä kerta', () => void remove()],
                ['Tämä ja tulevat', () => void removeSeries('following')],
                ['Koko sarja', () => void removeSeries('all')],
              ] as const
            ).map(([label, run]) => (
              <button
                key={label}
                type="button"
                onClick={run}
                className="press min-h-11 rounded-xl bg-[var(--surface-raised)] px-3 text-sm font-semibold text-red-700 shadow-xs ring-1 ring-red-200 hover:bg-red-50"
              >
                {label}
              </button>
            ))}
          </div>
          <Button variant="ghost" className="w-full" onClick={() => setConfirmDelete(false)}>
            Peruuta
          </Button>
        </div>
      )}
    </form>
  );
}
