// Viikon pääkortin teema (24.11.2026): pikavalitsin kortin alakulmassa ja sama valinta Asetuksissa.
// Valinta tallennetaan profiiliin (Profile.heroTheme, tummalle tilalle heroThemeDark), joten se on
// profiilikohtainen ja synkronoituu. Pikavalinta muuttaa sen tilan teemaa, joka on käytössä.

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { HeroPattern, HeroTheme, Profile } from '../../domain/types';
import { repo } from '../../db/repositories';
import { ACCENT_THEMES, getAccent, HERO_PATTERNS, HERO_THEMES, useIsDark } from '../../ui/theme';
import { IconPalette } from '../../ui/icons';

/** Tilan teema: tumma tila ilman omaa valintaa käyttää vaalean tilan teemaa. */
export function heroThemeFor(profile: Profile, dark: boolean): HeroTheme {
  return (dark ? (profile.heroThemeDark ?? profile.heroTheme) : profile.heroTheme) ?? 'app';
}

/** Kortin kuvio (29.12.2026). Nurmi-teemalla on oma kenttäkuvionsa, joten valittu kuvio ei piirry sen päälle. */
export function heroPatternFor(profile: Pick<Profile, 'heroPattern'>, theme: HeroTheme): HeroPattern | undefined {
  return theme === 'pitch' ? undefined : profile.heroPattern;
}

/** Kortin data-hero- ja data-pattern-attribuutit sekä profiilivärin muuttuja (WeekHero, FootballHero). */
export function heroThemeProps(profile: Profile, dark: boolean): { 'data-hero'?: string; 'data-pattern'?: string; style: Record<string, string> } {
  const t = heroThemeFor(profile, dark);
  return { 'data-hero': t && t !== 'app' ? t : undefined, 'data-pattern': heroPatternFor(profile, t), style: { '--hero-profile': profile.color } };
}

/** Teeman näyte: profiilin värille tummennettu profiilin väri. */
export function swatchStyle(id: HeroTheme, profile: Profile): React.CSSProperties {
  const t = HERO_THEMES.find((x) => x.id === id)!;
  if (id === 'profile') {
    return { background: `color-mix(in oklab, ${profile.color} 52%, #0b1015)` };
  }
  if (id === 'app') {
    // Kortin sisällä --hero-from on valitun teeman arvo, joten näyte tehdään väriteeman väristä.
    const c = (ACCENT_THEMES.find((a) => a.id === getAccent()) ?? ACCENT_THEMES[0]).swatch[0];
    return { background: c };
  }
  return { background: t.swatch, boxShadow: id === 'morning' ? 'inset 0 0 0 1px rgb(60 50 30 / 0.2)' : undefined };
}

/** Tallennus tilan mukaan; tummalle tilalle myös 'app' erikseen (muuten se seuraisi vaaleaa). */
export function saveHeroTheme(profile: Profile, id: HeroTheme, dark: boolean): Promise<void> {
  if (dark) return repo.updateProfile(profile.id, { heroThemeDark: id });
  return repo.updateProfile(profile.id, { heroTheme: id === 'app' ? undefined : id });
}

/** Kuvio on sama vaaleassa ja tummassa tilassa; "Ei kuviota" poistaa kentän. */
export function saveHeroPattern(profile: Profile, id: HeroPattern | 'none'): Promise<void> {
  return repo.updateProfile(profile.id, { heroPattern: id === 'none' ? undefined : id });
}

/** Kuvion näyte nykyisen teeman värillä (Aamu-kortilla tumma viiva). */
export function patternSampleProps(id: HeroPattern | 'none', theme: HeroTheme, profile: Profile): { 'data-pattern'?: string; style: React.CSSProperties } {
  return { 'data-pattern': id === 'none' ? undefined : id, style: { ...swatchStyle(theme, profile), ['--sample-ink' as string]: theme === 'morning' ? '#1d3340' : '#ffffff' } };
}

/** Paletti-painike kortin oikeassa alakulmassa. Väri ja kuvio valitaan ikkunassa, joka on kortin ulkopuolella (portaali),
    jottei matala kortti leikkaa sitä. */
export function HeroThemePicker({ profile }: { profile: Profile }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<React.CSSProperties>({ visibility: 'hidden' });
  const dark = useIsDark();
  const current = heroThemeFor(profile, dark);

  // Painikkeen alapuolelle, jotta kortti näkyy valitessa; ylös, jos alhaalla ei ole tilaa (puhelimella alapalkki). Vieritys sulkee ikkunan.
  useLayoutEffect(() => {
    if (!open || !button.current || !panel.current) return;
    const r = button.current.getBoundingClientRect();
    const h = panel.current.offsetHeight;
    const width = document.documentElement.clientWidth;
    const right = Math.max(12, Math.min(width - r.right, width - panel.current.offsetWidth - 12));
    const floor = window.innerHeight - (window.innerWidth < 1024 ? 96 : 12);
    const below = r.bottom + 8;
    setPos({ right, top: below + h <= floor ? below : Math.max(8, r.top - h - 8) });
    panel.current.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!button.current?.contains(t) && !panel.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus({ preventScroll: true });
    };
    const onScroll = () => setOpen(false);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [open]);

  return (
    <div className="shrink-0">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Kortin väri ja kuvio"
        title="Kortin väri ja kuvio"
        className={`press hit flex size-8 items-center justify-center rounded-full text-[var(--hero-ink)] transition-colors hover:bg-[var(--hero-glass-strong)] ${open ? 'bg-[var(--hero-glass-strong)]' : 'opacity-75 hover:opacity-100'}`}
      >
        <IconPalette size="1.05rem" />
      </button>
      {open && createPortal(
        <div ref={panel} style={pos} role="dialog" aria-label="Kortin väri ja kuvio" className="fixed z-50 w-max max-w-[calc(100vw-1.5rem)] rounded-2xl bg-[var(--surface-raised)] p-3 text-slate-900 shadow-lg ring-1 ring-black/5">
          <div className="mb-2 text-xs font-semibold text-slate-600">Väri · {profile.name} · {dark ? 'tumma tila' : 'vaalea tila'}</div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Kortin väri, ${profile.name}, ${dark ? 'tumma tila' : 'vaalea tila'}`}>
            {HERO_THEMES.map((t) => {
              const on = current === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={t.label}
                  title={t.label}
                  onClick={() => void saveHeroTheme(profile, t.id, dark)}
                  className={`press size-9 rounded-full ${on ? 'ring-2 ring-slate-900 ring-offset-2 ring-offset-[var(--surface-raised)]' : ''}`}
                  style={swatchStyle(t.id, profile)}
                />
              );
            })}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">{HERO_THEMES.find((t) => t.id === current)?.label}</div>
          <div className="mb-2 mt-3 text-xs font-semibold text-slate-600">Kuvio</div>
          {current === 'pitch' ? (
            <p className="text-xs text-slate-500">Nurmessa on jo oma kenttäkuvio.</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Kortin kuvio, ${profile.name}`}>
                {HERO_PATTERNS.map((t) => {
                  const on = (profile.heroPattern ?? 'none') === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      aria-label={t.label}
                      title={t.label}
                      onClick={() => void saveHeroPattern(profile, t.id)}
                      className={`press pattern-sample size-9 rounded-xl ${on ? 'ring-2 ring-slate-900 ring-offset-2 ring-offset-[var(--surface-raised)]' : ''}`}
                      {...patternSampleProps(t.id, current, profile)}
                    />
                  );
                })}
              </div>
              <div className="mt-1.5 text-xs text-slate-500">{HERO_PATTERNS.find((t) => t.id === (profile.heroPattern ?? 'none'))?.label}</div>
            </>
          )}
          <div className="mt-2 text-2xs text-slate-500">Myös Asetukset → Viikko-näkymä</div>
        </div>,
        document.body,
      )}
    </div>
  );
}
