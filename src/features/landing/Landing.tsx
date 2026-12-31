// Alkusivu uusille käyttäjille (18.11.2026, rauhallisempi ilme): vaalea paperisävy, selkeä otsikko,
// suositukset lähteineen ja esittely, jossa PC:n ja puhelimen näkymät vaihtuvat itsestään. Kutsukoodi on
// yläpalkissa (4.12.2026), jotta olennainen mahtuu PC:llä yhteen näkymään. Sen alla lyhyet tosiasiat, tekijän
// tarina, kolme ominaisuusosiota kuvineen (Jalkapallo-osion alta avautuu Valmentajalle-osio, 2.12.2026) ja pikatesti.
// Kuvat ovat esimerkkitilasta (Aino ja Eino, src/demo/seedDemo.ts), eivät oikeista tiedoista: ne kuvataan
// uudelleen komennolla npm run shots (scripts/landing-shots.mjs), kun näkymät muuttuvat.

import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type RefObject } from 'react';
import { checkInvite } from '../../domain/invite';
import { SOURCES } from '../../domain/recommendations';
import { currentInstallPlatform, INSTALL_GUIDE, INSTALL_ORDER } from '../settings/install';
import { APP_VERSION } from '../../domain/version';
import { PrivacySheet } from '../help/Privacy';
import { contactAddress, INSTAGRAM_HANDLE, INSTAGRAM_URL } from './contact';
import { QuickTest } from './QuickTest';
import { IconBoard, IconChevronDown, IconClock, IconClose, IconInstagram, IconLock, IconMoon, IconNotebook, IconPause, IconPlay, IconSun, IconUsers } from '../../ui/icons';
import { useIsDark, useThemeChoice } from '../../ui/theme';

type ShotName =
  | 'pc-week'
  | 'pc-insights'
  | 'pc-analysis'
  | 'pc-calendar'
  | 'pc-football'
  | 'pc-theme'
  | 'pc-family'
  | 'pc-story'
  | 'pc-coach'
  | 'phone-week'
  | 'phone-add'
  | 'phone-analysis'
  | 'phone-football'
  | 'phone-preview'
  | 'phone-theme'
  | 'phone-family'
  | 'phone-story'
  | 'phone-clock'
  | 'phone-board';

const SHOTS: Record<ShotName, { w: number; h: number; alt: string }> = {
  'pc-week': { w: 1280, h: 800, alt: 'Viikkonäkymä PC:llä: viikon tilanne, liikuntatunnit ja Kuittaa kerrat -painike' },
  'pc-insights': { w: 1280, h: 800, alt: 'Viikkonäkymä PC:llä: viime viikon kooste ja viikon huomiot' },
  'pc-analysis': { w: 1280, h: 800, alt: 'Analyysi PC:llä: kehitys kuukausittain ja lajit' },
  'pc-calendar': { w: 1280, h: 800, alt: 'Pelikalenterin kuukausinäkymä PC:llä: treenit ja pelit' },
  'pc-theme': { w: 1280, h: 800, alt: 'Kuukausinäkymä PC:llä: Emoji-kuvatyyli, Kanerva-väriteema ja nurmitausta' },
  'pc-family': { w: 1280, h: 800, alt: 'Koko perheen kalenteri PC:llä: sisarusten treenit ja pelit väreittäin' },
  'pc-story': { w: 1280, h: 800, alt: 'Kauden kooste PC:llä: paras viikko' },
  'pc-football': { w: 1280, h: 800, alt: 'Jalkapallo PC:llä: seuraava peli laskurilla, tulevat pelit, kauden tilastot ja päiväkirja' },
  'pc-coach': { w: 1280, h: 800, alt: 'Peluutus PC:llä: turnauspäivän pelit, vaihdot ja kenttäajat pelaajittain' },
  'phone-week': { w: 390, h: 844, alt: 'Viikkonäkymä puhelimella' },
  'phone-add': { w: 390, h: 844, alt: 'Uuden kerran kirjaus puhelimella' },
  'phone-analysis': { w: 390, h: 844, alt: 'Analyysi puhelimella: reipas ja rasittava liikunta kuukausittain' },
  'phone-football': { w: 390, h: 844, alt: 'Jalkapallo puhelimella: seuraava peli laskurilla ja kauden tilastot' },
  'phone-preview': { w: 390, h: 844, alt: 'Otteluennakon jakokuva puhelimella' },
  'phone-theme': { w: 390, h: 844, alt: 'Ulkoasuasetukset puhelimella: kuusi kuvatyyliä ja tumma teema' },
  'phone-family': { w: 390, h: 844, alt: 'Koko perheen pelikalenteri puhelimella, päällekkäiset pelit merkitty' },
  'phone-story': { w: 390, h: 844, alt: 'Kauden kooste puhelimella: liikuntaa yhteensä' },
  'phone-clock': { w: 390, h: 844, alt: 'Pelikello puhelimella: peliaika ja seuraava vaihto' },
  'phone-board': { w: 390, h: 844, alt: 'Taktiikkataulu puhelimella: oma joukkue 7v7-kuviossa, syöttö laiturin juoksuun' },
};
const src = (n: ShotName) => `./landing/${n}.webp`;
/** Tarkat versiot: PC 1280 ja 2560 px, puhelin 780 ja 1170 px leveä (2x/3x-näytöille). */
const srcSet = (n: ShotName) =>
  n.startsWith('pc-') ? `./landing/${n}.webp 1280w, ./landing/${n}-2x.webp 2560w` : `./landing/${n}.webp 780w, ./landing/${n}-3x.webp 1170w`;

interface Scene {
  phone: ShotName;
  pc: ShotName;
  title: string;
  text: string;
  chips: [string, string];
}

// Esittelyn kohtaukset. Merkinnät eivät sisällä kuvien lukuja, joten ne pysyvät oikeina, kun kuvat otetaan
// uudelleen esimerkkitilasta (päivät ja luvut muuttuvat kuvauspäivän mukaan).
const SCENES: Scene[] = [
  { phone: 'phone-week', pc: 'pc-week', title: 'Kuittaus yhdellä napautuksella', text: 'Viikon harrastukset ovat valmiina. Tehty treeni kuitataan, poissaolo merkitään syineen.', chips: ['Kuittaa', 'Viikkorytmi'] },
  { phone: 'phone-add', pc: 'pc-insights', title: 'Viikko ja huomiot', text: 'Näet heti, täyttyykö liikkumissuositus, ja huomiot kertovat, mikä muuttui. Muu liikunta: laji ja kesto.', chips: ['Viikon huomiot', 'Suosikkilajit ensin'] },
  { phone: 'phone-analysis', pc: 'pc-analysis', title: 'Kehitys kuukausittain', text: 'Kaudet, lajit ja suositusten toteutuminen. Raportit PDF:nä.', chips: ['Kausi kerralla', 'Raportti PDF:nä'] },
  { phone: 'phone-theme', pc: 'pc-theme', title: 'Oman näköinen', text: 'Vaalea tai tumma teema, neljä väriteemaa, kolme fonttia, kuusi kuvatyyliä ja taustat, myös oma kuva.', chips: ['6 kuvatyyliä', 'Tumma teema'] },
  { phone: 'phone-football', pc: 'pc-football', title: 'Pelit ja tulokset', text: 'Seuraava peli laskurilla, pelikalenteri, turnaukset ja kauden tilastot.', chips: ['Seuraava peli', 'Omat maalit'] },
  { phone: 'phone-family', pc: 'pc-family', title: 'Koko perheen kalenteri', text: 'Sisarusten menot samassa kalenterissa. Päivät, joilla menot osuvat päällekkäin, korostuvat.', chips: ['Päällekkäin', 'Vienti kalenteriin'] },
  { phone: 'phone-story', pc: 'pc-story', title: 'Kauden kooste', text: 'Kauden kohokohdat tarinakortteina. Tallenna kuvana tai jaa.', chips: ['Paras viikko', 'Jaa kuvana'] },
  { phone: 'phone-preview', pc: 'pc-calendar', title: 'Ennakot jakoon', text: 'Otteluennakko kuvana tai videona joukkueen WhatsApp-ryhmään.', chips: ['Kuva tai video', 'Jaa ryhmään'] },
];
const SCENE_MS = 5000;

const FACTS = [
  ['Kuittaus yhdellä napautuksella', 'Viikon treenit ovat valmiina kirjattuina.'],
  ['Ei tiliä eikä palvelinta', 'Tiedot tallentuvat vain omalle laitteellesi.'],
  ['PC ja puhelin', 'Synkronointi oman pilvikansion kautta. PC:llä ilmoitukset treenien ja pelien jälkeen.'],
  ['Koko perhe', 'Jokaiselle oma profiili ja ikäryhmän suositus, lapsesta isovanhempaan.'],
] as const;

// Valmentajalle-osio (2.12.2026): avautuu Jalkapallo-osion alle samalle sivulle.
const COACH_TOOLS = [
  { icon: IconUsers, title: 'Peluutus', text: 'Tasainen peliaika koko päivälle: vaihtovälit, muodostelmat ja lukitut paikat myös pelikohtaisesti, maalivahtikierto ja kauden tasaus. Suunnitelma tulosteena tai kuvana.' },
  { icon: IconClock, title: 'Pelikello', text: 'Kertoo vaihdot ajallaan kentän laidalla, kirjaa toteutuneet minuutit ja laskee loppupäivän uudelleen, jos joku lähtee kesken.' },
  { icon: IconBoard, title: 'Taktiikkataulu', text: 'Oma kokoonpano kentällä, syötöt ja juoksut piirtäen. Lisäksi hyökkäys- ja puolustuskuviot liikkuvina 5v5-, 7v7- ja 8v8-peleihin, valmiit ja omat. Kuvio lähtee joukkueelle videona.' },
  { icon: IconNotebook, title: 'Joukkue ja pelaajat', text: 'Pelipaikat, vahvuudet ja kehityskohteet, vahvempi jalka sekä muistiinpanot pelaajittain.' },
] as const;
const DAY_STEPS = [
  ['Ennen', 'Paikalla? ja suunnitelma'],
  ['Pelissä', 'Kello ja vaihdot'],
  ['Tauolla', 'Taulu ja muutokset'],
  ['Jälkeen', 'Toteuma ja jako'],
] as const;

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const scrollToId = (id: string, block: ScrollLogicalPosition = 'start') =>
  document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block });

export function Landing({ onUnlock, linkFailed, returning = false }: { onUnlock: () => void; linkFailed: boolean; returning?: boolean }) {
  const [zoom, setZoom] = useState<ShotName>();
  const [privacy, setPrivacy] = useState(false);
  const barCodeRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const quizCodeRef = useRef<HTMLInputElement>(null);
  /** Kapealla näytöllä kutsukoodin kenttä avautuu yläpalkin alle; kutsulinkin virhe avaa sen heti. */
  const [codeOpen, setCodeOpen] = useState(linkFailed);
  const toggleCode = () => {
    const open = !codeOpen;
    setCodeOpen(open);
    if (open) window.setTimeout(() => codeRef.current?.focus({ preventScroll: true }), 60);
  };
  const openCode = () => {
    setCodeOpen(true);
    window.setTimeout(() => codeRef.current?.focus({ preventScroll: true }), 60);
  };
  // Puhelimella (4.12.2026): yläpalkki on tumma tumman alun päällä, ja alareunan kutsukoodipalkki tulee esiin,
  // kun alku on vieritetty ohi.
  const introRef = useRef<HTMLElement>(null);
  const [introShown, setIntroShown] = useState(true);
  useEffect(() => {
    let raf = 0;
    const check = () => {
      raf = 0;
      const r = introRef.current?.getBoundingClientRect();
      setIntroShown(!r || r.bottom > 68);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(check);
    };
    check();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  const address = useAddress();
  const [coach, setCoach] = useState(false);
  /** Valmentajalle-osio auki ja näkyviin (painike tai yläpalkin linkki); piilotus palaa Jalkapallo-osioon. */
  const showCoach = (open: boolean) => {
    setCoach(open);
    window.setTimeout(() => scrollToId(open ? 'valmentajalle' : 'jalkapallo'), 60);
  };

  return (
    <div className="lp-page">
      <header className={`lp-top ${introShown && !codeOpen ? 'lp-top-dark' : ''}`}>
        <div className="lp-wrap flex h-[68px] items-center gap-3 min-[481px]:gap-7">
          {/* Kapealla puhelimella pienempi merkki ja nimi, jotta nimi mahtuu teemapainikkeen kanssa (27.11.2026). */}
          <span className="flex min-w-0 items-center gap-2 min-[400px]:gap-2.5">
            <img src="./favicon.svg" alt="" className="size-[26px] shrink-0 min-[400px]:size-[30px]" />
            <span className="truncate font-display text-[14.5px] font-semibold min-[400px]:text-[17px] sm:max-[899px]:text-[19px] min-[1000px]:text-[19px]">Liikkumisen seuranta</span>
          </span>
          <nav className="ml-auto hidden gap-3 text-[14px] text-[var(--lp-ink-2)] min-[900px]:flex min-[1000px]:gap-4 min-[1100px]:gap-5 min-[1100px]:text-[15px]" aria-label="Alkusivun osiot">
            <button type="button" className="lp-navlink" onClick={() => scrollToId('ominaisuudet')}>
              Ominaisuudet
            </button>
            <button type="button" className="lp-navlink" onClick={() => scrollToId('jalkapallo')}>
              Jalkapallo
            </button>
            <button type="button" className="lp-navlink" onClick={() => showCoach(true)}>
              Valmentajalle
            </button>
            <button type="button" className="lp-navlink" onClick={() => scrollToId('pikatesti')}>
              Pikatesti
            </button>
            {/* Asennus korvasi Tietosuojan (4.12.2026): palkissa ei ole tilaa kuudennelle linkille; tietosuoja on alalaidassa. */}
            <button type="button" className="lp-navlink" onClick={() => scrollToId('asennus')}>
              Asennus
            </button>
          </nav>
          <div className="ml-auto flex shrink-0 items-center gap-1.5 min-[481px]:gap-2 min-[900px]:ml-0">
            <ThemeToggle />
            {returning ? (
              <button type="button" onClick={onUnlock} className="lp-btn lp-btn-dark press h-[38px] shrink-0 px-3 text-sm min-[481px]:h-11 min-[481px]:px-[18px] min-[481px]:text-[15px]">
                Jatka sovellukseen
              </button>
            ) : (
            <>
            <div className="hidden min-[1180px]:block">
              <InviteForm variant="bar" idPrefix="bar" inputRef={barCodeRef} onUnlock={onUnlock} linkFailed={linkFailed} address={address} />
            </div>
            {/* Kääre piilottaa painikkeen leveällä: .lp-btn on tavallista CSS:ää ja voittaisi hidden-luokan. */}
            <div className="min-[1180px]:hidden">
              <button
                type="button"
                onClick={toggleCode}
                aria-expanded={codeOpen}
                aria-controls="kutsukoodi"
                className="lp-btn lp-btn-line h-[38px] shrink-0 gap-1.5 px-3 text-sm min-[481px]:h-11 min-[481px]:px-[18px] min-[481px]:text-[15px]"
              >
                {/* 900–1099 px: osiolinkit ja nimi tarvitsevat tilan, joten lyhyempi teksti kuten puhelimella. */}
                <span className="hidden min-[481px]:inline min-[900px]:hidden min-[1100px]:inline">Syötä kutsukoodi</span>
                <span className="min-[481px]:hidden min-[900px]:inline min-[1100px]:hidden">Kutsukoodi</span>
                <IconChevronDown size="1rem" className={`hidden transition-transform min-[1100px]:block ${codeOpen ? 'rotate-180' : ''}`} />
              </button>
            </div>
            </>
            )}
          </div>
        </div>
        {codeOpen && !returning && (
          <div className="lp-wrap flex justify-end pb-5 min-[1180px]:hidden">
            <InviteForm variant="panel" inputRef={codeRef} onUnlock={onUnlock} linkFailed={linkFailed} address={address} />
          </div>
        )}
      </header>

      {/* Puhelimella (alle 900 px) alku on tumma (lp-intro, 4.12.2026): sovelluksen pääkortin vihreä, lyhyt lause,
          tunnisteet ja esittely heti otsikon alla; suositukset ja kutsurivi sen jälkeen. PC:llä kaksi palstaa ennallaan. */}
      <section ref={introRef} className="lp-intro pb-10 pt-8 min-[900px]:pb-8 min-[900px]:pt-8" aria-labelledby="landing-title">
        <div className="lp-wrap grid items-center gap-8 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] min-[900px]:gap-x-12 min-[900px]:gap-y-0">
          <div className="min-[900px]:col-start-1 min-[900px]:row-start-1 min-[900px]:self-end">
            <h1 id="landing-title" className="font-display text-[clamp(36px,3.7vw,50px)] font-medium leading-[1.08] tracking-[-0.015em]">
              Tiedätkö, kuinka paljon perheesi liikkuu?
            </h1>
            <p className="mt-[22px] hidden max-w-[34em] text-[19px] leading-relaxed text-[var(--lp-ink-2)] min-[900px]:block [@media(max-height:780px)]:mt-3">
              Liikkumisen seuranta kokoaa koko perheen treenit, pelit ja arkiliikunnan yhteen paikkaan, lapsesta isovanhempaan. Näet helposti, täyttyykö oman ikäryhmän liikkumissuositus. Lisää harrastukset kerran ja kuittaa treenit yhdellä napautuksella.
            </p>
            <p className="mt-4 text-[18px] leading-snug text-[var(--lp-ink-2)] min-[900px]:hidden">Koko perheen treenit, harrastukset ja arkiliikunta yhdessä paikassa.</p>
            <ul className="mt-5 flex flex-wrap gap-2 min-[900px]:hidden" aria-label="Lyhyesti">
              {['Ei tiliä', 'Ilmainen', 'PC ja puhelin'].map((t) => (
                <li key={t} className="lp-tag">
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="min-[900px]:col-start-2 min-[900px]:row-span-2 min-[900px]:row-start-1">
            <Showcase onZoom={setZoom} />
          </div>
          <div className="min-[900px]:col-start-1 min-[900px]:row-start-2 min-[900px]:self-start">
            <RecommendationNote />
            <p className="mt-5 max-w-[34em] text-sm leading-relaxed text-[var(--lp-ink-3)] [@media(max-height:780px)]:mt-3">
              Sovellus on toistaiseksi kutsupohjainen. Pyydä kutsu:{' '}
              {address ? (
                <a className="font-semibold text-[var(--lp-ink-2)] underline underline-offset-2" href={mailto(address)}>
                  {address}
                </a>
              ) : (
                '…'
              )}{' '}
              tai Instagram-viestillä{' '}
              <a className="font-semibold text-[var(--lp-ink-2)] underline underline-offset-2" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
                {INSTAGRAM_HANDLE}
              </a>
              . Ei vielä koodia?{' '}
              <button type="button" onClick={() => scrollToId('pikatesti')} className="font-semibold text-[var(--lp-ink-2)] underline underline-offset-2">
                Tee 1 minuutin pikatesti
              </button>
            </p>
          </div>
        </div>
      </section>

      {/* Puhelimella tosiasiat yhtenä vaakasuunnassa pyyhkäistävänä nauhana (4.12.2026). */}
      <div className="lp-facts">
        <ul className="lp-wrap lp-facts-row flex snap-x snap-mandatory overflow-x-auto min-[900px]:grid min-[900px]:grid-cols-4 min-[900px]:overflow-visible" aria-label="Tosiasiat">
          {FACTS.map(([t, d]) => (
            <li key={t} className="lp-fact w-[72%] max-w-[300px] shrink-0 snap-start min-[900px]:w-auto min-[900px]:max-w-none">
              <b className="block text-[15px] font-bold">{t}</b>
              <span className="mt-0.5 block text-sm leading-snug text-[var(--lp-ink-2)]">{d}</span>
            </li>
          ))}
        </ul>
      </div>

      <main>
        <Story />

        <Feature
          id="ominaisuudet"
          kicker="Kirjaaminen"
          title="Viikkorytmi kerran, sen jälkeen pelkkä kuittaus"
          text="Lisää säännölliset harrastukset kerran. Viikon treenit ovat sen jälkeen valmiina, ja tehty kerta kuitataan yhdellä napautuksella. Ylimääräinen liikuntakerta kirjataan valitsemalla laji ja kesto, suosikkilajit ensimmäisinä."
          points={[
            'Arkiliikunta, kuten välitunnit ja koulumatkat, arvioidaan kerran ja lasketaan mukaan',
            'Kuittaa tiedoilla: toteutunut kesto, teho ja omatoiminen verryttely samalla kertaa',
            'Sekuntikello: kellota treenin tai lenkin todellinen aika, ja kerta kirjautuu valmiiksi',
            'Kerran voi lisätä viikkorytmiin suoraan viikolta: Toista joka viikko',
            'Poissaolot ja peruutukset merkitään syineen',
            'Halutessa unen seuranta: yöuni kuitataan aamulla, vertailu ikäsuositukseen ja päivän jaksaminen',
            'Unen seurannassa myös nukkumaanmenosuositus, kun aamulla on aikainen peli tai treeni: ajomatkan huomioi lähtöaika kotoa',
            'Muut menot, kuten hammaslääkäri tai mummolan kyläily, kalenterimerkintöinä viikolle ja pelikalenteriin',
          ]}
        >
          <Shot name="phone-add" onZoom={setZoom} className="lp-solo-phone" />
        </Feature>

        <Feature
          flip
          kicker="Analyysi"
          title="Arvio perustuu lajin tehoon, ei pelkkään kestoon"
          text="Puolentoista tunnin treenistä vain osa on reipasta liikuntaa. Sovellus arvioi jokaisen kerran tehon lajin tyypillisen profiilin perusteella ja näyttää, miten viikko, kuukausi ja kausi vertautuvat suositukseen."
          points={[
            'Kouluikäisillä 60 minuuttia reipasta ja rasittavaa liikuntaa päivässä',
            'Alle kouluikäisillä kolme tuntia liikkumista päivässä',
            'Viikon huomiot: suosituksen toteutuminen ja ohjatun urheilun kuormitus tutkimustiedon valossa',
            'Uni ikäsuositusta vasten ja havainnot jaksamisesta, kun unen seuranta on päällä',
            'Raportti kaudesta PDF-tiedostona',
            'Jaa valmentajalle: kooste koko liikunnasta ja kuormituksesta viikoittain',
          ]}
        >
          <Shot name="pc-analysis" onZoom={setZoom} className="lp-pc" />
        </Feature>

        <Feature
          id="jalkapallo"
          kicker="Jalkapalloperheille"
          title="Pelit, tulokset ja koko perheen kalenteri"
          text="Pelikalenteri ja tulokset on tehty jalkapalloperheen tarpeisiin. Turnaukset, ottelut ja tulokset ovat yhdessä paikassa, ja kausikortista näet seuraavan pelin laskureineen. Sisarusten treenit, pelit ja muut menot näkyvät samassa kalenterissa omilla väreillään, ja päällekkäiset menot huomaa heti. Otteluennakon ja tuloksen voi jakaa kuvana tai videona joukkueen WhatsApp-ryhmään."
          points={[
            'Joukkueet ja treeniryhmät sarjoineen, tilastot joukkueittain',
            'Kausikortti: seuraava peli laskurilla, tulevat pelit, voitot, tasapelit ja häviöt sekä maalit',
            'Pelipäivän pikakirjaus: tulos, omat maalit ja peliaika suoraan kortista, myös turnauksessa peli kerrallaan',
            'Pelien tulokset ja päiväkirjan kommentit saa vietyä Exceliin',
            'Sairaus, loukkaantuminen tai matka merkitään kerralla koko jaksolle, ja jakson treenit poissaoloiksi',
            'Muut lajit, kuten jääkiekko, salibandy, uinti ja tanssi, kirjataan samalla tavalla ja lasketaan mukaan suosituksiin',
          ]}
          after={
            <button type="button" onClick={() => showCoach(!coach)} className="lp-btn lp-btn-line mt-6 h-11 px-[18px] text-[15px]" aria-expanded={coach} aria-controls="valmentajalle">
              {coach ? 'Piilota valmennuksen työkalut' : 'Tutustu valmennuksen työkaluihin'}
              <IconChevronDown size="1.1rem" className={`transition-transform ${coach ? 'rotate-180' : ''}`} />
            </button>
          }
        >
          <div className="relative pb-[10%]">
            <Shot name="pc-family" onZoom={setZoom} className="lp-pc w-[88%]" />
            <Shot name="phone-preview" onZoom={setZoom} className="lp-phone absolute bottom-0 right-0 w-[30%]" />
          </div>
        </Feature>

        {coach && <CoachTools onZoom={setZoom} onClose={() => showCoach(false)} />}

        <InstallGuide />

        {/* Pikatesti (1.12.2026): sama vaalea paperi ja typografia kuin muissa osioissa; aiempi iltamaisema ei sopinut sivun tyyliin. */}
        <div className="lp-wrap mt-20 min-[900px]:mt-[104px]">
          <section
            id="pikatesti"
            className="scroll-mt-[84px] rounded-[1.5rem] bg-[var(--lp-paper-2)] px-4 py-9 ring-1 ring-[var(--lp-line)] sm:px-8 lg:rounded-[2rem] lg:px-14 lg:py-16"
            aria-labelledby="quiz-title"
          >
            <div>
              <QuickTest
                intro={
                  <div className="max-w-2xl lg:pt-8">
                    <p className="text-sm font-bold text-[var(--lp-kicker)]">Ei vielä kutsukoodia? Tee pikatesti, se vie noin minuutin.</p>
                    <h2 id="quiz-title" className="mt-2 font-display text-[clamp(28px,3vw,38px)] font-medium leading-[1.15] tracking-[-0.015em] text-[var(--lp-ink)]">
                      Liikkuuko lapsesi tai liikutko itse tarpeeksi?
                    </h2>
                    <p className="mt-4 leading-relaxed text-[var(--lp-ink-2)]">
                      Muutama kysymys arjesta lapselle, aikuiselle tai yli 65-vuotiaalle. Saat arvion suhteessa suomalaisiin liikkumissuosituksiin sekä vinkit helpoimpiin lisäyksiin.
                    </p>
                    <p className="mt-5 inline-flex items-center gap-2 border-t border-[var(--lp-line)] pt-3 text-sm text-[var(--lp-ink-2)]">
                      <IconLock size="0.95rem" /> Vastauksesi eivät lähde tältä sivulta.
                    </p>
                  </div>
                }
                invite={
                  returning ? (
                    <button type="button" onClick={onUnlock} className="lp-btn lp-btn-accent press h-12 px-6 text-[15px]">
                      Jatka sovellukseen
                    </button>
                  ) : (
                    <InviteForm dark idPrefix="quiz" inputRef={quizCodeRef} onUnlock={onUnlock} linkFailed={false} address={address} />
                  )
                }
              />
            </div>
          </section>
        </div>
      </main>

      {!introShown && !codeOpen && (
        <div className="lp-bar" role="region" aria-label="Kutsukoodi">
          <button type="button" onClick={() => scrollToId('pikatesti')} className="lp-btn lp-btn-line press h-12 shrink-0 px-4 text-[15px]">
            Pikatesti
          </button>
          <button type="button" onClick={returning ? onUnlock : openCode} className="lp-btn lp-btn-dark press h-12 min-w-0 flex-1 px-4 text-[15px]">
            {returning ? 'Jatka sovellukseen' : 'Syötä kutsukoodi'}
          </button>
        </div>
      )}

      <footer className="lp-wrap flex flex-wrap items-baseline gap-x-7 gap-y-3 pb-14 pt-10 text-sm text-[var(--lp-ink-3)] max-[899px]:pb-28">
        <span className="font-display text-base font-semibold text-[var(--lp-ink)]">Liikkumisen seuranta</span>
        <span>Versio {APP_VERSION}</span>
        <span className="flex gap-5 min-[900px]:ml-auto">
          <button type="button" onClick={() => setPrivacy(true)} className="lp-footlink">
            Tietosuoja
          </button>
          {address && (
            <a className="lp-footlink" href={mailto(address)}>
              Yhteys
            </a>
          )}
          {/* Instagram (8.12.2026): vinkit ja uudet ominaisuudet. */}
          <a className="lp-footlink inline-flex items-center gap-1.5" href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label={`Instagram ${INSTAGRAM_HANDLE} (avautuu uuteen ikkunaan)`}>
            <IconInstagram size="1.05em" />
            Instagram
          </a>
        </span>
        <span className="basis-full text-[13px]">
          Suositusten lähteet: Suomalaiset fyysisen aktiivisuuden suositukset 7–17-vuotiaille (OKM 2021), Varhaisvuosien fyysisen aktiivisuuden suositukset (OKM 2016).
        </span>
      </footer>

      <PrivacySheet open={privacy} onClose={() => setPrivacy(false)} />
      {zoom && <Zoom name={zoom} onClose={() => setZoom(undefined)} />}
    </div>
  );
}

/** Ominaisuusosio: teksti ja kuva vierekkäin (PC), allekkain (puhelin). flip = kuva vasemmalla; after = tekstin alle. */
function Feature({ id, flip, kicker, title, text, points, after, children }: { id?: string; flip?: boolean; kicker: string; title: string; text: string; points?: string[]; after?: ReactNode; children: ReactNode }) {
  return (
    <Reveal as="section" className="scroll-mt-4 pt-16 min-[900px]:pt-24" id={id} aria-label={kicker}>
      <div className="lp-wrap grid items-center gap-9 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] min-[900px]:gap-16">
        <div className={`lp-reveal ${flip ? 'min-[900px]:order-2' : ''}`}>
          <p className="text-sm font-bold text-[var(--lp-kicker)]">{kicker}</p>
          <h2 className="mt-2 font-display text-[clamp(28px,3vw,38px)] font-medium leading-[1.15] tracking-[-0.015em]">{title}</h2>
          <p className="mt-4 leading-relaxed text-[var(--lp-ink-2)]">{text}</p>
          {points && (
            <ul className="mt-5 border-t border-[var(--lp-line)]">
              {points.map((p) => (
                <li key={p} className="border-b border-[var(--lp-line)] py-2.5 text-[15px] text-[var(--lp-ink-2)]">
                  {p}
                </li>
              ))}
            </ul>
          )}
          {after}
        </div>
        <div className="lp-reveal" style={{ '--i': 1 } as CSSProperties}>
          {children}
        </div>
      </div>
    </Reveal>
  );
}

/**
 * Valmentajalle (2.12.2026): valmennuksen työkalut vanhempivalmentajan näkökulmasta, riittävän tarkat myös
 * ammattivalmentajalle. Neljä työkalua, pelipäivän kulku, kuvat esimerkkitilasta ja yksityisyys.
 */
function CoachTools({ onZoom, onClose }: { onZoom: (n: ShotName) => void; onClose: () => void }) {
  return (
    <section id="valmentajalle" className="lp-open scroll-mt-[84px] pt-10 min-[900px]:pt-14" aria-labelledby="coach-title">
      <div className="lp-wrap">
        <div className="rounded-[1.5rem] bg-[var(--lp-paper-2)] px-4 py-9 ring-1 ring-[var(--lp-line)] sm:px-8 lg:rounded-[2rem] lg:px-14 lg:py-14">
          <div className="grid items-start gap-9 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] min-[900px]:gap-14">
            <div>
              <p className="text-sm font-bold text-[var(--lp-kicker)]">Valmentajalle</p>
              <h2 id="coach-title" className="mt-2 font-display text-[clamp(28px,3vw,38px)] font-medium leading-[1.15] tracking-[-0.015em]">
                Valmennuksen työkalut pelipäivään ja kentän laidalle
              </h2>
              <p className="mt-4 leading-relaxed text-[var(--lp-ink-2)]">
                Työkalut on rakennettu vanhempivalmentajan näkökulmasta: niiden avulla pelipäivän suunnittelu ja kentän laidalla toimiminen sujuvat ilman paperilappuja. Ne ovat kuitenkin riittävän tarkkoja myös ammattivalmentajan käyttöön.
              </p>
              <ul className="mt-6 grid gap-3 sm:grid-cols-2">
                {COACH_TOOLS.map(({ icon: Icon, title, text }) => (
                  <li key={title} className="rounded-2xl bg-[var(--lp-raised)] p-4 ring-1 ring-[var(--lp-line)]">
                    <b className="flex items-center gap-2 text-[16px] font-bold">
                      <span className="text-[var(--lp-kicker)]">
                        <Icon size="1.2rem" />
                      </span>
                      {title}
                    </b>
                    <span className="mt-1.5 block text-[14.5px] leading-snug text-[var(--lp-ink-2)]">{text}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="relative pb-[18%] min-[900px]:mt-4">
              <Shot name="pc-coach" onZoom={onZoom} className="lp-pc w-[86%]" />
              <Shot name="phone-clock" onZoom={onZoom} className="lp-phone absolute bottom-0 right-[25%] w-[26%]" />
              <Shot name="phone-board" onZoom={onZoom} className="lp-phone absolute bottom-[6%] right-0 w-[26%]" />
            </div>
          </div>
          <h3 className="mt-10 text-sm font-bold text-[var(--lp-ink-3)]">Pelipäivä kulkee näin</h3>
          <ol className="mt-3 grid grid-cols-2 gap-2.5 min-[700px]:grid-cols-4">
            {DAY_STEPS.map(([t, d], i) => (
              <li key={t} className="flex items-start gap-3 rounded-2xl bg-[var(--lp-raised)] p-3.5 ring-1 ring-[var(--lp-line)]">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[var(--lp-deep)] text-sm font-bold text-[var(--lp-on-deep)]">{i + 1}</span>
                <span className="min-w-0">
                  <b className="block text-[15px] font-bold">{t}</b>
                  <span className="block text-sm leading-snug text-[var(--lp-ink-2)]">{d}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--lp-line)] pt-4">
            <p className="flex items-start gap-2 text-sm leading-snug text-[var(--lp-ink-2)]">
              <span className="mt-0.5 shrink-0">
                <IconLock size="0.95rem" />
              </span>
              Pelaajien tiedot pysyvät omalla laitteellasi. Jakokuvissa näkyvät vain etunimi ja numero, taidot eivät koskaan.
            </p>
            <button type="button" onClick={onClose} className="lp-btn lp-btn-line h-10 px-4 text-sm">
              Piilota
              <IconChevronDown size="1rem" className="rotate-180" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Kuva laitteen kehyksessä; napautus suurentaa. */
function Shot({ name, onZoom, className }: { name: ShotName; onZoom: (n: ShotName) => void; className: string }) {
  const s = SHOTS[name];
  const pc = name.startsWith('pc-');
  return (
    <button type="button" onClick={() => onZoom(name)} className={`block ${className}`} aria-label={`Suurenna: ${s.alt}`}>
      <img
        src={src(name)}
        srcSet={srcSet(name)}
        sizes={pc ? '(min-width: 900px) 600px, 92vw' : '(min-width: 900px) 300px, 70vw'}
        width={s.w}
        height={s.h}
        alt=""
        loading="lazy"
        decoding="async"
      />
    </button>
  );
}

/** Animoitu esittely: PC ja puhelin, näkymät vaihtuvat itsestään; tarinapalkki, tauko ja valinta. */
function Showcase({ onZoom }: { onZoom: (n: ShotName) => void }) {
  const [idx, setIdx] = useState(0);
  const [prev, setPrev] = useState<number>();
  const [userPaused, setUserPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [visible, setVisible] = useState(true);
  const [auto] = useState(() => !reducedMotion());
  const root = useRef<HTMLDivElement>(null);
  const paused = !auto || userPaused || hover || !visible;
  const scene = SCENES[idx];

  const go = (n: number) => {
    setPrev(idx);
    setIdx((n + SCENES.length) % SCENES.length);
  };

  // Seuraavan kohdan kuvat puretaan valmiiksi, ettei vaihto nyki ensimmäisellä kerralla.
  useEffect(() => {
    const next = SCENES[(idx + 1) % SCENES.length];
    root.current?.querySelectorAll<HTMLImageElement>('.lp-slide img').forEach((img) => {
      if (img.currentSrc.includes(`/${next.pc}`) || img.currentSrc.includes(`/${next.phone}`)) img.decode?.().catch(() => {});
    });
  }, [idx]);

  // Esittely pysähtyy, kun se ei ole näkyvissä (ei kulu taustalla).
  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const state = (i: number) => (i === idx ? 'active' : i === prev ? 'prev' : 'idle');
  const pcShots = [...new Set(SCENES.map((s) => s.pc))];

  return (
    <div
      ref={root}
      className={`lp-showcase w-full min-[900px]:ml-auto ${paused ? 'lp-paused' : ''}`}
      role="region"
      aria-roledescription="esittely"
      aria-label="Kuvia sovelluksesta"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setHover(true)}
      onPointerLeave={() => setHover(false)}
      // Näppäimistöllä kohdistettu esittely pysähtyy; hiiren napautus ei pysäytä pysyvästi.
      onFocus={(e) => e.target.matches(':focus-visible') && setHover(true)}
      onBlur={() => setHover(false)}
    >
      <div className="relative mx-auto aspect-[100/108] w-full max-w-[620px] min-[900px]:aspect-[100/94]">
        {/* PC taustalla */}
        <button type="button" onClick={() => onZoom(scene.pc)} className="lp-pc absolute left-0 top-[4%] w-[86%] min-[900px]:w-[84%]" aria-label={`Suurenna: ${SHOTS[scene.pc].alt}`}>
          <span className="lp-pc-bar" aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <span className="relative isolate block aspect-[1280/800] overflow-hidden">
            {pcShots.map((n) => (
              <span key={n} className="lp-slide" data-state={n === scene.pc ? 'active' : prev !== undefined && n === SCENES[prev].pc ? 'prev' : 'idle'} aria-hidden={n !== scene.pc}>
                <img src={src(n)} srcSet={srcSet(n)} sizes="(min-width: 900px) 520px, 86vw" width={1280} height={800} alt="" decoding="async" />
              </span>
            ))}
          </span>
        </button>

        {/* Puhelin edessä */}
        <button
          type="button"
          onClick={() => onZoom(scene.phone)}
          className="lp-phone absolute right-[2%] top-[13%] w-[46%] min-[900px]:right-[3%] min-[900px]:top-[12%] min-[900px]:w-[38%]"
          aria-label={`Suurenna: ${SHOTS[scene.phone].alt}`}
        >
          <span className="relative isolate block aspect-[390/844] overflow-hidden rounded-[19px] bg-[var(--lp-paper)] min-[900px]:rounded-[24px]">
            {SCENES.map((s, i) => (
              <span key={s.phone} className="lp-slide" data-state={state(i)} aria-hidden={i !== idx}>
                <img src={src(s.phone)} srcSet={srcSet(s.phone)} sizes="(min-width: 900px) 236px, 44vw" width={390} height={844} alt="" decoding="async" />
              </span>
            ))}
          </span>
        </button>

        {/* Merkinnät */}
        <div key={idx} aria-hidden>
          <span className="lp-chip lp-chip-light absolute left-[18%] top-[31%] z-10 min-[900px]:left-[28%] min-[900px]:top-[25%]" style={{ '--d': '500ms' } as CSSProperties}>
            {scene.chips[0]}
          </span>
          <span className="lp-chip lp-chip-accent absolute bottom-[10%] right-0 z-10" style={{ '--d': '1100ms' } as CSSProperties}>
            {scene.chips[1]}
          </span>
        </div>
      </div>

      {/* Tarinapalkki ja kuvateksti */}
      <div className="mt-[18px] flex items-center gap-2.5">
        <div className="flex flex-1 gap-1.5" role="tablist" aria-label="Esittelyn kohdat">
          {SCENES.map((s, i) => (
            <button key={s.title} type="button" role="tab" aria-selected={i === idx} aria-label={s.title} onClick={() => go(i)} className="group flex h-6 flex-1 items-center">
              <span className="relative block h-1 w-full overflow-hidden rounded-full bg-[var(--lp-line)] group-hover:bg-[var(--lp-line-strong)]">
                <span
                  key={i === idx ? `run-${idx}` : `idle-${i}`}
                  className="lp-fill absolute inset-0 rounded-full bg-[var(--lp-deep)]"
                  style={{ '--dur': `${SCENE_MS}ms` } as CSSProperties}
                  data-run={i === idx && auto ? '' : undefined}
                  data-done={i < idx || (i === idx && !auto) ? '' : undefined}
                  onAnimationEnd={() => i === idx && go(idx + 1)}
                />
              </span>
            </button>
          ))}
        </div>
        {auto && (
          <button
            type="button"
            onClick={() => setUserPaused((p) => !p)}
            className="lp-pause press flex size-[34px] shrink-0 items-center justify-center rounded-full border border-[var(--lp-line)] bg-[var(--lp-raised)] text-[var(--lp-ink)]"
            aria-label={userPaused ? 'Jatka esittelyä' : 'Pysäytä esittely'}
          >
            {userPaused ? <IconPlay size="0.85rem" /> : <IconPause size="0.85rem" />}
          </button>
        )}
      </div>
      <div key={idx} className="lp-caption mt-2.5 min-h-[4.5rem]" aria-live={auto && !userPaused ? 'off' : 'polite'}>
        <div className="font-display text-[21px] font-medium leading-tight">{scene.title}</div>
        <p className="mt-1 text-[15px] leading-snug text-[var(--lp-ink-2)]">{scene.text}</p>
      </div>
    </div>
  );
}

/** Vierityksessä esiin: ryhmä saa luokan is-in, kun se tulee näkyviin; lapset (.lp-reveal) porrastetusti. */
function Reveal({ as = 'div', className = '', children, ...aria }: { as?: 'div' | 'section'; className?: string; children: ReactNode; id?: string; 'aria-label'?: string; 'aria-labelledby'?: string }) {
  const ref = useRef<HTMLElement | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const props = { ref: (el: HTMLElement | null) => void (ref.current = el), className: `${className} ${inView ? 'is-in' : ''}`, ...aria };
  if (as === 'section') return <section {...props}>{children}</section>;
  return <div {...props}>{children}</div>;
}

/**
 * Tekijän tarina (4.12.2026) aiemman lainauksen tilalle, heti tosiasioiden jälkeen: lähtökohtana liikkumisen
 * kirjaaminen ja suositukset, jalkapallo ja valmennuksen työkalut vasta sen jälkeen valinnaisina.
 */
function Story() {
  return (
    <Reveal as="section" className="pt-16 min-[900px]:pt-[88px]" aria-labelledby="story-title">
      <div className="lp-wrap">
        <div className="lp-reveal mx-auto max-w-[712px]">
          <p className="text-sm font-bold text-[var(--lp-kicker)]">Tekijältä</p>
          <h2 id="story-title" className="mt-2 font-display text-[clamp(28px,3vw,38px)] font-medium leading-[1.15] tracking-[-0.015em]">
            Miksi tein tämän sovelluksen
          </h2>
          <div className="mt-5 space-y-4 text-[17px] leading-relaxed text-[var(--lp-ink-2)]">
            <p>
              Minulta kysyttiin kerran, paljonko lapseni liikkuu viikossa, enkä osannut vastata. Arvelin, että treeneistä, välitunneilta ja pihaleikeistä kertyy liikuntaa riittävästi,
              mutta en tiennyt sitä varmasti. En myöskään tiennyt, mitä virallisissa liikkumissuosituksissa oikeastaan sanotaan.
            </p>
            <p>
              Halusin nähdä koko kuvan yhdestä paikasta: harrastukset, koulumatkat, välitunnit ja viikonlopun retket. Kirjaamisen piti olla niin vaivatonta, että sitä jaksaa tehdä
              viikosta toiseen. Siksi säännölliset harrastukset lisätään kerran, ja tehty treeni vain kuitataan. Viikon lopussa näkee yhdellä silmäyksellä, täyttyikö suositus.
            </p>
            <p>
              Minuuttien lisäksi halusin talteen sen, miltä liikkuminen tuntui: mitä treenissä tehtiin, kuinka raskas se oli ja miten lapsi itse koki onnistuneensa. Lapsen oma
              näkemys kirjataan kommenttiin, ja myöhemmin on mukava palata siihen, mitä hän silloin ajatteli.
            </p>
            <p>
              Jalkapallon vanhempivalmentajana ja futisisänä kaipasin lisäksi selkeää paikkaa pelien ja turnausten tuloksille ja kommenteille. Samalla syntyivät työkalut
              valmennustyöhön: peluutus, pelikello ja taktiikkataulu. Ne sopivat luontevasti samaan kokonaisuuteen, koska ne käyttävät samoja tietoja, mutta ne ovat valinnaisia,
              eikä sovelluksen muu käyttö edellytä niitä.
            </p>
            <p className="font-display text-[clamp(19px,1.8vw,22px)] italic leading-[1.5] text-[var(--lp-ink)]">
              Pääasia on silti yksinkertainen: lapsen liikkumisen saa kirjattua tarkasti mutta vaivattomasti.
            </p>
          </div>
          <p className="mt-5 text-[15px] text-[var(--lp-ink-3)]">Tuomas, sovelluksen tekijä</p>
        </div>
      </div>
    </Reveal>
  );
}

/**
 * Asennus (4.12.2026): sovellus asennetaan selaimesta, ei sovelluskaupasta. Kolme korttia (iPhone, Android, PC),
 * tämän laitteen kortissa merkintä. Ohjeet samat kuin sovelluksessa (settings/install.ts).
 */
function InstallGuide() {
  const [here] = useState(currentInstallPlatform);
  return (
    <Reveal as="section" id="asennus" className="scroll-mt-[84px] pt-16 min-[900px]:pt-24" aria-labelledby="install-title">
      <div className="lp-wrap">
        <div className="lp-reveal max-w-[712px]">
          <p className="text-sm font-bold text-[var(--lp-kicker)]">Asennus</p>
          <h2 id="install-title" className="mt-2 font-display text-[clamp(28px,3vw,38px)] font-medium leading-[1.15] tracking-[-0.015em]">
            Asenna sovellus selaimesta
          </h2>
          <p className="mt-4 leading-relaxed text-[var(--lp-ink-2)]">
            Sovellusta ei ladata sovelluskaupasta. Se lisätään selaimesta puhelimen aloitusnäytölle tai PC:lle omaksi sovellukseksi, jolloin se aukeaa omaan ikkunaansa ja toimii myös
            ilman verkkoyhteyttä. Asennuksen voi tehdä jo ennen kutsukoodia, ja ohjeet näkyvät myös sovelluksessa.
          </p>
        </div>
        <ul className="lp-reveal mt-8 grid gap-4 min-[900px]:grid-cols-3" aria-label="Asennusohjeet laitteittain">
          {INSTALL_ORDER.map((p) => {
            const g = INSTALL_GUIDE[p];
            return (
              <li key={p} className={`rounded-2xl border bg-[var(--lp-raised)] p-5 sm:p-6 ${p === here ? 'border-[var(--lp-kicker)]' : 'border-[var(--lp-line)]'}`}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-[17px] font-bold">{g.title}</h3>
                  {p === here && <span className="rounded-full bg-[var(--lp-paper-2)] px-2.5 py-1 text-xs font-bold text-[var(--lp-kicker)]">Tämä laite</span>}
                </div>
                <ol className="mt-3 space-y-2.5 text-[15px] leading-snug text-[var(--lp-ink-2)]">
                  {g.steps.map((s, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="w-4 shrink-0 font-display text-lg font-medium leading-5 text-[var(--lp-kicker)]">{i + 1}</span>
                      <span className="min-w-0">{s}</span>
                    </li>
                  ))}
                </ol>
                <p className={`mt-4 border-t border-[var(--lp-line)] pt-3 text-sm leading-snug ${p === 'ios' ? 'font-semibold text-[var(--lp-ink)]' : 'text-[var(--lp-ink-3)]'}`}>{g.note}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </Reveal>
  );
}

/** Kutsuosoite kootaan vasta selaimessa (contact.ts). */
function useAddress() {
  const [address, setAddress] = useState<string>();
  useEffect(() => setAddress(contactAddress()), []);
  return address;
}
const mailto = (address: string) => `mailto:${address}?subject=${encodeURIComponent('Kutsukoodi: Liikkumisen seuranta')}`;

/**
 * Vaalea / tumma teema alkusivun yläpalkissa (27.11.2026). Sama laitekohtainen valinta kuin sovelluksen
 * Ulkoasu-asetuksissa, joten se säilyy myös sovellukseen siirryttäessä.
 */
function ThemeToggle() {
  const dark = useIsDark();
  const [, setChoice] = useThemeChoice();
  const label = dark ? 'Vaihda vaaleaan teemaan' : 'Vaihda tummaan teemaan';
  return (
    <button
      type="button"
      onClick={() => setChoice(dark ? 'light' : 'dark')}
      className="lp-btn lp-btn-line size-[38px] shrink-0 p-0 min-[481px]:size-11"
      aria-label={label}
      title={label}
    >
      {dark ? <IconSun size="1.15rem" /> : <IconMoon size="1.15rem" />}
    </button>
  );
}

/**
 * Kutsukoodin kenttä (4.12.2026): bar = yläpalkissa PC:llä (virheet pienessä kuplassa kentän alla),
 * panel = yläpalkin alle avautuva kenttä kapealla näytöllä, dark = pikatestin tuloksen yhteydessä tummalla taustalla.
 */
function InviteForm({
  inputRef,
  onUnlock,
  linkFailed,
  address,
  dark,
  variant = dark ? 'dark' : 'panel',
  idPrefix = '',
}: {
  inputRef: RefObject<HTMLInputElement | null>;
  onUnlock: () => void;
  linkFailed: boolean;
  address?: string;
  dark?: boolean;
  variant?: 'bar' | 'panel' | 'dark';
  idPrefix?: string;
}) {
  const ids = (n: string) => (idPrefix ? `${idPrefix}-${n}` : n);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const bar = variant === 'bar';

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!code.trim()) {
      setError('Kirjoita kutsukoodi.');
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(undefined);
    const ok = await checkInvite(code).catch(() => false);
    setBusy(false);
    if (ok) onUnlock();
    else {
      setError('Koodi ei kelpaa. Tarkista kirjoitusasu tai pyydä uusi koodi.');
      inputRef.current?.select();
    }
  }

  const link = address ? (
    <a className={`font-semibold underline underline-offset-2 ${dark ? 'text-[var(--hero-ink)] decoration-[var(--hero-accent)]' : 'text-[var(--lp-ink-2)]'}`} href={mailto(address)}>
      {address}
    </a>
  ) : (
    '…'
  );

  const input = (
    <input
      ref={inputRef}
      id={ids('invite-code')}
      className={
        dark
          ? 'block min-h-12 w-full min-w-0 flex-1 rounded-[10px] border-0 bg-white/95 px-4 text-base text-[#1c2b24] placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-[color-mix(in_oklab,var(--hero-accent)_55%,transparent)]'
          : bar
            ? 'lp-input lp-input-bar'
            : 'lp-input'
      }
      value={code}
      onChange={(e) => {
        setCode(e.target.value);
        setError(undefined);
      }}
      autoComplete="off"
      autoCapitalize="characters"
      spellCheck={false}
      placeholder={bar ? 'Kutsukoodi' : 'SANA-SANA-12'}
      aria-invalid={!!error}
      aria-describedby={error ? ids('invite-error') : bar ? undefined : ids('invite-help')}
    />
  );

  if (bar) {
    // Kutsulinkin virhe näkyy kuplassa, kunnes kenttään kirjoitetaan.
    const note = error ?? (linkFailed && !code ? 'Kutsulinkin koodi ei kelpaa. Kirjoita koodi tai pyydä uusi.' : undefined);
    return (
      <form id={ids('kutsukoodi')} onSubmit={submit} className="relative flex items-center gap-2" noValidate>
        <label htmlFor={ids('invite-code')} className="sr-only">
          Kutsukoodi
        </label>
        {input}
        <button type="submit" disabled={busy} className="lp-btn lp-btn-dark h-11 shrink-0 px-[18px] text-[15px] disabled:opacity-70">
          {busy ? 'Hetki…' : 'Avaa sovellus'}
        </button>
        {note && (
          <p
            id={error ? ids('invite-error') : undefined}
            role={error ? 'alert' : 'status'}
            className="lp-bubble absolute right-0 top-full mt-2.5 w-[300px] text-sm font-semibold"
          >
            {note}
          </p>
        )}
      </form>
    );
  }

  return (
    <form
      id={ids('kutsukoodi')}
      onSubmit={submit}
      className={dark ? 'max-w-xl rounded-[1.4rem] bg-white/[0.07] p-4 ring-1 ring-white/15 sm:p-5' : 'w-full max-w-[440px]'}
      noValidate
    >
      <label htmlFor={ids('invite-code')} className={`block text-sm font-bold ${dark ? '' : 'text-[var(--lp-ink-2)]'}`}>
        {dark ? 'Kutsukoodi' : 'Onko sinulla kutsukoodi?'}
      </label>
      {linkFailed && !error && (
        <p className="mt-2 rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-950" role="status">
          Kutsulinkin koodi ei kelpaa. Kirjoita koodi tai pyydä uusi.
        </p>
      )}
      <div className="mt-2.5 flex gap-2.5">
        {input}
        <button type="submit" disabled={busy} className={`lp-btn h-12 shrink-0 px-5 disabled:opacity-70 ${dark ? 'lp-btn-accent' : 'lp-btn-dark'}`}>
          {busy ? 'Hetki…' : dark ? 'Avaa' : 'Avaa sovellus'}
        </button>
      </div>
      {error ? (
        <p id={ids('invite-error')} className={`mt-2 text-sm font-semibold ${dark ? 'text-[#ffd4c4]' : 'text-[var(--lp-error)]'}`} role="alert">
          {error}
        </p>
      ) : (
        <p id={ids('invite-help')} className={`mt-3 text-sm ${dark ? 'text-[var(--hero-ink-soft)]' : 'text-[var(--lp-ink-3)]'}`}>
          {dark ? 'Ei koodia? Pyydä kutsu: ' : 'Pyydä kutsu: '}
          {link}
          {dark ? null : '. Koodin jälkeen voit tutustua esimerkkiin ennen omien tietojen lisäämistä.'}
        </p>
      )}
    </form>
  );
}

/**
 * Suositukset lähteineen heti otsikon alla (4.12.2026): mihin sovellus lapsen liikkumista vertaa.
 * Luvut samat kuin RECOMMENDATIONS-vakiossa; linkki avaa UKK-instituutin oppaan uuteen välilehteen.
 */
function RecommendationNote() {
  return (
    <aside className="lp-reco mt-6 max-w-[34em] [@media(max-height:780px)]:mt-4" aria-labelledby="reco-title">
      <h2 id="reco-title" className="text-[15px] font-bold text-[var(--lp-ink)]">
        Mihin sovellus vertaa?
      </h2>
      <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--lp-ink-2)]">
        Virallisiin suomalaisiin liikkumissuosituksiin: alle kouluikäisille vähintään 3 tuntia liikkumista päivässä, kouluikäisille (7–17 v) vähintään tunti reipasta ja
        rasittavaa liikkumista päivässä ja aikuisille vähintään 2,5 tuntia reipasta liikkumista viikossa (rasittava minuutti lasketaan kahdeksi) sekä lihaskuntoa kahdesti
        viikossa. Yli 65-vuotiailla tavoite on sama, ja lihasvoiman rinnalla harjoitetaan tasapainoa ja notkeutta. Lasten ja nuorten suositukset on julkaissut opetus- ja
        kulttuuriministeriö, aikuisten ja yli 65-vuotiaiden suositukset UKK-instituutti.
      </p>
      <a
        href={SOURCES.ukkAllAges.url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-2 inline-block text-[15px] font-semibold text-[var(--lp-kicker)] underline underline-offset-2"
      >
        Lue suositukset UKK-instituutin oppaasta
      </a>
    </aside>
  );
}

/** Suurennettu kuva koko näytölle; sulkeutuu napautuksella tai Esc-näppäimellä. */
function Zoom({ name, onClose }: { name: ShotName; onClose: () => void }) {
  const s = SHOTS[name];
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={s.alt} className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={onClose}>
      <img src={src(name)} srcSet={srcSet(name)} sizes="92vw" width={s.w} height={s.h} alt={s.alt} className="h-auto max-h-[92dvh] w-auto max-w-full rounded-xl shadow-2xl" />
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        className="press absolute right-4 top-[max(1rem,env(safe-area-inset-top))] flex size-11 items-center justify-center rounded-full bg-white/90 text-slate-900 shadow"
        aria-label="Sulje kuva"
      >
        <IconClose size="1.2rem" />
      </button>
    </div>
  );
}
