// Jalkapallon päiväkirja: kaikki treenit, omatoimiset harjoitukset, pelit ja turnaukset yhdessä
// listassa kommentteineen. Haku, suodatus ja nopea kommentin lisäys suoraan listasta.

import { useMemo, useState } from 'react';
import { footballKindOf, LEVEL_LABEL, OUTCOME_LABEL, outcomeOf, POSITION_LABEL, trainingSelfText } from '../../domain/football';
import type { ActivityType, FootballDetails, PlayedState, Profile, Session } from '../../domain/types';
import { displayTeamName } from '../../domain/opponent';
import { repo } from '../../db/repositories';
import { Button, Card, inputClass, EmptyState } from '../../ui/components';
import { ToggleChip } from '../../ui/controls';
import { dayLabel, formatDate, noBreak } from '../../ui/format';
import { ENJOYMENT_LABEL, focusTagLabel } from '../../ui/labels';
import { useToast } from '../../ui/Toast';
import { TypeIcon } from '../week/Dashboard';
import { FootballPanel } from '../football/FootballPanel';
import { useFootball } from '../football/useFootball';
import { saveFile } from '../sync/fileIO';
import { diaryCsv, diaryCsvName } from './diaryCsv';
import { ShowMore } from '../../ui/ShowMore';

type Filter = 'all' | 'training' | 'games';
/** Näytettävien merkintöjen erä (15.12.2026): pitkä historia ei hidasta avaamista eikä hakua. */
const PAGE = 50;
type Layout = 'cards' | 'table';

function readLayout(): Layout {
  try {
    return localStorage.getItem('diaryView') === 'table' ? 'table' : 'cards';
  } catch {
    return 'cards';
  }
}

export function DiaryView({ profile }: { profile: Profile }) {
  const data = useFootball(profile.id);
  const [filter, setFilterState] = useState<Filter>('all');
  const [onlyCommented, setOnlyCommentedState] = useState(false);
  const [query, setQueryState] = useState('');
  const [shown, setShown] = useState(PAGE);
  // Haku ja suodattimet koskevat koko historiaa; vaihdettaessa näytetään taas ensimmäinen erä.
  const setQuery = (v: string) => {
    setQueryState(v);
    setShown(PAGE);
  };
  const setFilter = (v: Filter) => {
    setFilterState(v);
    setShown(PAGE);
  };
  const setOnlyCommented = (v: boolean) => {
    setOnlyCommentedState(v);
    setShown(PAGE);
  };
  const [panel, setPanel] = useState<Session | null>(null);
  const [layout, setLayoutState] = useState<Layout>(readLayout);
  // Kerran tiedot aukeavat aina paneeliin (PC:llä oikeasta reunasta kuten muut muokkausikkunat); lista on koko
  // leveydellä. Kahden paneelin näkymästä (1.1.104) luovuttiin 27.11.2026 käyttäjän toiveesta.
  const setLayout = (v: Layout) => {
    setLayoutState(v);
    try {
      localStorage.setItem('diaryView', v);
    } catch {
      /* ei tallennusta */
    }
  };

  const entries = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLocaleLowerCase('fi');
    // Treenin omatoiminen verryttely (17.11.2026) näkyy treenin kohdalla, ei omana kirjauksenaan.
    const selves = new Map(data.sessions.filter((s) => !s.deletedAt && s.linkedTo).map((s) => [s.linkedTo!, s]));
    return data.sessions
      .filter((s) => !s.deletedAt && !s.linkedTo)
      .map((s) => ({ s, t: data.types.get(s.activityTypeId), d: data.details.get(s.id), kind: footballKindOf(s, data.types), self: selves.get(s.id) }))
      .filter(({ kind }) => (filter === 'all' ? true : filter === 'training' ? kind === 'training' : kind === 'game' || kind === 'tournament' || kind === 'friendly'))
      .filter(({ d, s }) => !onlyCommented || hasComment(s, d))
      .filter(({ s, t, d }) => {
        if (!q) return true;
        const hay = [t?.name, s.label, s.note, d?.ratingNote, d?.opponent, d?.team, d?.eventName, ...(d?.games ?? []).flatMap((g) => [g.opponent, g.note]), ...(d?.focusTags ?? []).map((x) => focusTagLabel(x))]
          .filter(Boolean)
          .join(' ')
          .toLocaleLowerCase('fi');
        return hay.includes(q);
      })
      .sort((a, b) => b.s.date.localeCompare(a.s.date) || b.s.createdAt.localeCompare(a.s.createdAt));
  }, [data, filter, onlyCommented, query]);

  const visible = entries.slice(0, shown);
  const left = entries.length - visible.length;
  const monthTotal = new Map<string, number>();
  for (const e of entries) monthTotal.set(e.s.date.slice(0, 7), (monthTotal.get(e.s.date.slice(0, 7)) ?? 0) + 1);
  const byMonth = new Map<string, typeof entries>();
  for (const e of visible) {
    const k = e.s.date.slice(0, 7);
    byMonth.set(k, [...(byMonth.get(k) ?? []), e]);
  }
  const commented = (data?.sessions ?? []).filter((s) => !s.deletedAt && !s.linkedTo && hasComment(s, data?.details.get(s.id))).length;
  // Ei awaitia ennen tallennusta: puhelimella jakovalikko vaatii käyttäjän eleen (iOS).
  const exportCsv = () => void saveFile(diaryCsvName(profile.name, data?.today ?? ''), diaryCsv(entries), 'text/csv');

  return (
    <div className="@container min-w-0 space-y-4">
      <Card>
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <input className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Hae kommenteista, vastustajista, tageista…" aria-label="Hae päiväkirjasta" />
            <LayoutSwitch value={layout} onChange={setLayout} />
          </div>
          <div className="flex flex-wrap gap-2">
            <ToggleChip on={filter === 'all'} onChange={() => setFilter('all')}>
              Kaikki
            </ToggleChip>
            <ToggleChip on={filter === 'training'} onChange={() => setFilter('training')}>
              Treenit
            </ToggleChip>
            <ToggleChip on={filter === 'games'} onChange={() => setFilter('games')}>
              Pelit ja turnaukset
            </ToggleChip>
            <ToggleChip on={onlyCommented} onChange={setOnlyCommented}>
              Vain kommentoidut
            </ToggleChip>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <p className="min-w-0 flex-1 text-xs text-slate-500">
              {data ? `${data.sessions.filter((s) => !s.deletedAt && !s.linkedTo).length} jalkapallokertaa, joista ${commented} kommentoitu. ` : ''}Uusi kerta kirjataan Viikko-näkymän +-painikkeella.
            </p>
            {entries.length > 0 && (
              <Button variant="ghost" className="shrink-0 !px-2 text-sm" onClick={exportCsv} title="CSV-tiedosto, avautuu Excelissä. Mukana hakuun ja valintoihin osuvat merkinnät.">
                Vie Exceliin ({entries.length})
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Latauksen aikana ei tyhjää tilaa ("Ei vielä jalkapallokertoja"), vaan paikanpitäjä (17.11.2026). */}
      {!data ? (
        <div className="skeleton h-40 rounded-[1.75rem]" aria-busy="true" aria-label="Ladataan" />
      ) : entries.length === 0 ? (
        <Card>
          {query || onlyCommented || filter !== 'all' ? (
            <EmptyState art="search" title="Ei osumia valinnoilla" compact>
              Kokeile toista hakusanaa tai poista rajaukset.
            </EmptyState>
          ) : (
            <EmptyState art="ball" title="Ei vielä jalkapallokertoja" compact>
              Treenit ja pelit kirjataan Viikko-näkymän +-painikkeella; ne näkyvät tässä päiväkirjana.
            </EmptyState>
          )}
        </Card>
      ) : layout === 'table' ? (
        <DiaryTable entries={visible} onOpen={setPanel} activeId={panel?.id} />
      ) : (
        [...byMonth.entries()].map(([month, list]) => (
          <section key={month}>
            <h3 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
              {formatDate(`${month}-01`, 'LLLL yyyy')} · {monthTotal.get(month) ?? list.length}
            </h3>
            <ul className="space-y-2 @2xl:grid @2xl:grid-cols-2 @2xl:gap-3 @2xl:space-y-0 @min-[68rem]:grid-cols-3">
              {list.map((e) => (
                <DiaryEntry key={e.s.id} s={e.s} t={e.t} d={e.d} self={e.self} onDetails={() => setPanel(e.s)} active={panel?.id === e.s.id} />
              ))}
            </ul>
          </section>
        ))
      )}

      {left > 0 && <ShowMore shown={visible.length} total={entries.length} step={PAGE} onMore={() => setShown((n) => n + PAGE)} onAll={() => setShown(entries.length)} />}

      <FootballPanel session={panel} type={panel ? data?.types.get(panel.activityTypeId) : undefined} onClose={() => setPanel(null)} />
    </div>
  );
}

/** Kortit / taulukko (laitekohtainen valinta, kuten Viikko-näkymässä). */
function LayoutSwitch({ value, onChange }: { value: Layout; onChange: (v: Layout) => void }) {
  return (
    <div className="flex shrink-0 rounded-xl bg-[var(--surface-sunk)] p-0.5 text-xs font-semibold" role="radiogroup" aria-label="Päiväkirjan näkymä">
      {(
        [
          ['cards', 'Kortit', 'M4 5h16v6H4zM4 14h16v5H4z'],
          ['table', 'Taulukko', 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14'],
        ] as const
      ).map(([v, l, d]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          aria-label={l}
          onClick={() => onChange(v)}
          className={`press hit flex min-h-10 items-center gap-1.5 rounded-[0.6rem] px-2.5 ${value === v ? 'bg-[var(--surface-raised)] text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
        >
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinejoin="round" aria-hidden>
            <path d={d} />
          </svg>
          <span className="hidden sm:inline">{l}</span>
        </button>
      ))}
    </div>
  );
}

const PLAYED_LABEL: Record<PlayedState, string> = { full: 'koko peli', part: 'osan', none: 'ei pelannut' };

interface TableRow {
  key: string;
  s: Session;
  event: string;
  opponent?: string;
  result?: string;
  outcome?: 'W' | 'D' | 'L';
  goals?: number;
  time?: string;
  rating?: string;
  comment?: string;
}

type Entry = { s: Session; t?: ActivityType; d?: FootballDetails; self?: Session };

function tableRows(entries: Entry[]): TableRow[] {
  const out: TableRow[] = [];
  for (const { s, t, d, self } of entries) {
    const name = `${s.label ? `${s.label} · ` : ''}${t?.name ?? 'Jalkapallo'}`;
    const rating = [d?.parentRating ? '★'.repeat(d.parentRating) : '', d?.enjoyment ? ['', '🙁', '🙂', '😄'][d.enjoyment] : ''].filter(Boolean).join(' ') || undefined;
    const comment = [d?.ratingNote, s.note].filter(Boolean).join(' · ') || undefined;
    const kind = t?.footballKind;
    // Harjoituspeli: rivi per vastustaja; tulos näkyy, mutta ilman V–T–H-merkkiä (17.11.2026).
    if (kind === 'friendly' && d?.games?.length) {
      d.games.forEach((g, i) => {
        const scored = g.goalsFor !== undefined && g.goalsAgainst !== undefined;
        out.push({
          key: `${s.id}-${i}`,
          s,
          event: `Harjoituspeli${d.games!.length > 1 ? ` · ${i + 1}/${d.games!.length}` : ''}`,
          opponent: g.opponent,
          result: scored ? `${g.goalsFor}–${g.goalsAgainst}` : undefined,
          goals: g.playerGoals,
          time: i === 0 ? `${s.durationMin} min` : undefined,
          rating: i === 0 ? rating : undefined,
          comment: [g.note, i === 0 ? comment : undefined].filter(Boolean).join(' · ') || undefined,
        });
      });
      continue;
    }
    if (kind === 'tournament' && d?.games?.length) {
      d.games.forEach((g, i) => {
        const o = outcomeOf(g.goalsFor, g.goalsAgainst);
        out.push({
          key: `${s.id}-${i}`,
          s,
          event: `${d.eventName ?? name} · peli ${i + 1}`,
          opponent: g.opponent,
          result: o ? `${g.goalsFor}–${g.goalsAgainst}` : undefined,
          outcome: o,
          goals: g.playerGoals,
          time: g.playedMin !== undefined ? `${g.playedMin} min` : g.played ? PLAYED_LABEL[g.played] : undefined,
          rating: i === 0 ? rating : undefined,
          comment: [g.note, i === 0 ? comment : undefined].filter(Boolean).join(' · ') || undefined,
        });
      });
      continue;
    }
    const o = kind === 'game' && d ? outcomeOf(d.goalsFor, d.goalsAgainst) : undefined;
    const isMatch = kind === 'game' || kind === 'tournament';
    out.push({
      key: s.id,
      s,
      event: kind === 'tournament' && d?.eventName ? d.eventName : name,
      opponent: d?.opponent,
      result: o && d ? `${d.goalsFor}–${d.goalsAgainst}` : undefined,
      outcome: o,
      goals: d?.playerGoals,
      time: isMatch ? (s.playedMin !== undefined ? `${s.playedMin} min` : d?.played ? PLAYED_LABEL[d.played] : undefined) : `${s.durationMin} min${self ? ` + ${self.durationMin} omat.` : ''}`,
      rating,
      comment,
    });
  }
  return out;
}

/** Päiväkirja taulukkona: rivi per treeni, peli tai turnauksen peli; rivin napautus avaa lisätiedot. */
function DiaryTable({ entries, onOpen, activeId }: { entries: Entry[]; onOpen: (s: Session) => void; activeId?: string }) {
  const rows = tableRows(entries);
  const th = 'px-3 py-2 text-left text-[11px] font-bold uppercase tracking-wide text-slate-500';
  return (
    <div className="card overflow-hidden p-0">
      <div className="scroll-thin overflow-x-auto">
        <table className="w-full min-w-[50rem] border-collapse text-sm">
          <thead className="bg-[var(--surface-sunk)]">
            <tr>
              <th className={th}>Päivä</th>
              <th className={th}>Tapahtuma</th>
              <th className={th}>Vastustaja</th>
              <th className={`${th} text-right`}>Tulos</th>
              <th className={`${th} text-right`}>Maalit</th>
              <th className={`${th} whitespace-nowrap`}>Kesto / peliaika</th>
              <th className={th}>Arvio</th>
              <th className={th}>Kommentti</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const first = i === 0 || rows[i - 1].s.id !== r.s.id;
              return (
                <tr key={r.key} onClick={() => onOpen(r.s)} className={`cursor-pointer hover:bg-[color-mix(in_oklab,var(--surface-sunk)_70%,transparent)] ${r.s.id === activeId ? 'bg-green-50' : ''} ${first ? 'border-t border-[var(--line)]' : ''}`}>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums text-slate-700">{first ? formatDate(r.s.date, 'EEEEEE d.M.yy') : ''}</td>
                  <td className="max-w-[14rem] truncate px-3 py-2 text-slate-900" title={r.event}>
                    <button
                      type="button"
                      className="max-w-full truncate text-left hover:underline"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpen(r.s);
                      }}
                    >
                      {r.event}
                    </button>
                  </td>
                  <td className="max-w-[14rem] truncate px-3 py-2 text-slate-700" title={r.opponent}>
                    {r.opponent ? displayTeamName(r.opponent) : ''}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                    {r.result && r.outcome && (
                      <span className="font-semibold text-slate-900">
                        {r.result} <span className="ml-1 inline-block w-5 rounded bg-slate-100 text-center text-xs text-slate-700">{OUTCOME_LABEL[r.outcome]}</span>
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-slate-800">{r.goals ? `⚽ ${r.goals}` : ''}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-slate-600">{r.time ?? ''}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-amber-600">{r.rating ?? ''}</td>
                  <td className="px-3 py-2 text-slate-700">
                    <div className="line-clamp-2 min-w-[12rem]" title={r.comment}>
                      {r.comment ?? ''}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="border-t border-[var(--line)] px-3 py-2 text-xs text-slate-500">Napauta riviä avataksesi lisätiedot ja kommentin muokkauksen. Taulukkoa voi vierittää sivusuunnassa.</p>
    </div>
  );
}

const hasComment = (s: Session, d?: FootballDetails) => !!(d?.ratingNote || s.note || d?.games?.some((g) => g.note));

function DiaryEntry({ s, t, d, self, onDetails, active = false }: { s: Session; t?: ActivityType; d?: FootballDetails; self?: Session; onDetails: () => void; active?: boolean }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(d?.ratingNote ?? '');
  const result = d && t?.footballKind === 'game' ? outcomeOf(d.goalsFor, d.goalsAgainst) : undefined;

  async function save() {
    await repo.setFootballNote(s.id, text);
    toast(text.trim() ? 'Kommentti tallennettu' : 'Kommentti poistettu');
    setEditing(false);
  }

  return (
    <li className={`card p-4 sm:p-5 ${active ? 'outline-2 -outline-offset-2 outline-green-700' : ''}`} aria-current={active || undefined}>
      <div className="flex items-start gap-3">
        <TypeIcon t={t} size="sm" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className="font-semibold text-slate-900">{dayLabel(s.date)}</span>
            <span className="text-sm text-slate-700">
              {s.label && <strong className="font-semibold text-slate-900">{s.label} · </strong>}
              {t?.name ?? 'Jalkapallo'}
            </span>
            <span className="text-xs text-slate-500">
              {s.durationMin} min{s.playedMin !== undefined ? ` · pelattu ${s.playedMin}` : ''}
              {self && ` · 🥾 ${trainingSelfText(self)}`}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap gap-x-2 gap-y-0.5 text-xs text-slate-600">
            {d?.opponent && (
              <span>
                vs {d.opponent}
                {result && noBreak(` ${d.goalsFor}–${d.goalsAgainst} ${OUTCOME_LABEL[result]}`)}
              </span>
            )}
            {d?.eventName && <span>🏆 {d.eventName}</span>}
            {d?.level && <span>{LEVEL_LABEL[d.level]}</span>}
            {d?.format && <span>{d.format}</span>}
            {d?.positions?.length ? <span>{d.positions.map((p) => POSITION_LABEL[p].toLowerCase()).join(', ')}</span> : null}
            {d?.playerGoals ? <span className="font-medium text-slate-800">⚽ {d.playerGoals}</span> : null}
            {d?.attendance === 'partial' && <span>osittain</span>}
            {d?.enjoyment && <span>{['', '🙁', '🙂', '😄'][d.enjoyment]} {ENJOYMENT_LABEL[d.enjoyment].toLowerCase()}</span>}
            {d?.parentRating && <span className="text-amber-600">{'★'.repeat(d.parentRating)}</span>}
            {d?.focusTags.map((tag) => (
              <span key={tag} className="rounded-full bg-slate-100 px-1.5">
                {focusTagLabel(tag)}
              </span>
            ))}
          </div>
          {d?.games && d.games.length > 0 && (
            <ol className="mt-1.5 space-y-0.5 text-xs text-slate-700">
              {d.games.map((g, i) => {
                const o = outcomeOf(g.goalsFor, g.goalsAgainst);
                return (
                  <li key={i}>
                    <span className="text-slate-500">{i + 1}.</span> {g.opponent ?? 'vastustaja ?'}
                    {o && (
                      <span className="font-medium">
                        {' '}
                        {g.goalsFor}–{g.goalsAgainst}
                        {t?.footballKind === 'friendly' ? '' : ` ${OUTCOME_LABEL[o]}`}
                      </span>
                    )}
                    {g.note && <span className="italic text-slate-600"> – {g.note}</span>}
                  </li>
                );
              })}
            </ol>
          )}

          {editing ? (
            <div className="mt-2 space-y-2">
              <textarea
                className={`${inputClass} min-h-24 py-2`}
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={1000}
                autoFocus
                placeholder="Mitä treenissä tehtiin, miten meni, mitä jäi mieleen…"
                aria-label="Päiväkirjakommentti"
              />
              <div className="flex gap-2">
                <Button onClick={save}>Tallenna</Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setText(d?.ratingNote ?? '');
                    setEditing(false);
                  }}
                >
                  Peruuta
                </Button>
              </div>
            </div>
          ) : (
            <>
              {d?.ratingNote && <p className="mt-2 whitespace-pre-line text-sm text-slate-800">{d.ratingNote}</p>}
              {s.note && <p className="mt-1 text-xs italic text-slate-500">Muistiinpano: {s.note}</p>}
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="hit min-h-9 rounded-lg px-2 text-sm font-medium text-green-800 hover:bg-green-50" onClick={() => setEditing(true)}>
                  {d?.ratingNote ? 'Muokkaa kommenttia' : 'Lisää kommentti'}
                </button>
                <button type="button" className="hit min-h-9 rounded-lg px-2 text-sm text-slate-600 hover:bg-slate-50" onClick={onDetails}>
                  Lisätiedot
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </li>
  );
}
