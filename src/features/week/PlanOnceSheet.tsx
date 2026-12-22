// Yksittäinen suunniteltu kerta tulevalle päivälle (SPEC 16): esim. tiedossa oleva tapahtuma, joka
// näkyy viikolla suunnitelmana ja kuitataan (✓) vasta kyseisenä päivänä kuten viikkorytmin kerrat.

import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays, isoWeekday } from '../../domain/dates';
import type { HHmm, ISODate, Profile, Weekday } from '../../domain/types';
import { repo } from '../../db/repositories';
import { Button, Field, inputClass } from '../../ui/components';
import { DateInput } from '../../ui/DateInput';
import { dayLabel } from '../../ui/format';
import { Sheet } from '../../ui/Sheet';
import { TimeField } from '../../ui/TimeField';
import { DepartField } from '../sleep/DepartField';
import { useToast } from '../../ui/Toast';
import { today as todayFn } from '../../ui/today';
import { useFootballEnabled, withoutClubFootball } from '../football/useFootballEnabled';
import { LabelField } from './LabelField';
import { typeOptionLabel, useHiddenTypes, visibleTypes } from './useLoggableTypes';
import { CompanionsPicker, companionDuration, type Companion } from './Companions';
import { isClubTraining } from '../../domain/football';
import { TrainingTeamField } from '../football/TrainingTeam';
import { IconCalendarClock } from '../../ui/icons';
import { Switch } from '../settings/DesktopSection';
import { RepeatFields, repeatError, repeatSummary } from './RepeatFields';

export function PlanOnceSheet({
  profile,
  date,
  onClose,
  onOtherNote,
}: {
  profile: Profile;
  date: ISODate | null;
  onClose: () => void;
  /** Muu kuin liikunta: avaa kalenterimerkinnän valitulle päivälle (27.11.2026). */
  onOtherNote?: (date: ISODate) => void;
}) {
  const toast = useToast();
  const today = todayFn();
  const hidden = useHiddenTypes(profile.id);
  const footballOn = useFootballEnabled(profile);
  const all = useLiveQuery(() => repo.listActivityTypes(), []);
  // Pelit ja turnaukset lisätään pelikalenteriin (vastustaja, otteluohjelma), joten ne eivät ole tässä.
  const types = withoutClubFootball(visibleTypes(all, hidden), footballOn)?.filter((t) => !t.usesPlayedMinutes);
  const [typeId, setTypeId] = useState('');
  const [day, setDay] = useState<ISODate>(addDays(today, 1));
  const [time, setTime] = useState('');
  const [depart, setDepart] = useState('');
  const [duration, setDuration] = useState('60');
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [companions, setCompanions] = useState<Companion[]>([]);
  const [teamId, setTeamId] = useState('');
  // Toistuu joka viikko (1.1.175): tallennus viikkorytmiin; ensimmäinen kerta valittuna päivänä.
  const [repeat, setRepeat] = useState(false);
  const [weekdays, setWeekdays] = useState<Weekday[]>([]);
  const [until, setUntil] = useState('');
  const clubTraining = isClubTraining(types?.find((t) => t.id === typeId));

  useEffect(() => {
    if (!date) return;
    setDay(date);
    setTime('');
    setDepart('');
    setDuration('60');
    setLabel('');
    setCompanions([]);
    setTeamId('');
    setRepeat(false);
    setWeekdays([]);
    setUntil('');
    setError(undefined);
  }, [date]);
  /** Päivän vaihto: yhden päivän toisto seuraa valittua päivää. */
  const pickDay = (d: ISODate) => {
    setDay(d);
    if (repeat && weekdays.length <= 1) setWeekdays([isoWeekday(d)]);
  };
  const firstId = types?.[0]?.id;
  useEffect(() => {
    if (date && !typeId && firstId) setTypeId(firstId);
  }, [date, typeId, firstId]);

  async function save() {
    const d = Number(duration);
    if (!typeId) return setError('Valitse laji');
    if (!Number.isInteger(d) || d < 1 || d > 1440) return setError('Tarkista kesto (min)');
    const mins = companions.map((c) => companionDuration(c, d));
    if (mins.some((m) => m === null)) return setError('Tarkista mukana olevien kesto (min)');
    if (repeat) {
      const err = repeatError(weekdays, day, until);
      if (err) return setError(err);
    }
    if (depart && time && depart > time) return setError('Lähtö kotoa on alkamisajan jälkeen');
    // Lähtö kotoa on yhteinen kaikille mukana oleville (1.1.218).
    const departTime = (profile.sleep && depart ? depart : undefined) as HHmm | undefined;
    setSaving(true);
    try {
      if (repeat) {
        const input = { activityTypeId: typeId, weekdays, startTime: (time || undefined) as HHmm | undefined, departTime, validFrom: day, validTo: until || undefined, label };
        const items = [await repo.createTemplateItem(profile.id, { ...input, durationMin: d, teamId: clubTraining ? teamId || undefined : undefined }, today)];
        for (const [i, c] of companions.entries()) items.push(await repo.createTemplateItem(c.profileId, { ...input, durationMin: mins[i]! }, today));
        toast(`Lisätty viikkorytmiin: ${repeatSummary(weekdays, day, time)}${items.length > 1 ? ` (${items.length} profiilille)` : ''}`, {
          label: 'Kumoa',
          run: () => Promise.all(items.map((it) => repo.deleteTemplateItem(it.id, todayFn()))).then(() => {}),
        });
        onClose();
        return;
      }
      const base = { activityTypeId: typeId, date: day, startTime: (time || undefined) as HHmm | undefined, departTime, label };
      const p = await repo.createPlannedOnce(profile.id, { ...base, durationMin: d, teamId: clubTraining ? teamId || undefined : undefined });
      // Mukana myös: jokaiselle oma suunnitelma (kesto profiileittain), kuitataan kukin erikseen.
      const extra = [];
      for (const [i, c] of companions.entries()) extra.push(await repo.createPlannedOnce(c.profileId, { ...base, durationMin: mins[i]! }));
      const ids = [p.id, ...extra.map((x) => x.id)];
      toast(`Lisätty suunnitelmiin: ${dayLabel(day)}${extra.length ? ` (${ids.length} profiilille)` : ''}`, { label: 'Kumoa', run: () => Promise.all(ids.map((id) => repo.deletePlanned(id))).then(() => {}) });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet open={!!date} onClose={onClose} title="Suunniteltu kerta">
      {date && (
        <form
          className="space-y-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <p className="text-sm text-slate-600">
            Tiedossa oleva tapahtuma tulevalle päivälle. Se näkyy viikolla suunnitelmana, ja kuittaat sen tehdyksi tai muutat kestoa vasta kyseisenä päivänä.
            {footballOn && ' Pelit ja turnaukset lisätään Jalkapallo → Kalenteri.'}
          </p>
          {onOtherNote && <OtherNoteLink onClick={() => onOtherNote(day)} />}
          <Field label="Laji">
            <select className={inputClass} value={typeId} onChange={(e) => setTypeId(e.target.value)}>
              {types?.map((t) => (
                <option key={t.id} value={t.id}>
                  {typeOptionLabel(t)}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_minmax(0,2fr)]">
            <Field label="Päivä">
              <DateInput className={inputClass} value={day} min={today} onChange={pickDay} aria-label="Päivä" />
            </Field>
            <div className="grid grid-cols-2 gap-3 sm:contents">
              <Field label="Kello (valinnainen)">
                <TimeField label="Kellonaika" value={time} onChange={setTime} />
              </Field>
              <Field label="Kesto (min)">
                <input className={inputClass} inputMode="numeric" value={duration} onChange={(e) => setDuration(e.target.value)} />
              </Field>
            </div>
          </div>
          {profile.sleep && <DepartField value={depart} onChange={setDepart} start={time} />}
          {clubTraining && <TrainingTeamField profileId={profile.id} value={teamId} onChange={setTeamId} />}
          {typeId && <LabelField profileId={profile.id} activityTypeId={typeId} value={label} onChange={setLabel} placeholder="esim. Uintikoulu, Leiri" />}
          <CompanionsPicker mainProfileId={profile.id} value={companions} onChange={setCompanions} defaults={{ effort: 0, muscle: false, bone: false }} mainDuration={duration} />
          <div className="-my-1 border-t border-[var(--line)]">
            <Switch
              on={repeat}
              onChange={(on) => {
                setRepeat(on);
                if (on && !weekdays.length) setWeekdays([isoWeekday(day)]);
              }}
              label="Toistuu joka viikko"
              text="Lisätään viikkorytmiin: kerta näkyy viikolla joka viikko valittuina päivinä."
            >
              <RepeatFields weekdays={weekdays} onWeekdays={setWeekdays} until={until} onUntil={setUntil} from={day} />
            </Switch>
          </div>
          {error && (
            <p className="text-sm font-medium text-red-700" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button type="submit" className="flex-1" disabled={saving}>
              {repeat ? 'Lisää viikkorytmiin' : 'Lisää suunnitelmiin'}
            </Button>
            <Button variant="secondary" onClick={onClose}>
              Peruuta
            </Button>
          </div>
        </form>
      )}
    </Sheet>
  );
}

/**
 * Arjen muu tapahtuma kalenteriin (27.11.2026): kortti lisäysikkunoiden alussa (aiemmin pieni linkki lopussa, jäi
 * huomaamatta). Sama ulkoasu kuin Käynnistä kello -kortilla.
 */
export function OtherNoteLink({ onClick, className = '' }: { onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={`press card-interactive card flex w-full items-center gap-3 rounded-[1.25rem] px-3.5 py-3 text-left ${className}`}>
      <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface-sunk)] text-slate-700" aria-hidden>
        <IconCalendarClock size="1.35rem" />
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-sm font-semibold text-slate-900">Muu merkintä</span>
        <span className="block text-xs text-slate-500">Ei liikuntaa, esim. hammaslääkäri tai kyläily</span>
      </span>
    </button>
  );
}
