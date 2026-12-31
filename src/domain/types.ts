// Domain types – SPEC.md section 6 (tietomalli) and 7.11 (funktiorajapinnat).
// Pure type definitions: no runtime dependencies.
import type { Holiday } from './holidays';
import type { BoardStroke, BoardToken, BoardView } from './tacticsBoard';

// ---------- perustyypit ----------
export type UUID = string; // crypto.randomUUID() or a derived id (see ids.ts)
export type ISODate = string; // 'YYYY-MM-DD', paikallinen päivä
export type HHmm = string; // '17:30'
export type Timestamp = string; // ISO 8601 UTC, vain kirjanpitoon
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7; // ISO: 1 = ma
export interface YearMonth {
  year: number;
  month: number; // 1–12
}

export type RecommendationGroup = 'early_years' | 'school_age' | 'adult';
export type Category =
  | 'hobby'
  | 'school_pe'
  | 'school_recess'
  | 'daycare'
  | 'commute'
  | 'self_directed'
  | 'family'
  | 'other';
export type Context = 'organized' | 'self_directed' | 'everyday';
export type MovementGroup =
  | 'ball_games'
  | 'endurance'
  | 'wheels'
  | 'winter'
  | 'water'
  | 'jumping_gymnastics'
  | 'strength'
  | 'play'
  | 'varies'
  | 'other';
export type StrengthDefault = 'yes' | 'ask' | 'no';
export type Effort = -1 | 0 | 1; // kevyempi | tavallinen | kovempi
/** Kirjauksessa valittu tehon esiasetus ("enimmäkseen …"); sovelluksen oma arvio. */
export type IntensityPreset = 'light' | 'moderate' | 'vigorous';

export interface IntensityShares {
  light: number;
  moderate: number;
  vigorous: number;
} // 0–1, summa ≤ 1
export interface IntensityMinutes {
  light: number;
  moderate: number;
  vigorous: number;
}

// ---------- synkronointi ----------
export type DeviceId = string; // crypto.randomUUID(), luodaan laitteen ensikäynnistyksessä

export interface SyncFields {
  updatedAt: Timestamp; // päivitetään JOKAISESSA muutoksessa, myös tilan vaihdossa
  updatedBy: DeviceId; // laite, joka teki viimeisimmän muutoksen
  deletedAt?: Timestamp; // poistomerkintä; tietuetta ei poisteta fyysisesti
}

// ---------- profiili ----------
/** Viikon pääkortin teemat: app = sovelluksen väriteema (oletus), profile = profiilin oma väri. */
export type HeroTheme = 'app' | 'evening' | 'pitch' | 'morning' | 'graphite' | 'profile';
/** Pääkortin kuvio värin päällä (29.12.2026): kaaret, aallot, pisteet tai kenttäviivat. */
export type HeroPattern = 'arcs' | 'waves' | 'dots' | 'lines';
export const HERO_THEME_IDS: readonly HeroTheme[] = ['app', 'evening', 'pitch', 'morning', 'graphite', 'profile'];

export interface Profile extends SyncFields {
  id: UUID;
  name: string; // lempinimi riittää
  kind: 'child' | 'adult';
  birthYear: number;
  birthMonth: number; // 1–12; syntymäpäivää ei tallenneta
  schoolStart?: YearMonth; // koulun aloitus, lapsilla
  groupOverride?: RecommendationGroup;
  color: string;
  /** Profiilikuva pienennettynä (JPEG data URL, ~256 px); vain tällä laitteella, varmuuskopiossa ja synkronoinnissa. */
  photo?: string;
  /** Seurannan alku, jos eri kuin profiilin luontipäivä (esim. aiemmin aloitettu seuranta). */
  trackingStart?: ISODate;
  /**
   * Jalkapallo-ominaisuus (SPEC 16): välilehti, joukkueet, pelit ja jalkapallon lisätiedot.
   * Puuttuessa päätellään datasta (on jalkapallokirjauksia, joukkueita tai pelejä).
   */
  football?: boolean;
  /** "Viime viikko lyhyesti" suljettu tämän viikon (maanantai) osalta; synkronoituu laitteiden välillä. */
  digestSeenWeek?: ISODate;
  /** Suositusryhmän vaihtumisen muistutus kuitattu (vaihtumispäivä, 25.12.2026); synkronoituu laitteiden välillä. */
  groupChangeSeen?: ISODate;
  /** Lajit, jotka on piilotettu tämän profiilin lajivalikoista (14.11.2026). Vanhat kerrat säilyvät. */
  hiddenTypeIds?: UUID[];
  /** Viikon huomiot (24.11.2026): false = liikkumissuosituksen huomiot pois; puuttuessa päällä. */
  insightsRec?: boolean;
  /** Viikon huomiot: false = urheilun kuormituksen huomiot (lapset) pois; puuttuessa päällä. */
  insightsLoad?: boolean;
  /** Viikon pääkortin teema (24.11.2026); puuttuessa sovelluksen väriteema. Synkronoituu profiilin mukana. */
  heroTheme?: HeroTheme;
  /** Pääkortin teema tummassa tilassa (24.11.2026); puuttuessa sama kuin heroTheme. 'app' tallennetaan erikseen. */
  heroThemeDark?: HeroTheme;
  /** Pääkortin kuvio, sama vaaleassa ja tummassa tilassa (29.12.2026); puuttuessa tasainen. */
  heroPattern?: HeroPattern;
  /** Pelinumero pelaajakorttiin (1.12.2026), 0–99; synkronoituu profiilin mukana. */
  shirtNumber?: number;
  /**
   * Valmentaja (1.12.2026): profiilin joukkueille Pelaajat-osio ja myöhemmin peluutussuunnitelma. Puuttuu = pois.
   * Koskee vain oman lapsen joukkueita ja pelejä.
   */
  coach?: boolean;
  /**
   * Seuran sisäiset pelit tuloksiin (1.1.199): true = sisäisiksi merkityt pelit lasketaan tuloksiin, maaleihin ja
   * tilastoihin kuten muutkin. Puuttuu = eivät ole mukana (oletus).
   */
  internalInStats?: boolean;
  /** Unen seuranta (15.12.2026): aamukuittaus, jaksaminen ja ikäsuositus. Puuttuu = pois. Ei jaettavissa koosteissa. */
  sleep?: boolean;
  /** Unirytmi (15.12.2026, 1.1.213): tavalliset ajat aamun mukaan; aamukuittauksen esitäyttö. Puuttuu = opitaan kirjauksista. */
  sleepRhythm?: SleepRhythm;
  /** Valmistautumisaika aamulla ennen menoa (min) nukkumaanmenosuositukseen (1.1.213). Puuttuu = 90. */
  sleepPrepMin?: number;
  /** Aamutoimet ennen lähtöä (min), kun menolle on annettu lähtöaika (1.1.214). Puuttuu = 60. */
  sleepMorningMin?: number;
  sortOrder: number;
  archived: boolean;
  createdAt: Timestamp;
}

// ---------- liikkumismuoto ----------
/**
 * 'friendly' = harjoituspeli (17.11.2026): tulos valinnainen; tilastoihin (pelien määrä, V–T–H, maalit, peliaika) vain
 * pelikohtaisella valinnalla Mukaan tilastoihin (28.11.2026).
 */
export type FootballKind = 'training' | 'game' | 'tournament' | 'friendly';
/** Sarja- tai turnaustaso: Elite = kovatempoinen, Kilpa = reipas, Haaste = kevyempi. */
export type GameLevel = 'elite' | 'kilpa' | 'haaste';

export interface ActivityType extends SyncFields {
  id: UUID;
  key?: string; // sisäänrakennetuilla pysyvä avain, esim. 'football_training'
  name: string;
  /** Emoji; käytetään myös tekstinä (valikot, otsikot), kun omaa kuvaa ei voi näyttää. */
  icon: string;
  /** Oma kuva (pieni JPEG data URL), valinnainen; näytetään emojin sijaan lajikuvakkeissa. */
  image?: string;
  category: Category;
  movementGroup: MovementGroup;
  shares: IntensityShares; // sovelluksen oletusarvio, muokattava
  muscleDefault: StrengthDefault;
  boneDefault: StrengthDefault;
  sport?: 'football';
  footballKind?: FootballKind; // jalkapallon alalaji määräytyy lajista
  usesPlayedMinutes: boolean; // peli ja turnaus
  /** Kerran voi jakaa osiin (monta tekemistä, esim. liikuntapuisto); sisäänrakennetuista liikuntapuisto. */
  multiActivity?: boolean;
  /** Suosikkilaji (24.11.2026): näkyy lajivalinnoissa ensimmäisenä; synkronoituu. */
  favorite?: boolean;
  builtIn: boolean;
  archived: boolean;
  sortOrder: number;
}

// ---------- kerros 1: perusarvio ----------
export interface Estimate extends SyncFields {
  id: UUID;
  profileId: UUID;
  category: Category;
  label: string; // 'Välitunnit ja pihaleikit'
  weekdayMin: number; // ma–pe
  weekendMin: number; // la–su
  shares: IntensityShares;
  validFrom: ISODate;
  validTo?: ISODate; // mukaan luettu päivä
  createdAt: Timestamp;
}

// ---------- kerros 2: suunnitelma ----------
export interface TemplateItem extends SyncFields {
  id: UUID;
  profileId: UUID;
  activityTypeId: UUID;
  weekdays: Weekday[];
  startTime?: HHmm;
  /** Lähtö kotoa (1.1.218): siirtyy suunniteltuihin kertoihin ja nukkumaanmenosuositukseen. */
  departTime?: HHmm;
  durationMin: number;
  validFrom: ISODate;
  validTo?: ISODate; // esim. syyskausi; mukaan luettu päivä
  active: boolean;
  note?: string;
  /** Tarkenne, joka näkyy viikolla (esim. "Talenttitreeni"); siirtyy suunnitelmiin ja kertoihin. */
  label?: string;
  /**
   * Jalkapallotreeni (17.11.2026): oletuksena omatoiminen alku- ja loppuverryttely (min). Kuittaus luo
   * treenille linkitetyn "Jalkapallo – omatoiminen" -kerran (Session.linkedTo).
   */
  selfBeforeMin?: number;
  selfAfterMin?: number;
  /** Seuran jalkapallotreeni (19.11.2026): oma joukkue (Team.id), jonka kanssa treenataan; siirtyy kuitattuun kertaan. */
  teamId?: UUID;
  /** Teho valmiiksi (26.11.2026): kuittaus ja ennusteet käyttävät esiasetusta lajin arvion sijaan; puuttuu = lajin arvio. */
  intensityPreset?: IntensityPreset;
  createdAt: Timestamp;
}

export type PlannedStatus = 'open' | 'done' | 'skipped';
export type SkipReason = 'sick' | 'injured' | 'cancelled' | 'holiday' | 'other_commitment' | 'other';

export interface PlannedSession extends SyncFields {
  id: UUID;
  /** Pelipäivän pikakirjaus merkitty valmiiksi tänä päivänä (28.11.2026); synkronoituu laitteille. */
  quickDoneDate?: ISODate;
  profileId: UUID;
  activityTypeId: UUID;
  date: ISODate;
  startTime?: HHmm;
  /** Lähtö kotoa (1.1.214, valinnainen): nukkumaanmenosuositus laskee herätyksen tästä. */
  departTime?: HHmm;
  durationMin: number; // suunniteltu; ei muutu kuitatessa
  templateItemId?: UUID; // puuttuu, jos lisätty käsin
  status: PlannedStatus;
  skipReason?: SkipReason;
  /** Sovellus ohitti kerran poissaolojakson vuoksi (24.11.2026); avataan uudelleen, jos jakso lyhenee. */
  autoSkipped?: boolean;
  /** Käyttäjä palautti sovelluksen ohittaman kerran (24.12.2026): sama jakso ei ohita sitä uudelleen. */
  reopenedAt?: Timestamp;
  /** Vapaa kommentti väliin jääneelle kerralle (24.11.2026), esim. "kipeä kurkku". */
  skipNote?: string;
  sessionId?: UUID; // kun status = 'done'
  /** Tätä kertaa on muutettu yksittäin (kesto/kellonaika); viikkopohjan muokkaus ei kumoa muutosta. */
  overridden?: boolean;
  /** Tarkenne viikkopohjasta (esim. "Futsal"). */
  label?: string;
  /** Yksittäin suunniteltu seuran treeni (19.11.2026): oma joukkue. Viikkorytmin kerroilla joukkue luetaan pohjariviltä. */
  teamId?: UUID;
  /** Viikkorytmin teho (26.11.2026), kopioitu pohjariviltä: kuittauksen oletus ja ennusteen teho. */
  intensityPreset?: IntensityPreset;
  /** Valmennusta (8.12.2026): ei valmentajan omaa liikuntaa; johdetaan lajista ja joukkueesta (db/coaching). */
  coaching?: true;
  createdAt: Timestamp;
}

// ---------- kerros 3: toteuma ----------
export interface Session extends SyncFields {
  id: UUID;
  /** Pelipäivän pikakirjaus merkitty valmiiksi tänä päivänä (28.11.2026); synkronoituu laitteille. */
  quickDoneDate?: ISODate;
  profileId: UUID;
  activityTypeId: UUID;
  date: ISODate;
  startTime?: HHmm;
  durationMin: number;
  /**
   * Sekuntikellolla kellotettu tarkka aika sekunteina (25.11.2026); durationMin on sen pyöristys minuutteihin.
   * Poistuu, jos kestoa muutetaan käsin.
   */
  timedSec?: number;
  playedMin?: number; // peli ja turnaus
  /** Peli ja turnaus: lämmittely (min, treenin teholla); puuttuessa 15. */
  warmupMin?: number;
  /** Peli ja turnaus: peliaika-arvio (osuus peliajasta kentällä), kun pelattuja minuutteja ei ole; puuttuessa 0,7. */
  playShare?: number;
  effort: Effort;
  intensitySource: 'profile' | 'manual';
  sharesSnapshot?: IntensityShares; // käytetty profiili, kun source = 'profile'
  /** Kirjauksessa valittu esiasetus; silloin snapshot = esiasetuksen osuudet, eikä "Laske uudelleen" koske kertaa. */
  intensityPreset?: IntensityPreset;
  minutes: IntensityMinutes; // tallennettu laskentatulos
  muscle: boolean;
  bone: boolean;
  plannedSessionId?: UUID;
  note?: string;
  /** Tarkenne lajin nimen rinnalle (esim. "Joukkuetreeni", "Taitokoulu", "Uinti koululiikunnassa"). */
  label?: string;
  /** Arkiliikunnan päiväkohtainen vahvistus (Tarkista-paneelista); näytetään arkiliikuntarivillä. */
  estimateConfirmed?: boolean;
  /**
   * Osat (14.11.2026): esim. liikuntapuistossa trampoliini 60 min, potkulauta 45 min. Kerran teho on osien
   * tehoprofiilien kestoilla painotettu keskiarvo; osien ulkopuolinen aika on taukoja (ei kerrytä tehominuutteja).
   */
  parts?: SessionPart[];
  /**
   * Treeniin linkitetty omatoiminen verryttely (17.11.2026): treenikerran tunniste. Tunniste on
   * johdettu (w:<treenin id>), joten kerta on kaikilla laitteilla sama. Minuutit ennen ja jälkeen treenin.
   */
  linkedTo?: UUID;
  selfBeforeMin?: number;
  selfAfterMin?: number;
  /**
   * Seuran jalkapallotreeni (19.11.2026): oma joukkue (Team.id), jonka kanssa treenattiin. Pelien joukkue on
   * jalkapallon lisätiedoissa (FootballDetails.teamId); treenillä joukkue on kerralla, jotta lisätietojen
   * puuttuminen (Lisätiedot-painike) ei muutu.
   */
  teamId?: UUID;
  /**
   * Valmennusta (8.12.2026): Valmennus-laji tai valmennettavan joukkueen treeni, peli tai turnaus. Ei lasketa
   * valmentajan omaan liikuntaan. Johdetaan lajista ja joukkueesta (db/coaching), ei aseteta käsin.
   */
  coaching?: true;
  createdAt: Timestamp;
}

export interface SessionPart {
  activityTypeId: UUID;
  durationMin: number;
}

export type FocusTag =
  | 'passing'
  | 'dribbling'
  | 'shooting'
  | 'one_v_one'
  | 'two_v_two'
  | 'small_sided'
  | 'goalkeeping'
  | 'game_understanding'
  | 'physical'
  | 'coordination'
  | 'other';

/** Pelimuoto (pelaajia per joukkue kentällä). */
export type GameFormat = '3v3' | '4v4' | '5v5' | '7v7' | '8v8' | '9v9' | '11v11';
/** Pelipaikka: maalivahti, puolustus, keskikenttä, hyökkäys. */
export type FieldPosition = 'gk' | 'def' | 'mid' | 'fwd';

export type PlayedState = 'none' | 'part' | 'full';

/** Koti- tai vieraspeli (18.11.2026). */
export type HomeAway = 'home' | 'away';

export interface GameResult {
  // yksi turnauksen peli
  opponent?: string;
  goalsFor?: number;
  goalsAgainst?: number;
  playedMin?: number;
  /** Pelasiko: ei / osan (peliaika-arvio) / koko pelin; tarkat minuutit (playedMin) ohittavat. */
  played?: PlayedState;
  /** Oman lapsen tekemät maalit tässä pelissä. */
  playerGoals?: number;
  /** Otteluohjelmasta: alkamisaika ja kenttä. */
  time?: HHmm;
  location?: string;
  /** Pelikohtainen kommentti (päiväkirja). */
  note?: string;
  /** Koti- vai vieraspeli (valinnainen, 18.11.2026); näkyy halutessa ennakko- ja tuloskuvassa. */
  homeAway?: HomeAway;
  /**
   * Seuran sisäinen peli (25.11.2026): oman seuran joukkuetta vastaan. Aika lasketaan normaalisti, mutta peli ei
   * kuulu tuloksiin, tilastoihin eikä (oletuksena) ennakko- ja tuloskuviin. false = käyttäjä poisti ehdotuksen.
   */
  internal?: boolean;
}

/** Turnauksen otteluohjelman rivi (ennen pelejä). */
export interface ScheduledGame {
  opponent?: string;
  time?: HHmm;
  location?: string;
  /** Koti- vai vieraspeli (valinnainen, 18.11.2026); näkyy halutessa ennakko- ja tuloskuvassa. */
  homeAway?: HomeAway;
  /** Seuran sisäinen peli (25.11.2026), ks. GameResult.internal; siirtyy kuitatessa tulosriville. */
  internal?: boolean;
}

export interface FootballDetails extends SyncFields {
  sessionId: UUID; // pääavain, 1:1 Session; laji kertoo treeni/peli/turnaus
  attendance: 'full' | 'partial';
  team?: string; // oma joukkue, esim. 'P2018 Valkoinen'
  teamId?: UUID; // linkki joukkueeseen (skeema v2)
  level?: GameLevel; // pelin tai turnauksen taso (skeema v2)
  games?: GameResult[]; // turnauksen pelit
  focusTags: FocusTag[];
  parentRating?: 1 | 2 | 3 | 4 | 5;
  enjoyment?: 1 | 2 | 3;
  ratingNote?: string;
  opponent?: string;
  goalsFor?: number;
  goalsAgainst?: number;
  /** Oman lapsen tekemät maalit (peli); turnauksessa pelirivien summa. */
  playerGoals?: number;
  /** Pelimuoto (peli ja turnaus), esim. 8v8. */
  format?: GameFormat;
  /** Pelipaikat, joilla lapsi pelasi (voi olla useita). */
  positions?: FieldPosition[];
  gamesCount?: number; // turnaus
  eventName?: string; // turnaus
  /** Turnauksen yhden pelin pituus (min) otteluohjelmasta; pelirivien "Koko pelin" / "Osan" laskentaan. */
  gameLengthMin?: number;
  /** Harjoituspelin lämmittely (min) pikakirjauksesta (24.11.2026): kesto = lämmittely + pelit × pelin pituus. */
  warmupMin?: number;
  /** Peli: pelasiko (ei / osan / koko pelin). */
  played?: PlayedState;
  /** Sarja, esim. P9 (valinnainen, 18.11.2026); näkyy ennakko- ja tuloskuvassa merkkinä. */
  series?: string;
  /** Koti- vai vieraspeli (valinnainen, 18.11.2026); näkyy halutessa ennakko- ja tuloskuvassa. */
  homeAway?: HomeAway;
  /** Tuloskuvan valinnainen kommentti (18.11.2026), enintään 140 merkkiä. */
  shareNote?: string;
  /** Harjoituspelin tuloskuvan otsikko (28.11.2026), enintään 40 merkkiä; ilman sitä "Pelitälli". */
  shareTitle?: string;
  /** Linkki pelin tai turnauksen tietoihin (17.11.2026), esim. otteluohjelma tai tulospalvelu; https-osoite. */
  link?: string;
  /** Harjoituspeli mukana tilastoissa (28.11.2026): pelien määrä, V–T–H, maalit ja peliaika. Puuttuu = ei. */
  inStats?: boolean;
}

// ---------- joukkueet ja pelikalenteri (skeema v2) ----------

/** Oma joukkue; oletustaso on joukkueen sarjataso, jonka voi vaihtaa tapahtumakohtaisesti. */
export interface Team extends SyncFields {
  id: UUID;
  profileId: UUID;
  name: string;
  /**
   * Treeniryhmä (19.11.2026): vain treenejä, ei pelejä (esim. pienryhmävalmennus, taitokoulu), aina käyttäjän
   * omalla nimellä. Puuttuu = joukkue. Ryhmä ei näy pelien joukkuevalinnoissa.
   */
  kind?: 'group';
  /** Vanha sarjataso: ei enää käytössä (taso on peli- ja turnauskohtainen); säilyy vanhoissa riveissä. */
  level?: GameLevel;
  /** Joukkuekuva pienennettynä (JPEG data URL), valinnainen. */
  photo?: string;
  /** Joukkueen tavallinen pelimuoto (oletus peleille), esim. 8v8. */
  format?: GameFormat;
  /** Joukkueen sarja, esim. P9 (24.11.2026): oletus uusille peleille ja turnauksille. */
  series?: string;
  /** Peliaika-arvio: osuus peliajasta kentällä (0,1–1); puuttuessa 0,7. */
  playShare?: number;
  /**
   * Valmennettava joukkue (8.12.2026, kaikenikäisille vaihe C): aikuisen profiilin joukkue, jota hän valmentaa.
   * Joukkueen pelit, turnaukset ja treenit eivät ole valmentajan omaa liikuntaa (Session.coaching), eikä
   * pelaajalistalla ole omaa riviä. Puuttuu = oma joukkue (lapsen joukkue tai aikuinen pelaa itse).
   */
  coached?: true;
  archived: boolean;
  createdAt: Timestamp;
}

/**
 * Tulevan pelin tai turnauksen tiedot, 1:1 suunniteltuun kertaan (PlannedSession, laji peli
 * tai turnaus). Suunnitelma näkyy viikolla ja kuitataan kuten muutkin; kuittaus esitäyttää
 * jalkapallon lisätiedot näistä tiedoista.
 */
export interface Fixture extends SyncFields {
  plannedSessionId: UUID; // pääavain
  teamId?: UUID;
  opponent?: string;
  eventName?: string; // turnaus
  location?: string;
  level?: GameLevel;
  gamesCount?: number; // turnaus
  /** Pelimuoto; puuttuessa käytetään joukkueen pelimuotoa. */
  format?: GameFormat;
  /** Turnauksen otteluohjelma; kuittaus luo näistä pelirivit tulosten kirjaamista varten. */
  games?: ScheduledGame[];
  /** Turnauksen kesto otteluohjelmasta: yhden pelin pituus (min); puuttuessa pelimuodon oletus. */
  gameLengthMin?: number;
  /** Lämmittely ennen jokaista peliä (min); puuttuessa 15. */
  warmupMin?: number;
  /** Loppuverryttely viimeisen pelin jälkeen (min); puuttuessa 0. */
  cooldownMin?: number;
  /** Kesto annettu käsin (ei lasketa otteluohjelmasta). */
  durationManual?: boolean;
  note?: string;
  /** "Tietoja puuttuu" (17.11.2026): esim. kellonaika tai paikka vielä tiedossa vain osittain; näkyy kalenterissa. */
  infoMissing?: boolean;
  /** Mitä puuttuu (valinnainen lyhyt teksti). */
  missingNote?: string;
  /** Ennakkokuvan valinnainen kommentti pelin alle (17.11.2026), enintään 140 merkkiä. */
  previewNote?: string;
  /** Sarja, esim. P9 (valinnainen, 18.11.2026); näkyy ennakko- ja tuloskuvassa merkkinä. */
  series?: string;
  /** Koti- vai vieraspeli (valinnainen, 18.11.2026); näkyy halutessa ennakko- ja tuloskuvassa. */
  homeAway?: HomeAway;
  /** Linkki pelin tai turnauksen tietoihin (17.11.2026), esim. otteluohjelma tai tulospalvelu; https-osoite. */
  link?: string;
  /** Harjoituspeli mukana tilastoissa (28.11.2026); siirtyy kuittauksessa kerran lisätietoihin. */
  inStats?: boolean;
}

// ---------- joukkueen pelaajat (skeema v5, 1.12.2026) ----------

/** Valmentajan arvioimat taidot (domain/players). */
export type PlayerFoot = 'right' | 'left' | 'both';

export type PlayerSkill =
  | 'goalkeeping'
  | 'defending'
  | 'ballControl'
  | 'passing'
  | 'finishing'
  | 'wingPlay'
  // Erikoisvahvuudet (1.12.2026): 1v1-hyökkääminen, pallonriisto, nopeus, pelinluku.
  | 'oneVsOne'
  | 'winningBall'
  | 'speed'
  | 'gameReading'
  // 2.12.2026: vapaaksi liikkuminen (pelaaminen ilman palloa) ja kommunikointi (puhuminen ja ohjaaminen kentällä).
  | 'movement'
  | 'communication';
/** Taidon taso; puuttuva taito = perustaso. */
export type SkillLevel = 'strength' | 'develop';

/**
 * Oman lapsen joukkueen pelaaja valmentajalle. Oma lapsi on rivi `self`: nimi ja pelinumero tulevat profiilista.
 * Pelipaikat ja taidot ovat valmentajan muistiinpanoja, eivät näy jakokuvissa.
 */
export interface Player extends SyncFields {
  id: UUID;
  teamId: UUID;
  /** Joukkueen profiili (oma lapsi). */
  profileId: UUID;
  self?: boolean;
  /** Etunimi tai lempinimi; oma lapsi: tyhjä (profiilin nimi). */
  name: string;
  /** Pelinumero 0–99; oma lapsi: profiilin pelinumero. */
  number?: number;
  /** Pelipaikat, joille pelaaja sopii (MV = voi pelata maalivahtina). */
  positions: FieldPosition[];
  skills: Partial<Record<PlayerSkill, SkillLevel>>;
  /** Vahvempi jalka (1.12.2026); puuttuu = ei merkitty. */
  foot?: PlayerFoot;
  /**
   * Käänteinen laituri (2.12.2026): keskikentällä ja hyökkäyksessä vastakkaisella laidalla kuin vahvempi jalka
   * (kääntyy sisään laukaukseen). Vain, kun jalka on vasen tai oikea; puolustukseen ei vaikuta.
   */
  inverted?: boolean;
  note?: string;
  createdAt: Timestamp;
}

/**
 * Peluutussuunnitelma (skeema v6, 1.12.2026, vaihe 2): 1:1 tulevaan peliin tai turnaukseen (PlannedSession /
 * Fixture). Asetukset ja laskettu (myös käsin muokattu) kokoonpano jaksoittain; laskenta domain/lineup.
 */
export interface Lineup extends SyncFields {
  plannedSessionId: UUID; // pääavain
  profileId: UUID;
  teamId: UUID;
  /** Mukana olevat pelaajat (Player.id). */
  present: UUID[];
  /**
   * Pelipäivä-kortin Paikalla?-rivillä poissa olevaksi merkityt (8.12.2026): peluutukseen valittuja, jotka eivät
   * tulleet. Näkyvät rivillä yliviivattuina ja voi ottaa takaisin; rivi ei näytä peluutukseen valitsemattomia.
   */
  away?: UUID[];
  /**
   * Lukittu suunnitelma (1.1.198): valinnat, taulukon vaihdot, Paikalla?-rivi ja pelikellon automaattinen tasaus eivät
   * muuta suunnitelmaa. Pelikellon Muutos-valikko (pelinaikaiset vaihdot) toimii yhä.
   */
  locked?: true;
  /**
   * Poissa yksittäisistä peleistä (27.12.2026): pelaaja on päivässä mukana (`present`), mutta ei näissä peleissä, esim.
   * tulee vasta toiseen peliin. Peliaika lasketaan osuutena niistä peleistä, joissa hän on.
   */
  gameAway?: (UUID[] | null)[];
  /** Peliajan painotus; puuttuva pelaaja = tasan. */
  weights?: Partial<Record<UUID, 'less' | 'more'>>;
  /** Vaihtoväli (min); 0 = ei vaihtoja; puuttuu = sovelluksen ehdotus. */
  intervalMin?: number;
  /** Muodostelma "puolustus-keskikenttä-hyökkäys", esim. 1-2-1; puuttuu = sovelluksen ehdotus. */
  formation?: string;
  /** Pelikohtainen muodostelma käsin (1.1.163), esim. "2-3-1"; null = ehdotus tai yhteinen valinta. */
  gameFormations?: (string | null)[];
  /** Pelikohtainen maalivahti käsin; null = automaattinen. */
  keepers?: (UUID | null)[];
  /** Kaksi puoliaikaa (27.12.2026); puuttuu = yksi jakso. Koskee kaikkia päivän pelejä. */
  periods?: 2;
  /** Puoliajan tai yhden jakson pituus (min) käsin; puuttuu = pelin tiedoista tai pelimuodon oletus. */
  periodMin?: number;
  /** Toisen puoliajan maalivahti pelikohtaisesti: pelaaja, 'auto' = vuorotellen joku muu, null = sama kuin ensimmäisellä. */
  keepers2?: (UUID | 'auto' | null)[];
  /** Pelikuvion painotus pelikohtaisesti (1.12.2026); null = tasapainoinen. */
  emphasis?: ('defend' | 'attack' | null)[];
  /** Lukitut pelipaikat kaikkiin peleihin (1.1.173): pelaaja sijoitetaan vain näille paikoille; useampi taulukkona (27.12.2026). */
  locks?: Partial<Record<UUID, FieldPosition | FieldPosition[]>>;
  /** Pelikohtaiset lukitukset (1.1.173): korvaavat kaikkien pelien lukituksen; 'free' = ei lukitusta tässä pelissä. */
  gameLocks?: (Partial<Record<UUID, FieldPosition | FieldPosition[] | 'free'>> | null)[];
  /** Kehityskohteet mukaan laskentaan. */
  develop: boolean;
  /** Kaikki käyvät vaihdossa (8.12.2026): jokainen kenttäpelaaja on vaihdossa vähintään yhden jakson joka pelissä. */
  restEach?: boolean;
  /** Enintään näin monta minuuttia yhtäjaksoisesti kentällä saman pelin aikana (27.12.2026); puuttuu = ei rajaa. */
  maxStint?: number;
  /** Enintään näin monta minuuttia yhtäjaksoisesti vaihdossa saman pelin aikana; puuttuu = ei rajaa. */
  maxBench?: number;
  /**
   * Laita käsin (8.12.2026): pelaaja sijoitetaan linjallaan vasemmalle tai oikealle kaikissa tämän päivän peleissä.
   * Puuttuva = vahvemman jalan ja käänteisen laiturin mukaan. Jakson käsin asetettu järjestys (segments[].fixed) menee edelle.
   */
  sides?: Partial<Record<UUID, 'left' | 'right'>>;
  /** Pelimuoto, jos pelille tai joukkueelle ei ole merkitty pelimuotoa. */
  format?: GameFormat;
  /** Pelien pituudet (min) laskentahetkellä. */
  gameLengths: number[];
  /** `half` = puoliaika (min pelin alusta), aina jakson raja. */
  games: { segments: { minutes: number; gk?: UUID; def: UUID[]; mid: UUID[]; fwd: UUID[]; fixed?: ('def' | 'mid' | 'fwd')[] }[]; half?: number }[];
  /** Kokoonpanoa on muokattu käsin laskennan jälkeen. */
  edited?: boolean;
  /** Kesken päivän pois lähteneet (1.1.153): pelatut minuutit pysyvät, loppupäivään heitä ei sijoiteta. */
  left?: UUID[];
  /** Toteuma (1.1.153): jaksojen todelliset alut pelikellosta, "peli:jakso" → pelin sekunti. */
  actual?: Record<string, number>;
  /** Kauden tasapuolisuus (1.1.153): kauden aiemmin vähemmän pelanneet saavat hieman enemmän. */
  season?: boolean;
  /**
   * Pelipäivän edistyminen (1.1.153): mihin asti on pelattu (pelikellon käynnistys, tauko, kuittaus, pelin loppu).
   * Vain saman päivän edistyminen merkitsee päivän alkaneeksi; ei siirry taaksepäin kellon pelivalikosta.
   */
  progress?: { date: ISODate; game: number; sec: number };
  /** Valmentajan muistiinpanot pelaajittain tästä pelistä tai turnauksesta (1.1.153); eivät näy jaoissa eivätkä tulosteissa. */
  notes?: Partial<Record<UUID, string>>;
  createdAt: Timestamp;
}

/**
 * Taktiikkataulun tallennettu tilanne (skeema v7, 2.12.2026): joukkueen nimetty taulu (esim. "Kulmapotku
 * puolustus"), joka synkronoituu laitteiden välillä. Omat merkit ovat joukkueen pelaajia (Player.id).
 */
export interface TacticBoard extends SyncFields {
  id: UUID;
  profileId: UUID;
  teamId: UUID;
  name: string;
  view: BoardView;
  opp: boolean;
  tokens: BoardToken[];
  strokes: BoardStroke[];
  /** Oma taktiikkakuvio (1.1.268): rivi on kuvio eikä tilanne. Pelaajat ovat tehtävinä, eivät tunnisteina. */
  play?: PlayData;
  createdAt: Timestamp;
}

/**
 * Taktiikkakuvion omat tehtävät (1.1.266) ja vastustajat. 5v5: gk, def, left, right, fwd. 7v7 (1.1.271): lb, rb ja mid
 * lisäksi, ei def-tehtävää. 8v8: kaikki.
 */
export type PlayRole = 'gk' | 'lb' | 'def' | 'rb' | 'left' | 'mid' | 'right' | 'fwd';
export type PlayOppId = 'o1' | 'o2' | 'o3' | 'o4' | 'o5' | 'o6' | 'o7' | 'o8';
export type PlayTokenId = PlayRole | PlayOppId;
/** Kentän yksiköissä: x 0–150 (hyökkäys oikealle), y 0–78. */
export type PlayPoint = readonly [number, number];
export interface PlayStep {
  /** Puuttuva teksti näytetään pallon liikkeen mukaan ("Syöttö: maalivahti → vasen pakki"). */
  text?: string;
  move: Partial<Record<PlayTokenId, PlayPoint>>;
  /** Pallo vaiheen lopussa: omalla pelaajalla, vastustajalla (1.1.272) tai maalissa. */
  ball: PlayTokenId | { goal: PlayPoint };
}
export interface PlayData {
  /** Mukana olevat merkit: tehtävistä näkyy kuvion pelimuoto. */
  start: Partial<Record<PlayTokenId, PlayPoint>>;
  /** Pallo alussa; vastustajalla = puolustuskuvio. */
  ball: PlayTokenId;
  steps: PlayStep[];
  /** Tehtävän linja, kun se ei ole oletus (esim. keskikenttä): merkin väri ja nimi. */
  lines?: Partial<Record<PlayRole, FieldPosition>>;
  /** Vastustajat piilossa. */
  noOpp?: boolean;
  /** Oman kuvion pelaajat tehtävissä (Player.id, 1.1.270): samat kaikilla laitteilla. */
  players?: Partial<Record<PlayRole, UUID>>;
}

/** Jaksaminen päivällä (15.12.2026): 1 väsynyt, 2 ok, 3 pirteä. */
export type Energy = 1 | 2 | 3;

/**
 * Uni (skeema v8, 15.12.2026): yksi rivi per profiili ja päivä. Päivä on heräämispäivä: yöuni on edeltävän illan
 * nukkumaanmenosta tämän aamun heräämiseen. Päiväunet ja jaksaminen koskevat samaa päivää. Yö on kirjattu, kun
 * sekä nukkumaanmeno että herätys on annettu.
 */
/** Tavallinen yö unirytmissä: nukkumaanmeno edellisenä iltana ja herätys; päiväunet alle kouluikäisille. */
export interface SleepRhythmNight {
  bedtime: HHmm;
  wake: HHmm;
  napMin?: number;
}

/**
 * Unirytmi aamun viikonpäivän mukaan (0 = maanantaiaamu … 6 = sunnuntaiaamu): sunnuntai-illan nukkumaanmeno kuuluu
 * maanantaiaamuun. `perDay` = käyttäjä valitsi eri ajat eri aamuille (muuten ma–pe ja la–su ovat samat).
 */
export interface SleepRhythm {
  days: SleepRhythmNight[];
  perDay?: boolean;
}

export interface SleepLog extends SyncFields {
  id: UUID; // z:<profileId>:<date>
  profileId: UUID;
  date: ISODate;
  bedtime?: HHmm;
  wake?: HHmm;
  /** Päiväunet minuutteina (alle kouluikäiset). */
  napMin?: number;
  energy?: Energy;
}

/** Seuralle tallennettu ryhmä ja ikäluokka (17.11.2026): valittavissa nimeä kirjoitettaessa. */
export interface SavedSquad {
  group?: string;
  age?: string;
}

/**
 * Seura (skeema v3): seuran logo joukkuekirjastoa varten. Tunniste johdetaan nimestä
 * (`club:<nimi pienellä>`), joten sama seura on kaikilla laitteilla yksi tietue. Seuraan
 * kuuluvat ryhmät ja ikäluokat ovat joukkueiden ja vastustajien nimissä (domain/opponent).
 */
export interface Club extends SyncFields {
  id: string;
  name: string;
  /** Logo kokonaisena (PNG/JPEG data URL, ei rajausta), valinnainen. */
  logo?: string;
  /** Kansallisuus maakoodina (ui/flags: ISO 3166 -kaksikirjaiminen tai GB-ENG/GB-SCT); lippu piirretään sovelluksessa. */
  country?: string;
  /** Kotipaikkakunta, esim. Espoo. */
  city?: string;
  /** Jakokuvien väri (features/share/shareColors: teeman tunniste tai #rrggbb); puuttuessa sovelluksen värit. */
  shareColor?: string;
  /** Lisätty käsin vastustajaksi (17.11.2026): näkyy Vastustajat-listassa ilman pelejäkin. */
  opponent?: boolean;
  /** Tallennetut ryhmät (17.11.2026); peleistä löytyvät ryhmät näkyvät myös ilman tallennusta. */
  squads?: SavedSquad[];
  createdAt: Timestamp;
}

/**
 * Kalenterimerkintä (27.11.2026): arjen muu tapahtuma liikunnan rinnalla (esim. hammaslääkäri). Ei vaikuta
 * mihinkään lukuun eikä näy analyysissa, koosteissa tai jakokuvissa; pelkkä muistiinpano Viikko-näkymän päivissä.
 */
export interface CalendarNote extends SyncFields {
  id: UUID;
  /** Profiili; puuttuu = koko perhe (näkyy kaikilla profiileilla). */
  profileId?: UUID;
  date: ISODate;
  title: string;
  /** Alkamisaika HH:MM (valinnainen). */
  startTime?: string;
  /** Päättymisaika HH:MM (valinnainen, vain alkamisajan kanssa). */
  endTime?: string;
  /** Lähtö kotoa HH:MM (1.1.214, valinnainen): nukkumaanmenosuositus laskee herätyksen tästä. */
  departTime?: string;
  /** Paikka (valinnainen, 27.11.2026). */
  location?: string;
  /** Muistiinpanot, esim. mitä pitää muistaa (valinnainen, 27.11.2026). */
  memo?: string;
  /**
   * Toistuva merkintä (28.11.2026): saman sarjan kerrat ovat omia merkintöjään yhteisellä sarjatunnuksella,
   * joten yksittäisen kerran voi muuttaa tai poistaa. Toisto (1 = joka viikko, 2 = joka toinen) ja viimeinen päivä.
   */
  seriesId?: UUID;
  repeatEvery?: 1 | 2;
  repeatUntil?: ISODate;
  createdAt: Timestamp;
}

// ---------- muut ----------
export type DayFlagReason = 'sick' | 'travel' | 'other' | 'injured';

export interface DayFlag extends SyncFields {
  id: UUID; // f:<profileId>:<date>
  profileId: UUID;
  date: ISODate;
  reason: DayFlagReason;
  /** Päivän suunnitellut kerrat merkitään poissaoloksi (24.12.2026); loukkaantuneena aina, vaikka kenttä puuttuu. */
  skipPlans?: boolean;
}

export interface MetaRow {
  key: string;
  value: unknown;
}
// laitekohtainen, ei synkronoidu: 'deviceId', 'deviceRole', 'schemaVersion',
// 'plannedThrough:<profileId>', 'lastExportAt', 'lastSyncAt', 'syncFolderHandle'

export interface Settings {
  /** Kiinteä rasittavan päivän raja (min), kun vigorousDayRule = 'fixed'; oletus 10. */
  vigorousDayMin: number;
  /** Rasittavan päivän raja: iän mukaan (taulukko) tai kiinteä. Oletus 'age'. */
  vigorousDayRule: 'age' | 'fixed';
  /** Ikä (v) → rasittavaa vähintään (min/pv). Käyttäjän oma tavoite, ei virallinen suositus. */
  vigorousDayByAge: Record<string, number>;
  primaryView: 'logged_plus_estimate' | 'logged';
  backupReminderDays: number; // oletus 30
  /** Lomajaksot (SPEC 16): arkipäivä = viikonloppu perusarviossa, koululiikunta ohitetaan. */
  holidays: Holiday[];
  /** Suomen pyhäpäivät näkyviin ja lomapäiviksi (24.12.2026); oletuksena pois. */
  publicHolidays: boolean;
}

/** Synkronoituva asetusrivi taulussa `settings` (id = 'settings'). */
export interface SettingsRow extends Settings, SyncFields {
  id: 'settings';
}

// ---------- laskennan tyypit (osio 7) ----------
export type PeriodKind = 'week' | 'month' | 'season' | 'year';

/** Jakso: alku ja loppu mukaan luettuina. */
export interface Period {
  kind: PeriodKind;
  start: ISODate;
  end: ISODate;
}

export interface CategoryTotals {
  source: 'logged' | 'estimate';
  minutes: IntensityMinutes;
  /** Liikuttu kesto (min): kirjattujen kertojen kesto tai arvion päivän minuutit. */
  durationMin: number;
  /** Kirjattu lajiharjoittelu ei korvannut arviota: arvion osuus kirjatun lisäksi (17.11.2026). */
  addedEstimate?: { minutes: IntensityMinutes; durationMin: number };
}

/** Päiväkooste (7.1). */
export interface DayTotals {
  date: ISODate;
  /** Kirjattu: päivän Session.minutes-summat. */
  logged: IntensityMinutes;
  /** Arvio: E_L, E_M, E_V korvausperiaatteella. */
  estimate: IntensityMinutes;
  /** Yhdistetty: L* = L + E_L jne. */
  combined: IntensityMinutes;
  /** MVPA = M + V (kirjattu). */
  mvpa: number;
  /** MVPA* = M* + V* (yhdistetty). */
  mvpaCombined: number;
  /** L + M + V (kirjattu). */
  total: number;
  /** L* + M* + V* (yhdistetty). */
  totalCombined: number;
  /**
   * Liikuttu kesto (min, kirjattu): kertojen kesto tauot mukaan lukien. Alle kouluikäisen
   * 3 h -suositus verrataan tähän (käyttäjän päätös 14.11.2026), vauhdikas 1 h tehoprofiilista.
   */
  moving: number;
  /** Liikuttu kesto (min, yhdistetty): kirjatut kerrat + arkiliikunnan arvion minuutit. */
  movingCombined: number;
  /** Jokin kirjattu kerta on lihaksia vahvistava. Perusarvio ei koskaan vaikuta. */
  muscle: boolean;
  /** Jokin kirjattu kerta on luustoa vahvistava. Perusarvio ei koskaan vaikuta. */
  bone: boolean;
  /**
   * Päivän liikuntakerrat (17.11.2026): ei arkiliikunnan vahvistuksia eikä treenin verryttelyä
   * (se kuuluu treeniin). Kattavuus (7.8) lasketaan kerroista ja vahvistuksista.
   */
  sessionCount: number;
  /** Päivän arkiliikunnan vahvistukset (myös "ei tänä päivänä"). */
  confirmations: number;
  /** Kertojen rasittava (min) ilman arkiliikunnan vahvistuksia: rasittavan päivän peruste (isVigorousDay). */
  sessionVigorous: number;
  /** Kategoriat, joille perusarviota käytettiin. */
  estimatedCategories: Category[];
  /** Päiväkohtaisesti vahvistetun arkiliikunnan reipas+rasittava (sisältyy mvpa-lukuun). */
  confirmedMvpa: number;
  /** Oliko päivälle voimassa vähintään yksi perusarvio (käytettiin tai ei). */
  estimateAvailable: boolean;
  /** Minuutit kategorioittain (7.10). */
  byCategory: Partial<Record<Category, CategoryTotals>>;
}

export type Status = 'met' | 'near' | 'below';

/** Yksi toteuma/tavoite-vertailu (7.7). */
export interface Measure {
  actual: number;
  target: number;
  /** actual / target; 1 kun tavoite on 0. */
  ratio: number;
  status: Status;
  /** max(0, target − actual). */
  shortfall: number;
}

/** Sama vertailu kirjatuista ja kirjattu + arvio -luvuista. */
export interface DualMeasure {
  logged: Measure;
  combined: Measure;
}

export interface DataQuality {
  /** Osuus kelvollisista päivistä, joilla vähintään yksi Session. */
  coverage: number;
  /** (MVPA* − MVPA) / MVPA*, 0 kun MVPA* = 0. */
  estimateShare: number;
  /** Kattavuus < 50 % eikä perusarvioita ole → "Liian vähän kirjauksia luotettavaan vertailuun". */
  lowData: boolean;
}

export interface SchoolAgeEvaluation {
  /** Reipas ja rasittava, ka. min/pv; tavoite 60. */
  mvpaAvg: DualMeasure;
  /** Päivät, joilla MVPA ≥ 60 (täydentävä tieto, ei tavoitetta). */
  activeDays: { logged: number; combined: number };
  /** Päivät, joilla kirjattu V ≥ vigorousDayMin; tavoite 3 / viikko. */
  vigorousDays: Measure;
  muscleDays: Measure;
  boneDays: Measure;
}

export interface EarlyYearsEvaluation {
  /** Täyttyneet päivät / N; tila tästä osuudesta. */
  daysMet: DualMeasure;
  /** Kokonaisliikunta ka. min/pv; tavoite 180 (lisätieto). */
  totalAvg: DualMeasure;
  /** Vauhdikas (MVPA) ka. min/pv; tavoite 60 (lisätieto). */
  mvpaAvg: DualMeasure;
}

export interface AdultEvaluation {
  /** W = ΣM + 2ΣV; tavoite 150 · N/7. */
  weighted: DualMeasure;
  /** Lihaskunto- ja liikehallintapäivät (muscle); tavoite 2 / viikko. */
  muscleDays: Measure;
}

export interface PeriodEvaluation {
  group: RecommendationGroup;
  /** Kelvollisten päivien määrä. */
  n: number;
  /** false, kun N = 0: vertailua ei tehdä. */
  evaluable: boolean;
  quality: DataQuality;
  schoolAge?: SchoolAgeEvaluation;
  earlyYears?: EarlyYearsEvaluation;
  adult?: AdultEvaluation;
}

export interface DurationPair {
  plannedSessionId: UUID;
  sessionId: UUID;
  plannedMin: number;
  actualMin: number;
}

/** Suunnitelma vs. toteuma (7.9). Ei vaikuta liikuntamääriin. */
export interface AdherenceSummary {
  planned: number;
  done: number;
  skipped: number;
  skippedByReason: Record<SkipReason | 'unspecified', number>;
  /** Kaikki open-tilaiset. */
  open: number;
  /** Kuittaamattomat: open ja päivä < tänään. */
  unconfirmed: number;
  /** done / (done + skipped ilman peruttuja); null, kun nimittäjä on 0. */
  adherenceRate: number | null;
  pairs: DurationPair[];
  plannedMinTotal: number;
  actualMinTotal: number;
}
