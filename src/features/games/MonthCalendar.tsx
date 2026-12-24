// Jalkapallokalenterin kuukausinäkymä (18.11.2026): ma–su-ruudukko ISO-viikkonumeroin. PC:llä tapahtumat
// tekstinä ruuduissa, puhelimella merkkeinä; valitun päivän tapahtumat ja lisäyspainikkeet ruudukon alla.
// Kuukautta vaihdetaan nuolilla, "Tämä kuukausi" -painikkeella tai puhelimella pyyhkäisemällä.

import { Art, EmojiArt } from '../../ui/Art';
import { useRef, useState, type ReactNode, type TouchEvent } from 'react';
import { useDayRollover } from '../../ui/today';
import { departText, fromMinutes, toMinutes } from '../../domain/clock';
import { addDays } from '../../domain/dates';
import { HOME_AWAY_LABEL, OUTCOME_LABEL } from '../../domain/football';
import { addMonths, clashes, clockText, eventTitle, firstOfMonth, gridRange, isSubdued, lastOfMonth, teamNameFor, windowText, KIND_ICON, KIND_LABEL, monthGrid, monthKeyOf, type CalEvent, type MonthKey } from '../../domain/monthCalendar';
import { noteTimeText } from '../../domain/calendarNotes';
import { CalendarNoteSheet, type NoteDraft } from '../week/CalendarNoteSheet';
import type { ISODate, Profile, Session } from '../../domain/types';
import type { FixtureEntry } from '../../db/repositories';
import { Button, Card } from '../../ui/components';
import { ToggleChip } from '../../ui/controls';
import type { DayName } from '../../domain/holidays';
import { dayLabel, formatDate } from '../../ui/format';
import { CellDayName, HolidayLegend, useDayNames } from '../../ui/holidays';
import { IconCalendarClock, IconChevronLeft, IconChevronRight, IconOverlap, IconPlus, IconWarning } from '../../ui/icons';
import { useStoredFlag } from '../../ui/storedPref';
import type { FixtureKind } from './FixtureSheet';
import { useCalendarEvents } from './useCalendarEvents';
import { useFootballProfiles } from '../football/useFootballEnabled';
import { FAMILY_CALENDAR_MAX } from '../../domain/familyLimit';
import { useFamilyShown } from '../../ui/FamilyPicker';

const WEEKDAYS = ['Ma', 'Ti', 'Ke', 'To', 'Pe', 'La', 'Su'];

export const monthTitle = (m: MonthKey) => {
  const s = formatDate(`${m}-01`, 'LLLL yyyy');
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/** Tapahtuman väri tilan mukaan (tuleva, tulos puuttuu, tulos, ei pelattu, treeni). */
export function chipClass(e: CalEvent): string {
  if (isSubdued(e)) return 'text-slate-500 ring-slate-200';
  if (e.state === 'skipped') return 'text-slate-500 line-through ring-slate-200';
  if (e.state === 'pending') return 'bg-amber-50 text-amber-900 ring-amber-200';
  if (e.state === 'played') {
    if (e.outcome === 'W') return 'bg-green-100 text-green-900 ring-green-200';
    if (e.outcome === 'L') return 'bg-red-50 text-red-900 ring-red-200';
    return 'bg-slate-100 text-slate-800 ring-slate-200';
  }
  return 'bg-green-50 text-green-900 ring-green-200';
}

const hhmm = clockText;

/** Ruudun lyhyt teksti: "10.00 PK-35", "2–1 V Ilves", "Treeni 17.30". */
function chipText(e: CalEvent): string {
  if (e.state === 'played') return [e.result, eventTitle(e, 'short')].filter(Boolean).join(' ');
  return [hhmm(e.time), eventTitle(e, 'short')].filter(Boolean).join(' ');
}

/** Valitun päivän rivin lisätiedot. */
function detailLine(e: CalEvent, team?: string): string {
  if (e.kind === 'note') {
    const end = e.time && e.durationMin !== undefined ? endClock(e.time, e.durationMin) : undefined;
    return [KIND_LABEL.note, noteTimeText({ startTime: e.time, endTime: end }), departText(e.departTime), e.location, e.family && 'Koko perhe'].filter(Boolean).join(' · ');
  }
  const parts: (string | undefined | false)[] = [
    e.kind !== 'training' && KIND_LABEL[e.kind],
    team,
    e.time && `klo ${hhmm(e.time)}`,
    departText(e.departTime),
    e.arrival && e.state !== 'played' && `paikalla ${hhmm(e.arrival)}`,
    e.durationMin !== undefined && e.kind === 'training' && `${e.durationMin} min`,
    e.series,
    e.homeAway && HOME_AWAY_LABEL[e.homeAway],
    e.location,
  ];
  return parts.filter(Boolean).join(' · ');
}

/** Päättymisaika alusta ja kestosta ("14:30" + 45 → "15:15"). */
const endClock = (start: string, min: number): string => fromMinutes(toMinutes(start) + min);

const STATE_NOTE: Partial<Record<CalEvent['state'], string>> = { pending: 'Tulos puuttuu', skipped: 'Ei pelattu' };

export function MonthCalendar({
  profile,
  today,
  month,
  onMonth: setMonth,
  onEdit,
  onAdd,
  onOpenSession,
  side,
}: {
  profile: Profile;
  today: ISODate;
  month: MonthKey;
  onMonth: (m: MonthKey) => void;
  onEdit: (e: FixtureEntry) => void;
  onAdd: (kind: FixtureKind, date: ISODate) => void;
  onOpenSession: (s: Session) => void;
  /** Leveänä valitun päivän alle sivusarakkeeseen näytettävä sisältö (27.11.2026: Odottaa tulosta). */
  side?: ReactNode;
}) {
  const [selected, setSelected] = useState<ISODate | undefined>(() => (month === monthKeyOf(today) ? today : undefined));
  useDayRollover(today, (prev) => setSelected(selected === prev ? today : selected));
  const [trainings, setTrainings] = useStoredFlag('calendarTrainings', false);
  // Kalenterimerkinnät (27.11.2026): oletuksena mukana; muokkaus samasta paneelista kuin Viikko-näkymässä.
  const [notesOn, setNotesOn] = useStoredFlag('calendarNotes', true);
  const [noteDraft, setNoteDraft] = useState<NoteDraft | null>(null);
  // Perhekalenteri (19.11.2026): kaikkien jalkapalloprofiilien tapahtumat, jokaisella oma värinsä.
  const familyProfiles = useFootballProfiles();
  const canFamily = (familyProfiles?.length ?? 0) > 1;
  const [familyPref, setFamily] = useStoredFlag('calendarFamily', false);
  const family = familyPref && canFamily;
  // Enintään 6 profiilia (27.11.2026): useammalla "Näytä"-valinta (sama valinta kuin Viikko-näkymän kalenterissa).
  const { shown: familyShown, picker: familyPicker } = useFamilyShown('calendarFamilyShown', familyProfiles, profile.id, FAMILY_CALENDAR_MAX);
  const members = family ? familyShown : [profile];
  const memberById = new Map(members.map((p) => [p.id, p]));
  const range = gridRange(month);
  const data = useCalendarEvents(
    members.map((p) => p.id),
    range.from,
    range.to,
    today,
    trainings,
    notesOn,
  );
  const own = (e: CalEvent) => !e.profileId || e.profileId === profile.id;
  // Treenin joukkue tai ryhmä (19.11.2026), myös yhdellä joukkueella (kuten Viikko-näkymässä).
  const trainingTeam = (e: CalEvent) => {
    const t = e.kind === 'training' && e.teamId ? data?.teams.get(e.teamId) : undefined;
    return t ? (t.kind === 'group' ? t.name : teamNameFor(t.name, 'compact')) : undefined;
  };
  const colorOf = (e: CalEvent) => (family && e.profileId ? memberById.get(e.profileId)?.color : undefined);
  // Päällekkäisyydet vain tästä päivästä eteenpäin (menneet eivät enää vaadi järjestelyjä).
  const clashOn = (d: ISODate) => (family && d >= today ? clashes(data?.events.get(d) ?? []) : []);
  // Näytetään haetun välin kuukausi: uutta kuukautta ei piirretä tyhjänä ennen kuin sen tiedot ovat valmiit.
  const shown = data && data.from !== range.from ? monthKeyOf(addDays(data.from, 14)) : month;
  const weeks = monthGrid(shown);
  const current = month === monthKeyOf(today);
  // Pyhäpäivien ja lomajaksojen nimet (24.12.2026).
  const grid = gridRange(shown);
  const names = useDayNames(profile.id, grid.from, grid.to);

  const go = (n: number) => {
    const next = addMonths(month, n);
    setMonth(next);
    setSelected(next === monthKeyOf(today) ? today : undefined);
  };

  // Pyyhkäisy puhelimella: vaakasuuntainen liike vaihtaa kuukautta.
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (ev: TouchEvent) => {
    const t = ev.touches[0];
    touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (ev: TouchEvent) => {
    const s = touch.current;
    touch.current = null;
    const t = ev.changedTouches[0];
    if (!s || !t) return;
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
  };

  const open = (e: CalEvent) => {
    if (e.kind === 'note') {
      const n = data?.notes.get(e.key);
      if (n) setNoteDraft({ note: n });
    } else if (e.sessionId) {
      const s = data?.sessions.get(e.sessionId);
      if (s) onOpenSession(s);
    } else if (e.planId && e.state !== 'skipped') {
      const entry = data?.fixtures.get(e.planId);
      if (entry) onEdit(entry);
    }
  };
  // Toisen lapsen tapahtumaa muokataan hänen profiilissaan.
  const clickable = (e: CalEvent) => own(e) && (e.kind === 'note' || !!e.sessionId || (!!e.planId && e.state !== 'skipped'));

  const dayEvents = selected ? (data?.events.get(selected) ?? []) : [];
  const dayClashes = selected ? clashOn(selected) : [];

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-1 basis-full items-center gap-1 rounded-2xl bg-[var(--surface-sunk)] p-1 sm:basis-auto sm:flex-none">
          <button type="button" onClick={() => go(-1)} className="press flex size-10 items-center justify-center rounded-xl text-slate-600 hover:bg-[var(--surface-raised)] hover:text-slate-900" aria-label="Edellinen kuukausi">
            <IconChevronLeft />
          </button>
          <div className="min-w-0 flex-1 px-2 text-center font-display text-base font-semibold text-slate-900 sm:w-44 sm:flex-none" aria-live="polite">
            {monthTitle(month)}
          </div>
          <button type="button" onClick={() => go(1)} className="press flex size-10 items-center justify-center rounded-xl text-slate-600 hover:bg-[var(--surface-raised)] hover:text-slate-900" aria-label="Seuraava kuukausi">
            <IconChevronRight />
          </button>
        </div>
        {!current && (
          <Button variant="secondary" className="shrink-0 whitespace-nowrap" onClick={() => go(monthDiff(month, monthKeyOf(today)))}>
            Tämä kuukausi
          </Button>
        )}
        <div className="ml-auto flex shrink-0 flex-wrap items-center gap-1.5">
          <ToggleChip on={trainings} onChange={setTrainings}>
            Treenit
          </ToggleChip>
          <ToggleChip on={notesOn} onChange={setNotesOn}>
            Merkinnät
          </ToggleChip>
          {canFamily && (
            <ToggleChip on={familyPref} onChange={setFamily}>
              Koko perhe
            </ToggleChip>
          )}
        </div>
      </div>

      {family && familyPicker && <div className="mt-3">{familyPicker}</div>}
      {/* Leveä näkymä (27.11.2026): kalenteri ja valitun päivän tapahtumat rinnakkain. Leveys luetaan Jalkapallo-näkymän
          säiliöstä (GamesTab: @container/fcal), jotta sivusarakkeen Odottaa tulosta ja näkymän oma kortti vaihtuvat
          samassa kohdassa. 67rem kortin ulkoleveydestä ≈ 64rem sisältöä. */}
      <div className="@container">
      <div className="@min-[67rem]/fcal:grid @min-[67rem]/fcal:grid-cols-[minmax(0,1fr)_19rem] @min-[67rem]/fcal:items-start @min-[67rem]/fcal:gap-6">
      <div className="mt-3 select-none" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="grid grid-cols-[1.5rem_repeat(7,minmax(0,1fr))] gap-px text-center text-2xs font-semibold uppercase tracking-wide text-slate-500 sm:grid-cols-[2rem_repeat(7,minmax(0,1fr))]" aria-hidden>
          <div className="py-1">Vk</div>
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>
        <div className={`overflow-hidden rounded-2xl bg-slate-200 ring-1 ring-slate-200 transition-opacity ${data ? '' : 'opacity-60'}`} role="grid" aria-label={`${monthTitle(shown)} – pelikalenteri`}>
          {weeks.map((w) => (
            <div key={w.days[0]} role="row" className="grid grid-cols-[1.5rem_repeat(7,minmax(0,1fr))] gap-px sm:grid-cols-[2rem_repeat(7,minmax(0,1fr))] [&:not(:first-child)]:mt-px">
              <div role="rowheader" className="flex items-start justify-center bg-[var(--surface-sunk)] pt-1.5 text-2xs font-semibold text-slate-500" aria-label={`Viikko ${w.week}`}>
                {w.week}
              </div>
              {w.days.map((d) => (
                <DayCell
                  key={d}
                  date={d}
                  inMonth={monthKeyOf(d) === shown}
                  today={d === today}
                  selected={d === selected}
                  name={names.get(d)}
                  events={data?.events.get(d) ?? []}
                  onSelect={() => setSelected(d)}
                  onOpen={open}
                  clickable={clickable}
                  colorOf={colorOf}
                  clash={clashOn(d).length > 0}
                />
              ))}
            </div>
          ))}
        </div>
        <HolidayLegend profileId={profile.id} from={firstOfMonth(shown)} to={lastOfMonth(shown)} />
        {family && (
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-slate-700" aria-label="Perheen värit">
            {members.map((p) => (
              <span key={p.id} className="inline-flex items-center gap-1.5">
                <span className="size-3 rounded-full" style={{ background: p.color }} aria-hidden />
                {p.name}
              </span>
            ))}
          </div>
        )}
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-2xs text-slate-500">
          <span><Art name="ball" /> ottelu</span>
          <span><Art name="cup" /> turnaus</span>
          <span><Art name="friendly" /> harjoituspeli</span>
          {trainings && <span><Art name="shoe" /> treeni</span>}
          {notesOn && <span><Art name="calendar" /> muu merkintä</span>}
          <span className="inline-flex items-center gap-1">
            <span className="size-2.5 rounded-full bg-amber-50 ring-1 ring-amber-200" /> tulos puuttuu
          </span>
          <span className="inline-flex items-center gap-1">
            <IconWarning size="0.8rem" className="text-amber-700" /> tietoja puuttuu
          </span>
          {family && (
            <span className="inline-flex items-center gap-1 font-semibold text-red-700">
              <IconOverlap size="0.85rem" /> päällekkäin
            </span>
          )}
          <span className="sm:hidden">· pyyhkäise vaihtaaksesi kuukautta</span>
        </div>
      </div>

      <div className="min-w-0 border-slate-100 @min-[67rem]/fcal:mt-3 @min-[67rem]/fcal:border-l @min-[67rem]/fcal:pl-5">
      {!selected && <p className="hidden pt-1 text-sm text-slate-500 @min-[67rem]/fcal:block">Valitse päivä kalenterista.</p>}
      {selected && (
        <section className="mt-4 border-t border-slate-100 pt-3 @min-[67rem]/fcal:mt-0 @min-[67rem]/fcal:border-t-0 @min-[67rem]/fcal:pt-1" aria-label={`Valittu päivä ${dayLabel(selected)}`}>
          <h3 className="text-sm font-semibold text-slate-900">{formatDate(selected, 'cccc d.M.yyyy').replace(/^./, (c) => c.toUpperCase())}{names.get(selected) && <span className="font-medium text-slate-600"> · {names.get(selected)!.label}</span>}</h3>
          {dayClashes.length > 0 && (
            <div className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900 ring-1 ring-red-200" role="status">
              <div className="flex items-center gap-1.5 font-semibold">
                <IconOverlap size="1rem" /> Päällekkäin
              </div>
              <ul className="mt-0.5 space-y-0.5 text-xs">
                {dayClashes.map(([a, b]) => (
                  <li key={`${a.key}-${b.key}`}>
                    {memberById.get(a.profileId!)?.name}: {KIND_LABEL[a.kind].toLowerCase()} {windowText(a)} ja {memberById.get(b.profileId!)?.name}: {KIND_LABEL[b.kind].toLowerCase()} {windowText(b)}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {dayEvents.length === 0 ? (
            <p className="mt-1 text-sm text-slate-500">Ei pelejä{trainings ? ' eikä treenejä' : ''}{notesOn ? ' eikä merkintöjä' : ''} tälle päivälle.</p>
          ) : (
            <ul className="mt-2 space-y-1.5">
              {dayEvents.map((e) => {
                const body = (
                  <>
                    <span className="art-ink text-lg leading-none" aria-hidden>
                      <EmojiArt emoji={KIND_ICON[e.kind]} />
                    </span>
                    <span className="min-w-0 flex-1">
                      {family && e.profileId && (
                        <span className="mb-0.5 inline-flex items-center gap-1 text-2xs font-bold uppercase tracking-wide text-slate-600">
                          <span className="size-2.5 rounded-full" style={{ background: colorOf(e) }} aria-hidden />
                          {memberById.get(e.profileId)?.name}
                        </span>
                      )}
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className={`truncate font-medium ${e.state === 'skipped' ? 'text-slate-500 line-through' : isSubdued(e) ? 'text-slate-600' : 'text-slate-900'}`}>{eventTitle(e, 'full')}</span>
                        {e.result && <span className={`rounded-full px-2 py-0.5 text-xs font-bold ring-1 ${chipClass(e)}`}>{e.result}</span>}
                        {STATE_NOTE[e.state] && <span className={`rounded-full px-2 py-0.5 text-2xs font-semibold ring-1 ${chipClass(e)}`}>{STATE_NOTE[e.state]}</span>}
                        {e.infoMissing && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-2xs font-semibold text-amber-900 ring-1 ring-amber-200" title={e.missingNote}>
                            <IconWarning size="0.8rem" /> Tietoja puuttuu
                          </span>
                        )}
                      </span>
                      <span className="block text-xs text-slate-600">{detailLine(e, trainingTeam(e))}</span>
                      {e.memo && <span className="block text-xs italic text-slate-500">{e.memo}</span>}
                      {e.games && e.kind === 'tournament' && (
                        <span className="mt-0.5 block text-xs text-slate-500">
                          {e.games.map((g, i) => [hhmm(g.time), g.opponent ? teamNameFor(g.opponent, 'compact') : 'vastustaja ?', g.result].filter(Boolean).join(' ') + (i < e.games!.length - 1 ? ' · ' : ''))}
                        </span>
                      )}
                    </span>
                  </>
                );
                return (
                  <li key={e.key}>
                    {clickable(e) ? (
                      <button type="button" onClick={() => open(e)} className="press flex w-full items-start gap-2.5 rounded-xl p-2 text-left hover:bg-[var(--surface-sunk)]">
                        {body}
                      </button>
                    ) : (
                      <div className="flex items-start gap-2.5 p-2">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {/* Muokkausvihje kerran listan alla (27.11.2026), ei nimirivillä, jossa se rivittyi kapeassa sarakkeessa. */}
          {family && dayEvents.some((e) => !own(e)) && <p className="mt-1 px-2 text-xs text-slate-500">Muiden perheenjäsenten tapahtumia muokataan heidän omassa profiilissaan.</p>}
          {selected >= today ? (
            // Lisäyspainikkeet (27.11.2026): yhtä suuret painikkeet 2 × 2 -ruudukossa kapeassa tilassa (puhelin, leveän
            // kortin sivusarake), keskileveällä yhdellä rivillä. Perhetilassa otsikko omalla rivillään.
            <div className="mt-3">
              {family && <p className="mb-1.5 text-xs font-semibold text-slate-600">Lisää ({profile.name})</p>}
              <div className="grid grid-cols-2 gap-2 @lg:flex @lg:flex-wrap @min-[67rem]/fcal:grid">
              {(
                [
                  ['game', 'Peli'],
                  ['friendly', 'Harjoituspeli'],
                  ['tournament', 'Turnaus'],
                ] as const
              ).map(([kind, label]) => (
                <Button key={kind} variant={kind === 'game' ? 'soft' : 'secondary'} className="min-h-10 whitespace-nowrap px-2.5" onClick={() => onAdd(kind, selected)}>
                  <IconPlus size="0.9rem" /> {label}
                </Button>
              ))}
              <Button variant="secondary" className="min-h-10 whitespace-nowrap px-2.5 text-slate-700" onClick={() => setNoteDraft({ date: selected })}>
                <IconCalendarClock size="0.95rem" /> Muu merkintä
              </Button>
              </div>
            </div>
          ) : (
            dayEvents.length === 0 && <p className="mt-1 text-xs text-slate-500">Jo pelatun pelin kirjaat Viikko-näkymän +-painikkeella.</p>
          )}
        </section>
      )}
      {side && <div className="hidden @min-[67rem]/fcal:block">{side}</div>}
      </div>
      </div>
      </div>
      <CalendarNoteSheet profile={profile} draft={noteDraft} onClose={() => setNoteDraft(null)} />

    </Card>
  );
}

function monthDiff(from: MonthKey, to: MonthKey): number {
  return (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));
}

function DayCell({
  date,
  inMonth,
  today,
  selected,
  name,
  events,
  onSelect,
  onOpen,
  clickable,
  colorOf,
  clash,
}: {
  date: ISODate;
  inMonth: boolean;
  today: boolean;
  selected: boolean;
  name?: DayName;
  events: CalEvent[];
  onSelect: () => void;
  onOpen: (e: CalEvent) => void;
  clickable: (e: CalEvent) => boolean;
  colorOf: (e: CalEvent) => string | undefined;
  clash: boolean;
}) {
  const day = Number(date.slice(8, 10));
  const games = events.filter((e) => !isSubdued(e)).length;
  const label = `${dayLabel(date)}${today ? ', tänään' : ''}${name ? `, ${name.label}` : ''}${clash ? ', päällekkäisiä tapahtumia' : ''}${events.length ? `, ${events.map((e) => `${eventTitle(e, 'full') === KIND_LABEL[e.kind] ? '' : `${KIND_LABEL[e.kind]} `}${eventTitle(e, 'full')}${e.result ? ` ${e.result}` : ''}`).join(', ')}` : ''}`;
  const more = events.length - 3;
  const missingShown = events.slice(0, 3).some((e) => e.infoMissing);
  // Ruutu on oma kyselysäiliönsä (27.11.2026): kun ruutu on vähintään 5rem (sisältö) leveä, tapahtuman nimi näkyy kahdella
  // rivillä katkaisun sijaan ja ruudussa on neljä tapahtumaa kolmen sijaan.
  const hide4 = (i: number) => (i === 3 ? `hidden @min-[5rem]:[display:-webkit-box]` : '');
  return (
    <div role="gridcell" aria-selected={selected} className={`@container relative min-h-14 p-1 sm:min-h-24 sm:p-1.5 ${inMonth ? 'bg-[var(--surface-raised)]' : 'bg-[var(--surface-sunk)]'} ${selected ? 'z-[1] outline-2 -outline-offset-2 outline-green-700' : ''}`}>
      <button type="button" onClick={onSelect} className="absolute inset-0 rounded-none hover:bg-green-50/40" aria-label={label} aria-pressed={selected} />
      <div className="pointer-events-none relative flex items-start justify-between">
        <span
          className={`flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums ${today ? 'bg-green-700 text-white' : name?.pub ? `text-red-700 ${inMonth ? '' : 'opacity-60'}` : inMonth ? 'text-slate-800' : 'text-slate-500'}`}
        >
          {day}
        </span>
        {/* Merkit päivän numeron vieressä, kun ruudussa on loman nimi (25.12.2026): nimen perässä ne näyttivät kuuluvan
            lomaan. PC:llä puuttuvien tietojen merkki on tapahtuman omalla rivillä; kulmassa vain, jos rivi jää piiloon. */}
        <span className={`flex min-h-6 shrink-0 items-center gap-0.5 ${name?.lead ? 'max-sm:ml-auto' : 'ml-auto'}`}>
          {games > 0 && events.some((e) => e.infoMissing) && (
            <span className={`text-2xs text-amber-700 ${missingShown ? (clash ? 'hidden' : 'sm:hidden') : clash ? 'hidden sm:inline' : ''}`} aria-hidden title="Tietoja puuttuu">
              <IconWarning size="0.75rem" />
            </span>
          )}
          {clash && (
            <span className="text-2xs font-bold text-red-700" aria-hidden title="Päällekkäin">
              <IconOverlap size="0.8rem" strokeWidth={2.25} />
            </span>
          )}
        </span>
        <CellDayName name={name} dim={!inMonth} />
      </div>

      {/* Puhelin: merkit (tulos kirjaimena); valittu päivä näyttää tiedot ruudukon alla. */}
      <div className="pointer-events-none relative mt-0.5 flex flex-wrap gap-0.5 sm:hidden" aria-hidden>
        {events.slice(0, 3).map((e) => (
          <span key={e.key} className={`relative flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-0.5 text-2xs font-bold leading-none ring-1 ${chipClass(e)} ${isSubdued(e) ? 'opacity-70' : ''}`}>
            {e.state === 'played' && e.outcome ? OUTCOME_LABEL[e.outcome] : <EmojiArt emoji={KIND_ICON[e.kind]} />}
            {colorOf(e) && <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full ring-1 ring-[var(--surface-raised)]" style={{ background: colorOf(e) }} />}
          </span>
        ))}
        {more > 0 && <span className="text-2xs font-semibold text-slate-500">+{more}</span>}
      </div>

      {/* PC: tapahtumat tekstinä; painallus avaa muokkauksen tai kirjatun pelin tiedot. */}
      <div className="relative mt-1 hidden space-y-0.5 sm:block">
        {events.slice(0, 4).map((e, idx) =>
          clickable(e) ? (
            <button
              key={e.key}
              type="button"
              onClick={() => onOpen(e)}
              title={`${KIND_LABEL[e.kind]}: ${eventTitle(e, 'full')}${e.result ? ` ${e.result}` : ''}${STATE_NOTE[e.state] ? ` – ${STATE_NOTE[e.state]}` : ''}`}
              className={`press block w-full truncate @min-[5rem]:line-clamp-2 @min-[5rem]:whitespace-normal rounded-md px-1 py-0.5 text-left text-2xs font-medium leading-tight ring-1 ${chipClass(e)} ${hide4(idx)}`}
              style={colorOf(e) ? { borderLeft: `3px solid ${colorOf(e)}` } : undefined}
            >
              <span aria-hidden><EmojiArt emoji={KIND_ICON[e.kind]} /></span>{' '}
              {e.infoMissing && <IconWarning size="0.7rem" className="mr-0.5 inline-block align-[-1px] text-amber-700" />}
              {chipText(e)}
            </button>
          ) : (
            <div key={e.key} className={`pointer-events-none truncate @min-[5rem]:line-clamp-2 @min-[5rem]:whitespace-normal rounded-md px-1 py-0.5 text-2xs leading-tight ring-1 ${chipClass(e)} ${hide4(idx)}`} style={colorOf(e) ? { borderLeft: `3px solid ${colorOf(e)}` } : undefined}>
              <span aria-hidden><EmojiArt emoji={KIND_ICON[e.kind]} /></span>{' '}
              {e.infoMissing && <IconWarning size="0.7rem" className="mr-0.5 inline-block align-[-1px] text-amber-700" />}
              {chipText(e)}
            </div>
          ),
        )}
        {more > 0 && <div className="pointer-events-none px-1 text-2xs font-semibold text-slate-500 @min-[5rem]:hidden">+{more} muuta</div>}
        {more > 1 && <div className="pointer-events-none hidden px-1 text-2xs font-semibold text-slate-500 @min-[5rem]:block">+{more - 1} muuta</div>}
      </div>
    </div>
  );
}
