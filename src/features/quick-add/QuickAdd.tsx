// Pikalisäys (SPEC 12): + → laji → kesto. Keston valinta tallentaa heti.
// Päivä, ponnistelu, lihas/luusto ja muistiinpano ovat valinnaisia ja
// valitaan samassa paneelissa ennen kestoa. Päivän voi valita jo ennen lajia (24.12.2026): tulevalle päivälle
// laji avaa suunnitelman lomakkeen tai pelin, turnauksen ja harjoituspelin lomakkeen.

import { clockText } from '../../domain/clock';
import { OtherNoteLink } from '../week/PlanOnceSheet';
import { TypeGlyph } from '../../ui/TypeGlyph';
import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { addDays } from '../../domain/dates';
import type { ActivityType, Category, Effort, IntensityMinutes, ISODate, Profile, Session } from '../../domain/types';
import { repo } from '../../db/repositories';
import { requestPersistentStorage } from '../../db/storage';
import { IconBall, IconCalendarClock, IconChevronLeft, IconClock } from '../../ui/icons';
import { formatClock, formatTimed, newStopwatch, timedMinutes, type Stopwatch } from '../../domain/stopwatch';
import { LabelField } from '../week/LabelField';
import { useHiddenTypes, visibleTypes } from '../week/useLoggableTypes';
import { useFootballEnabled, withoutClubFootball } from '../football/useFootballEnabled';
import { Button, inputClass } from '../../ui/components';
import { ToggleChip } from '../../ui/controls';
import { saveStrengthDefault, StrengthFields } from '../week/StrengthFields';
import { IntensityPicker, isPreset, type IntensityMode, type ManualDraft } from '../week/IntensityPicker';
import { PartsEditor, partCandidates, partsFromDrafts, type PartDraft } from '../week/PartsEditor';
import { CompanionsPicker, companionDuration, type Companion } from '../week/Companions';
import { partsShares, supportsParts } from '../../domain/intensity';
import { dayLabel } from '../../ui/format';
import { CATEGORY_LABEL } from '../../ui/labels';
import { Sheet } from '../../ui/Sheet';
import { useToast } from '../../ui/Toast';
import { markFresh } from '../../ui/fresh';
import { today as todayFn } from '../../ui/today';
import { dateSchema, durationSchema, manualSchema, optionalMinutes, showStrength, strengthDefaults } from '../week/sessionForm';
import { DateInput } from '../../ui/DateInput';
import { playSound } from '../../ui/sound';

const DURATIONS = [15, 30, 45, 60, 75, 90];
const CATEGORY_ORDER: Category[] = ['hobby', 'school_pe', 'school_recess', 'commute', 'self_directed', 'family', 'other'];

/** Jalkapallon lajit (treeni, omatoiminen, peli, turnaus) näytetään omana ryhmänään. */
const isFootball = (t: ActivityType) => t.sport === 'football' || !!t.footballKind;
/** "Jalkapallo – treeni" → "Treeni" jalkapalloryhmän sisällä. */
function shortFootballName(name: string): string {
  const rest = name.replace(/^jalkapallo\s*[–-]\s*/i, '');
  return rest === name ? name : rest.charAt(0).toUpperCase() + rest.slice(1);
}

function TypeButton({ t, onPick, label, football }: { t: ActivityType; onPick: (t: ActivityType) => void; label?: string; football?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => onPick(t)}
      aria-label={t.name}
      className={`press card-interactive group relative flex min-h-[5.5rem] flex-col items-center justify-center gap-1.5 rounded-[1.25rem] p-2 text-center ${
        football ? 'bg-[var(--surface-raised)] shadow-sm' : 'card'
      }`}
    >
      <span className="flex size-10 items-center justify-center rounded-2xl art-ink art-tile bg-[var(--surface-sage)] text-2xl transition-transform duration-300 group-hover:scale-110" aria-hidden>
        <TypeGlyph t={t} />
      </span>
      <span className="text-xs font-semibold leading-tight text-slate-800">{label ?? t.name}</span>
      {t.favorite && (
        <span className="absolute right-2 top-1.5 text-xs text-amber-500" title="Suosikki" aria-hidden>
          ★
        </span>
      )}
    </button>
  );
}

export function QuickAdd({
  open,
  onClose,
  profile,
  initialDate,
  onSaved,
  timer,
  onOtherNote,
  onPlan,
}: {
  open: boolean;
  onClose: () => void;
  profile: Profile;
  initialDate?: ISODate;
  /** Tallennuksen jälkeen (esim. jalkapallon lisätietopaneeli). */
  /** `others`: samalla tallennetut muiden lasten kerrat (Mukana myös). */
  onSaved?: (s: Session, others?: Session[]) => void;
  /** Pysäytetyn sekuntikellon kirjaus (25.11.2026): päivä, alkamisaika, kesto ja laji valmiina. */
  timer?: { stopwatch: Stopwatch; seconds: number };
  /** Muu kuin liikunta: avaa kalenterimerkinnän päivälle (27.11.2026). */
  onOtherNote?: (date: ISODate) => void;
  /** Kerta suunnitelmaan (24.12.2026): laji valittu ja päivä tulossa tai käyttäjä valitsi Lisää suunnitelmaan. */
  onPlan?: (date: ISODate, type: ActivityType) => void;
}) {
  const today = todayFn();
  const toast = useToast();
  const allTypes = useLiveQuery(() => repo.listActivityTypes(), []);
  const hidden = useHiddenTypes(profile.id);
  // Jalkapallo pois käytöstä: seurajalkapallon lajit piiloon, omatoiminen jalkapallo tavallisena lajina.
  const footballOn = useFootballEnabled(profile);
  const types = useMemo(() => withoutClubFootball(visibleTypes(allTypes, hidden), footballOn), [allTypes, hidden, footballOn]);
  const inFootballGroup = (t: ActivityType) => footballOn && isFootball(t);
  const recentIds = useLiveQuery(() => repo.recentActivityTypeIds(profile.id, 6), [profile.id]);
  const running = useLiveQuery(async () => (await repo.listStopwatches()).some((x) => x.profileId === profile.id), [profile.id]);

  const [type, setType] = useState<ActivityType | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [date, setDate] = useState<ISODate>(initialDate ?? today);
  const [effort, setEffort] = useState<Effort>(0);
  const [mode, setMode] = useState<IntensityMode>('profile');
  const [manual, setManual] = useState<ManualDraft>({ light: '', moderate: '', vigorous: '' });
  const [muscle, setMuscle] = useState(false);
  const [bone, setBone] = useState(false);
  const [saveDefault, setSaveDefault] = useState(false);
  const [note, setNote] = useState('');
  const [label, setLabel] = useState('');
  const [played, setPlayed] = useState('');
  /** Valittu kesto (pikavalinta tai "Muu"); tallennus vasta Tallenna-painikkeesta. */
  const [duration, setDuration] = useState('');
  const [custom, setCustom] = useState(false);
  const [parts, setParts] = useState<PartDraft[]>([]);
  const [companions, setCompanions] = useState<Companion[]>([]);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  // Paneelin avaus nollaa valinnat jo piirron aikana (24.11.2026: ei toista piirtoa avausanimaation alussa).
  const resetKey = open ? `${initialDate ?? ''}|${today}|${timer?.stopwatch.startedAt ?? ''}` : '';
  const [seenKey, setSeenKey] = useState('');
  const [autoPicked, setAutoPicked] = useState(false);
  if (resetKey !== seenKey) {
    setSeenKey(resetKey);
    if (open) resetForm();
  }
  // Kellon laji valitaan valmiiksi, kun lajit on luettu.
  if (open && timer?.stopwatch.activityTypeId && !autoPicked && !type && allTypes) {
    setAutoPicked(true);
    const t = allTypes.find((x) => x.id === timer.stopwatch.activityTypeId && !x.deletedAt);
    if (t) pick(t);
  }
  const timedMin = timer ? timedMinutes(timer.seconds) : undefined;
  function resetForm() {
    setType(null);
    setShowAll(false);
    setAutoPicked(false);
    setDate(timer ? timer.stopwatch.date : initialDate && (onPlan || initialDate <= today) ? initialDate : today);
    setEffort(0);
    setNote('');
    setLabel('');
    setMode('profile');
    setManual({ light: '', moderate: '', vigorous: '' });
    setPlayed('');
    setDuration(timer ? String(timedMinutes(timer.seconds)) : '');
    setCustom(!!timer);
    setParts([]);
    setCompanions([]);
    setError(undefined);
  }

  /** Käynnistää sekuntikellon tälle profiilille (laji valinnainen) ja sulkee paneelin. */
  async function startTimer(t?: ActivityType, planId?: string) {
    if (saving) return;
    setSaving(true);
    try {
      await repo.saveStopwatch(newStopwatch(profile.id, t?.id, new Date(), planId));
      onClose();
      toast(
        `Kello käynnistyi${t ? `: ${t.name}` : ''}. ${planId ? 'Lopeta kuittaa suunnitellun kerran kellotetulla ajalla.' : 'Lopeta kello, kun liikunta päättyy.'}`,
        undefined,
        'success',
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }
  const canStartTimer = !timer && running === false && date === today;

  const recent = useMemo(() => {
    if (!types) return [];
    const byId = new Map(types.map((t) => [t.id, t]));
    // Suosikit ensin (24.11.2026; kaikki suosikit näkyvät), sitten viimeksi käytetyt.
    const favs = types.filter((t) => t.favorite && !inFootballGroup(t));
    const list = [...favs, ...(recentIds ?? []).map((id) => byId.get(id)).filter((t): t is ActivityType => !!t && !t.favorite && !inFootballGroup(t))];
    const max = Math.max(6, Math.ceil(favs.length / 3) * 3);
    // Täydennetään oletusjärjestyksellä, kunnes painikkeet ovat täynnä (jalkapallo on omana ryhmänään).
    for (const t of types.filter((x) => !inFootballGroup(x))) {
      if (list.length >= max) break;
      if (!list.includes(t)) list.push(t);
    }
    return list.slice(0, max);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [types, recentIds, footballOn]);
  // Järjestys: treeni, omatoiminen, peli, turnaus.
  const football = useMemo(() => {
    const rank = (t: ActivityType) => (t.footballKind === 'training' ? (t.category === 'hobby' ? 0 : 1) : t.footballKind === 'game' ? 2 : t.footballKind === 'friendly' ? 2.5 : t.footballKind === 'tournament' ? 3 : 4);
    return (types ?? []).filter(inFootballGroup).sort((a, b) => rank(a) - rank(b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [types, footballOn]);

  const sameDay = useLiveQuery(
    async () => (type ? (await repo.sessionsInRange(profile.id, date, date)).filter((s) => s.activityTypeId === type.id).length : 0),
    [type?.id, profile.id, date],
  );

  // Avoin suunnitelma samalle päivälle ja lajille → varoitus ja "Kuittaa suunniteltu" (SPEC 10).
  const openPlan = useLiveQuery(
    async () =>
      type
        ? (await repo.plansInRange(profile.id, date, date)).find((p) => p.activityTypeId === type.id && p.status === 'open')
        : undefined,
    [type?.id, profile.id, date],
  );

  async function confirmPlan() {
    if (!openPlan || saving) return;
    setSaving(true);
    try {
      const r = await repo.confirmPlanned(openPlan.id, today);
      if (r.created) playSound('confirm');
      onClose();
      toast(`Kuitattu suunniteltu: ${type!.name} ${r.session.durationMin} min`, {
        label: 'Kumoa',
        run: () => repo.undoConfirm([r.session.id]),
      }, 'success');
      if (r.created) onSaved?.(r.session);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  function pick(t: ActivityType) {
    if (onPlan && !timer && date > today) return onPlan(date, t);
    setType(t);
    const d = strengthDefaults(t);
    setMuscle(d.muscle);
    setBone(d.bone);
    setSaveDefault(false);
    setPlayed('');
    setLabel('');
    setParts([]);
  }

  async function save() {
    if (!type || saving) return;
    const dur = durationSchema.safeParse(duration);
    const day = dateSchema(today).safeParse(date);
    const pl = optionalMinutes.safeParse(played);
    if (!dur.success) return setError(dur.error.issues[0].message);
    if (!day.success) return setError(day.error.issues[0].message);
    if (!pl.success) return setError('Tarkista pelatut minuutit');
    if (pl.data !== undefined && pl.data > dur.data) return setError('Pelatut minuutit eivät voi ylittää kestoa');
    let manualMinutes: IntensityMinutes | undefined;
    if (mode === 'manual') {
      const m = manualSchema.safeParse(manual);
      if (!m.success) return setError('Anna oman jaon minuutit kokonaislukuina');
      if (m.data.light + m.data.moderate + m.data.vigorous > dur.data) return setError('Oman jaon minuutit ylittävät keston');
      manualMinutes = m.data;
    }
    const partList = supportsParts(type) ? partsFromDrafts(parts) : [];
    if (partList === null) return setError('Tarkista tekemisten minuutit');
    const partsMin = partList.reduce((a, p) => a + p.durationMin, 0);
    if (partsMin > dur.data) return setError('Tekemisten minuutit ylittävät keston');
    // Mukana myös: jokaiselle oma kerta (kesto, ponnistelu ja vahvistavat profiileittain).
    const allProfiles = companions.length ? await repo.listProfiles() : [];
    const nameOf = (id: string) => allProfiles.find((p) => p.id === id)?.name ?? 'profiili';
    const others: { c: Companion; min: number }[] = [];
    for (const c of companions) {
      const min = companionDuration(c, dur.data);
      if (min === null) return setError(`${nameOf(c.profileId)}: tarkista kesto`);
      if (partsMin > min) return setError(`${nameOf(c.profileId)}: tekemisten minuutit ylittävät keston`);
      others.push({ c, min });
    }
    // Kellotettu tarkka aika tallentuu, jos kesto on yhä sen pyöristys.
    const timedSec = timer && dur.data === timedMin ? timer.seconds : undefined;
    const startTime = timer && day.data === timer.stopwatch.date ? timer.stopwatch.startTime : undefined;
    setSaving(true);
    try {
      const s = await repo.createSession({
        profileId: profile.id,
        activityTypeId: type.id,
        date: day.data,
        startTime,
        durationMin: dur.data,
        timedSec,
        playedMin: type.usesPlayedMinutes ? pl.data : undefined,
        effort: mode === 'profile' ? effort : 0,
        intensityPreset: isPreset(mode) ? mode : undefined,
        manual: manualMinutes,
        muscle: showStrength(type.muscleDefault) && muscle,
        bone: showStrength(type.boneDefault) && bone,
        note,
        label,
        parts: partList.length ? partList : undefined,
      });
      if (saveDefault) await saveStrengthDefault(type, muscle, bone);
      markFresh(s.id);
      const extra: Session[] = [];
      for (const { c, min } of others) {
        extra.push(
          await repo.createSession({
            profileId: c.profileId,
            activityTypeId: type.id,
            date: day.data,
            startTime,
            durationMin: min,
            timedSec: min === dur.data ? timedSec : undefined,
            // Oma jako ei siirry toiselle (minuutit ovat tämän profiilin); muuten sama teho ja oma ponnistelu.
            effort: mode === 'profile' || mode === 'manual' ? c.effort : 0,
            intensityPreset: isPreset(mode) ? mode : undefined,
            muscle: showStrength(type.muscleDefault) && c.muscle,
            bone: showStrength(type.boneDefault) && c.bone,
            note,
            label,
            parts: partList.length ? partList : undefined,
          }),
        );
      }
      void requestPersistentStorage();
      if (timer) await repo.removeStopwatch(timer.stopwatch.profileId);
      onClose();
      const all = [s, ...extra];
      const who = extra.length ? ` – ${[profile.name, ...others.map((o) => nameOf(o.c.profileId))].join(', ')}` : '';
      const timed = timedSec !== undefined ? ` (kellotettu ${formatTimed(timedSec)})` : '';
      // Kumoa palauttaa myös kellon (tauolle), jotta aika ei katoa.
      const undo = async () => {
        await Promise.all(all.map((x) => repo.deleteSession(x.id)));
        if (timer) await repo.saveStopwatch(timer.stopwatch);
      };
      toast(`Tallennettu: ${type.name}${label.trim() ? ` (${label.trim()})` : ''} ${dur.data} min${timed}${who}`, { label: 'Kumoa', run: undo }, 'success');
      onSaved?.(s, extra);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  const planning = !!onPlan && !timer && date > today;
  /** Tuleva päivä lajin ollessa valittuna siirtyy suoraan suunnitelman lomakkeeseen. */
  const changeDate = (d: ISODate) => {
    if (type && onPlan && !timer && d > today) return onPlan(d, type);
    setDate(d);
  };
  const dayPicker = (
    <div>
      <div className="mb-1 text-sm font-medium text-slate-700">Päivä</div>
      <div className="flex flex-wrap items-center gap-2">
        {([[-1, 'Eilen'], [0, 'Tänään'], ...(onPlan && !timer ? [[1, 'Huomenna']] : [])] as [number, string][]).map(([n, label]) => (
          <ToggleChip key={n} on={date === addDays(today, n)} onChange={() => changeDate(addDays(today, n))}>
            {label}
          </ToggleChip>
        ))}
        <DateInput
          className={`field-shell min-h-10 rounded-full border-0 px-3 text-sm font-semibold text-slate-800 ${date < addDays(today, -1) || date > addDays(today, onPlan && !timer ? 1 : 0) ? 'outline-2 outline-green-700' : ''}`}
          value={date}
          max={onPlan && !timer ? undefined : today}
          onChange={(d) => d && changeDate(d)}
          aria-label="Päivä"
        />
      </div>
    </div>
  );
  return (
    <Sheet open={open} onClose={onClose} title={type ? type.name : planning ? 'Suunnittele kerta' : 'Uusi kerta'}>
      {!type ? (
        <div className="space-y-3">
          {timer && (
            <p className="flex items-center gap-2 rounded-2xl bg-[var(--surface-sage)] p-3.5 text-sm text-slate-800">
              <IconClock size="1.1rem" className="shrink-0 text-green-800" />
              Kellotettu {formatClock(timer.seconds)}. Valitse laji, niin kerta tallennetaan.
            </p>
          )}
          {!timer && dayPicker}
          {planning && (
            <p className="text-sm text-slate-600" role="status">
              Tuleva päivä: kerta lisätään suunnitelmaan ja kuitataan silloin.
            </p>
          )}
          {/* Käynnistä kello ja Muu merkintä alussa vierekkäin (27.11.2026; merkintä aiemmin pienenä linkkinä lopussa). */}
          {(canStartTimer || (onOtherNote && !timer)) && (
          <div className="grid gap-2 sm:grid-cols-2">
          {canStartTimer && (
            <button
              type="button"
              onClick={() => void startTimer()}
              disabled={saving}
              className="press card-interactive card flex w-full items-center gap-3 rounded-[1.25rem] px-3.5 py-3 text-left"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--surface-sage)] text-green-800" aria-hidden>
                <IconClock size="1.35rem" />
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block text-sm font-semibold text-slate-900">Käynnistä kello</span>
                <span className="block text-xs text-slate-500">Kellota todellinen aika, laji valitaan lopuksi</span>
              </span>
            </button>
          )}
          {onOtherNote && !timer && <OtherNoteLink onClick={() => onOtherNote(date)} className={canStartTimer ? '' : 'sm:col-span-2'} />}
          </div>
          )}
          {football.length > 0 && (
            <section className="card-sage p-2.5" aria-label="Jalkapallo">
              <h3 className="mb-2 flex items-center gap-1.5 px-1 text-2xs font-bold uppercase tracking-[0.12em] text-green-800">
                <IconBall size="0.95rem" /> Jalkapallo
              </h3>
              <div className={`grid gap-2 ${football.length >= 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
                {football.map((t) => (
                  <TypeButton key={t.id} t={t} onPick={pick} label={shortFootballName(t.name)} football />
                ))}
              </div>
            </section>
          )}
          <h3 className="px-1 pt-1 text-2xs font-bold uppercase tracking-[0.12em] text-slate-500">Muut lajit</h3>
          <div className="grid grid-cols-3 gap-2">
            {recent.map((t) => (
              <TypeButton key={t.id} t={t} onPick={pick} />
            ))}
          </div>
          <Button variant="secondary" className="w-full" onClick={() => setShowAll(!showAll)} aria-expanded={showAll}>
            {showAll ? 'Piilota muut lajit' : 'Kaikki muut lajit'}
          </Button>
          {showAll &&
            CATEGORY_ORDER.map((c) => {
              const inCat = (types ?? []).filter((t) => t.category === c && !inFootballGroup(t));
              if (!inCat.length) return null;
              return (
                <div key={c}>
                  <h3 className="mb-1.5 px-1 text-2xs font-bold uppercase tracking-[0.12em] text-slate-500">{CATEGORY_LABEL[c]}</h3>
                  <div className="grid grid-cols-3 gap-2">
                    {inCat.map((t) => (
                      <TypeButton key={t.id} t={t} onPick={pick} />
                    ))}
                  </div>
                </div>
              );
            })}
        </div>
      ) : (
        <div className="space-y-4">
          {timer && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-[var(--surface-sage)] p-3.5 text-sm text-slate-800">
              <IconClock size="1.15rem" className="mt-px shrink-0 text-green-800" />
              <p>
                Kellotettu <strong>{formatTimed(timer.seconds)}</strong>, alkaen klo {clockText(timer.stopwatch.startTime)}. Kestoksi kirjataan {timedMin} min; tarkka aika
                näkyy kerran tiedoissa.
                {timer.stopwatch.plannedSessionId && ' Suunniteltu kerta oli jo kuitattu tai poistettu, joten tämä tallennetaan erillisenä kertana.'}
              </p>
            </div>
          )}
          {openPlan && !timer && (
            <div className="space-y-2 rounded-2xl bg-amber-100 p-3.5">
              <p className="text-sm text-amber-900">
                Päivälle {dayLabel(date)} on suunniteltu {type.name.toLowerCase()}
                {openPlan.startTime && ` klo ${clockText(openPlan.startTime)}`} ({openPlan.durationMin} min).
              </p>
              <Button className="w-full" disabled={saving} onClick={confirmPlan}>
                Kuittaa suunniteltu
              </Button>
            </div>
          )}
          {sameDay ? (
            <p className="rounded-2xl bg-amber-100 p-3.5 text-sm text-amber-900">
              Päivälle {dayLabel(date)} on jo kirjattu {type.name.toLowerCase()} ({sameDay} kpl). Voit silti lisätä uuden kerran.
            </p>
          ) : null}

          {dayPicker}

          <div>
            <div className="mb-1 text-sm font-medium text-slate-700">{type.usesPlayedMinutes ? 'Kesto (koko tapahtuma)' : 'Kesto'}</div>
            <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Kesto">
              {DURATIONS.map((m) => {
                const on = !custom && duration === String(m);
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      setCustom(false);
                      setDuration(String(m));
                      setError(undefined);
                    }}
                    className={`press stat min-h-14 rounded-2xl text-xl font-semibold ${on ? 'bg-green-700 text-white shadow-[0_8px_18px_-8px_rgb(var(--accent-rgb)/0.7)]' : 'bg-[var(--surface-sunk)] text-slate-900 shadow-[inset_0_0_0_1px_var(--line)] hover:bg-slate-100'}`}
                  >
                    {m}
                  </button>
                );
              })}
              <button
                type="button"
                role="radio"
                aria-checked={custom}
                onClick={() => {
                  setCustom(true);
                  setDuration('');
                }}
                className={`press col-span-2 min-h-14 rounded-2xl text-sm font-semibold ${custom ? 'bg-green-700 text-white' : 'bg-[var(--surface-sunk)] text-slate-900 shadow-[inset_0_0_0_1px_var(--line)] hover:bg-slate-100'}`}
              >
                Muu
              </button>
            </div>
            {custom && (
              <input
                className={`${inputClass} mt-2`}
                inputMode="numeric"
                autoFocus={!timer}
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void save()}
                placeholder="minuutit"
                aria-label="Kesto minuutteina"
              />
            )}
          </div>

          {canStartTimer && (
            <button
              type="button"
              onClick={() => void startTimer(type, openPlan?.id)}
              disabled={saving}
              className="press flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--surface-sunk)] px-3 py-2.5 text-sm font-semibold text-slate-800 shadow-[inset_0_0_0_1px_var(--line)] hover:bg-slate-100"
            >
              <IconClock size="1.1rem" className="text-green-800" />
              {openPlan ? 'Tai käynnistä kello suunnitellulle kerralle' : 'Tai käynnistä kello ja kirjaa todellinen aika'}
            </button>
          )}
          {onPlan && !timer && date === today && !openPlan && (
            <button type="button" onClick={() => onPlan(date, type)} className="press -mt-2 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-2xl px-3 text-sm font-semibold text-green-800 hover:bg-slate-100">
              <IconCalendarClock size="1.05rem" /> Vasta tulossa tänään? Lisää suunnitelmaan
            </button>
          )}

          {type.usesPlayedMinutes && (
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Pelatut minuutit (valinnainen)</span>
              <input
                className={inputClass}
                inputMode="numeric"
                value={played}
                onChange={(e) => setPlayed(e.target.value)}
                placeholder="esim. 40"
              />
              <span className="mt-1 block text-xs text-slate-500">Ilman pelattuja minuutteja arvio: lämmittely ~15 min treenin teholla ja peliaika-arvio (joukkueen asetus, oletus 70 %) pelin teholla; vaihtopenkki ei kerrytä liikuntaa.</span>
            </label>
          )}

          <LabelField profileId={profile.id} activityTypeId={type.id} value={label} onChange={setLabel} />

          {supportsParts(type) && (
            <PartsEditor types={partCandidates(types)} drafts={parts} onChange={setParts} durationMin={Number(duration) > 0 ? Number(duration) : undefined} />
          )}

          <CompanionsPicker
            mainProfileId={profile.id}
            value={companions}
            onChange={setCompanions}
            defaults={{ effort, muscle, bone }}
            mainDuration={duration}
            intensity
            strength={{ muscle: showStrength(type.muscleDefault), bone: showStrength(type.boneDefault) }}
          />

          <div className="space-y-3 border-t border-slate-100 pt-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Valinnaiset</div>
            <IntensityPicker
              type={type}
              shares={(supportsParts(type) && partsShares(partsFromDrafts(parts) ?? [], new Map((allTypes ?? []).map((t) => [t.id, t])), Number(duration) || 0)) || type.shares}
              mode={mode}
              onMode={setMode}
              effort={effort}
              onEffort={setEffort}
              manual={manual}
              onManual={setManual}
            />
            <StrengthFields type={type} muscle={muscle} bone={bone} onMuscle={setMuscle} onBone={setBone} saveDefault={saveDefault} onSaveDefault={setSaveDefault} />
            <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Muistiinpano" maxLength={200} aria-label="Muistiinpano" />
          </div>

          {/* Aina näkyvä tallennus: kertoo päivän ja keston ennen tallennusta. */}
          <div className="sticky bottom-0 -mx-5 space-y-2 bg-[linear-gradient(to_top,var(--surface)_75%,transparent)] px-5 pb-1 pt-5 lg:-mx-7 lg:px-7">
            {error && <p className="text-sm text-red-700">{error}</p>}
            <div className="flex gap-2">
              <Button variant="ghost" className="shrink-0 gap-1 px-3" onClick={() => setType(null)}>
                <IconChevronLeft size="1.05rem" className="-ml-1" />
                Laji
              </Button>
              <Button className="min-h-12 flex-1 text-base" disabled={saving || !duration} onClick={() => void save()}>
                {duration ? `Tallenna · ${dayLabel(date)} · ${duration} min` : 'Valitse kesto'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Sheet>
  );
}
