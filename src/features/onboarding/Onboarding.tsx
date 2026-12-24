// Ensikäynnistys (SPEC 12, 16): tervetulosivu perustietoineen ja sen jälkeen enintään neljä ohitettavaa
// vaihetta: 1 profiili, 2 viikkopohja, 3 perusarvio, 4 laitteen rooli ja asennusohje.
// "Tuo tiedot" ohittaa vaiheet 1–3 (vahvistettu tulkinta). PC:llä koko näytön levyinen asettelu.

import { EmojiArt } from '../../ui/Art';
import { useState, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { activityTypeId } from '../../domain/ids';
import type { Category, Profile, Weekday } from '../../domain/types';
import type { QuickPrefill } from '../../domain/quickCheck';
import { setQuickPrefill, useQuickPrefill } from '../landing/quickPrefill';
import { useToast } from '../../ui/Toast';
import { mergeAnyFile } from '../../db/backup';
import { repo, type DeviceRole } from '../../db/repositories';
import { db } from '../../db/schema';
import { requestPersistentStorage } from '../../db/storage';
import { ESTIMATE_DEFAULT_TYPE_KEY, estimateSuggestions } from '../../seed/activityTypes';
import { recommendationGroup } from '../../domain/groups';
import { presetText } from '../../domain/intensity';
import { Button, Card } from '../../ui/components';
import { today } from '../../ui/today';
import { ProfileForm } from '../settings/ProfileForm';
import { DEFAULT_HERO_DARK } from '../../ui/theme';
import { TemplateSection } from '../settings/TemplateSection';
import { InstallHint, isStandalone } from '../settings/InstallHint';
import { currentInstallPlatform, INSTALL_GUIDE } from '../settings/install';
import { useInstallPrompt } from '../desktop/settings';
import { pickTextFile } from '../sync/fileIO';
import { summaryText } from '../sync/useSync';
import { IconCheck, IconChevronLeft, IconImport, IconLock, IconSync } from '../../ui/icons';
import { useEnterDemo } from '../../demo/DemoBanner';
import { backToLanding } from '../landing/AccessGate';

type Step = 0 | 1 | 2 | 3 | 4;

type StepInfo = { n: Exclude<Step, 0>; title: string; text: string; short: string };
/** `short`: tervetulosivun kaksipalstainen luettelo PC:llä (27.11.2026). Ennen profiilia tekstit koskevat kaikkia ikiä. */
const STEPS: StepInfo[] = [
  { n: 1, title: 'Profiili', text: 'Nimi ja syntymävuosi: niistä valitaan ikäryhmän liikkumissuositus.', short: 'Nimi ja syntymävuosi: ikäryhmän suositus.' },
  { n: 2, title: 'Viikkorytmi', text: 'Toistuvat harrastukset, treenit ja koululiikunta. Niistä tulee suunniteltuja kertoja, jotka kuittaat viikolla.', short: 'Toistuvat harrastukset ja treenit.' },
  { n: 3, title: 'Arkiliikunta', text: 'Arvio liikkumisesta, jota ei kirjata kerta kerralta: lapsella esim. välitunnit ja koulumatkat, aikuisella työmatkat ja kävely.', short: 'Välitunnit, koulu- ja työmatkat, kävely.' },
  { n: 4, title: 'Laite', text: 'PC vai puhelin, ja miten sovellus asennetaan kotinäytölle.', short: 'PC vai puhelin, asennus kotinäytölle.' },
];
/** Profiilin luonnin jälkeen vaiheet kerrotaan ikäryhmän sanoin (8.12.2026: aikuiselle ei välitunteja). */
function stepsFor(profile: Profile | undefined): StepInfo[] {
  if (!profile) return STEPS;
  const g = recommendationGroup(profile, today());
  const own: Partial<Record<number, Pick<StepInfo, 'text' | 'short'>>> =
    g === 'adult'
      ? {
          2: { text: 'Toistuvat liikuntakerrat, esim. kuntosali tai lenkki. Niistä tulee suunniteltuja kertoja, jotka kuittaat viikolla.', short: 'Toistuvat liikuntakerrat.' },
          3: { text: 'Arvio työ- ja asiointimatkoista, kävelystä sekä koti- ja pihatöistä, joita ei kirjata kerta kerralta.', short: 'Työmatkat, kävely, koti- ja pihatyöt.' },
        }
      : g === 'early_years'
        ? { 3: { text: 'Arvio päiväkodista, päiväkotimatkoista ja leikistä, joita ei kirjata kerta kerralta.', short: 'Päiväkoti, matkat, leikki.' } }
        : { 3: { text: 'Arvio välitunneista, koulumatkoista ja leikistä, joita ei kirjata kerta kerralta.', short: 'Välitunnit, koulumatkat, leikki.' } };
  return STEPS.map((s) => ({ ...s, ...own[s.n] }));
}

export function Onboarding({ onDone }: { onDone: (profileId?: string) => void }) {
  const [step, setStep] = useState<Step>(0);
  const [profile, setProfile] = useState<Profile>();
  const [message, setMessage] = useState<string>();
  const [error, setError] = useState<string>();
  // Arkiliikunnan tallennetut arvot: Takaisin-painikkeella palattaessa vaihe näyttää ne (27.11.2026).
  const [savedEstimates, setSavedEstimates] = useState<EstimateValues>();
  // Alkusivun pikatestin vastaukset (vain muistissa): ikä, harrastukset ja arkiliikunta valmiiksi.
  // Päivittyy, jos pikatesti tehdään Etusivulle-painikkeen kautta kesken aloituksen (8.12.2026).
  const prefill = useQuickPrefill();

  async function finish() {
    setQuickPrefill(undefined);
    await repo.setMeta('onboarded', true);
    onDone(profile?.id);
  }

  async function importFromPc() {
    setError(undefined);
    // Tiedostonvalitsin avataan heti napautuksesta (3.12.2026): iOS Safari ei avaa sitä, jos ennen avausta
    // odotetaan jotain (aiemmin laiteroolin tallennus), vaan painikkeesta ei tapahtunut mitään.
    const f = await pickTextFile();
    if (!f) return;
    try {
      await repo.setDeviceRole('phone');
      const s = await mergeAnyFile(db, f.text, await repo.deviceId());
      setMessage(`Tiedot tuotu PC:ltä. ${summaryText(s)}.`);
      const first = (await repo.listProfiles())[0];
      if (first) setProfile(first);
      setStep(4);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  if (step === 0) return <Welcome onStart={() => setStep(1)} onImport={importFromPc} onSkip={finish} error={error} fromQuiz={prefill?.kind} />;

  const steps = stepsFor(profile);
  const current = steps[step - 1];
  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 lg:px-10 lg:py-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold text-slate-900 lg:text-2xl">Liikkumisen seuranta</h1>
          {/* PC:llä vaihe näkyy vasemman reunan luettelossa (tiivistys 27.11.2026). */}
          <p className="text-xs text-slate-500 lg:hidden">
            Aloitus · vaihe {step}/4 · {current.title}
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-1">
          <Button variant="ghost" onClick={backToLanding}>
            Etusivulle
          </Button>
          <Button variant="ghost" onClick={finish}>
            Ohita kaikki
          </Button>
        </span>
      </div>
      {/* Puhelin: etenemispalkki; PC: vaiheluettelo vasemmalla. */}
      <div className="mt-3 flex gap-1.5 lg:hidden" aria-hidden>
        {steps.map((x) => (
          <span key={x.n} className={`h-1.5 flex-1 rounded-full ${x.n <= step ? 'bg-green-700' : 'bg-slate-200'}`} />
        ))}
      </div>

      <div className="mt-5 lg:mt-4 lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:items-start lg:gap-8">
        <aside className="hidden lg:block">
          <ol className="space-y-1" aria-label="Aloituksen vaiheet">
            {steps.map((x) => {
              const done = x.n < step;
              const on = x.n === step;
              return (
                <li key={x.n} className={`flex gap-3 rounded-2xl p-3 ${on ? 'bg-[var(--surface-raised)] shadow-sm ring-1 ring-slate-200' : ''}`} aria-current={on ? 'step' : undefined}>
                  <span
                    className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold ${done ? 'bg-green-700 text-white' : on ? 'bg-slate-900 text-white' : 'bg-[var(--surface-sunk)] text-slate-500'}`}
                  >
                    {done ? <IconCheck size="1rem" strokeWidth={2.5} /> : x.n}
                  </span>
                  <span className="min-w-0">
                    <span className={`block text-sm font-semibold ${on ? 'text-slate-900' : 'text-slate-600'}`}>{x.title}</span>
                    {on && <span className="mt-0.5 block text-xs leading-snug text-slate-500">{x.text}</span>}
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="mt-4 px-3 text-xs leading-snug text-slate-500">Kaikki vaiheet voi ohittaa ja tehdä myöhemmin Asetuksissa.</p>
          {step === 1 && (
            <div className="mt-4 border-t border-slate-200 px-3 pt-3 text-sm">
              Onko tiedot jo PC:llä?{' '}
              <button type="button" className="font-medium text-green-800 underline" onClick={importFromPc}>
                Tuo tiedot PC:ltä
              </button>
              {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
            </div>
          )}
        </aside>

        <div className="min-w-0 space-y-4">
      {step === 1 && (
        <Card title="Kenen liikkumista seurataan?">
          {prefill && (
            <QuizNote>
              {prefill.kind === 'adult'
                ? `Aikuinen${prefill.football ? ' ja jalkapallo' : ''} on valittu pikatestin vastauksista. Lisää nimi ja syntymävuosi${prefill.over64 ? ', niin 65+ -suositus tulee käyttöön' : ''}.`
                : 'Syntymävuosi, koulun aloitusvuosi ja jalkapallo on täytetty pikatestin vastauksista. Lisää nimi ja tarkista tiedot.'}
            </QuizNote>
          )}
          {/* Takaisin-painikkeella palattaessa lisätyn profiilin muokkaus (27.11.2026). */}
          <ProfileForm
            key={`${profile?.id ?? 'new'}-${prefill ? `${prefill.kind}${prefill.birthYear ?? ''}${prefill.football}` : ''}`}
            wide
            initial={profile}
            defaults={prefill ? { kind: prefill.kind, birthYear: prefill.birthYear, schoolStartYear: prefill.schoolStartYear, football: prefill.football } : undefined}
            onSubmit={async (v) => {
              if (profile) {
                await repo.updateProfile(profile.id, v);
                setProfile((await repo.listProfiles()).find((x) => x.id === profile.id) ?? profile);
              } else {
                const p = await repo.createProfile({ ...v, heroThemeDark: DEFAULT_HERO_DARK });
                void requestPersistentStorage();
                setProfile(p);
              }
              setStep(2);
            }}
            onCancel={() => setStep(2)}
            actions={(saving) => (
              <WizardNav
                onBack={() => setStep(0)}
                onSkip={profile ? undefined : () => setStep(2)}
                next={
                  <Button type="submit" disabled={saving}>
                    {profile ? 'Tallenna ja jatka' : 'Seuraava'}
                  </Button>
                }
              />
            )}
          />
          <div className="mt-4 border-t border-slate-100 pt-3 text-sm lg:hidden">
            Onko tiedot jo PC:llä?{' '}
            <button type="button" className="font-medium text-green-800 underline" onClick={importFromPc}>
              Tuo tiedot PC:ltä
            </button>
            {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
          </div>
        </Card>
      )}

      {step === 2 &&
        (profile ? (
          <>
            {prefill && prefill.hobbies.length > 0 && <QuizHobbies profile={profile} hobbies={prefill.hobbies} />}
            <TemplateSection profile={profile} />
            <WizardNav onBack={() => setStep(1)} next={<Button onClick={() => setStep(3)}>Seuraava</Button>} />
          </>
        ) : (
          <Skipped text="Viikkorytmi lisätään profiilille. Voit tehdä sen myöhemmin Asetuksissa." onBack={() => setStep(1)} onNext={() => setStep(3)} />
        ))}

      {step === 3 &&
        (profile ? (
          <EstimatesStep
            profile={profile}
            prefill={prefill?.estimates}
            saved={savedEstimates}
            onBack={() => setStep(2)}
            onNext={(v) => {
              if (v) setSavedEstimates(v);
              setStep(4);
            }}
          />
        ) : (
          <Skipped text="Perusarviot lisätään profiilille. Voit tehdä sen myöhemmin Asetuksissa." onBack={() => setStep(2)} onNext={() => setStep(4)} />
        ))}

      {step === 4 && <DeviceStep message={message} onBack={() => setStep(3)} onDone={finish} />}
        </div>
      </div>
    </div>
  );
}

/** Tervetulosivu kutsukoodin jälkeen (18.11.2026, alkusivun ilme): mitä aloituksessa tehdään, Aloita, tiedostontuonti sekä
 *  missä tiedot ovat ja miten ne varmuuskopioidaan. Ominaisuuksia ei esitellä uudelleen, koska alkusivu kertoi ne jo. */
function Welcome({ onStart, onImport, onSkip, error, fromQuiz }: { onStart: () => void; onImport: () => void; onSkip: () => void; error?: string; fromQuiz?: 'child' | 'adult' }) {
  const [demoBusy, startDemo] = useEnterDemo();
  return (
    <div className="lp-page">
      <header className="lp-top">
        <div className="lp-wrap flex h-[68px] items-center justify-between gap-4">
          <span className="flex min-w-0 items-center gap-2.5">
            <img src="./favicon.svg" alt="" className="size-[30px] shrink-0" />
            <span className="truncate font-display text-[17px] font-semibold sm:text-[19px]">Liikkumisen seuranta</span>
          </span>
          <span className="flex shrink-0 items-center gap-4">
            <button type="button" onClick={backToLanding} className="lp-navlink inline-flex min-h-11 items-center gap-0.5 text-[15px] font-semibold text-[var(--lp-ink-2)]">
              <IconChevronLeft size="1.1rem" aria-hidden />
              Etusivulle
            </button>
            <button type="button" onClick={onSkip} className="lp-navlink min-h-11 text-[15px] font-semibold text-[var(--lp-ink-2)]">
              Ohita aloitus
            </button>
          </span>
        </div>
      </header>

      {/* PC (≥900 px): mahtuu yhteen näkymään (tiivistys 27.11.2026); puhelin ennallaan. */}
      <div className="lp-wrap grid gap-10 pb-12 pt-10 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] min-[900px]:gap-16 min-[900px]:pb-6 min-[900px]:pt-7">
        <section className="anim-rise" aria-labelledby="welcome-title">
          <IosInstallFirst />
          <p className="text-sm font-bold text-[var(--lp-kicker)] min-[900px]:hidden">Tervetuloa</p>
          <h1 id="welcome-title" className="mt-2 min-[900px]:mt-0 font-display text-[clamp(34px,4vw,50px)] font-medium leading-[1.08] tracking-[-0.015em] min-[900px]:text-[clamp(32px,min(3.6vw,6.5vh),50px)]">
            Aloitetaan profiilin tiedoista.
          </h1>
          <p className="mt-4 max-w-[34em] text-[17px] leading-relaxed text-[var(--lp-ink-2)] min-[900px]:mt-3 min-[900px]:text-base">
            {fromQuiz
              ? fromQuiz === 'adult'
                ? 'Pikatestin vastaukset ovat valmiina: lajit tehoineen ja arjen kävely. Tarkistat ne vaiheissa.'
                : 'Pikatestin vastaukset ovat valmiina: ikä, harrastukset ja arkiliikunta. Tarkistat ne vaiheissa.'
              : 'Aloitus vie muutaman minuutin. Vaiheet voi ohittaa ja kaiken voi muuttaa myöhemmin Asetuksissa.'}
          </p>
          <ol className="mt-7 max-w-[34em] border-t border-[var(--lp-line)] min-[900px]:mt-5 min-[900px]:grid min-[900px]:max-w-[40em] min-[900px]:grid-cols-2 min-[900px]:gap-x-6" aria-label="Aloituksen vaiheet">
            {STEPS.map((x) => (
              <li key={x.n} className="flex gap-4 border-b border-[var(--lp-line)] py-3 min-[900px]:gap-3 min-[900px]:py-2.5">
                <span className="w-4 shrink-0 font-display text-lg font-medium leading-6 text-[var(--lp-kicker)]">{x.n}</span>
                <span className="min-w-0">
                  <b className="block text-[15px] font-bold leading-6">{x.title}</b>
                  <span className="block text-sm leading-snug text-[var(--lp-ink-2)] min-[900px]:hidden">{x.text}</span>
                  <span className="hidden text-sm leading-snug text-[var(--lp-ink-2)] min-[900px]:block">{x.short}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center min-[900px]:mt-6">
            <button type="button" onClick={onStart} className="lp-btn lp-btn-dark press h-[54px] w-full px-12 text-base font-bold sm:w-auto">
              Aloita
            </button>
            <button type="button" onClick={startDemo} disabled={demoBusy} className="lp-btn lp-btn-line press h-[54px] w-full px-7 text-base font-bold sm:w-auto">
              {demoBusy ? 'Valmistellaan…' : 'Tutustu esimerkkiin'}
            </button>
          </div>
          <p className="mt-2.5 max-w-[34em] text-sm text-[var(--lp-ink-3)] min-[900px]:hidden">Esimerkissä on kaksi keksittyä lasta. Voit kokeilla kaikkea, ja palata aloitukseen palkin Poistu-painikkeella.</p>
          <p className="mt-2 hidden text-sm text-[var(--lp-ink-3)] min-[900px]:block">Esimerkissä on kaksi keksittyä lasta. Palaa aloitukseen Poistu-painikkeella.</p>

          <div className="mt-9 max-w-[34em] border-t border-[var(--lp-line)] pt-5 min-[900px]:mt-5 min-[900px]:pt-4">
            <div className="min-[900px]:flex min-[900px]:items-center min-[900px]:gap-4">
              <p className="text-sm font-bold text-[var(--lp-ink-2)]">Onko tiedot jo toisella laitteella?</p>
              <button type="button" onClick={onImport} className="lp-btn lp-btn-line press mt-3 h-12 w-full px-5 text-[15px] sm:w-auto min-[900px]:mt-0 min-[900px]:h-11">
                <IconImport size="1.15rem" />
                Tuo tiedosto
              </button>
            </div>
            <p className="mt-2.5 text-sm text-[var(--lp-ink-3)] min-[900px]:mt-2">PC:n synkronointitiedosto tai varmuuskopio. Tiedot siirtyvät tälle laitteelle.</p>
            {error && (
              <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-900" role="alert">
                {error}
              </p>
            )}
          </div>
          <InstallOffer />
        </section>

        <aside className="anim-rise self-start rounded-2xl border border-[var(--lp-line)] bg-[var(--lp-raised)] p-6 sm:p-8 min-[900px]:p-7" aria-labelledby="welcome-data">
          <div className="min-[900px]:flex min-[900px]:items-center min-[900px]:gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[var(--lp-paper-2)] text-[var(--lp-kicker)]" aria-hidden>
              <IconLock size="1.15rem" />
            </span>
            <h2 id="welcome-data" className="mt-4 font-display text-[26px] font-medium leading-tight min-[900px]:mt-0 min-[900px]:text-2xl">
              Tiedot pysyvät sinulla
            </h2>
          </div>
          <p className="mt-3 leading-relaxed text-[var(--lp-ink-2)] min-[900px]:text-[15px]">
            Ei tiliä eikä palvelinta: tiedot ovat vain tämän laitteen selaimessa, eikä sovellus lähetä niitä minnekään. Ne katoavat, jos selaimen tiedot tyhjennetään tai laite vaihtuu,
            joten tee varmuuskopio.
          </p>
          <ol className="mt-5 border-t border-[var(--lp-line)] text-[15px] leading-snug text-[var(--lp-ink-2)] min-[900px]:mt-4" aria-label="Varmuuskopion teko">
            {[
              <>
                Asetukset → Synkronointi ja varmuuskopio → <strong className="text-[var(--lp-ink)]">Vie varmuuskopio</strong>
              </>,
              <>
                Tallenna tiedosto <strong className="text-[var(--lp-ink)]">pilvikansioon</strong>: OneDrive, iCloud Drive tai Google Drive
              </>,
              <>
                Palauta samasta kohdasta: <strong className="text-[var(--lp-ink)]">Tuo varmuuskopio</strong>, myös uudelle laitteelle
              </>,
            ].map((t, i) => (
              <li key={i} className="flex gap-4 border-b border-[var(--lp-line)] py-3 min-[900px]:py-2.5">
                <span className="w-4 shrink-0 font-display text-lg font-medium leading-5 text-[var(--lp-kicker)]">{i + 1}</span>
                <span className="min-w-0">{t}</span>
              </li>
            ))}
          </ol>
          <h3 className="mt-7 flex items-center gap-2 text-[15px] font-bold min-[900px]:mt-5">
            <IconSync size="1.05rem" className="text-[var(--lp-kicker)]" />
            PC ja puhelin
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--lp-ink-2)]">
            PC on päälaite. Yhteisen pilvikansion kautta laitteet vaihtavat tiedot: puhelimella kirjaat ja painat "Lähetä PC:lle". Yksikin laite riittää.
          </p>
          <p className="mt-5 text-[13px] leading-snug text-[var(--lp-ink-3)] min-[900px]:mt-3">
            Kun PC:lle valitaan synkronoinnin pilvikansio, sinne tehdään myös automaattinen varmuuskopio kerran viikossa. Tiedosto sisältää lapsen tietoja, joten säilytä se omassa
            pilvessäsi.
          </p>
        </aside>
      </div>
    </div>
  );
}

const IOS_CARD_KEY = 'iosInstallCardHidden';

/**
 * iPhone ja iPad Safarissa (4.12.2026): asennus ensin, koska Koti-valikon sovellus ei näe Safariin syötettyjä tietoja
 * eikä kutsukoodin hyväksyntää. Jatka selaimessa piilottaa kortin tämän käynnin ajaksi.
 */
function IosInstallFirst() {
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem(IOS_CARD_KEY) === '1';
    } catch {
      return false;
    }
  });
  if (hidden || currentInstallPlatform() !== 'ios' || isStandalone()) return null;
  const g = INSTALL_GUIDE.ios;
  const hide = () => {
    setHidden(true);
    try {
      sessionStorage.setItem(IOS_CARD_KEY, '1');
    } catch {
      /* yksityinen tila */
    }
  };
  return (
    <div className="mb-8 rounded-2xl border border-[var(--lp-kicker)] bg-[var(--lp-raised)] p-5" role="note" aria-labelledby="ios-install-title">
      <h2 id="ios-install-title" className="text-[17px] font-bold">
        Asenna ensin Koti-valikkoon
      </h2>
      <p className="mt-1.5 text-[15px] leading-snug text-[var(--lp-ink-2)]">
        iPhonessa Koti-valikon sovellus ei näe Safariin syötettyjä tietoja. Asenna siis ensin, avaa sovellus kuvakkeesta ja syötä kutsukoodi siellä uudelleen.
      </p>
      <ol className="mt-3 space-y-2 text-[15px] leading-snug text-[var(--lp-ink-2)]">
        {g.steps.map((s, i) => (
          <li key={i} className="flex gap-3">
            <span className="w-4 shrink-0 font-display text-lg font-medium leading-5 text-[var(--lp-kicker)]">{i + 1}</span>
            <span className="min-w-0">{s}</span>
          </li>
        ))}
      </ol>
      <button type="button" onClick={hide} className="lp-btn lp-btn-line press mt-4 h-11 px-4 text-[15px]">
        Jatka selaimessa
      </button>
    </div>
  );
}

/** Android ja PC (4.12.2026): Asenna sovellus -painike, kun selain tarjoaa asennusta; muuten ohje on aloituksen lopussa. */
function InstallOffer() {
  const install = useInstallPrompt();
  if (!install || isStandalone()) return null;
  return (
    <div className="mt-5 max-w-[34em] border-t border-[var(--lp-line)] pt-4 min-[900px]:flex min-[900px]:items-center min-[900px]:gap-4">
      <p className="text-sm text-[var(--lp-ink-2)]">
        <b className="font-bold">Asenna sovellus</b>, niin se aukeaa omasta kuvakkeesta ja toimii myös ilman verkkoa.
      </p>
      <button type="button" onClick={() => void install()} className="lp-btn lp-btn-line press mt-3 h-11 w-full shrink-0 px-5 text-[15px] sm:w-auto min-[900px]:mt-0">
        Asenna
      </button>
    </div>
  );
}

/**
 * Aloituksen painikerivi (27.11.2026): aina samassa järjestyksessä. Takaisin vasemmalla, oikealla Ohita (vain kun
 * vaiheessa on tallentamatonta syötettä, jonka voi jättää pois) ja päätoiminto (Seuraava / Tallenna ja jatka / Valmis).
 */
function WizardNav({ onBack, onSkip, next }: { onBack?: () => void; onSkip?: () => void; next: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 pt-2">
      {onBack && (
        <Button variant="secondary" onClick={onBack}>
          <IconChevronLeft size="1rem" /> Takaisin
        </Button>
      )}
      <div className="ml-auto flex flex-wrap justify-end gap-2">
        {onSkip && (
          <Button variant="ghost" onClick={onSkip}>
            Ohita
          </Button>
        )}
        {next}
      </div>
    </div>
  );
}

function Skipped({ text, onBack, onNext }: { text: string; onBack: () => void; onNext: () => void }) {
  return (
    <Card>
      <p className="text-sm text-slate-600">{text}</p>
      <div className="mt-3">
        <WizardNav onBack={onBack} next={<Button onClick={onNext}>Seuraava</Button>} />
      </div>
    </Card>
  );
}

type EstimateValues = Record<string, { weekday: number; weekend: number }>;

function EstimatesStep({
  profile,
  prefill,
  saved,
  onBack,
  onNext,
}: {
  profile: Profile;
  prefill?: QuickPrefill['estimates'];
  /** Aiemmin tässä aloituksessa tallennetut arvot (Takaisin). */
  saved?: EstimateValues;
  onBack: () => void;
  /** Tallennetut arvot tai undefined (Ohita). */
  onNext: (saved?: EstimateValues) => void;
}) {
  const types = useLiveQuery(() => repo.listActivityTypes(), []);
  // Alle kouluikäiselle päiväkotipäivä ja leikki; koululaiselle välitunnit, koulumatkat ja leikki; aikuiselle
  // työ- ja asiointimatkat, kävely sekä koti- ja pihatyöt.
  const suggestions = estimateSuggestions(recommendationGroup(profile, today()));
  const [values, setValues] = useState<EstimateValues>(() =>
    saved ??
    Object.fromEntries(
      suggestions.map((s) => {
        const p = prefill?.find((x) => x.category === s.category);
        return [s.category, p ? { weekday: p.weekdayMin, weekend: p.weekendMin } : { weekday: s.weekdayMin ?? 0, weekend: 0 }];
      }),
    ),
  );

  async function save() {
    for (const s of suggestions) {
      const v = values[s.category];
      if (!v.weekday && !v.weekend) continue;
      // Pikatestin arvio tuo oman lajinsa (esim. pyöräily kouluun), muuten kategorian oletuslaji.
      const key = prefill?.find((x) => x.category === s.category)?.typeKey ?? s.typeKey ?? ESTIMATE_DEFAULT_TYPE_KEY[s.category as Category];
      const shares = types?.find((t) => t.id === activityTypeId(key))?.shares;
      if (shares) await repo.saveEstimate(profile.id, { category: s.category, label: s.label, weekdayMin: v.weekday, weekendMin: v.weekend, shares }, today());
    }
    onNext(values);
  }

  const slider = (cat: string, k: 'weekday' | 'weekend', label: string) => (
    <label className="block">
      <span className="mb-1 flex justify-between text-xs text-slate-600">
        <span>{label}</span>
        <span className="tabular-nums">{values[cat][k]} min/pv</span>
      </span>
      <input
        type="range"
        min={0}
        max={180}
        step={5}
        value={values[cat][k]}
        onChange={(e) => {
          const n = Number(e.target.value);
          setValues((cur) => ({ ...cur, [cat]: { ...cur[cat], [k]: n } }));
        }}
        className="w-full accent-green-700"
      />
    </label>
  );

  return (
    <Card title="Tavallinen arkiliikkuminen">
      {prefill && <QuizNote>Arvot on täytetty pikatestin vastauksista. Tarkista ne.</QuizNote>}
      <p className="mb-3 text-sm text-slate-600">
        Arvioi liikkuminen, jota et kirjaa kerta kerralta. Arvio lasketaan mukaan joka päivä ja näytetään aina erikseen. Voit vahvistaa tai muuttaa sen päivittäin, ja erikseen kirjatut kerrat tulevat sen rinnalle.
      </p>
      <div className="space-y-4">
        {suggestions.map((s) => (
          <div key={s.category}>
            <div className="mb-1 text-sm font-medium text-slate-800">{s.label}</div>
            {slider(s.category, 'weekday', 'Arkipäivä (ma–pe)')}
            {slider(s.category, 'weekend', 'Viikonloppu (la–su)')}
          </div>
        ))}
      </div>
      <div className="mt-4">
        <WizardNav onBack={onBack} onSkip={saved ? undefined : () => onNext()} next={<Button onClick={() => void save()}>Tallenna ja jatka</Button>} />
      </div>
    </Card>
  );
}

function DeviceStep({ message, onBack, onDone }: { message?: string; onBack: () => void; onDone: () => void }) {
  const role = useLiveQuery(() => repo.getDeviceRole(), []);
  return (
    <Card title="Mikä laite tämä on?">
      {message && <p className="mb-3 rounded-xl bg-green-50 p-3 text-sm text-green-900 ring-1 ring-green-200">{message}</p>}
      <p className="mb-2 text-sm text-slate-600">PC on päälaite. Puhelin saa PC:n tilanteen tiedostona ja lähettää omat kirjauksensa takaisin.</p>
      <div className="grid grid-cols-2 gap-2">
        {(['pc', 'phone'] as DeviceRole[]).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => repo.setDeviceRole(r)}
            aria-pressed={role === r}
            className={`min-h-12 rounded-xl text-sm font-medium ring-1 ${role === r ? 'bg-green-700 text-white ring-green-700' : 'bg-[var(--surface-sunk)] text-slate-800 ring-slate-200'}`}
          >
            {r === 'pc' ? 'PC (päälaite)' : 'Puhelin'}
          </button>
        ))}
      </div>
      <InstallHint />
      <div className="mt-4">
        <WizardNav onBack={onBack} next={<Button onClick={onDone}>Valmis</Button>} />
      </div>
    </Card>
  );
}

function QuizNote({ children }: { children: ReactNode }) {
  return (
    <p className="mb-3 flex items-start gap-2 rounded-xl bg-green-50 p-3 text-sm text-green-900 ring-1 ring-green-200">
      <span>{children}</span>
    </p>
  );
}

const DAY_LABELS = ['Ma', 'Ti', 'Ke', 'To', 'Pe', 'La', 'Su'];
/** Ehdotetut treenipäivät kertamäärän mukaan; käyttäjä vaihtaa ne ennen lisäämistä. */
const SUGGESTED_DAYS: Record<number, Weekday[]> = { 1: [2], 2: [2, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 7] };

/** Pikatestin harrastukset viikkorytmiin: valitse päivät ja lisää. */
function QuizHobbies({ profile, hobbies }: { profile: Profile; hobbies: QuickPrefill['hobbies'] }) {
  const toast = useToast();
  const [days, setDays] = useState<Weekday[][]>(() => hobbies.map((h) => SUGGESTED_DAYS[Math.min(7, Math.max(1, h.perWeek))]));
  const [added, setAdded] = useState<boolean[]>(() => hobbies.map(() => false));

  async function add(i: number) {
    const h = hobbies[i];
    if (days[i].length === 0) return;
    await repo.createTemplateItem(
      profile.id,
      { activityTypeId: activityTypeId(h.typeKey), weekdays: [...days[i]].sort(), durationMin: h.minutes, validFrom: today(), note: '', label: '', ...(h.intensity ? { intensityPreset: h.intensity } : {}) },
      today(),
    );
    setAdded((a) => a.map((x, j) => (j === i ? true : x)));
    toast(`${h.label} lisätty viikkorytmiin`, undefined, 'success');
  }

  return (
    <Card title={profile.kind === 'adult' ? 'Pikatestin lajit' : 'Pikatestin harrastukset'}>
      <p className="text-sm text-slate-600">
        Valitse päivät, niin {profile.kind === 'adult' ? 'laji' : 'harrastus'} tulee joka viikolle valmiiksi kuitattavaksi. Kellonajan voi lisätä myöhemmin.
      </p>
      <ul className="mt-3 space-y-3">
        {hobbies.map((h, i) => (
          <li key={h.typeKey + i} className="rounded-2xl bg-[var(--surface-sunk)] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-900">
                <EmojiArt emoji={h.icon} /> {h.label}{' '}
                <span className="text-sm font-normal text-slate-600">
                  · {h.perWeek} × {h.minutes} min viikossa{h.intensity ? `, ${presetText(h.intensity)}` : ''}
                </span>
              </span>
              {added[i] ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-green-700 px-3 py-1 text-xs font-bold text-white">
                  <IconCheck size="0.8rem" strokeWidth={3} /> Lisätty
                </span>
              ) : h.typeKey === 'other' ? null : (
                <Button onClick={() => add(i)} disabled={days[i].length === 0}>
                  Lisää viikkorytmiin
                </Button>
              )}
            </div>
            {h.typeKey === 'other' && (
              <p className="mt-1.5 text-sm text-slate-600">Lisää tämä alta kohdasta "Lisää toistuva kerta" ja valitse oikea laji, niin teho vastaa lajia.</p>
            )}
            {!added[i] && h.typeKey !== 'other' && (
              <div className="mt-2.5 flex flex-wrap gap-1.5" role="group" aria-label={`${h.label}: treenipäivät`}>
                {DAY_LABELS.map((l, d) => {
                  const wd = (d + 1) as Weekday;
                  const on = days[i].includes(wd);
                  return (
                    <button
                      key={l}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setDays((all) => all.map((x, j) => (j === i ? (on ? x.filter((y) => y !== wd) : [...x, wd]) : x)))}
                      className={`min-h-10 min-w-11 rounded-xl text-sm font-semibold ring-1 ${on ? 'bg-green-700 text-white ring-green-700' : 'bg-[var(--surface-raised)] text-slate-700 ring-slate-200'}`}
                    >
                      {l}
                    </button>
                  );
                })}
              </div>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
