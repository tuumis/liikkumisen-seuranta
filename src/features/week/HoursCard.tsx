// Viikon liikuntatunnit (kaikki liikunta kestona, myös kevyt).
// HoursCard: pääasia selkeästi – toteutunut ja arvio koko viikolle sekä yksi palkki, joka näyttää
// mistä toteuma koostuu (kerrat, arkiliikunta) ja mitä on vielä tulossa. Kouluikäisillä alla liikunnan määrän luokka.
// HoursDetailCard: erittely päivittäin ja lajeittain omana korttinaan (valittavissa näkymään).

import { TypeGlyph } from '../../ui/TypeGlyph';
import { useState } from 'react';
import type { PeriodReport } from '../../domain/report';
import { formatHours, hoursBand, type CategoryItem } from '../../domain/hours';
import type { Category } from '../../domain/types';
import { Collapse, CollapseToggle, useCollapsible } from '../../ui/Collapse';
import { isoWeekday } from '../../domain/dates';
import { categoryLabel } from '../../ui/labels';
import { dayLabel } from '../../ui/format';
import { InfoTip } from '../../ui/InfoTip';
import { IconCheck, IconSun } from '../../ui/icons';
import { HoursBand } from './HoursBand';

// CSS-muuttujat (index.css) vaihtuvat vaalean ja tumman teeman mukana.
const C = {
  logged: 'var(--viz-logged)', // kerrat
  arki: 'var(--viz-estimate)', // arkiliikunta (vahvistettu)
  estimate: 'var(--viz-estimate-soft)', // arkiliikunnan arvio (vinoviivoitus)
  track: 'var(--viz-track)',
  trackLine: 'var(--viz-track-line)',
  trackFill: 'var(--viz-track-fill)',
};
const WD = ['Ma', 'Ti', 'Ke', 'To', 'Pe', 'La', 'Su'];

const pctOf = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

/** Viikon osat: kerrat, arkiliikunta (vahvistettu + arvio), tulossa (suunnitellut + arkiliikunta). */
function weekParts(report: PeriodReport) {
  const h = report.hours;
  const confirmed = h.days.reduce((a, d) => a + d.confirmedMin, 0);
  const sessions = Math.max(0, h.actual.sessions - confirmed);
  const arkiEst = h.actual.estimate;
  const upcoming = Math.max(0, h.forecastMin - h.actualMin);
  const plansUp = Math.min(h.forecast.openPlans, upcoming);
  return { sessions, confirmed, arkiEst, arki: confirmed + arkiEst, upcoming, plansUp, arkiUp: upcoming - plansUp };
}

function HowCounted({ isCurrentWeek }: { isCurrentWeek: boolean }) {
  return (
    <InfoTip
      align="left"
      className="text-xs font-semibold text-slate-500"
      tip={
        <>
          <strong className="block text-sm">Miten tunnit lasketaan</strong>
          Kesto kellotunteina, kaikki liikunta (myös kevyt). Toteuma = kirjatut kerrat + arkiliikunta: vahvistettu tai perusarvio päiville, joilta saman kategorian kirjaus puuttuu
          {isCurrentWeek ? ' (tähän päivään asti)' : ''}. Arvio koko viikolle = toteuma + tulevat ja kuittaamattomat suunnitellut kerrat + arkiliikunnan arvio tuleville päiville. "Ei tehty" tai
          poistettu kerta putoaa pois. Sairas- ja matkapäiviltä ja ennen seurannan alkua mukana ovat vain kirjatut kerrat, ei arkiliikunnan arviota. Tunnit kertovat liikunnan
          määrän; suositusvertailu jättää sairas-, matka- ja loukkaantumispäivät kokonaan pois. Suunnitelmat eivät vaikuta suositusvertailuun.
        </>
      }
    >
      Miten lasketaan?
    </InfoTip>
  );
}

function Legend({ items }: { items: { label: string; value?: number; bg: string; dashed?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span className={`size-2.5 rounded-[3px] ${i.dashed ? 'border border-dashed' : ''}`} style={i.dashed ? { borderColor: C.trackLine, background: C.trackFill } : { background: i.bg }} aria-hidden />
          {i.label}
          {i.value !== undefined && <strong className="font-semibold tabular-nums text-slate-900">{formatHours(i.value)}</strong>}
        </span>
      ))}
    </div>
  );
}

export function HoursCard({ report, isCurrentWeek }: { report: PeriodReport; isCurrentWeek: boolean }) {
  const h = report.hours;
  const p = weekParts(report);
  const empty = h.forecastMin === 0 && h.actualMin === 0 && h.expectedMin === 0;
  const pastWeek = h.days.every((d) => !d.future);
  const total = Math.max(h.forecastMin, h.actualMin, 1);
  const w = (m: number) => `${(m / total) * 100}%`;
  const [open, toggle] = useCollapsible('hoursCard');
  // Liikuntamäärän luokat (7 h = 60 min/pv) koskevat kouluikäisiä.
  const bands = report.group.group === 'school_age';
  const band = hoursBand(pastWeek ? h.actualMin : h.forecastMin);

  return (
    <section className="@container card p-4 sm:p-5 lg:p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-2xs font-semibold uppercase tracking-[0.12em] text-slate-500">Kaikki liikunta kestona</div>
          <h2 className="font-display text-lg font-semibold text-slate-900">Viikon liikuntatunnit</h2>
          {!open && !empty && (
            <p className="text-sm font-semibold tabular-nums text-slate-700">
              {formatHours(h.actualMin)}
              {!pastWeek && ` / ${formatHours(h.forecastMin)}`}
              {bands && ` · ${band.label.toLowerCase()}`}
            </p>
          )}
        </div>
        <CollapseToggle open={open} onToggle={toggle} label="Viikon liikuntatunnit" />
      </div>
      <Collapse open={open}>
        {empty ? (
          <p className="mt-2 text-sm text-slate-600">Ei vielä arviota eikä kirjauksia. Lisää viikkorytmi ja arkiliikunta Asetuksissa, niin arvio näkyy tässä.</p>
        ) : (
          <>
            {/* Pääluvut: toteutunut ja arvio koko viikolle. */}
            <div className="mt-4 flex items-end justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-slate-500">{pastWeek ? 'Koko viikko' : 'Toteutunut'}</div>
                <div className="stat text-4xl font-semibold leading-none text-slate-900">{formatHours(h.actualMin)}</div>
              </div>
              {!pastWeek && (
                <div className="text-right">
                  <div className="text-xs font-semibold text-slate-500">Arvio koko viikolle</div>
                  <div className="stat text-4xl font-semibold leading-none text-slate-500">{formatHours(h.forecastMin)}</div>
                </div>
              )}
            </div>

            {/* Yksi palkki: toteuma osineen + tulossa katkoviivalla. */}
            <div className="mt-4 flex h-3.5 gap-[2px] overflow-hidden rounded-full" style={{ background: C.track }} role="img" aria-label={`Toteutunut ${formatHours(h.actualMin)}, arvio koko viikolle ${formatHours(h.forecastMin)}`}>
              {p.sessions > 0 && <div className="h-full" style={{ width: w(p.sessions), background: C.logged }} />}
              {p.confirmed > 0 && <div className="h-full" style={{ width: w(p.confirmed), background: C.arki }} />}
              {p.arkiEst > 0 && <div className="h-full" style={{ width: w(p.arkiEst), background: C.estimate }} />}
              {!pastWeek && p.upcoming > 0 && <div className="h-full flex-1 rounded-r-full border border-dashed" style={{ borderColor: C.trackLine, background: C.trackFill }} />}
            </div>

            <div className="mt-3">
              <Legend
                items={[
                  { label: 'Kerrat', value: p.sessions, bg: C.logged },
                  ...(p.arki > 0 ? [{ label: p.arkiEst > 0 && p.confirmed === 0 ? 'Arkiliikunta (arvio)' : 'Arkiliikunta', value: p.arki, bg: p.confirmed > 0 ? C.arki : C.estimate }] : []),
                  ...(!pastWeek && p.upcoming > 0 ? [{ label: 'Tulossa', value: p.upcoming, bg: '', dashed: true }] : []),
                ]}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600">
              {pastWeek ? (
                <span>Viikko on päättynyt.</span>
              ) : (
                <span>
                  <strong className="font-semibold tabular-nums text-slate-900">{pctOf(h.actualMin, h.forecastMin)} %</strong> arviosta toteutunut
                  {p.upcoming > 0 && (
                    <>
                      {' · tulossa '}
                      {[p.plansUp > 0 && `${formatHours(p.plansUp)} suunniteltua`, p.arkiUp > 0 && `${formatHours(p.arkiUp)} arkiliikuntaa`].filter(Boolean).join(' + ')}
                    </>
                  )}
                </span>
              )}
              <HowCounted isCurrentWeek={isCurrentWeek} />
            </div>
            {bands && <HoursBand hours={h} isCurrentWeek={isCurrentWeek} />}
          </>
        )}
      </Collapse>
    </section>
  );
}

/** Erittely: tunnit päivittäin (toteuma ja arvio) ja lajeittain. */
/** Kesto lyhyesti: alle tunti minuutteina, muuten tunteina. */
const fmtMin = (m: number) => (m < 60 ? `${Math.round(m)} min` : formatHours(m));

const ITEM_KIND: Record<CategoryItem['kind'], (n: number) => string> = {
  session: (n) => `${n} ${n === 1 ? 'kerta' : 'kertaa'}`,
  warmup: (n) => `treenin verryttely · ${n} ${n === 1 ? 'kerta' : 'kertaa'}`,
  confirmed: (n) => `arkiliikunta, vahvistettu · ${n} pv`,
  estimate: (n) => `arkiliikunnan arvio · ${n} pv`,
};

/** Kategorian sisältö (17.11.2026): kerrat lajeittain, vahvistettu arkiliikunta ja arvio. */
function CategoryItems({ items }: { items: CategoryItem[] }) {
  if (!items.length) return <p className="mt-2 text-xs text-slate-500">Ei toteumaa vielä.</p>;
  return (
    <ul className="mt-2 space-y-1.5 rounded-xl bg-[var(--surface-sunk)] p-2.5">
      {items.map((it) => (
        <li key={it.key} className="flex items-center gap-2.5 text-sm">
          <span className="grid size-7 shrink-0 place-items-center art-ink art-tile rounded-lg bg-[var(--surface)] text-sm" aria-hidden>
            {it.icon ? <TypeGlyph t={{ icon: it.icon, builtIn: it.builtIn }} /> : (it.kind === 'estimate' ? <IconSun size="1rem" /> : <IconCheck size="1rem" />)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-slate-800">{it.label}</span>
            <span className={`block text-xs ${it.kind === 'estimate' ? 'text-amber-800' : 'text-slate-500'}`}>{ITEM_KIND[it.kind](it.count)}</span>
          </span>
          <span className="shrink-0 tabular-nums font-semibold text-slate-900">{fmtMin(it.minutes)}</span>
        </li>
      ))}
    </ul>
  );
}

export function HoursDetailCard({ report, isCurrentWeek }: { report: PeriodReport; isCurrentWeek: boolean }) {
  const h = report.hours;
  const [open, toggle] = useCollapsible('hoursDetail');
  const [shown, setShown] = useState<ReadonlySet<Category>>(new Set());
  const toggleCat = (c: Category) =>
    setShown((cur) => {
      const next = new Set(cur);
      if (next.has(c)) next.delete(c);
      else next.add(c);
      return next;
    });
  const dayMax = Math.max(1, ...h.days.map((d) => Math.max(d.forecastMin, d.actualMin)));
  const catMax = Math.max(1, ...h.byCategory.map((c) => Math.max(c.forecast, c.actual.sessions + c.actual.estimate)));
  const mvpa = report.days.reduce((a, d) => a + d.mvpaCombined, 0);
  const anyArki = h.days.some((d) => d.confirmedMin > 0);
  const anyEst = h.days.some((d) => d.actualMin > d.actualLoggedMin);
  const empty = h.forecastMin === 0 && h.actualMin === 0;
  // Päättyneellä viikolla arvio koko viikolle = toteuma, joten näytetään vain toteutunut (17.11.2026).
  const pastWeek = h.days.every((d) => !d.future);

  return (
    <section className="card p-4 sm:p-5 lg:p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="text-2xs font-semibold uppercase tracking-[0.12em] text-slate-500">Erittely</div>
          <h2 className="font-display text-lg font-semibold text-slate-900">Tunnit päivittäin ja lajeittain</h2>
        </div>
        <CollapseToggle open={open} onToggle={toggle} label="Tunnit päivittäin ja lajeittain" />
      </div>
      <Collapse open={open}>
        {empty ? (
          <p className="mt-2 text-sm text-slate-600">Ei vielä kirjauksia eikä arviota tälle viikolle.</p>
        ) : (
          <>
            {/* Päivät: katkoviiva = arvio päivälle, täyttö = toteuma osineen. */}
            <div className="mt-4 grid grid-cols-7 gap-1.5" role="img" aria-label="Toteuma ja arvio päivittäin">
              {h.days.map((d) => {
                const sess = Math.max(0, d.actualLoggedMin - d.confirmedMin);
                const est = d.actualMin - d.actualLoggedMin;
                const parts = [
                  { v: sess, c: C.logged },
                  { v: d.confirmedMin, c: C.arki },
                  { v: est, c: C.estimate },
                ].filter((x) => x.v > 0);
                return (
                  <div key={d.date} className="flex flex-col items-center gap-1" title={`${dayLabel(d.date)}: toteuma ${formatHours(d.actualMin)}, arvio ${formatHours(d.forecastMin)}`}>
                    <div className="relative h-24 w-full max-w-8 border-b border-slate-300">
                      {d.forecastMin > 0 && (
                        <div className="absolute inset-x-0 bottom-0 rounded-md border border-dashed" style={{ height: `${(d.forecastMin / dayMax) * 100}%`, borderColor: C.trackLine, background: C.trackFill }} />
                      )}
                      <div className="absolute inset-x-1 bottom-0 flex flex-col-reverse gap-px overflow-hidden rounded-t-[3px]" style={{ height: `${(d.actualMin / dayMax) * 100}%` }}>
                        {parts.map((x, k) => (
                          <div key={k} style={{ height: `${(x.v / Math.max(1, d.actualMin)) * 100}%`, background: x.c }} />
                        ))}
                      </div>
                    </div>
                    <span className={`text-xs ${d.future ? 'text-slate-500' : 'text-slate-700'} ${d.flagged ? 'line-through' : ''}`}>{WD[isoWeekday(d.date) - 1]}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-2">
              <Legend
                items={[
                  { label: 'Kerrat', bg: C.logged },
                  ...(anyArki ? [{ label: 'Arkiliikunta (vahvistettu)', bg: C.arki }] : []),
                  ...(anyEst ? [{ label: 'Arkiliikunta (arvio)', bg: C.estimate }] : []),
                  { label: 'Arvio päivälle', bg: '', dashed: true },
                ]}
              />
            </div>

            {h.byCategory.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-3">
                {/* Kategorian rivi avautuu: mistä tunnit koostuvat (17.11.2026). */}
                <div className="mb-2 flex items-baseline justify-between gap-3 text-xs text-slate-500">
                  <span>Avaa kategoria nähdäksesi, mistä tunnit koostuvat.</span>
                  <span className="shrink-0 text-right">{pastWeek ? 'toteutunut' : 'toteutunut / arvio koko viikolle'}</span>
                </div>
                <ul className="space-y-2.5">
                  {h.byCategory.map((c) => {
                    const act = c.actual.sessions + c.actual.estimate;
                    const isOpen = shown.has(c.category);
                    return (
                      <li key={c.category}>
                        <button
                          type="button"
                          className="press block w-full rounded-lg text-left"
                          aria-expanded={isOpen}
                          aria-controls={`hours-cat-${c.category}`}
                          onClick={() => toggleCat(c.category)}
                        >
                          <span className="flex items-center justify-between gap-2 text-sm">
                            <span className="flex items-center gap-1.5 text-slate-800">
                              {categoryLabel(c.category, report.group.group)}
                              <svg viewBox="0 0 20 20" className={`size-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden>
                                <path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                              </svg>
                            </span>
                            <span className="tabular-nums text-slate-600">
                              <strong className="font-semibold text-slate-900">{formatHours(act)}</strong>
                              {!pastWeek && ` / ${formatHours(c.forecast)}`}
                            </span>
                          </span>
                          {/* Osat kuten päiväpylväissä: kerrat, vahvistettu arkiliikunta, arvio (17.11.2026). */}
                          <span className="relative mt-1 block h-2 rounded-full" style={{ background: C.track }} aria-hidden>
                            <span className="absolute inset-y-0 left-0 rounded-full border border-dashed" style={{ width: `${(c.forecast / catMax) * 100}%`, borderColor: C.trackLine }} />
                            <span className="absolute inset-y-0 left-0 flex gap-px overflow-hidden rounded-full" style={{ width: `${(act / catMax) * 100}%` }}>
                              {[
                                { v: Math.max(0, c.actual.sessions - c.confirmed), bg: C.logged },
                                { v: c.confirmed, bg: C.arki },
                                { v: c.actual.estimate, bg: C.estimate },
                              ]
                                .filter((x) => x.v > 0)
                                .map((x, k) => (
                                  <span key={k} className="h-full" style={{ flexGrow: x.v, flexBasis: 0, background: x.bg }} />
                                ))}
                            </span>
                          </span>
                        </button>
                        {isOpen && (
                          <div id={`hours-cat-${c.category}`}>
                            <CategoryItems items={c.items} />
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="mt-3 space-y-0.5 border-t border-slate-100 pt-3 text-xs text-slate-500">
              {h.expectedMin > 0 && (
                <p>
                  Viikkorytmin suunnitelma ja arkiliikunta: {formatHours(h.expectedMin)}
                  {isCurrentWeek && h.expectedToDateMin > 0 && h.expectedToDateMin < h.expectedMin && ` (tähän mennessä ${formatHours(h.expectedToDateMin)})`}.
                </p>
              )}
              {mvpa > 0 && <p>Toteumasta reipasta ja rasittavaa arviolta {formatHours(mvpa)} (tehomalli).</p>}
              <HowCounted isCurrentWeek={isCurrentWeek} />
            </div>
          </>
        )}
      </Collapse>
    </section>
  );
}
