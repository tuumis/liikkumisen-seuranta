// Pelikello kentän laidalle (1.12.2026, peluutuksen vaihe 3): koko ruudun näkymä puhelimelle. Iso peliaika,
// seuraava vaihto ja aika siihen, SISÄÄN- ja ULOS-nimet paikkoineen. Ennakkovaroitus 30 s ennen (värinä +
// kaksi piippausta), vaihtohetkellä voimakkaampi värinä ja äänimerkki, muistutus 20 s välein kuittaukseen
// asti. Näyttö pysyy päällä (Wake Lock), kellon voi pysäyttää, ja tila säilyy laitteella.

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { repo, type FixtureEntry } from '../../db/repositories';
import { ackChange, clockView, loadClock, mmss, newClock, pauseClock, saveClock, startClock, type ClockState } from '../../domain/gameClock';
import { LINES } from '../../domain/lineup';
import { playerName, playerNumber, POSITION_SHORT } from '../../domain/players';
import type { FieldPosition, Player, Profile, UUID } from '../../domain/types';
import { useBackClose } from '../../ui/backClose';
import { playSound } from '../../ui/sound';
import { gamesOf } from './LineupView';

const ROLE_LONG: Record<FieldPosition, string> = { gk: 'maalivahti', def: 'puolustus', mid: 'keskikenttä', fwd: 'hyökkäys' };
const SOUND_KEY = 'clockSound';

function readSoundPref(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}

const vibrate = (p: number | number[]) => {
  try {
    navigator.vibrate?.(p);
  } catch {
    // ei värinää
  }
};

export function GameClock({ profile, entry, onClose }: { profile: Profile; entry: FixtureEntry; onClose: () => void }) {
  const planId = entry.plan.id;
  const lineup = useLiveQuery(() => repo.getLineup(planId), [planId]);
  const playersRaw = useLiveQuery(() => (lineup ? repo.listPlayers(lineup.teamId) : Promise.resolve([] as Player[])), [lineup?.teamId]);
  const byId = useMemo(() => new Map((playersRaw ?? []).map((p) => [p.id, p])), [playersRaw]);
  const labels = gamesOf(entry).map((g) => g.label);
  const [state, setState] = useState<ClockState>(() => loadClock(planId) ?? newClock());
  const [now, setNow] = useState(() => Date.now());
  const [sound, setSound] = useState(readSoundPref);
  const [confirmReset, setConfirmReset] = useState(false);
  const fired = useRef(new Set<string>());
  const lastRemind = useRef(0);

  const update = (fn: (s: ClockState) => ClockState) =>
    setState((prev) => {
      const next = fn(prev);
      saveClock(planId, next);
      return next;
    });

  useBackClose(true, onClose);
  // Escape sulkee vain kellon (kaappausvaihe), sivun vieritys lukitaan.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  // Kellon päivitys 4 kertaa sekunnissa.
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, []);

  // Näyttö pysyy päällä; puhelimella koko näyttö.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const request = async () => {
      try {
        lock = (await navigator.wakeLock?.request('screen')) ?? null;
      } catch {
        lock = null;
      }
    };
    void request();
    const onVis = () => {
      if (document.visibilityState === 'visible') void request();
    };
    document.addEventListener('visibilitychange', onVis);
    let entered = false;
    try {
      if (window.matchMedia('(pointer: coarse)').matches && !document.fullscreenElement && document.documentElement.requestFullscreen) {
        entered = true;
        void document.documentElement.requestFullscreen().catch(() => (entered = false));
      }
    } catch {
      entered = false;
    }
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      void lock?.release().catch(() => undefined);
      if (entered && document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    };
  }, []);

  const games = lineup?.games ?? [];
  const gi = Math.min(state.game, Math.max(0, games.length - 1));
  const game = games[gi];
  const view = game ? clockView(game, state, now) : undefined;
  const running = state.runningSince !== null;

  // Hälytykset: ennakkovaroitus kerran, vaihtohetki kerran ja muistutus 20 s välein kuittaukseen asti.
  useEffect(() => {
    if (!view || !running) return;
    const c = view.change;
    if (c) {
      const k = `${gi}:${c.toSeg}`;
      if (view.warn && !fired.current.has(`w${k}`)) {
        fired.current.add(`w${k}`);
        vibrate([200, 120, 200]);
        if (sound) playSound('subWarn', 0, { force: true, volume: 0.35 });
      }
      if (view.due) {
        if (!fired.current.has(`n${k}`)) {
          fired.current.add(`n${k}`);
          lastRemind.current = now;
          vibrate([500, 200, 500, 200, 500]);
          if (sound) playSound('subNow', 0, { force: true, volume: 0.5 });
        } else if (now - lastRemind.current > 20_000) {
          lastRemind.current = now;
          vibrate([300, 150, 300]);
          if (sound) playSound('subNow', 0, { force: true, volume: 0.5 });
        }
      }
    }
    if (view.ended) {
      update((s) => pauseClock(s, Date.now()));
      vibrate([800]);
      if (sound) playSound('subWarn', 0, { force: true, volume: 0.35 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view?.warn, view?.due, view?.change?.toSeg, view?.ended, now, running, gi, sound]);

  const name = (id: UUID) => {
    const p = byId.get(id);
    return p ? playerName(p, profile) : '?';
  };
  const num = (id: UUID) => {
    const p = byId.get(id);
    return p ? playerNumber(p, profile) : undefined;
  };
  const tag = (id: UUID) => (
    <span className="inline-flex items-center gap-2">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-base font-extrabold tabular-nums text-[#0b1712]">{num(id) ?? name(id).slice(0, 1)}</span>
      <span className="truncate">{name(id)}</span>
    </span>
  );

  const toggleSound = () => {
    const v = !sound;
    setSound(v);
    try {
      localStorage.setItem(SOUND_KEY, v ? 'on' : 'off');
    } catch {
      // valinta voimassa tämän istunnon
    }
  };

  const field = game && view ? game.segments[view.fieldSeg] : undefined;
  const benchIds = field && lineup ? lineup.present.filter((id) => byId.has(id) && ![field.gk, ...field.def, ...field.mid, ...field.fwd].includes(id)) : [];
  const c = view?.change;
  const banner = !view
    ? null
    : view.due
      ? { cls: 'bg-[#16a34a] text-white anim-due', title: 'VAIHDA NYT', sub: c && view.untilChange !== undefined && view.untilChange < -5 ? `Suunniteltu ${mmss(c.at)} · myöhässä ${mmss(-view.untilChange)}` : `Suunniteltu ${mmss(c?.at ?? 0)}` }
      : c && view.warn
        ? { cls: 'bg-[#f59e0b] text-[#1c1917]', title: `Vaihto ${mmss(view.untilChange ?? 0)}`, sub: `kello ${mmss(c.at)} · valmistele` }
        : c
          ? { cls: 'bg-white/10 text-white', title: `Vaihto ${mmss(view.untilChange ?? 0)}`, sub: `kello ${mmss(c.at)}` }
          : { cls: 'bg-white/10 text-white', title: view.ended ? 'Peli päättyi' : 'Ei enää vaihtoja', sub: view.ended ? '' : 'Kokoonpano pysyy loppuun asti.' };

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex flex-col bg-[#0b1712] text-white [color-scheme:dark]"
      role="dialog"
      aria-modal="true"
      aria-label="Pelikello"
      style={{ paddingTop: 'max(env(safe-area-inset-top), var(--titlebar-h, 0px))', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {/* Yläpalkki: peli ja sulkeminen */}
      <div className="flex items-center gap-2 px-3 pt-2">
        <select
          className="min-h-11 min-w-0 flex-1 truncate rounded-xl bg-white/10 px-3 text-sm font-semibold text-white disabled:opacity-60"
          value={gi}
          disabled={running || games.length < 2}
          onChange={(e) => {
            fired.current.clear();
            update(() => newClock(Number(e.target.value)));
          }}
          aria-label="Peli"
        >
          {games.map((_, i) => (
            <option key={i} value={i} className="text-black">
              {labels[i] ?? `Peli ${i + 1}`}
            </option>
          ))}
        </select>
        <button type="button" onClick={onClose} className="press min-h-11 rounded-xl px-4 text-sm font-semibold text-white ring-1 ring-white/30">
          Sulje
        </button>
      </div>

      {!lineup || !playersRaw ? (
        <p className="m-auto text-white/70">{lineup === undefined || !playersRaw ? 'Ladataan…' : ''}</p>
      ) : !game || !view ? (
        <p className="m-auto px-6 text-center text-white/80">Peluutusta ei ole vielä laskettu. Tee suunnitelma ensin Peluutus-näkymässä.</p>
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
            {/* Peliaika */}
            <div className="pt-2 text-center">
              <div className="font-display text-[clamp(4.5rem,24vw,10rem)] font-semibold leading-none tabular-nums" aria-live="off">
                {mmss(view.t)}
              </div>
              <div className="mt-1 text-sm text-white/70">
                / {mmss(view.total)} · jakso {view.seg + 1}/{game.segments.length}
                {!running && !view.ended ? ' · kello pysäytetty' : ''}
              </div>
            </div>

            {/* Vaihto */}
            <section className="mt-4 overflow-hidden rounded-3xl bg-white/[0.06] ring-1 ring-white/10" aria-live="polite">
              {banner && (
                <div className={`px-4 py-3 ${banner.cls}`}>
                  <div className="font-display text-[clamp(2rem,10vw,3.4rem)] font-bold leading-none tabular-nums">{banner.title}</div>
                  {banner.sub && <div className="mt-1 text-sm font-semibold opacity-90">{banner.sub}</div>}
                </div>
              )}
              {c && (
                <div className="space-y-3 p-4 text-xl font-semibold">
                  {c.change.ins.length > 0 && (
                    <div>
                      <div className="mb-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#4ade80]">Sisään</div>
                      <ul className="space-y-2">
                        {c.change.ins.map((x) => (
                          <li key={x.id} className="flex items-center justify-between gap-3">
                            {tag(x.id)}
                            <span className="shrink-0 rounded-lg bg-[#4ade80] px-2 py-0.5 text-base font-extrabold text-[#052e16]" title={ROLE_LONG[x.role]}>
                              {POSITION_SHORT[x.role]}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {c.change.outs.length > 0 && (
                    <div>
                      <div className="mb-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#f87171]">Ulos</div>
                      <ul className="space-y-2">
                        {c.change.outs.map((id) => (
                          <li key={id}>{tag(id)}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {c.change.moves.length > 0 && (
                    <div>
                      <div className="mb-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#fbbf24]">Paikka vaihtuu</div>
                      <ul className="space-y-2">
                        {c.change.moves.map((m) => (
                          <li key={m.id} className="flex items-center justify-between gap-3">
                            {tag(m.id)}
                            <span className="shrink-0 text-base font-bold text-white/85">
                              {POSITION_SHORT[m.from]} → {POSITION_SHORT[m.to]}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Kentällä nyt */}
            {field && (
              <section className="mt-4 rounded-2xl bg-white/[0.04] p-3 text-sm text-white/85" aria-label="Kentällä nyt">
                <div className="mb-1 text-xs font-bold uppercase tracking-[0.16em] text-white/60">Kentällä nyt</div>
                <ul className="space-y-0.5">
                  {field.gk && (
                    <li>
                      <span className="inline-block w-8 font-bold text-white/60">MV</span>
                      {num(field.gk) !== undefined ? `${num(field.gk)} ` : ''}
                      {name(field.gk)}
                    </li>
                  )}
                  {LINES.filter((l) => field[l].length).map((l) => (
                    <li key={l}>
                      <span className="inline-block w-8 font-bold text-white/60">{POSITION_SHORT[l]}</span>
                      {field[l].map((id) => `${num(id) !== undefined ? `${num(id)} ` : ''}${name(id)}`).join(', ')}
                    </li>
                  ))}
                  {benchIds.length > 0 && (
                    <li className="text-white/60">
                      <span className="inline-block w-8 font-bold">–</span>
                      {benchIds.map((id) => name(id)).join(', ')}
                    </li>
                  )}
                </ul>
              </section>
            )}
          </div>

          {/* Ohjaimet */}
          <div className="space-y-2 border-t border-white/10 bg-[#0b1712] px-4 pb-3 pt-3">
            {c && (view.due || view.warn) && (
              <button
                type="button"
                onClick={() => update((s) => ackChange(s, c.toSeg))}
                className="press min-h-16 w-full rounded-2xl bg-[#22c55e] text-xl font-extrabold text-[#052e16] shadow-lg"
              >
                Vaihto tehty ✓
              </button>
            )}
            {view.ended && gi + 1 < games.length && (
              <button
                type="button"
                onClick={() => {
                  fired.current.clear();
                  update(() => newClock(gi + 1));
                }}
                className="press min-h-14 w-full rounded-2xl bg-white text-lg font-bold text-[#0b1712]"
              >
                Seuraava peli: {labels[gi + 1] ?? `Peli ${gi + 2}`}
              </button>
            )}
            <div className="grid grid-cols-[1fr_auto_auto] gap-2">
              <button
                type="button"
                disabled={view.ended}
                onClick={() => update((s) => (s.runningSince === null ? startClock(s, Date.now()) : pauseClock(s, Date.now())))}
                className={`press min-h-14 rounded-2xl text-lg font-bold disabled:opacity-50 ${running ? 'bg-white/15 text-white' : 'bg-white text-[#0b1712]'}`}
              >
                {running ? 'Tauko' : view.t > 0 ? 'Jatka' : 'Käynnistä'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!confirmReset) {
                    setConfirmReset(true);
                    window.setTimeout(() => setConfirmReset(false), 4000);
                    return;
                  }
                  setConfirmReset(false);
                  fired.current.clear();
                  update((s) => newClock(s.game));
                }}
                className={`press min-h-14 rounded-2xl px-4 text-sm font-semibold ${confirmReset ? 'bg-[#dc2626] text-white' : 'text-white ring-1 ring-white/30'}`}
              >
                {confirmReset ? 'Vahvista' : 'Alkuun'}
              </button>
              <button type="button" onClick={toggleSound} aria-pressed={sound} className="press min-h-14 rounded-2xl px-4 text-sm font-semibold text-white ring-1 ring-white/30">
                {sound ? 'Ääni päällä' : 'Ääni pois'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}
