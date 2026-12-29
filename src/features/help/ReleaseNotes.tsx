// Mitä uutta (29.12.2026, käyttäjän malli): versiot kuukausittain vasemmalla ja muutokset aikajanana ryhmittäin
// Uutta / Parannus / Korjaus. Puhelimella versiolistan tilalla on valikko, ja ryhmän merkki on muutosten yläpuolella.

import { useEffect, useMemo, useRef, useState } from 'react';
import { inputClass } from '../../ui/components';
import { MONTHS } from '../../ui/labels';
import { CHANGELOG, type Release } from './changelog';
import { openFeedback } from './feedback';

const GROUPS = [
  { key: 'uutta', label: 'Uutta', cls: 'rel-new' },
  { key: 'parannukset', label: 'Parannus', cls: 'rel-better' },
  { key: 'korjaukset', label: 'Korjaus', cls: 'rel-fix' },
] as const;

/** Versiot julkaisukuukauden mukaan (uusin ensin): "joulukuu 2026". */
export function releaseMonths(list: Release[]): { month: string; releases: Release[] }[] {
  const out: { month: string; releases: Release[] }[] = [];
  for (const r of list) {
    const [, m, y] = r.date.split('.').map(Number);
    const month = `${MONTHS[m - 1]} ${y}`;
    const last = out[out.length - 1];
    if (last?.month === month) last.releases.push(r);
    else out.push({ month, releases: [r] });
  }
  return out;
}

const domId = (v: string) => `rel-${v}`;
/** Lähin vierivä alue (paneelin sisältö). */
const scrollerOf = (el: HTMLElement | null): HTMLElement | null => {
  let p = el?.parentElement ?? null;
  while (p && !/auto|scroll/.test(getComputedStyle(p).overflowY)) p = p.parentElement;
  return p;
};

export function ReleaseNotes() {
  const months = useMemo(() => releaseMonths(CHANGELOG), []);
  const [active, setActive] = useState(CHANGELOG[0].version);
  const list = useRef<HTMLOListElement>(null);
  const nav = useRef<HTMLElement>(null);
  const picker = useRef<HTMLDivElement>(null);
  // Valitun version jälkeen oma vieritys ei vaihda valintaa (viimeiset versiot eivät yllä yläreunaan).
  const picked = useRef(0);

  // Luettava versio seuraa vieritystä.
  useEffect(() => {
    const sc = scrollerOf(list.current);
    if (!sc) return;
    sc.scrollTop = 0;
    let raf = 0;
    const update = () => {
      raf = 0;
      if (performance.now() - picked.current < 300) return;
      const top = sc.getBoundingClientRect().top + (picker.current?.offsetHeight ?? 0) + 48;
      const rows = [...(list.current?.children ?? [])];
      let lo = 0;
      let hi = rows.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (rows[mid].getBoundingClientRect().top <= top) lo = mid;
        else hi = mid - 1;
      }
      const v = CHANGELOG[lo]?.version;
      if (v) setActive(v);
    };
    const onScroll = () => {
      raf ||= requestAnimationFrame(update);
    };
    sc.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      sc.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  // Versiolista vierii itse niin, että valittu pysyy näkyvissä.
  useEffect(() => {
    const n = nav.current;
    const b = n?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!n || !b || !n.clientHeight) return;
    const nr = n.getBoundingClientRect();
    const br = b.getBoundingClientRect();
    if (br.top < nr.top + 32) n.scrollTop -= nr.top + 32 - br.top;
    else if (br.bottom > nr.bottom - 8) n.scrollTop += br.bottom - nr.bottom + 8;
  }, [active]);

  const go = (v: string) => {
    picked.current = performance.now();
    setActive(v);
    document.getElementById(domId(v))?.scrollIntoView({ block: 'start' });
  };

  return (
    <div className="lg:grid lg:grid-cols-[9.5rem_minmax(0,1fr)] lg:gap-8">
      <nav ref={nav} aria-label="Versiot" className="scroll-thin sticky top-0 hidden max-h-[calc(100dvh-10.5rem)] self-start overflow-y-auto overscroll-contain pr-1 lg:block">
        {months.map((m) => (
          <div key={m.month} className="mb-4">
            <div className="px-3 pb-1 text-xs font-medium text-slate-500">{m.month}</div>
            {m.releases.map((r) => (
              <button
                key={r.version}
                type="button"
                aria-current={active === r.version ? 'true' : undefined}
                onClick={() => go(r.version)}
                className={`block min-h-9 w-full rounded-lg px-3 text-left text-sm tabular-nums ${active === r.version ? 'bg-[var(--surface-sunk)] font-semibold text-slate-900' : 'text-slate-600 hover:bg-[var(--surface-sunk)] hover:text-slate-900'}`}
              >
                {r.version}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="min-w-0">
        <div ref={picker} className="sticky -top-1 z-10 -mx-1 bg-[var(--surface)] px-1 pb-3 pt-1 lg:hidden">
          <select className={inputClass} value={active} onChange={(e) => go(e.target.value)} aria-label="Siirry versioon">
            {months.map((m) => (
              <optgroup key={m.month} label={m.month}>
                {m.releases.map((r) => (
                  <option key={r.version} value={r.version}>
                    Versio {r.version}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
        <button type="button" onClick={openFeedback} className="mb-4 min-h-9 text-left text-sm font-semibold text-green-800 hover:underline">
          Ilmoita virheestä tai ehdota parannusta
        </button>
        <ol ref={list}>
          {CHANGELOG.map((r) => (
            <li key={r.version} id={domId(r.version)} className="scroll-mt-14 border-t border-[var(--line)] py-6 lg:scroll-mt-0">
              <h3 className="mb-4 flex flex-wrap items-baseline gap-x-3 text-base font-semibold text-slate-900">
                Versio {r.version} <span className="text-sm font-normal text-slate-500">{r.date}</span>
              </h3>
              <div className="space-y-4">
                {GROUPS.map((g) => {
                  const items = r[g.key];
                  if (!items?.length) return null;
                  return (
                    <section key={g.key} className={`gap-x-3 sm:grid sm:grid-cols-[5.75rem_minmax(0,1fr)] ${g.cls}`}>
                      <h4 className="mb-2 sm:mb-0">
                        <span className="rel-tag inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold">{g.label}</span>
                      </h4>
                      <ul>
                        {items.map((it, i) => (
                          <li key={it} className="relative pb-4 pl-6 text-sm leading-relaxed text-slate-800 last:pb-0">
                            <span aria-hidden className="rel-dot absolute left-0.5 top-[0.5rem] size-2 rounded-full" />
                            {i < items.length - 1 && <span aria-hidden className="rel-line absolute bottom-0 left-[0.3125rem] top-[1.35rem] w-px" />}
                            {it}
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
