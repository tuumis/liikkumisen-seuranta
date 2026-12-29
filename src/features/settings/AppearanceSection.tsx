import { Button, Card } from '../../ui/components';
import { Segmented } from '../../ui/controls';
import { playSound, soundsSupported, useSoundsEnabled } from '../../ui/sound';
import type { Profile } from '../../domain/types';
import { heroThemeFor, patternSampleProps, saveHeroPattern, saveHeroTheme, swatchStyle } from '../week/HeroThemePicker';
import { Art } from '../../ui/Art';
import type { ArtName } from '../../ui/artwork';
import { ACCENT_THEMES, ART_STYLES, BACKGROUNDS, FONT_CHOICES, HERO_PATTERNS, HERO_THEMES, useIsDark, setArtStyle, useAccent, useArtStyle, useBackground, useFontChoice, useThemeChoice, type BackgroundId, type ThemeChoice } from '../../ui/theme';
import { useRef, useState } from 'react';
import { resizeBackground } from '../../ui/image';
import { useToast } from '../../ui/Toast';
import { Switch } from './DesktopSection';


export function AppearanceSection({ name }: { name?: string }) {
  const [choice, setChoice] = useThemeChoice();
  const [accent, setAccent] = useAccent();
  const [sounds, setSounds] = useSoundsEnabled();
  return (
    <div className="space-y-5">
      <Card title="Vaalea vai tumma">
        <Segmented<ThemeChoice>
          label="Teema"
          value={choice}
          onChange={setChoice}
          options={[
            { value: 'system', label: 'Järjestelmä' },
            { value: 'light', label: 'Vaalea' },
            { value: 'dark', label: 'Tumma' },
          ]}
        />
        <p className="mt-2 text-xs text-slate-500">Oletus on vaalea. "Järjestelmä" seuraa laitteen asetusta. Valinta koskee vain tätä laitetta.</p>
      </Card>

      <Card title="Väriteema">
        <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Väriteema">
          {ACCENT_THEMES.map((t) => {
            const on = accent === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setAccent(t.id)}
                className={`press card-interactive flex items-center gap-3 rounded-[1.25rem] p-3 text-left ${on ? 'bg-[var(--surface-raised)] shadow-md ring-2 ring-green-700' : 'card'}`}
              >
                <span className="relative flex size-14 shrink-0 overflow-hidden rounded-2xl shadow-sm" aria-hidden>
                  <span className="h-full w-1/2" style={{ background: t.swatch[0] }} />
                  <span className="flex h-full w-1/2 flex-col">
                    <span className="h-1/2" style={{ background: t.swatch[1] }} />
                    <span className="h-1/2" style={{ background: t.swatch[2] }} />
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-base font-semibold text-slate-900">{t.label}</span>
                  <span className="block text-xs text-slate-500">{t.text}</span>
                </span>
                {on && (
                  <span className="anim-pop flex size-7 items-center justify-center rounded-full bg-green-700 text-white" aria-hidden>
                    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round">
                      <path d="m5 12.5 4.2 4.2L19 7" />
                    </svg>
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-slate-500">Väriteema vaihtaa korostevärit, navigaation ja kaavioiden pääsävyn. Kaaviovärit on tarkistettu erottuviksi myös värisokeille.</p>
      </Card>

      <ArtStyleCard />

      <FontCard name={name} />

      <BackgroundCard />

      {soundsSupported() && (
        <Card title="Äänet">
          <Switch
            on={sounds}
            onChange={setSounds}
            label="Äänet"
            text="Lyhyt, hiljainen ääni, kun kuittaat kerran tehdyksi, kun Kuittaa kerrat -lista tyhjenee ja kun päivän tavoite tai viikon suositus täyttyy. iPhonella äänetön tila hiljentää äänet. Valinta koskee vain tätä laitetta."
          />
          {sounds && (
            <div className="flex flex-wrap gap-2 pt-1">
              <Button variant="secondary" onClick={() => playSound('confirm')}>
                Kuittaus
              </Button>
              <Button variant="secondary" onClick={() => playSound('allDone')}>
                Kaikki kuitattu
              </Button>
              <Button variant="secondary" onClick={() => playSound('goal')}>
                Tavoite täyttyi
              </Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}

const CHECK = (
  <span className="anim-pop absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-green-700 text-white shadow" aria-hidden>
    <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 12.5 4.2 4.2L19 7" />
    </svg>
  </span>
);

/** Sovelluksen tausta (17.11.2026): piirretyt taustat (vaalea ja tumma) ja oma kuva himmennettynä, vain tällä laitteella. */
const ART_SAMPLES: ArtName[] = ['ball', 'school', 'bike', 'swim', 'gym', 'good'];

/** Kuvatyyli (1.1.220): lajien ja fiilisten kuvien piirtotapa, jokainen vaihtoehto omilla kuvillaan. */
function ArtStyleCard() {
  const style = useArtStyle();
  return (
    <Card title="Lajien kuvat">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Lajien kuvat">
        {ART_STYLES.map((s) => {
          const on = style === s.id;
          return (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setArtStyle(s.id)}
              className={`press card-interactive relative flex min-w-0 flex-col gap-2.5 rounded-[1.25rem] p-3 text-left sm:p-4 ${on ? 'bg-[var(--surface-raised)] shadow-md ring-2 ring-green-700' : 'card'}`}
            >
              <span className="text-sm font-semibold text-slate-900">{s.label}</span>
              {/* Merkki reunan päällä, jotta kortin asettelu ei muutu valittaessa. */}
              {on && <span className="absolute -top-2 right-3 rounded-full bg-green-700 px-2 py-0.5 text-2xs font-bold text-white">Käytössä</span>}
              <span className="grid w-full max-w-32 grid-cols-3 gap-1.5" aria-hidden>
                {ART_SAMPLES.map((name) => (
                  <span key={name} className="art-ink art-tile flex aspect-square items-center justify-center rounded-2xl bg-[var(--surface-sage)] text-lg">
                    <Art name={name} artStyle={s.id} />
                  </span>
                ))}
              </span>
              <span className="block text-xs leading-snug text-slate-500">{s.text}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-slate-500">
        Koskee lajien, kalenterin tapahtumien ja fiilisten kuvia. Itse lisättyjen lajien emojit ja omat kuvat pysyvät ennallaan. Valinta koskee vain tätä laitetta.
      </p>
    </Card>
  );
}

/** Fonttivalinta (25.11.2026): jokainen vaihtoehto näytetään omalla fontillaan. */
function FontCard({ name }: { name?: string }) {
  const [font, setFont] = useFontChoice();
  return (
    <Card title="Fontti">
      <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Fontti">
        {FONT_CHOICES.map((f) => {
          const on = font === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setFont(f.id)}
              className={`press card-interactive flex flex-col gap-2 rounded-[1.25rem] p-4 text-left ${on ? 'bg-[var(--surface-raised)] shadow-md ring-2 ring-green-700' : 'card'}`}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">{f.label}</span>
                {on && <span className="rounded-full bg-green-700 px-2 py-0.5 text-2xs font-bold text-white">Käytössä</span>}
              </span>
              <span
                className="block truncate text-xl leading-tight text-slate-900"
                style={{ fontFamily: f.display, fontWeight: f.id === 'sport' ? 400 : 600, letterSpacing: f.id === 'sport' ? '0.01em' : '-0.015em', fontSynthesis: 'none' }}
              >
                Viikko{name ? ` · ${name}` : ''}
              </span>
              <span className="flex items-baseline gap-1.5 text-slate-800">
                <span className="text-3xl leading-none tabular-nums" style={{ fontFamily: f.display, fontWeight: f.id === 'sport' ? 400 : 600, fontSynthesis: 'none' }}>
                  18,1
                </span>
                <span className="text-sm" style={{ fontFamily: f.sans }}>
                  h liikuntaa
                </span>
              </span>
              <span className="block text-xs leading-snug text-slate-500" style={{ fontFamily: f.sans }}>
                {f.text}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-slate-500">Fontti koskee otsikoita, lukuja ja tekstiä koko sovelluksessa tällä laitteella. Jakokuvilla on omat tyylinsä.</p>
    </Card>
  );
}

function BackgroundCard() {
  const toast = useToast();
  const b = useBackground();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const tile = (on: boolean) =>
    `press card-interactive relative flex flex-col overflow-hidden rounded-2xl text-left ring-1 ${on ? 'ring-2 ring-green-700 shadow-md' : 'ring-[var(--line)]'}`;

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      b.setPhoto(await resizeBackground(file));
      toast('Taustakuva asetettu', undefined, 'success');
    } catch (e) {
      const quota = e instanceof DOMException && /quota/i.test(e.name + e.message);
      toast(quota ? 'Kuva on liian suuri tämän laitteen muistiin. Kokeile pienempää kuvaa.' : e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  }

  const choose = (id: BackgroundId) => b.setBackground(id);
  return (
    <Card title="Tausta">
      <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-5" role="radiogroup" aria-label="Tausta">
        {BACKGROUNDS.map((t) => {
          const on = b.bg === t.id;
          return (
            <button key={t.id} type="button" role="radio" aria-checked={on} onClick={() => choose(t.id)} className={tile(on)}>
              <span className="bg-sample block h-20 w-full" data-bg-sample={t.id} aria-hidden />
              <span className="bg-[var(--surface)] px-2.5 py-1.5 text-sm font-semibold text-slate-900">{t.label}</span>
              {on && CHECK}
            </button>
          );
        })}
        <button
          type="button"
          role="radio"
          aria-checked={b.bg === 'photo'}
          onClick={() => (b.photo ? choose('photo') : input.current?.click())}
          className={tile(b.bg === 'photo')}
          disabled={busy}
        >
          {b.photo ? (
            <span className="bg-sample block h-20 w-full" data-bg-sample="photo" aria-hidden />
          ) : (
            <span className="flex h-20 w-full items-center justify-center bg-[var(--surface-sunk)] text-2xl text-slate-400" aria-hidden>
              +
            </span>
          )}
          <span className="bg-[var(--surface)] px-2.5 py-1.5 text-sm font-semibold text-slate-900">{busy ? 'Ladataan…' : 'Oma kuva'}</span>
          {b.bg === 'photo' && CHECK}
        </button>
      </div>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} aria-label="Taustakuva: valitse tiedosto" />

      {b.photo && (
        <div className="mt-4 space-y-3 rounded-2xl bg-[var(--surface-sunk)] p-3">
          {b.bg === 'photo' && (
            <label className="block">
              <span className="flex items-center justify-between text-sm font-medium text-slate-700">
                Himmennys <span className="tabular-nums text-slate-500">{b.dim} %</span>
              </span>
              <input type="range" min={30} max={90} step={5} value={b.dim} onChange={(e) => b.setDim(Number(e.target.value))} className="mt-1 w-full accent-green-700" aria-label="Taustakuvan himmennys" />
              <span className="block text-xs text-slate-500">Mitä suurempi himmennys, sitä paremmin teksti ja kaaviot erottuvat kuvan päältä.</span>
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => input.current?.click()} disabled={busy}>
              Vaihda kuva
            </Button>
            <Button variant="secondary" onClick={() => b.setPhoto(undefined)} disabled={busy}>
              Poista kuva
            </Button>
          </div>
        </div>
      )}
      <p className="mt-3 text-xs text-slate-500">
        Piirretyillä taustoilla on vaalea ja tumma versio. Oma kuva tallentuu vain tälle laitteelle: se ei siirry synkronoinnissa eikä varmuuskopiossa. Valinta koskee vain tätä laitetta.
      </p>
    </Card>
  );
}

/** Viikon pääkortin teema valitulle profiilille (24.11.2026; Asetukset → Henkilö → Viikko-näkymä 24.12.2026), erikseen vaalealle ja tummalle tilalle. */
export function HeroThemeCard({ profile }: { profile: Profile }) {
  const dark = useIsDark();
  return (
    <Card title={`Viikon pääkortti · ${profile.name}`}>
      <p className="-mt-1 mb-3 text-sm text-slate-600">
        Viikko-näkymän pääkortin väri tälle profiilille, erikseen vaalealle ja tummalle tilalle, sekä kuvio, joka on sama molemmissa. Sama
        ulkoasu on jalkapallon kausikortissa. Pikavalinta on kortin kulman paletti-painikkeessa. Jos tummalle tilalle ei ole valittu omaa
        väriä, käytetään vaalean tilan väriä.
      </p>
      <div className="space-y-4">
        {([false, true] as const).map((d) => (
          <HeroThemeRow key={String(d)} profile={profile} dark={d} active={d === dark} />
        ))}
        <HeroPatternRow profile={profile} dark={dark} />
      </div>
    </Card>
  );
}

/** Kortin kuvio (29.12.2026): sama molemmissa tiloissa; näytteet käytössä olevan tilan värillä. */
function HeroPatternRow({ profile, dark }: { profile: Profile; dark: boolean }) {
  const theme = heroThemeFor(profile, dark);
  const current = profile.heroPattern ?? 'none';
  const pitch = theme === 'pitch' || heroThemeFor(profile, !dark) === 'pitch';
  return (
    <div>
      <div className="mb-2 text-sm font-semibold text-slate-900">Kuvio</div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-2.5 xl:grid-cols-5" role="radiogroup" aria-label={`Viikon pääkortin kuvio, ${profile.name}`}>
        {HERO_PATTERNS.map((t) => {
          const on = current === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => void saveHeroPattern(profile, t.id)}
              className={`press card-interactive min-w-0 rounded-[1.25rem] p-2 text-left ${on ? 'bg-[var(--surface-raised)] shadow-md ring-2 ring-green-700' : 'card'}`}
            >
              <span className="pattern-sample block h-14 w-full rounded-xl" {...patternSampleProps(t.id, theme === 'pitch' ? 'app' : theme, profile)} aria-hidden />
              <span className="mt-1.5 block px-1 text-sm font-semibold leading-tight text-slate-900">{t.label}</span>
            </button>
          );
        })}
      </div>
      {pitch && <p className="mt-2 text-xs text-slate-500">Nurmi-kortissa on oma kenttäkuvionsa, joten valittu kuvio ei näy siinä.</p>}
    </div>
  );
}

function HeroThemeRow({ profile, dark, active }: { profile: Profile; dark: boolean; active: boolean }) {
  const current = heroThemeFor(profile, dark);
  const label = dark ? 'Tumma tila' : 'Vaalea tila';
  const inherited = dark && !profile.heroThemeDark;
  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline gap-x-2 text-sm">
        <span className="font-semibold text-slate-900">{label}</span>
        {active && <span className="text-xs text-slate-500">käytössä nyt</span>}
        {inherited && <span className="text-xs text-slate-500">sama kuin vaalea tila</span>}
      </div>
      <div className="grid gap-2 min-[360px]:grid-cols-2 sm:gap-2.5 xl:grid-cols-3" role="radiogroup" aria-label={`Viikon pääkortin teema, ${profile.name}, ${label.toLowerCase()}`}>
        {HERO_THEMES.map((t) => {
          const on = current === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => void saveHeroTheme(profile, t.id, dark)}
              className={`press card-interactive flex min-w-0 items-center gap-2 rounded-[1.25rem] p-2 text-left sm:gap-2.5 sm:p-2.5 ${on ? 'bg-[var(--surface-raised)] shadow-md ring-2 ring-green-700' : 'card'}`}
            >
              <span className="size-8 shrink-0 rounded-xl shadow-sm sm:size-10" style={swatchStyle(t.id, profile)} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block font-display text-sm font-semibold leading-tight text-slate-900 sm:text-base">{t.label}</span>
                <span className="block text-xs leading-snug text-slate-500">{t.text}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
