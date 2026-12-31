// Repositoriokerros. Käyttöliittymä ja analytiikka eivät koskaan lue tauluja
// suoraan: poistomerkityt tietueet suodatetaan aina pois, ja jokainen muutos
// päivittää synkronointikentät (updatedAt, updatedBy). Poisto on poistomerkintä.

import { findFinnishClub } from '../domain/finnishClubs';
import { cleanPlayerInput, LINEUP_NOTE_MAX, MAX_PLAYERS, type PlayerInput } from '../domain/players';
import { Dexie, type Table } from 'dexie';
import { CURRENT_SCHEMA_VERSION, SYNCED_TABLES } from '../domain/migrations';
import { activityTypeId, dayFlagId, sleepLogId, newId, plannedSessionId, sessionIdFromPlanned, SETTINGS_ID, trainingSelfId } from '../domain/ids';
import { computeSessionMinutes, DEFAULT_GAME_WARMUP_MIN, DEFAULT_PLAY_SHARE, INTENSITY_PRESETS, isIntensityPreset, roundMinutes, partsShares, supportsParts } from '../domain/intensity';
import { defaultGameLength, DEFAULT_WARMUP_MIN, isIdentityOrder, legacyTournamentStart, sortGamesByTime, timeOrder, tournamentStart } from '../domain/tournamentTime';
import { permuteLineupGames } from '../domain/lineupOrder';
import { DEFAULT_SETTINGS } from '../domain/recommendations';
import { addDays, datesBetween, isISODate, maxDate, seasonPeriod } from '../domain/dates';
import { ABSENCE_SKIP_REASON, absenceRunAt, flagSkipsPlans, MAX_ABSENCE_DAYS, type AbsenceRun } from '../domain/absence';
import type { InjuryRun } from '../domain/injury';
import { newPlanned, templateItemDates } from '../domain/planning';
import { holidayOn } from '../domain/holidays';
import { activeEstimate, ESTIMATE_ONLY_CATEGORIES, isDaycareLabel, isEstimateConfirmation, isEstimateValidOn } from '../domain/aggregate';
import { clubIdOf, clubKey, formatTeamName, parseTeamName, squadKey, type TeamParts } from '../domain/opponent';
import type {
  Lineup,
  PlayData,
  TacticBoard,
  Player,
  ActivityType,
  Category,
  DayFlag,
  DayFlagReason,
  SleepLog,
  DeviceId,
  Effort,
  Estimate,
  Fixture,
  FocusTag,
  FootballDetails,
  CalendarNote,
  Club,
  GameLevel,
  GameResult,
  HHmm,
  IntensityMinutes,
  IntensityPreset,
  IntensityShares,
  PlayedState,
  ISODate,
  PlannedSession,
  Profile,
  Session,
  Settings,
  SettingsRow,
  SkipReason,
  SyncFields,
  FieldPosition,
  GameFormat,
  SavedSquad,
  ScheduledGame,
  Team,
  TemplateItem,
  Timestamp,
  UUID,
  Weekday, SessionPart, HomeAway } from '../domain/types';
import { coachingContext, planIsCoaching, sessionIsCoaching } from '../domain/coaching';
import { cleanSeries, isClubFootball, isClubTraining, withTrainingSelf, isGameFormat, isHomeAway, labelKey, LEVEL_EFFORT, POSITIONS, selfMin, trainingSelfLabel, trainingSelfStart } from '../domain/football';
import { BUILT_IN_ACTIVITY_TYPES, BUILT_IN_RENAMES, ESTIMATE_DEFAULT_TYPE_KEY } from '../seed/activityTypes';
import { compareNotes, noteError, repeatDates, type CalendarNoteInput } from '../domain/calendarNotes';
import { nowTimestamp, raiseClock } from './clock';
import { createPlanner } from './ensurePlanned';
import { noteLocalChange } from './localChange';
import { normalizeLink } from '../domain/link';
import { timedMinutes, type Stopwatch } from '../domain/stopwatch';
import { AppDB, db as defaultDb } from './schema';

/** Seuran tietojen muutos (repo.saveClub): vain annetut kentät muuttuvat. */
export interface ClubPatch {
  logo?: string;
  /** Maakoodi (ui/flags), esim. FI tai GB-ENG. */
  country?: string;
  city?: string;
  /** Jakokuvien väri (teeman tunniste tai #rrggbb). */
  shareColor?: string;
}

export { nowTimestamp };

export const TACTIC_BOARD_NAME_MAX = 40;
export const MAX_TACTIC_BOARDS = 60;

const live = <T extends Partial<SyncFields>>(rows: T[]): T[] => rows.filter((r) => !r.deletedAt);

export type DeviceRole = 'pc' | 'phone';

/** Joukkueen peluutus tapahtuman tietoineen (Pelaajat-näkymä, 2.12.2026). */
export interface TeamEvent {
  planId: UUID;
  date: ISODate;
  startTime?: string;
  eventName?: string;
  opponent?: string;
  /** Tapahtuma merkitty väliin jääneeksi. */
  skipped: boolean;
  /** Pelatuksi tiedetty: kuitattu tai pelikellolla pelattu. */
  played: boolean;
  lineup: Lineup;
}

/** Kerran tallennettavat tiedot (pikalisäys ja muokkaus). */
/** Kuittauksen lisätiedot (24.11.2026): puuttuva kenttä = oletus (suunniteltu kesto, lajin arvio ja oletukset). */
export interface ConfirmDetails {
  durationMin?: number;
  /** Teho kuittauksessa; puuttuu = suunnitelman (viikkorytmin) teho, null = lajin arvio (26.11.2026). */
  intensityPreset?: IntensityPreset | null;
  muscle?: boolean;
  bone?: boolean;
  /** Seuran treenin omatoiminen verryttely; annettuna korvaa viikkorytmin oletuksen (0 ja 0 = ei verryttelyä). */
  self?: TrainingSelf;
  /** Sekuntikellon kuittaus (25.11.2026): tarkka aika (s; tallentuu, kun kesto on sen pyöristys) ja todellinen alkamisaika. */
  timedSec?: number;
  startTime?: HHmm;
}

export interface SessionInput {
  activityTypeId: UUID;
  date: ISODate;
  startTime?: HHmm;
  durationMin: number;
  /** Sekuntikellolla kellotettu tarkka aika (s); tallentuu vain, kun kesto on sen pyöristys. */
  timedSec?: number;
  playedMin?: number;
  /** Peli ja turnaus: lämmittely (min) ja peliaika-arvio (osuus); puuttuessa säilyy entinen tai oletus. */
  warmupMin?: number;
  playShare?: number;
  effort: Effort;
  /** Käsin syötetyt minuutit; puuttuu → lasketaan tehoprofiilista. */
  manual?: IntensityMinutes;
  /** Tehon esiasetus ("enimmäkseen kevyttä/reipasta/rasittavaa"); ponnistelukerrointa ei käytetä. */
  intensityPreset?: IntensityPreset;
  muscle: boolean;
  bone: boolean;
  note?: string;
  /** Tarkenne (esim. "Talenttitreeni"), enintään 40 merkkiä. */
  label?: string;
  /** Arkiliikunnan vahvistus päiväkohtaisesti (säilyy muokattaessa). */
  estimateConfirmed?: boolean;
  /** Seuran treeni: oma joukkue. Puuttuu → ainoa aktiivinen joukkue (uusi kerta) tai entinen (muokkaus). */
  teamId?: UUID;
  /**
   * Tehoprofiili lajin profiilin sijaan (17.11.2026): arkiliikunnan vahvistus käyttää arvion omaa profiilia,
   * jotta vahvistus sellaisenaan ei muuta päivän reipasta ja rasittavaa. Tallentuu snapshotiksi.
   */
  shares?: IntensityShares;
  /** Osat (liikuntapuisto ym.); vain lajeille, joilla supportsParts. Tyhjä tai puuttuva = ei osia. */
  parts?: SessionPart[];
}

/** Jalkapallon lisätietojen tallennettavat tiedot (kaikki valinnaisia osallistumista lukuun ottamatta). */
export interface FootballDetailsInput {
  attendance: 'full' | 'partial';
  focusTags: FocusTag[];
  team?: string;
  parentRating?: 1 | 2 | 3 | 4 | 5;
  enjoyment?: 1 | 2 | 3;
  ratingNote?: string;
  /** Peli: vastustaja ja tulos. */
  opponent?: string;
  goalsFor?: number;
  goalsAgainst?: number;
  /** Turnaus. */
  eventName?: string;
  gamesCount?: number;
  games?: GameResult[];
  /** Linkki pelin tai turnauksen tietoihin (ei treenille). */
  link?: string;
  /** Sarja, esim. P9 (ei treenille). */
  series?: string;
  /** Ottelu: koti- vai vieraspeli. */
  homeAway?: HomeAway;
  /** Pelin tai turnauksen pelatut minuutit (laskentapohja); turnauksessa pelirivien summa voittaa. */
  playedMin?: number;
  /** Oma joukkue (linkki) ja taso; taso säätää ponnistelun (Elite kovempi, Haaste kevyempi). */
  teamId?: UUID;
  level?: GameLevel;
  /** Oman lapsen maalit (peli; turnaus ilman pelirivejä). Pelirivien pelaajan maalit summataan. */
  playerGoals?: number;
  format?: GameFormat;
  positions?: FieldPosition[];
  /** Peli: pelasiko (ei / osan / koko pelin). */
  played?: PlayedState;
  /** Harjoituspeli tilastoihin (28.11.2026); undefined = ennallaan. */
  inStats?: boolean;
}

/** Tulevan pelin, turnauksen tai harjoituspelin tiedot (pelikalenteri). */
export interface FixtureInput {
  /** 'friendly' = harjoituspeli (17.11.2026): vastustajat `games`-riveinä, aika alku + kesto. */
  kind: 'game' | 'tournament' | 'friendly';
  date: ISODate;
  startTime?: HHmm;
  /** Lähtö kotoa (1.1.214); tallennetaan suunnitelmaan. */
  departTime?: HHmm;
  durationMin: number;
  teamId?: UUID;
  opponent?: string;
  eventName?: string;
  location?: string;
  level?: GameLevel;
  gamesCount?: number;
  /**
   * Turnauksen otteluohjelma. `from` = rivin alkuperäinen indeksi tallennetussa ohjelmassa (8.12.2026): kun pelit
   * järjestyvät kellonajan mukaan, peluutuksen pelikohtaiset tiedot siirtyvät pelien mukana.
   */
  games?: (ScheduledGame & { from?: number })[];
  format?: GameFormat;
  /** Turnauksen kesto otteluohjelmasta: yhden pelin pituus (min); puuttuessa pelimuodon oletus. */
  gameLengthMin?: number;
  /** Lämmittely ennen jokaista peliä (min); puuttuessa 15. */
  warmupMin?: number;
  /** Loppuverryttely viimeisen pelin jälkeen (min); puuttuessa 0. */
  cooldownMin?: number;
  /** Kesto annettu käsin (ei lasketa otteluohjelmasta). */
  durationManual?: boolean;
  note?: string;
  /** "Tietoja puuttuu" ja valinnainen kuvaus. */
  infoMissing?: boolean;
  missingNote?: string;
  /** Linkki pelin tai turnauksen tietoihin; virheellinen jätetään pois (lomake tarkistaa). */
  link?: string;
  /** Sarja, esim. P9. */
  series?: string;
  /** Ottelu: koti- vai vieraspeli. */
  homeAway?: HomeAway;
  /** Harjoituspeli mukana tilastoissa (28.11.2026). */
  inStats?: boolean;
}

/** Kalenterin treeni: kirjattu kerta (done) tai suunniteltu / viikkopohjasta johdettu. */
export interface CalendarTraining {
  id: string;
  date: ISODate;
  startTime?: HHmm;
  departTime?: HHmm;
  durationMin: number;
  label?: string;
  done: boolean;
  /** Treenin joukkue tai ryhmä (19.11.2026): kerralta, suunnitelmalta tai viikkorytmin riviltä. */
  teamId?: UUID;
}

export interface FixtureEntry {
  plan: PlannedSession;
  fixture?: Fixture;
}

/** Perusarvion tallennettavat tiedot. */
export interface EstimateInput {
  category: Category;
  label: string;
  weekdayMin: number;
  weekendMin: number;
  shares: IntensityShares;
}

/** Viikkopohjan rivin tallennettavat tiedot. */
export interface TemplateItemInput {
  activityTypeId: UUID;
  weekdays: Weekday[];
  startTime?: HHmm;
  /** Lähtö kotoa (1.1.218). */
  departTime?: HHmm;
  durationMin: number;
  validFrom: ISODate;
  validTo?: ISODate;
  note?: string;
  label?: string;
  /** Jalkapallotreeni: omatoiminen alku- ja loppuverryttely (min) oletuksena kuittauksessa. */
  selfBeforeMin?: number;
  selfAfterMin?: number;
  /** Seuran treeni: oma joukkue (19.11.2026). */
  teamId?: UUID;
  /** Teho valmiiksi (26.11.2026); puuttuu = lajin arvio. */
  intensityPreset?: IntensityPreset;
}

/** Poistetun kerran ja siihen liittyneiden tietueiden aiemmat versiot. */
export interface DeleteUndo {
  session: Session;
  football?: FootballDetails;
  plan?: PlannedSession;
  /** Treenin mukana poistunut omatoiminen verryttely. */
  companion?: Session;
}

/** Treenin omatoiminen verryttely (min ennen ja jälkeen). */
export interface TrainingSelf {
  before: number;
  after: number;
}

/** Tarkenne siistittynä (välilyönnit, enintään 40 merkkiä); tyhjä → undefined. */
const cleanLabel = (s?: string) => s?.trim().replace(/\s+/g, ' ').slice(0, 40) || undefined;

/** Väliin jääneen kerran kommentti: välilyönnit siistitään, enintään 200 merkkiä. */
const cleanSkipNote = (s: string | undefined) => s?.replace(/\s+/g, ' ').trim().slice(0, 200) || undefined;

/** Päivien merkinnät ennen muutosta (kumoamista varten); reason puuttuu = ei merkintää. */
export type DayFlagSnapshot = { date: ISODate; reason?: DayFlagReason; skipPlans?: boolean }[];

export function createRepositories(db: AppDB = defaultDb) {
  // ---------- meta (laitekohtainen) ----------
  async function getMeta<T>(key: string): Promise<T | undefined> {
    return (await db.meta.get(key))?.value as T | undefined;
  }
  async function setMeta(key: string, value: unknown): Promise<void> {
    await db.meta.put({ key, value });
  }

  /** Laitteen tunniste; luodaan ensikäynnistyksessä. */
  async function deviceId(): Promise<DeviceId> {
    return db.transaction('rw', db.meta, async () => {
      const existing = await getMeta<DeviceId>('deviceId');
      if (existing) return existing;
      const id = newId();
      await setMeta('deviceId', id);
      return id;
    });
  }

  async function stamp<T extends object>(row: T): Promise<T & Pick<SyncFields, 'updatedAt' | 'updatedBy'>> {
    return { ...row, updatedAt: nowTimestamp(), updatedBy: await deviceId() };
  }

  /** Poistomerkintä: asettaa deletedAt ja päivittää updatedAt. */
  async function softDelete<T extends SyncFields, K>(table: Table<T, K>, key: K): Promise<void> {
    const by = await deviceId();
    const ts = nowTimestamp();
    await table.update(key as never, { deletedAt: ts, updatedAt: ts, updatedBy: by } as never);
  }

  // ---------- käynnistys ----------

  /**
   * Ensikäynnistys ja siemendata: laitetunniste, skeemaversio ja
   * sisäänrakennetut lajit. Idempotentti: olemassa olevia (myös käyttäjän
   * muokkaamia) lajeja ei ylikirjoiteta.
   */
  async function initialize(): Promise<void> {
    await deviceId();
    // Kello vähintään uusimman tallennetun muutoksen tasolle (1.12.2026, auditoinnin M1): muokkaus voittaa
    // synkronoidun version myös uudelleenkäynnistyksen jälkeen, vaikka laitteiden kellot eroaisivat.
    let latest = '';
    for (const t of SYNCED_TABLES) {
      const r = (await db.table(t).orderBy('updatedAt').last()) as SyncFields | undefined;
      if (r?.updatedAt && r.updatedAt > latest) latest = r.updatedAt;
    }
    raiseClock(latest || undefined);
    await db.transaction('rw', db.meta, db.activityTypes, async () => {
      await setMeta('schemaVersion', CURRENT_SCHEMA_VERSION);
      const existing = await db.activityTypes.bulkGet(BUILT_IN_ACTIVITY_TYPES.map((t) => t.id));
      const missing = BUILT_IN_ACTIVITY_TYPES.filter((_, i) => !existing[i]).map((t) => ({
        ...t,
        shares: { ...t.shares },
      }));
      if (missing.length) await db.activityTypes.bulkAdd(missing);
      // Nimimuutokset: vain jos nimi on yhä vanha (idempotentti; synkronoituu tavalliseen tapaan).
      for (const t of existing) {
        const name = t?.builtIn ? BUILT_IN_RENAMES[t.name] : undefined;
        if (t && name) await db.activityTypes.put(await stamp({ ...t, name }));
      }
    });
    await fillClubOrigins();
    await alignConfirmationShares();
  }

  /**
   * Kerran laitteella (17.11.2026): aiemmat arkiliikunnan vahvistukset laskettiin kategorian oletuslajin
   * tehoprofiililla, joten vahvistus sellaisenaan saattoi muuttaa päivän reipasta ja rasittavaa. Ne lasketaan
   * päivänä voimassa olleen arvion profiililla; kesto ei muutu. Palauttaa korjattujen määrän.
   */
  async function alignConfirmationShares(): Promise<number> {
    if (await getMeta<boolean>('confirmationSharesAligned')) return 0;
    let n = 0;
    await db.transaction('rw', [db.sessions, db.activityTypes, db.estimates, db.meta], async () => {
      const types = new Map((await db.activityTypes.toArray()).map((t) => [t.id, t]));
      const byProfile = new Map<UUID, Estimate[]>();
      for (const e of live(await db.estimates.toArray())) byProfile.set(e.profileId, [...(byProfile.get(e.profileId) ?? []), e]);
      for (const s of live(await db.sessions.toArray())) {
        if (!isEstimateConfirmation(s) || s.intensitySource !== 'profile' || s.durationMin <= 0) continue;
        const t = types.get(s.activityTypeId);
        const e = t && activeEstimate(byProfile.get(s.profileId) ?? [], t.category, s.date);
        if (!t || !e) continue;
        const r = computeSessionMinutes({ ...t, shares: e.shares }, { durationMin: s.durationMin, effort: 0 });
        const same = (['light', 'moderate', 'vigorous'] as const).every((k) => r.minutes[k] === s.minutes[k]);
        if (same) continue;
        await db.sessions.put(await stamp({ ...s, minutes: r.minutes, sharesSnapshot: r.snapshot }));
        n++;
      }
      await setMeta('confirmationSharesAligned', true);
    });
    return n;
  }

  /**
   * Palloliiton seuraluettelon seura: puuttuva maa (Suomi) ja kotikunta (17.11.2026). Ei koske seuraa,
   * jolle on valittu muu maa; annettua maata tai kuntaa ei muuteta. Palauttaa täydennettävät kentät.
   */
  function directoryOrigin(c: Pick<Club, 'name' | 'country' | 'city'>): Pick<Club, 'country' | 'city'> | undefined {
    if (c.country && c.country !== 'FI') return undefined;
    const known = findFinnishClub(c.name);
    if (!known) return undefined;
    const patch: Pick<Club, 'country' | 'city'> = {};
    if (!c.country) patch.country = 'FI';
    if (!c.city) patch.city = known.city;
    return Object.keys(patch).length ? patch : undefined;
  }

  /** Kerran laitteella: jo tallennetuille luettelon seuroille maa ja kotikunta (17.11.2026). */
  async function fillClubOrigins(): Promise<number> {
    if (await getMeta<boolean>('clubOriginsFilled')) return 0;
    let n = 0;
    for (const c of live(await db.clubs.toArray())) {
      const patch = directoryOrigin(c);
      if (!patch) continue;
      await db.clubs.put(await stamp({ ...c, ...patch }));
      n++;
    }
    await setMeta('clubOriginsFilled', true);
    return n;
  }

  // ---------- profiilit ----------

  async function listProfiles(opts: { includeArchived?: boolean } = {}): Promise<Profile[]> {
    const rows = live(await db.profiles.orderBy('sortOrder').toArray());
    return opts.includeArchived ? rows : rows.filter((p) => !p.archived);
  }

  type ProfileInput = Pick<Profile, 'name' | 'kind' | 'birthYear' | 'birthMonth' | 'color'> &
    Partial<Pick<Profile, 'schoolStart' | 'groupOverride' | 'trackingStart' | 'photo' | 'football' | 'hiddenTypeIds' | 'insightsRec' | 'insightsLoad' | 'heroTheme' | 'heroThemeDark' | 'heroPattern' | 'shirtNumber' | 'coach' | 'internalInStats' | 'sleep' | 'sleepRhythm' | 'sleepPrepMin' | 'sleepMorningMin'>>;

  async function createProfile(input: ProfileInput): Promise<Profile> {
    const all = await db.profiles.toArray();
    const ts = nowTimestamp();
    const profile: Profile = {
      ...input,
      id: newId(),
      sortOrder: all.reduce((m, p) => Math.max(m, p.sortOrder + 1), 0),
      archived: false,
      createdAt: ts,
      updatedAt: ts,
      updatedBy: await deviceId(),
    };
    await db.profiles.add(profile);
    return profile;
  }

  async function updateProfile(id: string, changes: Partial<ProfileInput>): Promise<void> {
    const current = await db.profiles.get(id);
    if (!current || current.deletedAt) throw new Error('Profiilia ei löydy');
    const next: Profile = await stamp({ ...current, ...changes });
    // Valinnaisten kenttien tyhjennys: undefined poistaa kentän.
    for (const k of ['schoolStart', 'groupOverride', 'trackingStart', 'photo', 'football', 'hiddenTypeIds', 'insightsRec', 'insightsLoad', 'heroTheme', 'heroThemeDark', 'heroPattern', 'shirtNumber', 'coach', 'internalInStats', 'sleep', 'sleepRhythm', 'sleepPrepMin', 'sleepMorningMin'] as const) {
      if (k in changes && changes[k] === undefined) delete next[k];
    }
    await db.profiles.put(next);
  }

  /**
   * Onko profiililla jalkapallodataa (seurajalkapallon kerta tai suunnitelma, joukkue): käytetään
   * jalkapallo-ominaisuuden oletuksena, kun profiilille ei ole tallennettu valintaa (SPEC 16).
   */
  async function hasFootballData(profileId: UUID): Promise<boolean> {
    const ids = (await db.activityTypes.toArray()).filter((t) => isClubFootball(t)).map((t) => t.id);
    if (live(await db.teams.where('profileId').equals(profileId).toArray()).length) return true;
    if (!ids.length) return false;
    const mine = (r: { profileId: UUID; deletedAt?: Timestamp }) => r.profileId === profileId && !r.deletedAt;
    if (await db.sessions.where('activityTypeId').anyOf(ids).filter(mine).count()) return true;
    return (await db.plannedSessions.where('profileId').equals(profileId).filter((p) => !p.deletedAt && ids.includes(p.activityTypeId)).count()) > 0;
  }

  /** Suositusryhmän vaihtumisen muistutus kuitatuksi (vaihtumispäivä) tai takaisin näkyviin (undefined). */
  async function setGroupChangeSeen(profileId: UUID, date: ISODate | undefined): Promise<void> {
    const current = await db.profiles.get(profileId);
    if (!current || current.deletedAt) return;
    const next = await stamp({ ...current, groupChangeSeen: date });
    if (!date) delete next.groupChangeSeen;
    await db.profiles.put(next);
  }

  /** "Viime viikko lyhyesti" suljettu viikolta `week` (maanantai); vain uudempi viikko tallennetaan. */
  async function markDigestSeen(profileId: UUID, week: ISODate): Promise<void> {
    const current = await db.profiles.get(profileId);
    if (!current || current.deletedAt || (current.digestSeenWeek && current.digestSeenWeek >= week)) return;
    await db.profiles.put(await stamp({ ...current, digestSeenWeek: week }));
  }

  async function setProfileArchived(id: string, archived: boolean): Promise<void> {
    const current = await db.profiles.get(id);
    if (!current) return;
    await db.profiles.put(await stamp({ ...current, archived }));
  }

  // ---------- liikkumismuodot ----------

  async function listActivityTypes(opts: { includeArchived?: boolean } = {}): Promise<ActivityType[]> {
    const rows = live(await db.activityTypes.toArray()).sort((a, b) => a.sortOrder - b.sortOrder);
    return opts.includeArchived ? rows : rows.filter((t) => !t.archived);
  }

  async function getActivityType(id: string): Promise<ActivityType> {
    const t = await db.activityTypes.get(id);
    if (!t || t.deletedAt) throw new Error('Lajia ei löydy');
    return t;
  }

  /**
   * Lajin tehoprofiilin ja vahvistavien oletusten muokkaus. Vanhat kerrat eivät muutu,
   * koska niillä on oma sharesSnapshot (SPEC 5, B5).
   */
  async function updateActivityType(
    id: UUID,
    changes: Partial<Pick<ActivityType, 'shares' | 'muscleDefault' | 'boneDefault' | 'name' | 'icon' | 'image' | 'category' | 'movementGroup' | 'archived' | 'multiActivity' | 'favorite'>>,
  ): Promise<ActivityType> {
    const current = await getActivityType(id);
    // Sisäänrakennetun lajin nimi, kuvake ja kategoria pysyvät (tunnistus ja laskenta nojaavat niihin).
    if (current.builtIn) {
      for (const k of ['name', 'icon', 'image', 'category', 'movementGroup', 'archived', 'multiActivity'] as const) delete changes[k];
    }
    const next: ActivityType = await stamp({ ...current, ...changes, shares: { ...(changes.shares ?? current.shares) } });
    if ('image' in changes && changes.image === undefined) delete next.image;
    if (!next.multiActivity) delete next.multiActivity;
    if (!next.favorite) delete next.favorite;
    if (next.name !== undefined && !next.name.trim()) throw new Error('Anna lajille nimi');
    await db.activityTypes.put(next);
    return next;
  }

  /** Oma laji (14.11.2026): nimi, emoji tai oma kuva, kategoria, tehoprofiili ja vahvistavat oletukset. */
  async function createActivityType(
    input: Pick<ActivityType, 'name' | 'icon' | 'category' | 'movementGroup' | 'shares' | 'muscleDefault' | 'boneDefault'> & { image?: string; multiActivity?: boolean },
  ): Promise<ActivityType> {
    const name = input.name.trim();
    if (!name) throw new Error('Anna lajille nimi');
    const all = await db.activityTypes.toArray();
    if (all.some((t) => !t.deletedAt && !t.archived && t.name.trim().toLowerCase() === name.toLowerCase())) throw new Error('Samanniminen laji on jo olemassa');
    const t: ActivityType = await stamp({
      id: newId(),
      name,
      icon: input.icon.trim() || '✳️',
      ...(input.image ? { image: input.image } : {}),
      ...(input.multiActivity ? { multiActivity: true } : {}),
      category: input.category,
      movementGroup: input.movementGroup,
      shares: { ...input.shares },
      muscleDefault: input.muscleDefault,
      boneDefault: input.boneDefault,
      usesPlayedMinutes: false,
      builtIn: false,
      archived: false,
      sortOrder: Math.max(0, ...all.map((x) => x.sortOrder)) + 1,
    });
    await db.activityTypes.add(t);
    return t;
  }

  /** Lajin piilotus tai palautus yhden profiilin valikoissa. */
  async function setTypeHidden(profileId: UUID, typeId: UUID, hidden: boolean): Promise<void> {
    const p = await db.profiles.get(profileId);
    if (!p || p.deletedAt) throw new Error('Profiilia ei löydy');
    const set = new Set(p.hiddenTypeIds ?? []);
    if (hidden) set.add(typeId);
    else set.delete(typeId);
    await updateProfile(profileId, { hiddenTypeIds: set.size ? [...set] : undefined });
  }

  /** Sisäänrakennetun lajin lähtöoletukset (SPEC 5 taulukko). */
  async function restoreActivityTypeDefaults(id: UUID): Promise<ActivityType> {
    const seed = BUILT_IN_ACTIVITY_TYPES.find((t) => t.id === id);
    if (!seed) throw new Error('Lajilla ei ole lähtöoletusta');
    return updateActivityType(id, { shares: { ...seed.shares }, muscleDefault: seed.muscleDefault, boneDefault: seed.boneDefault });
  }

  /** Kerrat, joihin "Laske uudelleen" vaikuttaisi: lajin profiililla lasketut, päivä ≥ from. */
  async function recalculableSessions(typeId: UUID, from: ISODate): Promise<Session[]> {
    const rows = live(await db.sessions.where('activityTypeId').equals(typeId).toArray());
    // Osiin jaetun kerran teho tulee osien lajeista, arkiliikunnan vahvistuksen arviosta; ei kerran lajista.
    return rows.filter((s) => s.date >= from && s.intensitySource === 'profile' && !s.intensityPreset && !s.parts?.length && !isEstimateConfirmation(s));
  }

  /**
   * "Laske uudelleen" (SPEC 5): valitun lajin kerrat alkaen päivästä `from` lasketaan lajin
   * nykyisellä profiililla. Ei koske käsin syötettyjä eikä esiasetuksella kirjattuja kertoja.
   */
  async function recalculateSessions(typeId: UUID, from: ISODate): Promise<number> {
    return db.transaction('rw', db.sessions, db.activityTypes, db.meta, async () => {
      const type = await getActivityType(typeId);
      const rows = await recalculableSessions(typeId, from);
      const warmupShares = await warmupSharesFor(type);
      for (const s of rows) {
        const r = computeSessionMinutes(type, { durationMin: s.durationMin, playedMin: s.playedMin, effort: s.effort, warmupMin: s.warmupMin, playShare: s.playShare, warmupShares });
        await db.sessions.put(await stamp({ ...s, minutes: r.minutes, sharesSnapshot: r.snapshot }));
      }
      return rows.length;
    });
  }

  // ---------- liikkumiskerrat (kerros 3) ----------

  /** Profiilin kerrat päiviltä from–to (mukaan luettuina). */
  async function sessionsInRange(profileId: UUID, from: ISODate, to: ISODate): Promise<Session[]> {
    const rows = await db.sessions
      .where('[profileId+date]')
      .between([profileId, from], [profileId, to], true, true)
      .toArray();
    return live(rows).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  }

  /** Viimeksi käytetyt lajit (uusin kirjaus ensin), enintään n kpl. */
  /** Lajille aiemmin käytetyt tarkenteet (uusin ensin, myös viikkopohjasta), ehdotuksiksi. */
  async function recentLabels(profileId: UUID, activityTypeId: UUID, n = 8): Promise<string[]> {
    const sessions = live(await db.sessions.where('[profileId+date]').between([profileId, Dexie.minKey], [profileId, Dexie.maxKey]).toArray())
      .filter((s) => s.activityTypeId === activityTypeId && s.label)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const items = live(await db.templateItems.where('profileId').equals(profileId).toArray()).filter((i) => i.activityTypeId === activityTypeId && i.label);
    const out: string[] = [];
    for (const l of [...items.map((i) => i.label!), ...sessions.map((s) => s.label!)]) {
      if (!out.some((x) => x.toLocaleLowerCase('fi') === l.toLocaleLowerCase('fi'))) out.push(l);
      if (out.length >= n) break;
    }
    return out;
  }

  async function recentActivityTypeIds(profileId: UUID, n = 6): Promise<UUID[]> {
    const rows = live(
      await db.sessions.where('[profileId+date]').between([profileId, Dexie.minKey], [profileId, Dexie.maxKey]).toArray(),
    ).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const out: UUID[] = [];
    for (const s of rows) {
      if (!out.includes(s.activityTypeId)) out.push(s.activityTypeId);
      if (out.length >= n) break;
    }
    return out;
  }

  /**
   * Minuutit kerralle. Muokkauksessa käytetään kerran omaa profiilia
   * (sharesSnapshot), jotta lajin oletusprofiilin muutos ei muuta mennyttä;
   * jos laji vaihtuu, käytetään uuden lajin profiilia.
   */
  function sessionIntensity(
    type: ActivityType,
    input: SessionInput,
    existing?: Session,
    warmupShares?: IntensityShares,
    /** Osien yhdistetty tehoprofiili (ks. partsShares); korvaa lajin profiilin. */
    fromParts?: IntensityShares,
  ): Pick<Session, 'intensitySource' | 'minutes' | 'sharesSnapshot' | 'intensityPreset'> {
    if (input.shares && !input.intensityPreset && !input.manual) {
      const r = computeSessionMinutes({ ...type, shares: input.shares }, { ...input, effort: 0, warmupShares });
      return { intensitySource: 'profile', minutes: r.minutes, sharesSnapshot: r.snapshot };
    }
    if (fromParts && !input.intensityPreset && !input.manual) {
      const r = computeSessionMinutes({ ...type, shares: fromParts }, { ...input, warmupShares });
      return { intensitySource: 'profile', minutes: r.minutes, sharesSnapshot: r.snapshot };
    }
    if (input.intensityPreset && !input.manual) {
      const r = computeSessionMinutes({ ...type, shares: INTENSITY_PRESETS[input.intensityPreset] }, { ...input, effort: 0, warmupShares });
      return { intensitySource: 'profile', minutes: r.minutes, sharesSnapshot: r.snapshot, intensityPreset: input.intensityPreset };
    }
    // Osista laskettu profiili ei ole lajin oma: se ei jää voimaan, kun osat poistetaan.
    const keepSnapshot = existing && existing.activityTypeId === type.id && existing.sharesSnapshot && !existing.intensityPreset && !existing.parts?.length;
    const shares = keepSnapshot ? existing.sharesSnapshot! : type.shares;
    const r = computeSessionMinutes({ ...type, shares }, { ...input, warmupShares });
    return input.manual
      ? { intensitySource: 'manual', minutes: r.minutes }
      : { intensitySource: 'profile', minutes: r.minutes, sharesSnapshot: r.snapshot };
  }

  /** Kerran osat tarkistettuina ja niiden yhdistetty teho; tyhjä, jos lajilla ei ole osia. */
  async function partsFor(type: ActivityType, input: SessionInput): Promise<{ parts?: SessionPart[]; shares?: IntensityShares }> {
    if (!supportsParts(type) || !input.parts?.length) return {};
    const parts = input.parts.filter((p) => p.durationMin > 0).map((p) => ({ activityTypeId: p.activityTypeId, durationMin: Math.round(p.durationMin) }));
    if (!parts.length) return {};
    if (parts.reduce((a, p) => a + p.durationMin, 0) > input.durationMin) throw new Error('Osien minuutit ylittävät kerran keston');
    const rows = await db.activityTypes.bulkGet(parts.map((p) => p.activityTypeId));
    if (rows.some((t) => !t || t.deletedAt || supportsParts(t) || t.usesPlayedMinutes)) throw new Error('Tarkista osien lajit');
    const types = new Map(rows.map((t) => [t!.id, t!]));
    return { parts, shares: partsShares(parts, types, input.durationMin) };
  }

  /** Lämmittelyn teho peliin ja turnaukseen: jalkapallotreenin profiili (käyttäjän muokattavissa). */
  async function warmupSharesFor(type: ActivityType): Promise<IntensityShares | undefined> {
    if (!type.usesPlayedMinutes) return undefined;
    const t = await db.activityTypes.get(activityTypeId('football_training'));
    return t && !t.deletedAt ? t.shares : undefined;
  }

  /** Pelin ja turnauksen lämmittely ja peliaika-arvio kerralle (vain lajeille, joilla pelatut minuutit). */
  function setFootballTiming(s: Session, type: ActivityType, warmupMin?: number, playShare?: number) {
    delete s.warmupMin;
    delete s.playShare;
    if (!type.usesPlayedMinutes) return;
    if (warmupMin !== undefined && Number.isFinite(warmupMin) && warmupMin >= 0) s.warmupMin = Math.round(warmupMin);
    if (playShare !== undefined && Number.isFinite(playShare) && playShare > 0 && playShare <= 1) s.playShare = playShare;
  }

  async function createSession(input: SessionInput & { profileId: UUID }): Promise<Session> {
    noteLocalChange();
    const type = await getActivityType(input.activityTypeId);
    const warmupShares = await warmupSharesFor(type);
    const p = await partsFor(type, input);
    const ts = nowTimestamp();
    const session: Session = {
      id: newId(),
      profileId: input.profileId,
      activityTypeId: type.id,
      date: input.date,
      durationMin: input.durationMin,
      effort: input.effort,
      muscle: input.muscle,
      bone: input.bone,
      ...sessionIntensity(type, input, undefined, warmupShares, p.shares),
      ...(p.parts ? { parts: p.parts } : {}),
      createdAt: ts,
      updatedAt: ts,
      updatedBy: await deviceId(),
    };
    if (type.usesPlayedMinutes && input.playedMin !== undefined) session.playedMin = input.playedMin;
    setFootballTiming(session, type, input.warmupMin, input.playShare);
    if (input.startTime) session.startTime = input.startTime;
    if (input.timedSec !== undefined && input.timedSec > 0 && timedMinutes(input.timedSec) === input.durationMin) session.timedSec = Math.floor(input.timedSec);
    if (input.note?.trim()) session.note = input.note.trim();
    const label = cleanLabel(input.label);
    if (label) session.label = label;
    if (input.estimateConfirmed) session.estimateConfirmed = true;
    if (isClubTraining(type)) {
      const team = input.teamId !== undefined ? await liveTeamId(input.profileId, input.teamId) : await soleTeamId(input.profileId);
      if (team) session.teamId = team;
    }
    await db.sessions.add(session);
    return session;
  }

  /** Treenin joukkue (19.11.2026): ainoa aktiivinen oma joukkue tai treeniryhmä, jos niitä on yhteensä täsmälleen yksi. */
  async function soleTeamId(profileId: UUID): Promise<UUID | undefined> {
    const rows = live(await db.teams.where('profileId').equals(profileId).toArray()).filter((t) => !t.archived);
    return rows.length === 1 ? rows[0]!.id : undefined;
  }

  /** Profiilin oma joukkue (myös arkistoitu), jos se on olemassa. */
  async function liveTeamId(profileId: UUID, id: UUID | undefined): Promise<UUID | undefined> {
    if (!id) return undefined;
    const t = await db.teams.get(id);
    return t && !t.deletedAt && t.profileId === profileId ? t.id : undefined;
  }

  /** Kirjatun treenin joukkue (jalkapallon lisätiedoista); undefined poistaa joukkueen. */
  async function setSessionTeam(sessionId: UUID, teamId: UUID | undefined): Promise<void> {
    const current = await db.sessions.get(sessionId);
    if (!current || current.deletedAt) throw new Error('Kertaa ei löydy');
    const next = await liveTeamId(current.profileId, teamId);
    if ((current.teamId ?? undefined) === next) return;
    noteLocalChange();
    const row = await stamp({ ...current });
    if (next) row.teamId = next;
    else delete row.teamId;
    await db.sessions.put(row);
  }

  /** Seuran treenit ilman joukkuetta (aikaväli mukaan luettuna), uusimmat ensin. */
  async function trainingsWithoutTeam(profileId: UUID, from?: ISODate, to?: ISODate): Promise<Session[]> {
    const types = new Map((await db.activityTypes.toArray()).map((t) => [t.id, t]));
    const teams = new Set(live(await db.teams.where('profileId').equals(profileId).toArray()).map((t) => t.id));
    return live(await db.sessions.where('profileId').equals(profileId).toArray())
      .filter((s) => isClubTraining(types.get(s.activityTypeId)) && !s.linkedTo && !(s.teamId && teams.has(s.teamId)))
      .filter((s) => (!from || s.date >= from) && (!to || s.date <= to))
      .sort((a, b) => b.date.localeCompare(a.date));
  }

  /**
   * Merkitsee aiemmat treenit, joilta joukkue puuttuu, kerralla joukkueelle (19.11.2026). `label`: vain tämän
   * tarkenteen treenit ('' = ilman tarkennetta, puuttuu = kaikki). Palauttaa merkityt kerrat.
   */
  async function assignTrainingsTeam(profileId: UUID, teamId: UUID, from?: ISODate, to?: ISODate, label?: string): Promise<UUID[]> {
    const team = await liveTeamId(profileId, teamId);
    if (!team) throw new Error('Joukkuetta ei löydy');
    const key = label === undefined ? undefined : labelKey(label);
    const rows = (await trainingsWithoutTeam(profileId, from, to)).filter((s) => key === undefined || labelKey(s.label) === key);
    if (!rows.length) return [];
    noteLocalChange();
    const ts = nowTimestamp();
    const by = await deviceId();
    await db.sessions.bulkPut(rows.map((s) => ({ ...s, teamId: team, updatedAt: ts, updatedBy: by })));
    return rows.map((s) => s.id);
  }

  /**
   * Viikkorytmin rivin joukkue aiemmista treeneistä (19.11.2026, käyttäjän havainto: ennen joukkuevalintaa tallennetun
   * rivin tämän päivän treenissä ei näkynyt joukkuetta). Rivi ilman joukkuetta saa joukkueen, jos sen viimeisimmät
   * (enintään viisi) merkityt treenit, jotka on kuitattu riviltä tai joilla on sama tarkenne, ovat kaikki samaa
   * joukkuetta tai ryhmää. Palauttaa päivitettyjen rivien määrän.
   */
  async function inferTemplateTeams(profileId: UUID): Promise<number> {
    const types = new Map((await db.activityTypes.toArray()).map((t) => [t.id, t]));
    const club = (id: UUID) => isClubTraining(types.get(id));
    const items = live(await db.templateItems.where('profileId').equals(profileId).toArray()).filter((i) => i.active && !i.teamId && club(i.activityTypeId));
    if (!items.length) return 0;
    const teams = new Set(live(await db.teams.where('profileId').equals(profileId).toArray()).filter((t) => !t.archived).map((t) => t.id));
    const sessions = live(await db.sessions.where('profileId').equals(profileId).toArray())
      .filter((s) => !s.linkedTo && s.teamId && teams.has(s.teamId) && club(s.activityTypeId))
      .sort((a, b) => b.date.localeCompare(a.date));
    let n = 0;
    for (const item of items) {
      const key = labelKey(item.label);
      const prefix = `p:${item.id}:`;
      const own = sessions.filter((s) => s.plannedSessionId?.startsWith(prefix));
      const recent = (own.length ? own : key ? sessions.filter((s) => labelKey(s.label) === key) : []).slice(0, 5);
      const ids = new Set(recent.map((s) => s.teamId));
      if (!recent.length || ids.size !== 1) continue;
      if (!n) noteLocalChange();
      await db.templateItems.put({ ...(await stamp(item)), teamId: recent[0].teamId! });
      n++;
    }
    return n;
  }

  /** Kumoaa kerralla merkitsemisen: joukkue pois annetuilta kerroilta. */
  async function clearTrainingsTeam(ids: UUID[]): Promise<void> {
    const rows = (await db.sessions.bulkGet(ids)).filter((s): s is Session => !!s && !s.deletedAt && !!s.teamId);
    if (!rows.length) return;
    noteLocalChange();
    const ts = nowTimestamp();
    const by = await deviceId();
    await db.sessions.bulkPut(
      rows.map((s) => {
        const next = { ...s, updatedAt: ts, updatedBy: by };
        delete next.teamId;
        return next;
      }),
    );
  }

  async function updateSession(id: UUID, input: SessionInput): Promise<Session> {
    noteLocalChange();
    return db.transaction('rw', db.sessions, db.activityTypes, db.meta, async () => {
      const current = await db.sessions.get(id);
      if (!current || current.deletedAt) throw new Error('Kertaa ei löydy');
      const type = await getActivityType(input.activityTypeId);
      const warmupShares = await warmupSharesFor(type);
      // Osat säilyvät, ellei niitä anneta (esim. lisätietojen tallennus); tyhjä lista poistaa osat.
      const p = await partsFor(type, { ...input, parts: input.parts ?? (current.activityTypeId === type.id ? current.parts : undefined) });
      // Lämmittely ja peliaika-arvio säilyvät, ellei niitä anneta (esim. lisätietojen tallennus).
      const eff: SessionInput = { ...input, warmupMin: input.warmupMin ?? current.warmupMin, playShare: input.playShare ?? current.playShare };
      const next: Session = await stamp({ ...current });
      for (const k of ['playedMin', 'sharesSnapshot', 'intensityPreset', 'note', 'startTime', 'label', 'parts'] as const) delete next[k];
      Object.assign(next, {
        activityTypeId: type.id,
        date: input.date,
        durationMin: input.durationMin,
        effort: input.effort,
        muscle: input.muscle,
        bone: input.bone,
        ...sessionIntensity(type, eff, current, warmupShares, p.shares),
      });
      if (p.parts) next.parts = p.parts;
      // Kellotettu tarkka aika säilyy vain, jos kesto on yhä sen pyöristys (käsin muutettu kesto poistaa sen).
      if (next.timedSec !== undefined && timedMinutes(next.timedSec) !== next.durationMin) delete next.timedSec;
      if (type.usesPlayedMinutes && input.playedMin !== undefined) next.playedMin = input.playedMin;
      setFootballTiming(next, type, eff.warmupMin, eff.playShare);
      if (input.startTime) next.startTime = input.startTime;
      if (input.note?.trim()) next.note = input.note.trim();
      const label = cleanLabel(input.label);
      if (label) next.label = label;
      if (current.linkedTo) splitSelfDuration(next);
      // Joukkue säilyy, ellei sitä anneta; se kuuluu vain seuran treenille (lajin vaihto poistaa sen).
      if (!isClubTraining(type)) delete next.teamId;
      else if (input.teamId !== undefined) {
        const team = await liveTeamId(next.profileId, input.teamId);
        if (team) next.teamId = team;
        else delete next.teamId;
      }
      await db.sessions.put(next);
      const companion = await db.sessions.get(trainingSelfId(id));
      if (companion && !companion.deletedAt && companion.linkedTo === id) await putTrainingSelf(next, { before: companion.selfBeforeMin ?? 0, after: companion.selfAfterMin ?? 0 });
      return next;
    });
  }

  /**
   * Kerran teho jälkikäteen (27.11.2026, jalkapallon lisätiedot pikakuittauksen jälkeen): esiasetus tai lajin arvio
   * (undefined). Muut tiedot säilyvät; minuutit lasketaan uudelleen.
   */
  async function setSessionIntensity(id: UUID, preset: IntensityPreset | undefined): Promise<Session> {
    const s = await db.sessions.get(id);
    if (!s || s.deletedAt) throw new Error('Kertaa ei löydy');
    if (s.intensitySource === 'profile' && (s.intensityPreset ?? undefined) === preset) return s;
    return updateSession(id, {
      activityTypeId: s.activityTypeId,
      date: s.date,
      durationMin: s.durationMin,
      effort: s.effort,
      muscle: s.muscle,
      bone: s.bone,
      ...(preset ? { intensityPreset: preset } : {}),
      ...(s.playedMin !== undefined ? { playedMin: s.playedMin } : {}),
      ...(s.startTime ? { startTime: s.startTime } : {}),
      ...(s.timedSec !== undefined ? { timedSec: s.timedSec } : {}),
      ...(s.note ? { note: s.note } : {}),
      ...(s.label ? { label: s.label } : {}),
    });
  }

  /** Verryttelykertaa muokattu suoraan: uusi kesto jaetaan ennen/jälkeen-osiin (ennen säilyy, jos mahtuu). */
  function splitSelfDuration(s: Session) {
    const before = s.selfBeforeMin ?? 0;
    const after = s.selfAfterMin ?? 0;
    if (before + after === s.durationMin) return;
    if (after > 0 && before < s.durationMin) s.selfAfterMin = s.durationMin - before;
    else {
      s.selfBeforeMin = s.durationMin;
      delete s.selfAfterMin;
    }
    if (!s.selfAfterMin) delete s.selfAfterMin;
  }

  /**
   * Treenin omatoiminen verryttely (17.11.2026): erillinen "Jalkapallo – omatoiminen" -kerta, tunniste
   * w:<treenin id>, sama päivä, alku treenin alku − ennen (tai treenin loppu). 0 + 0 poistaa kerran.
   * Kutsutaan transaktiossa, jossa ovat sessions, activityTypes ja meta.
   */
  async function putTrainingSelf(training: Session, self: TrainingSelf): Promise<Session | undefined> {
    const before = selfMin(self.before);
    const after = selfMin(self.after);
    const id = trainingSelfId(training.id);
    const existing = await db.sessions.get(id);
    if (!before && !after) {
      if (existing && !existing.deletedAt) await softDelete(db.sessions, id);
      return undefined;
    }
    const type = await getActivityType(activityTypeId('football_self'));
    const cur = existing && !existing.deletedAt ? existing : undefined;
    const input: SessionInput = {
      activityTypeId: type.id,
      date: training.date,
      durationMin: before + after,
      effort: cur?.effort ?? 0,
      muscle: cur?.muscle ?? type.muscleDefault === 'yes',
      bone: cur?.bone ?? type.boneDefault === 'yes',
    };
    const ts = nowTimestamp();
    const s: Session = {
      ...(cur ?? {}),
      id,
      profileId: training.profileId,
      activityTypeId: type.id,
      date: training.date,
      durationMin: input.durationMin,
      effort: input.effort,
      muscle: input.muscle,
      bone: input.bone,
      ...sessionIntensity(type, input, cur),
      linkedTo: training.id,
      selfBeforeMin: before,
      selfAfterMin: after,
      label: trainingSelfLabel(before, after),
      createdAt: existing?.createdAt ?? ts,
      updatedAt: ts,
      updatedBy: await deviceId(),
    };
    delete s.deletedAt;
    delete s.startTime;
    delete s.plannedSessionId;
    if (!after) delete s.selfAfterMin;
    if (!before) delete s.selfBeforeMin;
    const start = trainingSelfStart(training.startTime, training.durationMin, before);
    if (start) s.startTime = start;
    await db.sessions.put(s);
    return s;
  }

  /** Treenin verryttely nyt (0 + 0, jos ei ole). */
  async function getTrainingSelf(trainingId: UUID): Promise<TrainingSelf> {
    const c = await db.sessions.get(trainingSelfId(trainingId));
    return c && !c.deletedAt && c.linkedTo === trainingId ? { before: c.selfBeforeMin ?? 0, after: c.selfAfterMin ?? 0 } : { before: 0, after: 0 };
  }

  /** Asettaa treenin omatoimisen verryttelyn (luo, päivittää tai poistaa linkitetyn kerran). */
  async function setTrainingSelf(trainingId: UUID, self: TrainingSelf): Promise<Session | undefined> {
    noteLocalChange();
    return db.transaction('rw', db.sessions, db.activityTypes, db.meta, async () => {
      const t = await db.sessions.get(trainingId);
      if (!t || t.deletedAt) throw new Error('Kertaa ei löydy');
      if (!withTrainingSelf(await db.activityTypes.get(t.activityTypeId))) throw new Error('Verryttelyn voi lisätä vain seuran jalkapallotreeniin');
      return putTrainingSelf(t, self);
    });
  }

  /** Seuran treenit aikavälillä, joilla ei vielä ole omatoimista verryttelyä (menneiden täydennys). */
  async function trainingsWithoutSelf(profileId: UUID, from: ISODate, to: ISODate): Promise<Session[]> {
    const types = new Map((await db.activityTypes.toArray()).map((t) => [t.id, t]));
    const rows = live(await db.sessions.where('[profileId+date]').between([profileId, from], [profileId, to], true, true).toArray());
    const linked = new Set(rows.filter((s) => s.linkedTo).map((s) => s.linkedTo));
    return rows.filter((s) => !s.linkedTo && !linked.has(s.id) && isClubTraining(types.get(s.activityTypeId))).sort((a, b) => a.date.localeCompare(b.date));
  }

  /** Lisää verryttelyn kaikille aikavälin treeneille, joilla sitä ei vielä ole; palauttaa luodut (kumoamista varten). */
  async function addTrainingSelfFrom(profileId: UUID, from: ISODate, to: ISODate, self: TrainingSelf): Promise<UUID[]> {
    noteLocalChange();
    if (!selfMin(self.before) && !selfMin(self.after)) return [];
    return db.transaction('rw', db.sessions, db.activityTypes, db.meta, async () => {
      const out: UUID[] = [];
      for (const t of await trainingsWithoutSelf(profileId, from, to)) {
        const c = await putTrainingSelf(t, self);
        if (c) out.push(c.id);
      }
      return out;
    });
  }

  /** Kumoaa täydennyksen. */
  async function removeTrainingSelves(ids: UUID[]): Promise<void> {
    noteLocalChange();
    await db.transaction('rw', db.sessions, db.meta, async () => {
      for (const id of ids) {
        const c = await db.sessions.get(id);
        if (c && !c.deletedAt && c.linkedTo) await softDelete(db.sessions, id);
      }
    });
  }

  /**
   * Kerran poisto (poistomerkintä). Samassa transaktiossa jalkapallon
   * lisätiedot poistuvat ja linkitetty suunnitelma palaa tilaan open.
   * Palauttaa kumoamistiedon (aiemmat versiot), jolla undoDelete palauttaa tilan.
   */
  async function deleteSession(id: UUID): Promise<DeleteUndo> {
    return db.transaction('rw', [db.sessions, db.footballDetails, db.plannedSessions, db.meta], async () => {
      const session = await db.sessions.get(id);
      if (!session || session.deletedAt) throw new Error('Kertaa ei löydy');
      const football = await db.footballDetails.get(id);
      const planId = session.plannedSessionId;
      const plan = planId ? await db.plannedSessions.get(planId) : undefined;
      const by = await deviceId();
      const ts = nowTimestamp();
      await db.sessions.put({ ...session, deletedAt: ts, updatedAt: ts, updatedBy: by });
      const comp = await db.sessions.get(trainingSelfId(id));
      const companion = comp && !comp.deletedAt && comp.linkedTo === id ? comp : undefined;
      if (companion) await db.sessions.put({ ...companion, deletedAt: ts, updatedAt: ts, updatedBy: by });
      if (football && !football.deletedAt) {
        await db.footballDetails.put({ ...football, deletedAt: ts, updatedAt: ts, updatedBy: by });
      }
      if (plan && !plan.deletedAt && plan.sessionId === id) {
        const reopened: PlannedSession = { ...plan, status: 'open', updatedAt: ts, updatedBy: by };
        delete reopened.sessionId;
        delete reopened.skipReason;
        delete reopened.skipNote;
        await db.plannedSessions.put(reopened);
      }
      return {
        session,
        football: football && !football.deletedAt ? football : undefined,
        plan: plan && !plan.deletedAt && plan.sessionId === id ? plan : undefined,
        companion,
      };
    });
  }

  /** Kumoaa poiston: palauttaa aiemmat sisällöt uusin muokkausajoin. */
  async function undoDelete(undo: DeleteUndo): Promise<void> {
    await db.transaction('rw', [db.sessions, db.footballDetails, db.plannedSessions, db.meta], async () => {
      const restore = async <T extends SyncFields>(row: T): Promise<T> => {
        const r = await stamp(row);
        delete r.deletedAt;
        return r;
      };
      await db.sessions.put(await restore(undo.session));
      if (undo.football) await db.footballDetails.put(await restore(undo.football));
      if (undo.plan) await db.plannedSessions.put(await restore(undo.plan));
      if (undo.companion) await db.sessions.put(await restore(undo.companion));
    });
  }

  // ---------- viikkopohja ja suunnitelmat (kerros 2) ----------

  const planner = createPlanner(db, deviceId);
  const CONFIRM_TABLES = () => [db.sessions, db.plannedSessions, db.activityTypes, db.fixtures, db.teams, db.footballDetails, db.templateItems, db.meta];
  const PLAN_TABLES = [db.templateItems, db.plannedSessions, db.meta];

  async function listTemplateItems(profileId: UUID): Promise<TemplateItem[]> {
    const rows = live(await db.templateItems.where('profileId').equals(profileId).toArray()).filter((i) => i.active);
    return rows.sort(
      (a, b) =>
        Math.min(...a.weekdays) - Math.min(...b.weekdays) ||
        (a.startTime ?? '99').localeCompare(b.startTime ?? '99') ||
        a.createdAt.localeCompare(b.createdAt),
    );
  }

  function applyTemplateInput(item: TemplateItem, input: TemplateItemInput): TemplateItem {
    const next: TemplateItem = {
      ...item,
      activityTypeId: input.activityTypeId,
      weekdays: [...new Set(input.weekdays)].sort((a, b) => a - b) as Weekday[],
      durationMin: input.durationMin,
      validFrom: input.validFrom,
    };
    for (const k of ['startTime', 'departTime', 'validTo', 'note', 'label', 'selfBeforeMin', 'selfAfterMin', 'teamId', 'intensityPreset'] as const) delete next[k];
    if (input.teamId) next.teamId = input.teamId;
    if (isIntensityPreset(input.intensityPreset)) next.intensityPreset = input.intensityPreset;
    if (selfMin(input.selfBeforeMin)) next.selfBeforeMin = selfMin(input.selfBeforeMin);
    if (selfMin(input.selfAfterMin)) next.selfAfterMin = selfMin(input.selfAfterMin);
    if (input.startTime) next.startTime = input.startTime;
    if (input.departTime) next.departTime = input.departTime;
    if (input.validTo) next.validTo = input.validTo;
    if (input.note?.trim()) next.note = input.note.trim();
    const label = cleanLabel(input.label);
    if (label) next.label = label;
    return next;
  }

  /** Uusi pohjarivi; sen suunnitelmat luodaan heti tästä päivästä eteenpäin (vahvistettu tulkinta). */
  async function createTemplateItem(profileId: UUID, input: TemplateItemInput, today: ISODate): Promise<TemplateItem> {
    return db.transaction('rw', PLAN_TABLES, async () => {
      const ts = nowTimestamp();
      const base: TemplateItem = {
        id: newId(),
        profileId,
        activityTypeId: input.activityTypeId,
        weekdays: [],
        durationMin: 0,
        validFrom: input.validFrom,
        active: true,
        createdAt: ts,
        updatedAt: ts,
        updatedBy: await deviceId(),
      };
      const item = applyTemplateInput(base, input);
      await db.templateItems.add(item);
      await planner.regenerateItem(item, today);
      return item;
    });
  }

  /** Pohjarivin menneet kerrat kuitattaviksi (alkupäivästä eiliseen, enintään 12 vk). */
  async function backfillTemplateItem(id: UUID, today: ISODate): Promise<number> {
    return db.transaction('rw', PLAN_TABLES, async () => {
      const item = await db.templateItems.get(id);
      if (!item) return 0;
      return planner.backfillItem(item, item.validFrom, today);
    });
  }

  /** Muokkaus koskee vain tulevia avoimia suunnitelmia (B2). */
  async function updateTemplateItem(id: UUID, input: TemplateItemInput, today: ISODate): Promise<TemplateItem> {
    return db.transaction('rw', PLAN_TABLES, async () => {
      const current = await db.templateItems.get(id);
      if (!current || current.deletedAt || !current.active) throw new Error('Pohjariviä ei löydy');
      const item = await stamp(applyTemplateInput(current, input));
      await db.templateItems.put(item);
      await planner.regenerateItem(item, today);
      return item;
    });
  }

  /** Poisto: active = false (vanhat linkit säilyvät); tulevat avoimet suunnitelmat poistuvat. */
  /** Poistaa viikkopohjan rivin käytöstä; palauttaa poistuneiden tulevien kertojen tunnisteet kumoamista varten. */
  async function deleteTemplateItem(id: UUID, today: ISODate): Promise<UUID[]> {
    return db.transaction('rw', PLAN_TABLES, async () => {
      const current = await db.templateItems.get(id);
      if (!current) return [];
      const before = live(await db.plannedSessions.where('profileId').equals(current.profileId).toArray()).filter((p) => p.templateItemId === id && p.date >= today);
      const item = await stamp({ ...current, active: false });
      await db.templateItems.put(item);
      await planner.regenerateItem(item, today);
      const after = await db.plannedSessions.bulkGet(before.map((p) => p.id));
      return before.filter((_, i) => after[i]?.deletedAt).map((p) => p.id);
    });
  }

  /** Kumoaa rivin poiston: rivi takaisin käyttöön ja poistuneet kerrat (myös yksittäin muutetut) ennalleen. */
  async function restoreTemplateItem(id: UUID, today: ISODate, planIds: UUID[] = []): Promise<void> {
    await db.transaction('rw', PLAN_TABLES, async () => {
      const current = await db.templateItems.get(id);
      if (!current) return;
      const item = await stamp({ ...current, active: true });
      await db.templateItems.put(item);
      for (const p of await db.plannedSessions.bulkGet(planIds)) {
        if (!p?.deletedAt) continue;
        const next = await stamp({ ...p });
        delete next.deletedAt;
        await db.plannedSessions.put(next);
      }
      await planner.regenerateItem(item, today);
    });
  }

  async function plansInRange(profileId: UUID, from: ISODate, to: ISODate): Promise<PlannedSession[]> {
    const rows = await db.plannedSessions
      .where('[profileId+date]')
      .between([profileId, from], [profileId, to], true, true)
      .toArray();
    return live(rows).sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '99').localeCompare(b.startTime ?? '99'));
  }

  /** Kuittaamattomat: open ja päivä < tänään. */
  async function unconfirmedPlans(profileId: UUID, today: ISODate): Promise<PlannedSession[]> {
    const rows = await db.plannedSessions
      .where('[profileId+date]')
      .between([profileId, Dexie.minKey], [profileId, today], true, false)
      .toArray();
    const open = live(rows).filter((p) => p.status === 'open');
    // Kerta, jolla on jo kirjaus (s:<id>), on kuitattu, vaikka suunnitelman tila olisi synkronoinnissa
    // palannut avoimeksi (24.11.2026, käyttäjän havainto: ilmoitus jo kuitatusta kerrasta).
    const linked = new Set(
      live(await db.sessions.where('plannedSessionId').anyOf(open.map((p) => p.id)).toArray()).map((s) => s.plannedSessionId),
    );
    return open
      .filter((p) => !linked.has(p.id))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '99').localeCompare(b.startTime ?? '99'));
  }

  /** Onko kerta yhä kuittaamatta (ilmoitusta ennen tarkistus suoraan tietokannasta). */
  async function isPlanOpen(planId: UUID): Promise<boolean> {
    const p = await db.plannedSessions.get(planId);
    if (!p || p.deletedAt || p.status !== 'open') return false;
    return live(await db.sessions.where('plannedSessionId').equals(planId).toArray()).length === 0;
  }

  /**
   * Kuittaus tehdyksi (SPEC 3, 10): luo kerran s:<plannedSessionId> suunnitellulla
   * (tai annetulla) kestolla ja linkittää molempiin suuntiin. Suunnitelman kesto ei muutu.
   * Jos kerta on jo olemassa, uutta ei luoda (B3, F10) vaan palautetaan olemassa oleva
   * muokattavaksi. Poistettu kerta herätetään henkiin samalla tunnisteella.
   */
  async function confirmPlanned(
    planId: UUID,
    today: ISODate,
    opts: ConfirmDetails = {},
  ): Promise<{ session: Session; created: boolean }> {
    noteLocalChange();
    return db.transaction('rw', CONFIRM_TABLES(), async () => {
      const plan = await db.plannedSessions.get(planId);
      if (!plan || plan.deletedAt) throw new Error('Suunnitelmaa ei löydy');
      if (plan.date > today) throw new Error('Tulevaa kertaa ei voi kuitata tehdyksi');
      const fx = await db.fixtures.get(planId);
      const fixture = fx && !fx.deletedAt ? fx : undefined;
      const fixtureTeam = fixture?.teamId ? await db.teams.get(fixture.teamId) : undefined;
      const fixtureLevel = fixture?.level; // taso on tapahtumakohtainen (ei joukkueen oletusta)

      const linked = live(await db.sessions.where('plannedSessionId').equals(planId).toArray())[0];
      if (linked) {
        if (plan.status !== 'done' || plan.sessionId !== linked.id) {
          const fixed = await stamp({ ...plan, status: 'done' as const, sessionId: linked.id });
          delete fixed.skipReason;
          delete fixed.skipNote;
          await db.plannedSessions.put(fixed);
        }
        return { session: linked, created: false };
      }

      const type = await getActivityType(plan.activityTypeId);
      const warmupShares = await warmupSharesFor(type);
      const sid = sessionIdFromPlanned(planId);
      const tombstone = await db.sessions.get(sid);
      const liveTeam = fixtureTeam && !fixtureTeam.deletedAt ? fixtureTeam : undefined;
      // Peli ja turnaus: lämmittely ennen jokaista peliä ja joukkueen peliaika-arvio.
      const gamesN = fixture?.games?.length || fixture?.gamesCount || 1;
      // Teho: kuittauksen valinta, muuten viikkorytmin teho (26.11.2026); null = lajin arvio.
      const preset = opts.intensityPreset === null ? undefined : (opts.intensityPreset ?? (isIntensityPreset(plan.intensityPreset) ? plan.intensityPreset : undefined));
      const input: SessionInput = {
        activityTypeId: type.id,
        date: plan.date,
        startTime: opts.startTime ?? plan.startTime,
        durationMin: opts.durationMin ?? plan.durationMin,
        // Tehon esiasetus kuittauksessa (24.11.2026) korvaa tason ponnistelukertoimen kuten kerran muokkauksessa.
        effort: preset ? 0 : fixtureLevel ? LEVEL_EFFORT[fixtureLevel] : 0,
        intensityPreset: preset,
        muscle: opts.muscle ?? type.muscleDefault === 'yes',
        bone: opts.bone ?? type.boneDefault === 'yes',
        warmupMin: type.usesPlayedMinutes ? gamesN * (fixture?.warmupMin ?? DEFAULT_GAME_WARMUP_MIN) : undefined,
        playShare: type.usesPlayedMinutes ? liveTeam?.playShare : undefined,
      };
      const ts = nowTimestamp();
      const by = await deviceId();
      const session: Session = {
        id: sid,
        profileId: plan.profileId,
        activityTypeId: type.id,
        date: plan.date,
        durationMin: input.durationMin,
        effort: input.effort,
        muscle: input.muscle,
        bone: input.bone,
        ...sessionIntensity(type, input, undefined, warmupShares),
        plannedSessionId: planId,
        createdAt: tombstone?.createdAt ?? ts,
        updatedAt: ts,
        updatedBy: by,
      };
      if (input.startTime) session.startTime = input.startTime;
      if (opts.timedSec !== undefined && opts.timedSec > 0 && timedMinutes(opts.timedSec) === session.durationMin) session.timedSec = Math.floor(opts.timedSec);
      if (plan.label) session.label = plan.label;
      setFootballTiming(session, type, input.warmupMin, input.playShare);
      // Seuran treeni: joukkue yksittäiseltä suunnitelmalta tai viikkorytmin riviltä, muuten ainoa oma joukkue (19.11.2026).
      if (isClubTraining(type)) {
        const item = plan.templateItemId ? await db.templateItems.get(plan.templateItemId) : undefined;
        const team = (await liveTeamId(plan.profileId, plan.teamId ?? item?.teamId)) ?? (await soleTeamId(plan.profileId));
        if (team) session.teamId = team;
      }
      await db.sessions.put(session); // put herättää poistomerkityn henkiin
      // Seuran treeni: kuittauksessa annettu omatoiminen verryttely (24.11.2026), muuten viikkorytmin oletus.
      if (withTrainingSelf(type) && opts.self) {
        if (opts.self.before || opts.self.after) await putTrainingSelf(session, opts.self);
      } else if (withTrainingSelf(type) && plan.templateItemId) {
        const item = await db.templateItems.get(plan.templateItemId);
        if (item && (item.selfBeforeMin || item.selfAfterMin)) await putTrainingSelf(session, { before: item.selfBeforeMin ?? 0, after: item.selfAfterMin ?? 0 });
      }
      if (fixture) {
        const existingFd = await db.footballDetails.get(sid);
        if (!existingFd || existingFd.deletedAt) {
          const fd: FootballDetails = { sessionId: sid, attendance: 'full', focusTags: [], updatedAt: ts, updatedBy: by };
          if (fixtureTeam && !fixtureTeam.deletedAt) {
            fd.teamId = fixtureTeam.id;
            fd.team = fixtureTeam.name;
          }
          if (fixtureLevel) fd.level = fixtureLevel;
          const format = fixture.format ?? (fixtureTeam && !fixtureTeam.deletedAt ? fixtureTeam.format : undefined);
          if (format) fd.format = format;
          if (fixture.opponent) fd.opponent = fixture.opponent;
          if (fixture.eventName) fd.eventName = fixture.eventName;
          if (fixture.link) fd.link = fixture.link;
          // Sarja tapahtumalta, muuten joukkueen oletus (24.11.2026).
          const series = fixture.series ?? (fixtureTeam && !fixtureTeam.deletedAt ? fixtureTeam.series : undefined);
          if (series) fd.series = series;
          if (fixture.homeAway && (type.footballKind === 'game' || type.footballKind === 'friendly')) fd.homeAway = fixture.homeAway;
          if (fixture.inStats && type.footballKind === 'friendly') fd.inStats = true;
          if (fixture.gamesCount) fd.gamesCount = fixture.gamesCount;
          // Otteluohjelmasta valmiit pelirivit: tulos ja kommentti kirjataan pelien jälkeen.
          if (fixture.games?.length) {
            fd.games = fixture.games.map((g) => ({ ...g }));
            fd.gamesCount = fixture.games.length;
          }
          if (type.footballKind === 'tournament') fd.gameLengthMin = fixture.gameLengthMin ?? defaultGameLength(format);
          await db.footballDetails.put(fd);
        }
      }
      const donePlan: PlannedSession = { ...plan, status: 'done', sessionId: sid, updatedAt: ts, updatedBy: by };
      delete donePlan.skipReason;
      delete donePlan.skipNote;
      await db.plannedSessions.put(donePlan);
      return { session, created: true };
    });
  }

  /**
   * Turnauspäivän pikakirjaus (SPEC 16): yhden pelin tulos. Suunnitelmasta ensimmäinen tulos kuittaa
   * turnauksen (pelirivit otteluohjelmasta), myöhemmät päivittävät saman kirjauksen pelirivin.
   * Muut lisätiedot (arviot, kommentit, joukkue) säilyvät. Palauttaa kerran ja tiedon, luotiinko se.
   */
  async function recordTournamentGame(
    target: { planId: UUID } | { sessionId: UUID },
    index: number,
    result: GameResult,
    today: ISODate,
  ): Promise<{ sessionId: UUID; created: boolean }> {
    noteLocalChange();
    let sessionId: UUID;
    let created = false;
    if ('planId' in target) {
      const r = await confirmPlanned(target.planId, today);
      sessionId = r.session.id;
      created = r.created;
    } else sessionId = target.sessionId;
    const fd = await getFootballDetails(sessionId);
    const games: GameResult[] = (fd?.games ?? []).map((g) => ({ ...g }));
    const n = Math.max(index + 1, fd?.gamesCount ?? 0);
    while (games.length < n) games.push({});
    const merged: GameResult = { ...games[index] };
    for (const [k, v] of Object.entries(result) as [keyof GameResult, never][]) {
      if (v === undefined) delete merged[k];
      else merged[k] = v;
    }
    games[index] = merged;
    await saveFootballDetails(sessionId, {
      attendance: fd?.attendance ?? 'full',
      focusTags: fd?.focusTags ?? [],
      team: fd?.team,
      teamId: fd?.teamId,
      level: fd?.level,
      format: fd?.format,
      positions: fd?.positions,
      parentRating: fd?.parentRating,
      enjoyment: fd?.enjoyment,
      ratingNote: fd?.ratingNote,
      eventName: fd?.eventName,
      link: fd?.link,
      series: fd?.series,
      games,
    });
    return { sessionId, created };
  }

  /**
   * Yksittäisen pelin pikakirjaus (24.11.2026, käyttäjän toive: tulokset nopeasti heti pelin jälkeen): kuittaa
   * kalenterin pelin tarvittaessa ja tallentaa tuloksen, oman pelaajan maalit ja Pelasiko-valinnan. Muut
   * lisätiedot säilyvät. Peliaika: Ei = 0, Koko pelin = kesto − lämmittely, Osan = arvio; ilman valintaa ennallaan.
   */
  async function recordGameResult(
    target: { planId: UUID } | { sessionId: UUID },
    result: Pick<GameResult, 'goalsFor' | 'goalsAgainst' | 'playerGoals' | 'played' | 'opponent' | 'playedMin'>,
    today: ISODate,
  ): Promise<{ sessionId: UUID; created: boolean }> {
    noteLocalChange();
    let sessionId: UUID;
    let created = false;
    if ('planId' in target) {
      const r = await confirmPlanned(target.planId, today);
      sessionId = r.session.id;
      created = r.created;
    } else sessionId = target.sessionId;
    const session = await db.sessions.get(sessionId);
    if (!session || session.deletedAt) throw new Error('Kertaa ei löydy');
    const fd = await getFootballDetails(sessionId);
    const warmup = session.warmupMin ?? DEFAULT_GAME_WARMUP_MIN;
    // Tarkat minuutit (8.12.2026) ohittavat Pelasiko-valinnan.
    const exact = result.playedMin !== undefined && Number.isFinite(result.playedMin) && result.playedMin >= 0 ? Math.min(240, Math.round(result.playedMin)) : undefined;
    const playedMin =
      exact !== undefined
        ? exact
        : result.played === 'none'
        ? 0
        : result.played === 'full'
          ? Math.max(0, session.durationMin - warmup)
          : result.played === 'part'
            ? undefined
            : fd?.played
              ? undefined
              : session.playedMin;
    await saveFootballDetails(sessionId, {
      attendance: fd?.attendance ?? 'full',
      focusTags: fd?.focusTags ?? [],
      team: fd?.team,
      teamId: fd?.teamId,
      level: fd?.level,
      format: fd?.format,
      positions: fd?.positions,
      parentRating: fd?.parentRating,
      enjoyment: fd?.enjoyment,
      ratingNote: fd?.ratingNote,
      link: fd?.link,
      series: fd?.series,
      homeAway: fd?.homeAway,
      opponent: result.opponent ?? fd?.opponent,
      goalsFor: result.goalsFor,
      goalsAgainst: result.goalsAgainst,
      playerGoals: result.playerGoals,
      played: exact !== undefined ? undefined : result.played,
      playedMin,
    });
    return { sessionId, created };
  }

  /**
   * Harjoituspelin pikakirjaus (24.11.2026, käyttäjän toive: pelien määrä ja kesto selviävät vasta paikan päällä):
   * pelien määrä, yhteinen pelin pituus ja lämmittely sekä pelien tulokset. Kerran kesto = lämmittely + pelit ×
   * pituus; tehot lasketaan uudelleen lajin profiililla. Kuittaa kalenterin harjoituspelin tarvittaessa.
   */
  async function recordFriendlyDay(
    target: { planId: UUID } | { sessionId: UUID },
    input: { gamesCount: number; gameLengthMin?: number; warmupMin?: number; games: GameResult[]; inStats?: boolean },
    today: ISODate,
  ): Promise<{ sessionId: UUID; created: boolean; durationMin: number }> {
    noteLocalChange();
    const int = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(Number.isFinite(v) ? v : lo)));
    const n = int(input.gamesCount, 1, 20);
    // Ilman pituutta kesto pysyy ennallaan (esim. kalenterin alku–loppu), vain tulokset ja määrä tallentuvat.
    const timed = input.gameLengthMin !== undefined;
    const len = int(input.gameLengthMin ?? 0, 1, 240);
    const warm = int(input.warmupMin ?? 0, 0, 120);
    let sessionId: UUID;
    let created = false;
    if ('planId' in target) {
      const r = await confirmPlanned(target.planId, today);
      sessionId = r.session.id;
      created = r.created;
    } else sessionId = target.sessionId;
    const session = await db.sessions.get(sessionId);
    if (!session || session.deletedAt) throw new Error('Kertaa ei löydy');
    const type = await getActivityType(session.activityTypeId);
    if (type.footballKind !== 'friendly') throw new Error('Kerta ei ole harjoituspeli');
    const fd = await getFootballDetails(sessionId);
    await saveFootballDetails(sessionId, {
      attendance: fd?.attendance ?? 'full',
      focusTags: fd?.focusTags ?? [],
      team: fd?.team,
      teamId: fd?.teamId,
      level: fd?.level,
      format: fd?.format,
      positions: fd?.positions,
      parentRating: fd?.parentRating,
      enjoyment: fd?.enjoyment,
      ratingNote: fd?.ratingNote,
      link: fd?.link,
      series: fd?.series,
      homeAway: fd?.homeAway,
      games: input.games.slice(0, n),
      gamesCount: n,
      inStats: input.inStats,
    });
    const saved = await db.footballDetails.get(sessionId);
    if (!timed) return { sessionId, created, durationMin: session.durationMin };
    if (saved && (saved.gameLengthMin !== len || saved.warmupMin !== warm || saved.gamesCount !== n)) {
      await db.footballDetails.put(await stamp({ ...saved, gameLengthMin: len, warmupMin: warm, gamesCount: n }));
    }
    const durationMin = warm + n * len;
    if (durationMin !== session.durationMin) {
      await updateSession(sessionId, {
        activityTypeId: session.activityTypeId,
        date: session.date,
        startTime: session.startTime,
        durationMin,
        effort: session.effort,
        intensityPreset: session.intensityPreset,
        manual: session.intensitySource === 'manual' ? session.minutes : undefined,
        muscle: session.muscle,
        bone: session.bone,
        note: session.note,
        label: session.label,
      });
    }
    return { sessionId, created, durationMin };
  }

  /** "Merkitse loput tehdyiksi": kuittaa kaikki; palauttaa luodut kerrat kumoamista varten. */
  async function confirmMany(planIds: UUID[], today: ISODate): Promise<UUID[]> {
    noteLocalChange();
    const created: UUID[] = [];
    await db.transaction('rw', CONFIRM_TABLES(), async () => {
      for (const id of planIds) {
        const r = await confirmPlanned(id, today);
        if (r.created) created.push(r.session.id);
      }
    });
    return created;
  }

  /** Kumoaa kuittaukset: kerrat poistuvat ja suunnitelmat palaavat avoimiksi. */
  async function undoConfirm(sessionIds: UUID[]): Promise<void> {
    await db.transaction('rw', [db.sessions, db.footballDetails, db.plannedSessions, db.meta], async () => {
      for (const id of sessionIds) await deleteSession(id);
    });
  }

  /**
   * Yksittäisen suunnitellun kerran muutos (kesto, kellonaika). Vain avoimelle kerralle;
   * merkitään overridden, jotta viikkopohjan myöhempi muokkaus ei palauta alkuperäistä.
   */
  async function updatePlannedOccurrence(planId: UUID, changes: { durationMin: number; startTime?: HHmm; label?: string; departTime?: HHmm | '' }): Promise<PlannedSession> {
    const plan = await db.plannedSessions.get(planId);
    if (!plan || plan.deletedAt) throw new Error('Suunnitelmaa ei löydy');
    if (plan.status !== 'open') throw new Error('Vain avointa suunnitelmaa voi muuttaa');
    const next = await stamp({ ...plan, durationMin: changes.durationMin, overridden: true });
    delete next.startTime;
    if (changes.startTime) next.startTime = changes.startTime;
    // Lähtö kotoa (1.1.214): undefined = ennallaan, tyhjä poistaa.
    if (changes.departTime !== undefined) {
      delete next.departTime;
      if (changes.departTime) next.departTime = changes.departTime;
    }
    // Tarkenne tälle kerralle (28.11.2026): undefined = ennallaan, tyhjä poistaa.
    if (changes.label !== undefined) {
      const label = changes.label.trim().slice(0, 40);
      delete next.label;
      if (label) next.label = label;
    }
    await db.plannedSessions.put(next);
    return next;
  }

  /** Ohitus: status skipped, valinnainen syy ja vapaa kommentti. Kuitattua ei ohiteta (poista kerta ensin). */
  async function skipPlanned(planId: UUID, reason?: SkipReason, note?: string): Promise<void> {
    noteLocalChange();
    const plan = await db.plannedSessions.get(planId);
    if (!plan || plan.deletedAt) throw new Error('Suunnitelmaa ei löydy');
    if (plan.status === 'done') throw new Error('Kuitattu kerta: poista kerta ensin');
    const next = await stamp({ ...plan, status: 'skipped' as const });
    delete next.skipReason;
    delete next.skipNote;
    delete next.autoSkipped;
    if (reason) next.skipReason = reason;
    const clean = cleanSkipNote(note);
    if (clean) next.skipNote = clean;
    await db.plannedSessions.put(next);
  }

  /** Väliin jääneen kerran kommentin muutos (24.11.2026); tyhjä poistaa. */
  async function setSkipNote(planId: UUID, note: string): Promise<void> {
    noteLocalChange();
    const plan = await db.plannedSessions.get(planId);
    if (!plan || plan.deletedAt || plan.status !== 'skipped') return;
    const clean = cleanSkipNote(note);
    if ((plan.skipNote ?? '') === (clean ?? '')) return;
    const next = await stamp({ ...plan });
    if (clean) next.skipNote = clean;
    else delete next.skipNote;
    await db.plannedSessions.put(next);
  }

  /** Ohitetun palautus avoimeksi. */
  async function reopenPlanned(planId: UUID): Promise<void> {
    const plan = await db.plannedSessions.get(planId);
    if (!plan || plan.deletedAt || plan.status !== 'skipped') return;
    const next = await stamp({ ...plan, status: 'open' as const });
    // Poissaolojakson ohittama kerta palautettiin käsin (24.12.2026): sama jakso ei ohita sitä uudelleen.
    if (plan.autoSkipped) next.reopenedAt = next.updatedAt;
    delete next.skipReason;
    delete next.skipNote;
    delete next.autoSkipped;
    await db.plannedSessions.put(next);
  }

  // ---------- jalkapallon lisätiedot (1:1 Session) ----------

  async function getFootballDetails(sessionId: UUID): Promise<FootballDetails | undefined> {
    const d = await db.footballDetails.get(sessionId);
    return d && !d.deletedAt ? d : undefined;
  }

  async function footballDetailsFor(sessionIds: UUID[]): Promise<Map<UUID, FootballDetails>> {
    const rows = await db.footballDetails.bulkGet(sessionIds);
    return new Map(rows.filter((d): d is FootballDetails => !!d && !d.deletedAt).map((d) => [d.sessionId, d]));
  }

  /**
   * Lisätietojen tallennus. Turnauksessa pelirivien määrä = gamesCount, ja jos riveille on
   * kirjattu pelatut minuutit, niiden summa on kerran laskentapohja (Session.playedMin), jolloin
   * minuutit lasketaan uudelleen. Pelissä pelatut minuutit tallentuvat kertaan.
   */
  async function saveFootballDetails(sessionId: UUID, input: FootballDetailsInput): Promise<FootballDetails> {
    return db.transaction('rw', [db.footballDetails, db.sessions, db.activityTypes, db.teams, db.meta], async () => {
      const session = await db.sessions.get(sessionId);
      if (!session || session.deletedAt) throw new Error('Kertaa ei löydy');
      const type = await getActivityType(session.activityTypeId);
      if (type.sport !== 'football') throw new Error('Kerta ei ole jalkapalloa');

      const clean = (s?: string) => s?.trim().replace(/\s+/g, ' ') || undefined;
      const num = (n?: number) => (n === undefined || n === null || Number.isNaN(n) ? undefined : n);
      const prev = await db.footballDetails.get(sessionId);
      const d: FootballDetails = await stamp({ sessionId, attendance: input.attendance, focusTags: [...new Set(input.focusTags)] });
      if (prev && !prev.deletedAt && prev.gameLengthMin !== undefined) d.gameLengthMin = prev.gameLengthMin;
      if (prev && !prev.deletedAt && prev.warmupMin !== undefined) d.warmupMin = prev.warmupMin;
      // Tuloskuvan kommentti muokataan jakopaneelista (setResultNote); lomake ei koske siihen.
      if (prev && !prev.deletedAt && prev.shareNote) d.shareNote = prev.shareNote;
      if (prev && !prev.deletedAt && prev.shareTitle) d.shareTitle = prev.shareTitle;
      // Harjoituspeli tilastoihin (28.11.2026): undefined = ennallaan (esim. pikakirjaus ilman valintaa).
      if (type.footballKind === 'friendly' && (input.inStats ?? (prev && !prev.deletedAt && prev.inStats))) d.inStats = true;
      const set = <K extends keyof FootballDetails>(k: K, v: FootballDetails[K] | undefined) => {
        if (v !== undefined) d[k] = v;
      };
      set('team', clean(input.team));
      // Peliaika-arvio: kerran oma (kuittauksesta), muuten valitun joukkueen asetus.
      let playShare = session.playShare;
      if (input.teamId) {
        const team = await db.teams.get(input.teamId);
        if (team && !team.deletedAt) {
          d.teamId = team.id;
          d.team = team.name;
          if (playShare === undefined && type.usesPlayedMinutes) playShare = team.playShare;
        }
      }
      let warmupMin = session.warmupMin;
      if (type.footballKind !== 'training') {
        const link = normalizeLink(input.link);
        if (link) d.link = link;
        set('series', cleanSeries(input.series));
        if ((type.footballKind === 'game' || type.footballKind === 'friendly') && isHomeAway(input.homeAway)) d.homeAway = input.homeAway;
        set('level', input.level);
        if (isGameFormat(input.format)) d.format = input.format;
        const positions = POSITIONS.filter((p) => input.positions?.includes(p));
        if (positions.length) d.positions = positions;
      }
      set('parentRating', input.parentRating);
      set('enjoyment', input.enjoyment);
      set('ratingNote', input.ratingNote?.trim().slice(0, 1000) || undefined); // rivinvaihdot säilyvät (päiväkirja)
      let playedMin = input.playedMin;
      if (type.footballKind === 'game') {
        set('opponent', clean(input.opponent));
        set('goalsFor', num(input.goalsFor));
        set('goalsAgainst', num(input.goalsAgainst));
        set('playerGoals', num(input.playerGoals));
        if (input.played) d.played = input.played;
      }
      // Harjoituspeli (17.11.2026): vastustajat, valinnaiset tulokset ja peliaika (28.11.2026); kesto ei muutu, ja
      // tilastoihin vain valinnalla inStats.
      if (type.footballKind === 'friendly') {
        const games = (input.games ?? []).map((g) => {
          const r: GameResult = {};
          if (clean(g.opponent)) r.opponent = clean(g.opponent);
          if (num(g.goalsFor) !== undefined) r.goalsFor = g.goalsFor;
          if (num(g.goalsAgainst) !== undefined) r.goalsAgainst = g.goalsAgainst;
          if (num(g.playerGoals) !== undefined) r.playerGoals = g.playerGoals;
          if (g.played) r.played = g.played;
          // Tarkat pelatut minuutit (28.11.2026, käyttäjän toive: valmiit vaihtoehdot eivät aina osu).
          const pm = num(g.playedMin);
          if (pm !== undefined && Number.isFinite(pm) && pm >= 0) r.playedMin = Math.min(240, Math.round(pm));
          if (g.note?.trim()) r.note = g.note.trim().slice(0, 500);
          return r;
        });
        // Pelien paikat säilyvät (pikakirjaus, 24.11.2026): tyhjä peli välissä jää, lopun tyhjät pois.
        while (games.length && Object.keys(games[games.length - 1]).length === 0) games.pop();
        const count = Math.max(games.length, num(input.gamesCount) ?? 0);
        if (games.length) {
          d.games = games;
          const withGoals = games.filter((g) => g.playerGoals !== undefined);
          if (withGoals.length) d.playerGoals = withGoals.reduce((a, g) => a + g.playerGoals!, 0);
        } else set('playerGoals', num(input.playerGoals));
        if (count > 0) d.gamesCount = Math.min(20, count);
      }
      if (type.footballKind === 'tournament') {
        set('eventName', clean(input.eventName));
        const games = (input.games ?? []).map((g) => {
          const r: GameResult = {};
          if (clean(g.opponent)) r.opponent = clean(g.opponent);
          if (num(g.goalsFor) !== undefined) r.goalsFor = g.goalsFor;
          if (num(g.goalsAgainst) !== undefined) r.goalsAgainst = g.goalsAgainst;
          if (num(g.playedMin) !== undefined) r.playedMin = g.playedMin;
          if (g.played) r.played = g.played;
          if (num(g.playerGoals) !== undefined) r.playerGoals = g.playerGoals;
          if (g.time) r.time = g.time;
          if (clean(g.location)) r.location = clean(g.location);
          if (g.note?.trim()) r.note = g.note.trim().slice(0, 500);
          if (isHomeAway(g.homeAway)) r.homeAway = g.homeAway;
          if (typeof g.internal === 'boolean') r.internal = g.internal;
          return r;
        });
        if (games.length) {
          d.games = games;
          d.gamesCount = games.length; // SPEC 8: kun pelirivejä on, gamesCount = rivien määrä
          // Pelattu aika: tarkat minuutit, muuten Ei = 0, Koko pelin = pelin pituus, Osan / merkitsemätön = peliaika-arvio.
          const len = d.gameLengthMin ?? defaultGameLength(d.format);
          const share = playShare ?? DEFAULT_PLAY_SHARE;
          const perGame = games.map((g) =>
            g.playedMin !== undefined ? g.playedMin : g.played === 'full' ? len : g.played === 'none' ? 0 : g.played === 'part' ? roundMinutes(len * share) : undefined,
          );
          if (perGame.some((m) => m !== undefined)) playedMin = perGame.reduce<number>((a, m) => a + (m ?? roundMinutes(len * share)), 0);
          // Seuran sisäisten pelien (25.11.2026) maalit näkyvät pelirivillä, mutta eivät kuulu kauden maaleihin.
          const withGoals = games.filter((g) => g.playerGoals !== undefined && !g.internal);
          if (withGoals.length) d.playerGoals = withGoals.reduce((a, g) => a + g.playerGoals!, 0);
        } else {
          set('gamesCount', num(input.gamesCount));
          set('playerGoals', num(input.playerGoals));
        }
        // Lämmittely ennen jokaista peliä, jos kerralla ei vielä ole omaa (esim. pikalisäys tai vanha kerta).
        if (warmupMin === undefined && d.gamesCount) warmupMin = d.gamesCount * DEFAULT_GAME_WARMUP_MIN;
      }
      await db.footballDetails.put(d); // put tyhjentää mahdollisen poistomerkinnän

      // Taso säätää ponnistelun profiililla lasketuille kerroille (ei käsin syötetyille eikä esiasetuksille).
      const levelEffort =
        d.level && session.intensitySource === 'profile' && !session.intensityPreset ? LEVEL_EFFORT[d.level] : session.effort;
      const timingChanged = type.usesPlayedMinutes && (warmupMin !== session.warmupMin || playShare !== session.playShare);
      if ((type.usesPlayedMinutes && playedMin !== session.playedMin) || levelEffort !== session.effort || timingChanged) {
        await updateSession(sessionId, {
          activityTypeId: session.activityTypeId,
          date: session.date,
          startTime: session.startTime,
          durationMin: session.durationMin,
          playedMin: type.usesPlayedMinutes ? playedMin : session.playedMin,
          warmupMin,
          playShare,
          effort: levelEffort,
          manual: session.intensitySource === 'manual' ? session.minutes : undefined,
          muscle: session.muscle,
          bone: session.bone,
          note: session.note,
        });
      }
      return d;
    });
  }

  /** Tuloskuvan kommentti (18.11.2026): tallentuu kerran lisätietoihin ja synkronoituu; tyhjä poistaa. */
  async function setResultNote(sessionId: UUID, text: string): Promise<void> {
    noteLocalChange();
    await db.transaction('rw', [db.footballDetails, db.sessions, db.meta], async () => {
      const session = await db.sessions.get(sessionId);
      if (!session || session.deletedAt) throw new Error('Kertaa ei löydy');
      const cur = await db.footballDetails.get(sessionId);
      if (!cur || cur.deletedAt) throw new Error('Pelin tietoja ei löydy');
      const note = text.replace(/\s+/g, ' ').trim().slice(0, 140);
      if ((cur.shareNote ?? '') === note) return;
      const next = await stamp({ ...cur });
      delete next.shareNote;
      if (note) next.shareNote = note;
      await db.footballDetails.put(next);
    });
  }

  /**
   * Pelipäivän pikakirjauksen Valmis (28.11.2026, käyttäjän palaute: PC:llä kuitattu näkyi puhelimella). Merkitään
   * kalenterin tapahtumaan (avain = suunnitelman id) tai kirjattuun kertaan (avain = kerran id), jolloin se
   * synkronoituu. `date` null poistaa merkinnän.
   */
  async function setQuickRecordDone(key: UUID, date: ISODate | null): Promise<void> {
    noteLocalChange();
    await db.transaction('rw', [db.plannedSessions, db.sessions, db.meta], async () => {
      const apply = <R extends { quickDoneDate?: ISODate }>(row: R): R | undefined => {
        if ((row.quickDoneDate ?? null) === date) return undefined;
        const next = { ...row };
        delete next.quickDoneDate;
        if (date) next.quickDoneDate = date;
        return next;
      };
      const plan = await db.plannedSessions.get(key);
      if (plan && !plan.deletedAt) {
        const next = apply(plan);
        if (next) await db.plannedSessions.put(await stamp(next));
        return;
      }
      const session = await db.sessions.get(key);
      if (session && !session.deletedAt) {
        const next = apply(session);
        if (next) await db.sessions.put(await stamp(next));
      }
    });
  }

  /** Tämän päivän valmiiksi merkityt pikakirjaukset: suunnitelmien ja kertojen id:t. */
  async function quickDoneKeys(profileId: UUID, date: ISODate): Promise<string[]> {
    const [plans, sessions] = await Promise.all([
      db.plannedSessions.where('[profileId+date]').equals([profileId, date]).toArray(),
      db.sessions.where('[profileId+date]').equals([profileId, date]).toArray(),
    ]);
    return [...plans, ...sessions].filter((r) => !r.deletedAt && r.quickDoneDate === date).map((r) => r.id);
  }

  /** Harjoituspelin tuloskuvan otsikko (28.11.2026): kuten kommentti, enintään 40 merkkiä; tyhjä palauttaa "Pelitälli". */
  async function setResultTitle(sessionId: UUID, text: string): Promise<void> {
    noteLocalChange();
    await db.transaction('rw', [db.footballDetails, db.sessions, db.meta], async () => {
      const session = await db.sessions.get(sessionId);
      if (!session || session.deletedAt) throw new Error('Kertaa ei löydy');
      const cur = await db.footballDetails.get(sessionId);
      if (!cur || cur.deletedAt) throw new Error('Pelin tietoja ei löydy');
      const title = text.replace(/\s+/g, ' ').trim().slice(0, 40);
      if ((cur.shareTitle ?? '') === title) return;
      const next = await stamp({ ...cur });
      delete next.shareTitle;
      if (title) next.shareTitle = title;
      await db.footballDetails.put(next);
    });
  }

  /**
   * Päiväkirjakommentti jalkapallokerralle (FootballDetails.ratingNote). Luo lisätiedot, jos
   * niitä ei vielä ole (osallistuminen oletuksena kokonaan); tyhjä teksti poistaa kommentin.
   */
  async function setFootballNote(sessionId: UUID, note: string): Promise<void> {
    await db.transaction('rw', [db.footballDetails, db.sessions, db.activityTypes, db.meta], async () => {
      const session = await db.sessions.get(sessionId);
      if (!session || session.deletedAt) throw new Error('Kertaa ei löydy');
      if ((await getActivityType(session.activityTypeId)).sport !== 'football') throw new Error('Kerta ei ole jalkapalloa');
      const current = await db.footballDetails.get(sessionId);
      const base: FootballDetails =
        current && !current.deletedAt ? { ...current } : { sessionId, attendance: 'full', focusTags: [], updatedAt: '', updatedBy: '' };
      const next = await stamp(base);
      delete next.deletedAt;
      delete next.ratingNote;
      const text = note.trim();
      if (text) next.ratingNote = text.slice(0, 1000);
      await db.footballDetails.put(next);
    });
  }

  /** Aiemmin kirjatut joukkueet, vastustajat ja turnaukset (uusin ensin; samat nimet yhdistettyinä). */
  async function footballNameSuggestions(profileId: UUID): Promise<{ teams: string[]; opponents: string[]; events: string[]; series: string[] }> {
    const sessions = live(
      await db.sessions.where('[profileId+date]').between([profileId, Dexie.minKey], [profileId, Dexie.maxKey]).toArray(),
    ).sort((a, b) => b.date.localeCompare(a.date));
    const details = await footballDetailsFor(sessions.map((s) => s.id));
    const acc = { teams: new Map<string, string>(), opponents: new Map<string, string>(), events: new Map<string, string>(), series: new Map<string, string>() };
    const add = (m: Map<string, string>, v?: string) => {
      const k = v?.trim().replace(/\s+/g, ' ').toLocaleLowerCase('fi');
      if (k && !m.has(k)) m.set(k, v!.trim().replace(/\s+/g, ' '));
    };
    for (const s of sessions) {
      const d = details.get(s.id);
      if (!d) continue;
      add(acc.teams, d.team);
      add(acc.opponents, d.opponent);
      add(acc.events, d.eventName);
      add(acc.series, d.series);
      for (const g of d.games ?? []) add(acc.opponents, g.opponent);
    }
    return { teams: [...acc.teams.values()], opponents: [...acc.opponents.values()], events: [...acc.events.values()], series: [...acc.series.values()] };
  }

  // ---------- joukkueet (skeema v2) ----------

  // ---------- seurat ja joukkuekirjasto (skeema v3) ----------

  async function listClubs(): Promise<Club[]> {
    return live(await db.clubs.toArray()).sort((a, b) => a.name.localeCompare(b.name, 'fi'));
  }

  /**
   * Seuran tiedot: logo, maa (lippu) ja kotipaikkakunta. Vain annetut kentät muuttuvat; tyhjä tai
   * undefined poistaa kentän. Tietue luodaan tarvittaessa; tunniste johdetaan nimestä.
   */
  async function saveClub(name: string, patch: ClubPatch): Promise<Club> {
    const clean = name.replace(/\s+/g, ' ').trim();
    if (!clean) throw new Error('Anna seuran nimi');
    const id = clubIdOf(clean);
    const current = await db.clubs.get(id);
    const next: Club = await stamp({ ...(current && !current.deletedAt ? current : { id, createdAt: nowTimestamp() }), name: clean } as Club);
    delete next.deletedAt;
    for (const k of ['logo', 'country', 'city', 'shareColor'] as const) {
      if (!(k in patch)) continue;
      const v = patch[k]?.replace(/\s+/g, ' ').trim();
      if (v) next[k] = k === 'city' ? v.slice(0, 60) : v;
      else delete next[k];
    }
    await db.clubs.put(next);
    return next;
  }

  /** Seuran logo (undefined poistaa). */
  const saveClubLogo = (name: string, logo: string | undefined) => saveClub(name, { logo });

  const squadOf = (q: SavedSquad): SavedSquad => {
    const c = (v?: string) => v?.replace(/\s+/g, ' ').trim() || undefined;
    const group = c(q.group)?.slice(0, 30);
    const age = c(q.age)?.slice(0, 12);
    return { ...(group ? { group } : {}), ...(age ? { age } : {}) };
  };
  const savedKey = (q: SavedSquad) => `${(q.group ?? '').toLocaleLowerCase('fi')}|${(q.age ?? '').toLocaleLowerCase('fi')}`;
  /** Ryhmälistojen yhdistys: järjestys säilyy, kaksoiskappaleet pois. */
  const mergeSquads = (...lists: (SavedSquad[] | undefined)[]): SavedSquad[] => {
    const out = new Map<string, SavedSquad>();
    for (const q of lists.flat()) if (q && (q.group || q.age) && !out.has(savedKey(q))) out.set(savedKey(q), q);
    return [...out.values()];
  };

  /**
   * Vastustajan lisäys käsin (17.11.2026): seura merkitään vastustajaksi, jolloin se näkyy
   * Vastustajat-listassa ennen ensimmäistä peliäkin. Annettu ryhmä/ikäluokka tallennetaan seuralle.
   */
  async function addOpponent(text: string): Promise<Club> {
    const p = parseTeamName(text);
    if (!p.club.trim()) throw new Error('Anna seuran nimi');
    const before = await db.clubs.get(clubIdOf(p.club));
    // Palloliiton seuraluettelosta maa (Suomi) ja kotikunta, jos niitä ei ole vielä annettu (17.11.2026).
    const live0 = before && !before.deletedAt ? before : undefined;
    const club = await saveClub(p.club, directoryOrigin({ name: p.club, country: live0?.country, city: live0?.city }) ?? {});
    const squad = squadOf({ group: p.group, age: p.age });
    const next: Club = await stamp({ ...club, opponent: true, squads: mergeSquads(club.squads, [squad]) });
    if (!next.squads?.length) delete next.squads;
    await db.clubs.put(next);
    return next;
  }

  /**
   * Kalenterin pelin vastustajat talteen heti tallennettaessa (17.11.2026): seura Vastustajat-listaan ja
   * uusi ryhmä/ikäluokka seuran valinnaksi, jo ennen kuin peli on pelattu. Kirjoittaa vain, jos jotain
   * puuttuu; virhe ei estä pelin tallennusta.
   */
  async function rememberOpponents(names: (string | undefined)[]): Promise<void> {
    for (const name of names) {
      try {
        const p = parseTeamName(name ?? '');
        if (!p.club.trim()) continue;
        const cur = await db.clubs.get(clubIdOf(p.club));
        const squad = squadOf({ group: p.group, age: p.age });
        const hasSquad = !(squad.group || squad.age) || !!cur?.squads?.some((q) => savedKey(q) === savedKey(squad));
        if (cur && !cur.deletedAt && cur.opponent && hasSquad) continue;
        await addOpponent(name!);
      } catch {
        /* nimi ei kelpaa seuraksi: ohitetaan */
      }
    }
  }
  const fixtureOpponents = (input: FixtureInput) => [input.opponent, ...(input.games ?? []).map((g) => g.opponent)];

  /** Käsin lisätyn vastustajan merkinnän poisto (seuran logo ja muut tiedot säilyvät). */
  async function removeOpponentMark(name: string): Promise<void> {
    const c = await db.clubs.get(clubIdOf(name));
    if (!c || c.deletedAt || !c.opponent) return;
    const next = await stamp({ ...c });
    delete next.opponent;
    await db.clubs.put(next);
  }

  /** Ryhmän tallennus seuralle (valittavissa nimeä kirjoitettaessa). */
  async function saveClubSquad(name: string, squad: SavedSquad): Promise<Club> {
    const q = squadOf(squad);
    if (!q.group && !q.age) throw new Error('Anna ryhmä tai ikäluokka');
    const club = await saveClub(name, {});
    const next = await stamp({ ...club, squads: mergeSquads(club.squads, [q]) });
    await db.clubs.put(next);
    return next;
  }

  /** Tallennetun ryhmän poisto (peleissä oleva nimi ei muutu). */
  async function removeClubSquad(name: string, squad: SavedSquad): Promise<void> {
    const c = await db.clubs.get(clubIdOf(name));
    if (!c || c.deletedAt || !c.squads?.length) return;
    const k = savedKey(squadOf(squad));
    const next: Club = await stamp({ ...c, squads: c.squads.filter((q) => savedKey(q) !== k) });
    if (!next.squads?.length) delete next.squads;
    await db.clubs.put(next);
  }

  /**
   * Muuttaa joukkueiden nimiä kaikkialla (vastustajat peleissä ja pelikalenterissa, omat joukkueet).
   * `map` palauttaa uudet osat tai null, jos nimi ei kuulu muutokseen. Palauttaa muutettujen nimien määrän.
   */
  async function rewriteTeamNames(map: (p: TeamParts) => TeamParts | null): Promise<number> {
    let n = 0;
    const next = (text: string | undefined): string | undefined => {
      if (!text?.trim()) return text;
      const to = map(parseTeamName(text));
      if (!to) return text;
      const out = formatTeamName(to);
      if (!out || out === text) return text;
      n++;
      return out;
    };
    const games = <G extends { opponent?: string }>(list: G[] | undefined) => list?.map((g) => ({ ...g, opponent: next(g.opponent) }));
    await db.transaction('rw', [db.footballDetails, db.fixtures, db.teams, db.meta], async () => {
      for (const d of live(await db.footballDetails.toArray())) {
        const before = n;
        const row = { ...d, opponent: next(d.opponent), games: games(d.games) };
        if (!d.games) delete row.games;
        if (d.opponent === undefined) delete row.opponent;
        if (n > before) await db.footballDetails.put(await stamp(row));
      }
      for (const f of live(await db.fixtures.toArray())) {
        const before = n;
        const row = { ...f, opponent: next(f.opponent), games: games(f.games) };
        if (!f.games) delete row.games;
        if (f.opponent === undefined) delete row.opponent;
        if (n > before) await db.fixtures.put(await stamp(row));
      }
      for (const t of live(await db.teams.toArray())) {
        const before = n;
        const name = next(t.name)!;
        if (n > before) await db.teams.put(await stamp({ ...t, name }));
      }
    });
    return n;
  }

  /** Seuran uudelleennimeäminen (myös yhdistäminen toiseen seuraan); logo, maa ja paikkakunta siirtyvät, ellei kohteella ole omia. */
  async function renameClub(from: string, to: string): Promise<number> {
    const target = to.replace(/\s+/g, ' ').trim();
    if (!target) throw new Error('Anna seuran nimi');
    const key = clubKey(from);
    const n = await rewriteTeamNames((p) => (clubKey(p.club) === key ? { ...p, club: target } : null));
    const old = await db.clubs.get(clubIdOf(from));
    if (old && !old.deletedAt) {
      const existing = await db.clubs.get(clubIdOf(target));
      const keep = existing && !existing.deletedAt ? existing : undefined;
      if (clubIdOf(target) !== old.id) await softDelete(db.clubs, old.id);
      const saved = await saveClub(target, { logo: keep?.logo ?? old.logo, country: keep?.country ?? old.country, city: keep?.city ?? old.city, shareColor: keep?.shareColor ?? old.shareColor });
      // Käsin lisätyn vastustajan merkintä ja tallennetut ryhmät siirtyvät uudelle nimelle.
      const squads = mergeSquads(keep?.squads, old.squads);
      if (old.opponent || squads.length) await db.clubs.put(await stamp({ ...saved, ...(old.opponent || keep?.opponent ? { opponent: true } : {}), ...(squads.length ? { squads } : {}) }));
    }
    return n;
  }

  /** Ryhmän ja ikäluokan muutos (esim. väärin jaettu vanha nimi korjataan): kaikki saman ryhmän nimet. */
  async function editSquad(from: TeamParts, to: TeamParts): Promise<number> {
    if (!to.club.trim()) throw new Error('Anna seuran nimi');
    const key = squadKey(from);
    const n = await rewriteTeamNames((p) => (squadKey(p) === key ? to : null));
    // Tallennettu ryhmä seuraa korjausta (myös toiselle seuralle).
    const c = await db.clubs.get(clubIdOf(from.club));
    const k = savedKey(squadOf(from));
    if (c && !c.deletedAt && c.squads?.some((q) => savedKey(q) === k)) {
      await removeClubSquad(from.club, from);
      if (to.group?.trim() || to.age?.trim()) await saveClubSquad(to.club, to);
    }
    return n;
  }

  /** Pelin kommentti joukkuekirjastosta: turnauksen pelirivi (`index` 1…) tai yksittäisen pelin kommentti. */
  async function setGameComment(sessionId: UUID, index: number | undefined, note: string): Promise<void> {
    const d = await db.footballDetails.get(sessionId);
    if (!d || d.deletedAt) throw new Error('Pelin tietoja ei löydy');
    const text = note.trim();
    const row: FootballDetails = { ...d };
    if (index) {
      const games = [...(d.games ?? [])];
      if (!games[index - 1]) throw new Error('Peliä ei löydy');
      const g = { ...games[index - 1] };
      if (text) g.note = text;
      else delete g.note;
      games[index - 1] = g;
      row.games = games;
    } else if (text) row.ratingNote = text;
    else delete row.ratingNote;
    await db.footballDetails.put(await stamp(row));
  }

  /** Omat joukkueet; `groups` mukaan myös treeniryhmät (treenien valinnat), muuten vain joukkueet (pelit). */
  async function listTeams(profileId: UUID, opts: { includeArchived?: boolean; groups?: boolean } = {}): Promise<Team[]> {
    const rows = live(await db.teams.where('profileId').equals(profileId).toArray()).filter((t) => opts.groups || t.kind !== 'group');
    return (opts.includeArchived ? rows : rows.filter((t) => !t.archived)).sort((a, b) => a.name.localeCompare(b.name, 'fi'));
  }

  /** `photo`: undefined poistaa kuvan, kenttä puuttuu = kuva ennallaan. */
  async function saveTeam(profileId: UUID, input: { name: string; photo?: string; format?: GameFormat; series?: string; playShare?: number; kind?: 'team' | 'group'; coached?: boolean }, id?: UUID): Promise<Team> {
    const group = input.kind === 'group';
    const share = !group && input.playShare !== undefined && input.playShare > 0 && input.playShare <= 1 ? input.playShare : undefined;
    const name = input.name.trim().replace(/\s+/g, ' ');
    if (!name) throw new Error(group ? 'Anna ryhmän nimi' : 'Anna joukkueen nimi');
    if (id) {
      const current = await db.teams.get(id);
      if (!current || current.deletedAt) throw new Error('Joukkuetta ei löydy');
      const next = await stamp({ ...current, name });
      delete next.level; // sarjataso on peli- ja turnauskohtainen (SPEC 16)
      if ('photo' in input) {
        if (input.photo) next.photo = input.photo;
        else delete next.photo;
      }
      if ('format' in input) {
        if (isGameFormat(input.format)) next.format = input.format;
        else delete next.format;
      }
      if ('playShare' in input) {
        if (share !== undefined) next.playShare = share;
        else delete next.playShare;
      }
      if ('series' in input) {
        const series = cleanSeries(input.series);
        if (series) next.series = series;
        else delete next.series;
      }
      if ('kind' in input) {
        if (group) next.kind = 'group';
        else delete next.kind;
      }
      if ('coached' in input) {
        if (input.coached) next.coached = true;
        else delete next.coached;
      }
      if (next.coached) delete next.playShare; // valmentajan joukkueella ei omaa peliaikaa
      if (next.kind === 'group') {
        // Treeniryhmällä ei ole pelien tietoja.
        delete next.format;
        delete next.playShare;
        delete next.series;
      }
      await db.teams.put(next);
      return next;
    }
    const ts = nowTimestamp();
    const team: Team = { id: newId(), profileId, name, archived: false, createdAt: ts, updatedAt: ts, updatedBy: await deviceId() };
    if (input.photo) team.photo = input.photo;
    if (group) team.kind = 'group';
    else if (isGameFormat(input.format)) team.format = input.format;
    if (!group && cleanSeries(input.series)) team.series = cleanSeries(input.series);
    if (input.coached) team.coached = true;
    else if (share !== undefined) team.playShare = share;
    const prevSole = await soleTeamId(profileId);
    await db.teams.add(team);
    await keepSoleTeam(profileId, prevSole);
    return team;
  }

  /**
   * Yhden joukkueen aikana viikkorytmin treenit ja yksittäiset suunnitelmat tallentuvat ilman joukkuetta (ainoa valitaan
   * kuitattaessa). Kun toinen joukkue tai ryhmä tulee käyttöön (19.11.2026), ne merkitään aiemmalle ainoalle joukkueelle,
   * jotteivät tulevat treenit jää ilman joukkuetta.
   */
  async function keepSoleTeam(profileId: UUID, prevSole: UUID | undefined): Promise<void> {
    if (!prevSole || (await soleTeamId(profileId))) return;
    const types = new Map((await db.activityTypes.toArray()).map((t) => [t.id, t]));
    const club = (id: UUID) => isClubTraining(types.get(id));
    const items = live(await db.templateItems.where('profileId').equals(profileId).toArray()).filter((i) => i.active && !i.teamId && club(i.activityTypeId));
    const plans = live(await db.plannedSessions.where('profileId').equals(profileId).toArray()).filter(
      (p) => p.status === 'open' && !p.templateItemId && !p.teamId && club(p.activityTypeId),
    );
    if (!items.length && !plans.length) return;
    noteLocalChange();
    for (const i of items) await db.templateItems.put({ ...(await stamp(i)), teamId: prevSole });
    for (const p of plans) await db.plannedSessions.put({ ...(await stamp(p)), teamId: prevSole });
  }

  async function setTeamArchived(id: UUID, archived: boolean): Promise<void> {
    const current = await db.teams.get(id);
    if (!current) return;
    const prevSole = archived ? undefined : await soleTeamId(current.profileId);
    await db.teams.put(await stamp({ ...current, archived }));
    await keepSoleTeam(current.profileId, prevSole);
  }

  // ---------- joukkueen pelaajat valmentajalle (skeema v5, 1.12.2026) ----------

  async function listPlayers(teamId: UUID): Promise<Player[]> {
    return live(await db.players.where('teamId').equals(teamId).toArray());
  }

  /** Pelaajamäärät joukkueittain (Joukkueet-lista) ilman omaa lasta, joka on listalla aina. */
  async function playerCounts(profileId: UUID): Promise<Map<UUID, number>> {
    const out = new Map<UUID, number>();
    for (const p of live(await db.players.where('profileId').equals(profileId).toArray())) if (!p.self) out.set(p.teamId, (out.get(p.teamId) ?? 0) + 1);
    return out;
  }

  async function savePlayer(teamId: UUID, input: PlayerInput, id?: UUID): Promise<Player> {
    const team = await db.teams.get(teamId);
    if (!team || team.deletedAt) throw new Error('Joukkuetta ei löydy');
    const fields = cleanPlayerInput(input);
    if (typeof fields === 'string') throw new Error(fields);
    if (id) {
      const current = await db.players.get(id);
      if (!current || current.deletedAt) throw new Error('Pelaajaa ei löydy');
      const next: Player = await stamp({ ...current, ...fields });
      for (const k of ['self', 'number', 'foot', 'inverted', 'note'] as const) if (!(k in fields)) delete next[k];
      await db.players.put(next);
      return next;
    }
    const existing = await listPlayers(teamId);
    if (existing.length >= MAX_PLAYERS) throw new Error(`Joukkueessa voi olla enintään ${MAX_PLAYERS} pelaajaa`);
    if (fields.self && existing.some((p) => p.self)) throw new Error('Oma lapsi on jo listalla');
    const ts = nowTimestamp();
    const player: Player = { id: newId(), teamId, profileId: team.profileId, ...fields, createdAt: ts, updatedAt: ts, updatedBy: await deviceId() };
    await db.players.add(player);
    return player;
  }

  async function deletePlayer(id: UUID): Promise<void> {
    if (await db.players.get(id)) await softDelete(db.players, id);
  }

  /** Poiston kumoaminen. */
  async function restorePlayer(id: UUID): Promise<void> {
    const current = await db.players.get(id);
    if (!current || !current.deletedAt) return;
    const next = await stamp({ ...current });
    delete next.deletedAt;
    await db.players.put(next);
  }

  /**
   * Oma lapsi joukkueen pelaajaksi (peluutus tarvitsee tunnisteen); olemassa oleva palautetaan. Valmennettavalla
   * joukkueella (8.12.2026) ei ole omaa riviä: valmentaja ei pelaa.
   */
  async function ensureSelfPlayer(teamId: UUID): Promise<Player | undefined> {
    const team = await db.teams.get(teamId);
    if (team?.coached) return undefined;
    const own = (await listPlayers(teamId)).find((p) => p.self);
    return own ?? savePlayer(teamId, { self: true });
  }

  // ---------- peluutussuunnitelma (skeema v6, 1.12.2026) ----------

  /** Tapahtumat (PlannedSession.id), joille on tehty peluutussuunnitelma. */
  async function lineupPlanIds(profileId: UUID): Promise<Set<UUID>> {
    const rows = await db.lineups.where('profileId').equals(profileId).toArray();
    return new Set(rows.filter((r) => !r.deletedAt).map((r) => r.plannedSessionId));
  }

  /**
   * Kauden tasapuolisuus (1.1.153): joukkueen muut peluutukset samalta kaudelta ennen tätä tapahtumaa ja ennen
   * tätä päivää (väliin jääneet pois).
   */
  async function listSeasonLineups(plannedSessionId: UUID, teamId: UUID, today: ISODate): Promise<{ date: ISODate; lineup: Lineup }[]> {
    const plan = await db.plannedSessions.get(plannedSessionId);
    if (!plan || plan.deletedAt) return [];
    const from = seasonPeriod(plan.date).start;
    const before = plan.date < today ? plan.date : today;
    const rows = (await db.lineups.where('profileId').equals(plan.profileId).toArray()).filter((r) => !r.deletedAt && r.teamId === teamId && r.plannedSessionId !== plannedSessionId);
    const plans = await db.plannedSessions.bulkGet(rows.map((r) => r.plannedSessionId));
    const out: { date: ISODate; lineup: Lineup }[] = [];
    rows.forEach((r, i) => {
      const p = plans[i];
      // Vain pelatuiksi tiedetyt (auditoinnin M4): kuitattu tapahtuma tai pelikellolla pelattu; avoimet menneet
      // (esim. peruttu, mutta ei merkitty) ja väliin jääneet jäävät pois.
      const played = p?.status === 'done' || !!r.progress;
      if (p && !p.deletedAt && p.status !== 'skipped' && played && p.date >= from && p.date < before) out.push({ date: p.date, lineup: r });
    });
    return out.sort((a, b) => a.date.localeCompare(b.date));
  }

  /** Pohjat (1.1.153): joukkueen muut peluutukset uusimmasta alkaen, otsikkona turnaus tai vastustaja. */
  async function listTeamLineups(plannedSessionId: UUID, teamId: UUID): Promise<{ date: ISODate; eventName?: string; opponent?: string; lineup: Lineup }[]> {
    const plan = await db.plannedSessions.get(plannedSessionId);
    if (!plan) return [];
    const rows = (await db.lineups.where('profileId').equals(plan.profileId).toArray()).filter((r) => !r.deletedAt && r.teamId === teamId && r.plannedSessionId !== plannedSessionId);
    const plans = await db.plannedSessions.bulkGet(rows.map((r) => r.plannedSessionId));
    const fixtures = await db.fixtures.bulkGet(rows.map((r) => r.plannedSessionId));
    const out: { date: ISODate; eventName?: string; opponent?: string; lineup: Lineup }[] = [];
    rows.forEach((r, i) => {
      const p = plans[i];
      if (!p || p.deletedAt) return;
      const f = fixtures[i];
      out.push({ date: p.date, eventName: f?.eventName, opponent: f?.opponent, lineup: r });
    });
    return out.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
  }

  /**
   * Pelimuistiinpanot (1.1.153): pelaajan (tai oman lapsen pelaajarivien, kun playerId puuttuu) muistiinpanot
   * peluutuksista uusimmasta alkaen.
   */
  async function listGameNotes(profileId: UUID, playerId?: UUID): Promise<{ playerId: UUID; date: ISODate; eventName?: string; opponent?: string; note: string }[]> {
    const ids = playerId ? new Set([playerId]) : new Set((await db.players.where('profileId').equals(profileId).toArray()).filter((p) => p.self && !p.deletedAt).map((p) => p.id));
    if (!ids.size) return [];
    const rows = (await db.lineups.where('profileId').equals(profileId).toArray()).filter((r) => !r.deletedAt && r.notes && Object.keys(r.notes).some((k) => ids.has(k)));
    const plans = await db.plannedSessions.bulkGet(rows.map((r) => r.plannedSessionId));
    const fixtures = await db.fixtures.bulkGet(rows.map((r) => r.plannedSessionId));
    const out: { playerId: UUID; date: ISODate; eventName?: string; opponent?: string; note: string }[] = [];
    rows.forEach((r, i) => {
      const p = plans[i];
      if (!p || p.deletedAt) return;
      for (const [id, note] of Object.entries(r.notes ?? {})) if (ids.has(id) && note) out.push({ playerId: id, date: p.date, eventName: fixtures[i]?.eventName, opponent: fixtures[i]?.opponent, note });
    });
    return out.sort((a, b) => b.date.localeCompare(a.date));
  }

  /**
   * Pelaajat-näkymä (2.12.2026, vaihe 2): joukkueen kaikki peluutukset tapahtuman tietoineen, uusin ensin.
   * Suodatin (peli tai turnaus), kauden luvut ja kaikkien pelaajien pelimuistiinpanot.
   */
  async function listTeamEvents(teamId: UUID): Promise<TeamEvent[]> {
    const team = await db.teams.get(teamId);
    if (!team) return [];
    const rows = (await db.lineups.where('profileId').equals(team.profileId).toArray()).filter((r) => !r.deletedAt && r.teamId === teamId);
    const plans = await db.plannedSessions.bulkGet(rows.map((r) => r.plannedSessionId));
    const fixtures = await db.fixtures.bulkGet(rows.map((r) => r.plannedSessionId));
    const out: TeamEvent[] = [];
    rows.forEach((r, i) => {
      const p = plans[i];
      if (!p || p.deletedAt) return;
      const f = fixtures[i];
      out.push({
        planId: p.id,
        date: p.date,
        startTime: p.startTime,
        eventName: f && !f.deletedAt ? f.eventName : undefined,
        opponent: f && !f.deletedAt ? f.opponent : undefined,
        skipped: p.status === 'skipped',
        played: p.status === 'done' || !!r.progress,
        lineup: r,
      });
    });
    return out.sort((a, b) => b.date.localeCompare(a.date) || (b.startTime ?? '').localeCompare(a.startTime ?? ''));
  }

  /** Tapahtumien päivät (poistetut ja puuttuvat jäävät pois); laitteen muistin siivoukseen (auditoinnin L7). */
  async function planDates(ids: UUID[]): Promise<Map<UUID, ISODate>> {
    const out = new Map<UUID, ISODate>();
    if (!ids.length) return out;
    for (const r of await db.plannedSessions.bulkGet(ids)) if (r && !r.deletedAt) out.set(r.id, r.date);
    return out;
  }

  async function getLineup(plannedSessionId: UUID): Promise<Lineup | undefined> {
    const row = await db.lineups.get(plannedSessionId);
    return row && !row.deletedAt ? row : undefined;
  }

  type LineupSave = Omit<Lineup, 'profileId' | 'createdAt' | keyof SyncFields>;

  async function saveLineup(input: LineupSave): Promise<Lineup> {
    return writeLineup(input, await deviceId());
  }

  /**
   * Muutos peluutukseen tuoreimmasta tallennetusta rivistä samassa transaktiossa (1.1.153, auditoinnin M1): peräkkäiset
   * muutokset (kuittaus, uudelleenlaskenta, muistiinpano) eivät korvaa toisiaan.
   */
  async function updateLineup(plannedSessionId: UUID, fn: (current: Lineup | undefined) => LineupSave): Promise<Lineup> {
    const dev = await deviceId();
    return db.transaction('rw', [db.lineups, db.plannedSessions, db.teams], async () => {
      const cur = await db.lineups.get(plannedSessionId);
      return writeLineup(fn(cur && !cur.deletedAt ? cur : undefined), dev);
    });
  }

  async function writeLineup(input: LineupSave, dev: DeviceId): Promise<Lineup> {
    const plan = await db.plannedSessions.get(input.plannedSessionId);
    if (!plan || plan.deletedAt) throw new Error('Peliä ei löydy');
    const team = await db.teams.get(input.teamId);
    if (!team || team.deletedAt) throw new Error('Joukkuetta ei löydy');
    const current = await db.lineups.get(input.plannedSessionId);
    const ts = nowTimestamp();
    const row: Lineup = { ...input, profileId: plan.profileId, createdAt: current && !current.deletedAt ? current.createdAt : ts, updatedAt: ts, updatedBy: dev };
    delete row.deletedAt;
    for (const k of ['weights', 'intervalMin', 'formation', 'keepers', 'edited', 'format', 'season', 'restEach', 'maxStint', 'maxBench', 'locked', 'periods', 'periodMin'] as const) if (row[k] === undefined || row[k] === false) delete row[k];
    if (row.weights && !Object.keys(row.weights).length) delete row.weights;
    if (row.keepers && row.keepers.every((k) => !k)) delete row.keepers;
    if (!row.keepers2 || row.periods !== 2 || row.keepers2.every((k) => !k)) delete row.keepers2;
    if (!row.emphasis || row.emphasis.every((e) => !e)) delete row.emphasis;
    if (!row.gameFormations || row.gameFormations.every((f) => !f)) delete row.gameFormations;
    if (!row.locks || !Object.values(row.locks).some(Boolean)) delete row.locks;
    if (!row.gameLocks || row.gameLocks.every((g) => !g || !Object.values(g).some(Boolean))) delete row.gameLocks;
    if (row.gameAway) {
      // Poistetun pelaajan merkinnät pois; Paikalla?-rivillä pois merkityn säilyvät, jos hän tulee takaisin.
      const known = new Set([...row.present, ...(row.away ?? [])]);
      const gameAway = row.gameAway.map((g) => {
        const ids = [...new Set(g ?? [])].filter((id) => known.has(id));
        return ids.length ? ids : null;
      });
      if (gameAway.some(Boolean)) row.gameAway = gameAway;
      else delete row.gameAway;
    }
    if (!row.left?.length) delete row.left;
    if (row.away) {
      const present = new Set(row.present);
      const away = [...new Set(row.away)].filter((id) => !present.has(id));
      if (away.length) row.away = away;
      else delete row.away;
    }
    if (row.sides) {
      const sides = Object.fromEntries(Object.entries(row.sides).filter(([, v]) => v === 'left' || v === 'right'));
      if (Object.keys(sides).length) row.sides = sides;
      else delete row.sides;
    }
    if (!row.progress) delete row.progress;
    if (!row.actual || !Object.keys(row.actual).length) delete row.actual;
    if (row.notes) {
      const notes = Object.fromEntries(Object.entries(row.notes).map(([k, v]) => [k, v?.trim().slice(0, LINEUP_NOTE_MAX)]).filter(([, v]) => v));
      if (Object.keys(notes).length) row.notes = notes;
      else delete row.notes;
    }
    await db.lineups.put(row);
    return row;
  }

  async function deleteLineup(plannedSessionId: UUID): Promise<void> {
    if (await db.lineups.get(plannedSessionId)) await softDelete(db.lineups, plannedSessionId);
  }

  // ---------- taktiikkataulun tallennetut tilanteet (skeema v7, 2.12.2026) ----------

  /** Joukkueen tallennetut tilanteet nimen mukaan. */
  async function listTacticBoards(teamId: UUID): Promise<TacticBoard[]> {
    return live(await db.tacticBoards.where('teamId').equals(teamId).toArray())
      .filter((b) => !b.play)
      .sort((a, b) => a.name.localeCompare(b.name, 'fi'));
  }

  /** Joukkueen omat taktiikkakuviot nimen mukaan (1.1.268). */
  async function listTacticPlays(teamId: UUID): Promise<(TacticBoard & { play: PlayData })[]> {
    return live(await db.tacticBoards.where('teamId').equals(teamId).toArray())
      .filter((b): b is TacticBoard & { play: PlayData } => !!b.play)
      .sort((a, b) => a.name.localeCompare(b.name, 'fi'));
  }

  /** Tallentaa oman kuvion; `id` = muokattava kuvio. Sama nimi toisella kuviolla estetään, jotta mitään ei korvata vahingossa. */
  async function saveTacticPlay(teamId: UUID, input: { id?: UUID; name: string; play: PlayData }): Promise<TacticBoard> {
    const team = await db.teams.get(teamId);
    if (!team || team.deletedAt) throw new Error('Joukkuetta ei löydy');
    const name = input.name.trim().slice(0, TACTIC_BOARD_NAME_MAX);
    if (!name) throw new Error('Anna kuviolle nimi');
    const all = await listTacticPlays(teamId);
    if (all.some((b) => b.id !== input.id && b.name.toLocaleLowerCase('fi') === name.toLocaleLowerCase('fi'))) throw new Error(`Joukkueella on jo kuvio ${name}`);
    const old = input.id ? all.find((b) => b.id === input.id) : undefined;
    if (!old && all.length >= MAX_TACTIC_BOARDS) throw new Error(`Joukkueella voi olla enintään ${MAX_TACTIC_BOARDS} kuviota`);
    const ts = nowTimestamp();
    const row: TacticBoard = {
      id: old?.id ?? newId(),
      profileId: team.profileId,
      teamId,
      name,
      view: 'full',
      opp: false,
      tokens: [],
      strokes: [],
      play: input.play,
      createdAt: old?.createdAt ?? ts,
      updatedAt: ts,
      updatedBy: await deviceId(),
    };
    await db.tacticBoards.put(row);
    return row;
  }

  /** Tallentaa tilanteen; sama nimi (kirjainkoosta riippumatta) korvaa joukkueen aiemman tilanteen. */
  async function saveTacticBoard(teamId: UUID, input: Pick<TacticBoard, 'name' | 'view' | 'opp' | 'tokens' | 'strokes'>): Promise<TacticBoard> {
    const team = await db.teams.get(teamId);
    if (!team || team.deletedAt) throw new Error('Joukkuetta ei löydy');
    const name = input.name.trim().slice(0, TACTIC_BOARD_NAME_MAX);
    if (!name) throw new Error('Anna tilanteelle nimi');
    const all = await listTacticBoards(teamId);
    const same = all.find((b) => b.name.toLocaleLowerCase('fi') === name.toLocaleLowerCase('fi'));
    if (!same && all.length >= MAX_TACTIC_BOARDS) throw new Error(`Joukkueella voi olla enintään ${MAX_TACTIC_BOARDS} tilannetta`);
    const ts = nowTimestamp();
    const row: TacticBoard = {
      id: same?.id ?? newId(),
      profileId: team.profileId,
      teamId,
      name,
      view: input.view,
      opp: input.opp,
      tokens: input.tokens,
      strokes: input.strokes,
      createdAt: same?.createdAt ?? ts,
      updatedAt: ts,
      updatedBy: await deviceId(),
    };
    await db.tacticBoards.put(row);
    return row;
  }

  async function deleteTacticBoard(id: UUID): Promise<void> {
    if (await db.tacticBoards.get(id)) await softDelete(db.tacticBoards, id);
  }

  /** Poiston kumoaminen. */
  async function restoreTacticBoard(id: UUID): Promise<void> {
    const current = await db.tacticBoards.get(id);
    if (!current || !current.deletedAt) return;
    const next = await stamp({ ...current });
    delete next.deletedAt;
    await db.tacticBoards.put(next);
  }

  // ---------- pelikalenteri: tulevat pelit ja turnaukset (skeema v2) ----------

  const FIXTURE_TYPE = { game: 't:football_game', tournament: 't:football_tournament', friendly: 't:football_friendly' } as const;

  /** Pelien ja turnausten suunnitelmat lisätietoineen aikaväliltä (oletus: kaikki). */
  async function listFixtures(profileId: UUID, from: ISODate = '0000-01-01', to: ISODate = '9999-12-31'): Promise<FixtureEntry[]> {
    const typeIds = new Set<string>(Object.values(FIXTURE_TYPE));
    const plans = (await plansInRange(profileId, from, to)).filter((p) => typeIds.has(p.activityTypeId));
    const fixtures = await db.fixtures.bulkGet(plans.map((p) => p.id));
    return plans.map((plan, i) => {
      const f = fixtures[i];
      return f && !f.deletedAt ? { plan, fixture: f } : { plan };
    });
  }

  /**
   * Kalenterin treenit (18.11.2026): seuran jalkapallotreenit väliltä.
   * - Kirjatut kerrat (myös suoraan Viikko-näkymässä kirjatut, joilla ei ole suunnitelmaa; käyttäjän havainto
   *   18.11.2026: "9.11. ei ole treenimerkintää"). Linkitetty omatoiminen verryttely ei ole oma treeni.
   * - Avoimet suunnitelmat (tulevat ja kuittaamattomat); kuitatun tilalla on kerta, väliin jäänyt ei näy.
   * - Viikkopohjasta johdetut tulevat kerrat päiville, joita ei ole vielä suunniteltu. Johdettuja ei tallenneta.
   */
  async function calendarTrainings(profileId: UUID, from: ISODate, to: ISODate, today: ISODate): Promise<CalendarTraining[]> {
    const types = new Map((await db.activityTypes.toArray()).map((t) => [t.id, t]));
    const isTraining = (id: UUID) => isClubTraining(types.get(id));
    const rows = await db.plannedSessions
      .where('[profileId+date]')
      .between([profileId, from], [profileId, to], true, true)
      .toArray();
    const sessions = (await sessionsInRange(profileId, from, to)).filter((s) => isTraining(s.activityTypeId) && !s.linkedTo);
    const items = live(await db.templateItems.where('profileId').equals(profileId).toArray());
    const itemTeam = new Map(items.filter((i) => i.teamId).map((i) => [i.id, i.teamId!]));
    // Suunnitelmalle ainoa aktiivinen joukkue tai ryhmä, kuten kuitattaessa.
    const sole = await soleTeamId(profileId);
    const team = (x: { teamId?: UUID; templateItemId?: UUID }) => {
      const id = x.teamId ?? (x.templateItemId ? itemTeam.get(x.templateItemId) : undefined) ?? sole;
      return id ? { teamId: id } : {};
    };
    const out: CalendarTraining[] = sessions.map((s) => ({ id: s.id, date: s.date, startTime: s.startTime, durationMin: s.durationMin, label: s.label, done: true, ...(s.teamId ? { teamId: s.teamId } : {}) }));
    // Kuittaamaton suunnitelma päivälle, jolle sama treeni on jo kirjattu suoraan: näytetään vain kirjaus.
    const recorded = new Set(sessions.map((s) => `${s.activityTypeId}|${s.date}`));
    for (const p of live(rows)) {
      if (isTraining(p.activityTypeId) && p.status === 'open' && !recorded.has(`${p.activityTypeId}|${p.date}`)) out.push({ id: p.id, date: p.date, startTime: p.startTime, ...(p.departTime ? { departTime: p.departTime } : {}), durationMin: p.durationMin, label: p.label, done: false, ...team(p) });
    }
    const done = await planner.getPlannedThrough(profileId);
    const start = maxDate(maxDate(from, today), done ? addDays(done, 1) : undefined);
    if (start <= to) {
      // Myös poistetut lasketaan: käyttäjän poistama kerta ei palaa johdettuna.
      const taken = new Set(rows.map((p) => p.id));
      for (const item of items) {
        if (!item.active || !isTraining(item.activityTypeId)) continue;
        for (const date of templateItemDates(item, start, to)) {
          if (taken.has(plannedSessionId(item.id, date))) continue;
          const p = newPlanned(item, date, item.updatedAt, item.updatedBy);
          out.push({ id: p.id, date, startTime: p.startTime, ...(p.departTime ? { departTime: p.departTime } : {}), durationMin: p.durationMin, label: p.label, done: false, ...team({ teamId: item.teamId }) });
        }
      }
    }
    return out.sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '99').localeCompare(b.startTime ?? '99'));
  }

  function fixtureRow(planId: UUID, input: FixtureInput, by: string, ts: Timestamp): Fixture {
    const f: Fixture = { plannedSessionId: planId, updatedAt: ts, updatedBy: by };
    const clean = (s?: string) => s?.trim().replace(/\s+/g, ' ') || undefined;
    if (input.teamId) f.teamId = input.teamId;
    if (clean(input.opponent)) f.opponent = clean(input.opponent);
    if (clean(input.eventName)) f.eventName = clean(input.eventName);
    if (clean(input.location)) f.location = clean(input.location);
    if (input.level) f.level = input.level;
    if (input.gamesCount) f.gamesCount = input.gamesCount;
    if (isGameFormat(input.format)) f.format = input.format;
    const games = (input.games ?? [])
      .map((g) => {
        const r: ScheduledGame = {};
        if (clean(g.opponent)) r.opponent = clean(g.opponent);
        if (g.time) r.time = g.time;
        if (clean(g.location)) r.location = clean(g.location);
        if (isHomeAway(g.homeAway)) r.homeAway = g.homeAway;
        if (typeof g.internal === 'boolean') r.internal = g.internal;
        return r;
      })
      .filter((g) => g.opponent || g.time || g.location || g.homeAway || g.internal);
    if (input.kind === 'tournament' && games.length) {
      // Aikajärjestykseen tallennettaessa (27.11.2026); ohjelmaa muokataan vain ennen kuittausta, joten tuloksia ei vielä ole.
      f.games = sortGamesByTime(games);
      f.gamesCount = games.length;
    }
    // Harjoituspeli: vastustajat (1…n) ilman kellonaikoja; kuittaus tekee niistä tulosrivit.
    if (input.kind === 'friendly') {
      const opponents = games.filter((g) => g.opponent).map((g) => ({ opponent: g.opponent }));
      if (opponents.length) {
        f.games = opponents;
        f.gamesCount = opponents.length;
      } else delete f.gamesCount;
    }
    if (input.kind === 'tournament') {
      const n = (v?: number) => (v !== undefined && Number.isInteger(v) && v >= 0 && v <= 240 ? v : undefined);
      if (n(input.gameLengthMin) !== undefined) f.gameLengthMin = input.gameLengthMin;
      if (n(input.warmupMin) !== undefined) f.warmupMin = input.warmupMin;
      if (n(input.cooldownMin) !== undefined) f.cooldownMin = input.cooldownMin;
      if (input.durationManual) f.durationManual = true;
    }
    if (clean(input.note)) f.note = clean(input.note);
    if (input.infoMissing) {
      f.infoMissing = true;
      const m = clean(input.missingNote);
      if (m) f.missingNote = m.slice(0, 120);
    }
    const link = normalizeLink(input.link);
    if (link) f.link = link;
    const series = cleanSeries(input.series);
    if (series) f.series = series;
    // Ottelu ja harjoituspeli (18.11.2026): koko tapahtuman koti/vieras; turnauksessa rivikohtainen.
    if ((input.kind === 'game' || input.kind === 'friendly') && isHomeAway(input.homeAway)) f.homeAway = input.homeAway;
    if (input.kind === 'friendly' && input.inStats) f.inStats = true;
    return f;
  }

  /**
   * Yksittäinen suunniteltu kerta (SPEC 16): käsin lisätty suunnitelma ilman viikkorytmiä, esim. tiedossa
   * oleva tapahtuma tulevalle päivälle. Kuitataan kyseisenä päivänä kuten muutkin suunnitelmat.
   */
  async function createPlannedOnce(
    profileId: UUID,
    input: { activityTypeId: UUID; date: ISODate; durationMin: number; startTime?: HHmm; label?: string; teamId?: UUID; departTime?: HHmm },
  ): Promise<PlannedSession> {
    if (!isISODate(input.date)) throw new Error('Tarkista päivä');
    if (!Number.isInteger(input.durationMin) || input.durationMin < 1 || input.durationMin > 1440) throw new Error('Tarkista kesto (min)');
    const ts = nowTimestamp();
    const plan: PlannedSession = {
      id: newId(),
      profileId,
      activityTypeId: input.activityTypeId,
      date: input.date,
      durationMin: input.durationMin,
      status: 'open',
      createdAt: ts,
      updatedAt: ts,
      updatedBy: await deviceId(),
    };
    if (input.startTime) plan.startTime = input.startTime;
    if (input.departTime) plan.departTime = input.departTime;
    const label = input.label?.trim();
    if (label) plan.label = label;
    if (input.teamId) plan.teamId = input.teamId;
    await db.plannedSessions.add(plan);
    return plan;
  }

  /** Uusi peli tai turnaus kalenteriin: käsin lisätty suunnitelma + lisätiedot. */
  async function createFixture(profileId: UUID, input: FixtureInput): Promise<FixtureEntry> {
    const entry = await db.transaction('rw', [db.plannedSessions, db.fixtures, db.meta], async () => {
      const ts = nowTimestamp();
      const by = await deviceId();
      const plan: PlannedSession = {
        id: newId(),
        profileId,
        activityTypeId: FIXTURE_TYPE[input.kind],
        date: input.date,
        durationMin: input.durationMin,
        status: 'open',
        createdAt: ts,
        updatedAt: ts,
        updatedBy: by,
      };
      if (input.startTime) plan.startTime = input.startTime;
      if (input.departTime) plan.departTime = input.departTime;
      const fixture = fixtureRow(plan.id, input, by, ts);
      await db.plannedSessions.add(plan);
      await db.fixtures.put(fixture);
      return { plan, fixture };
    });
    await rememberOpponents(fixtureOpponents(input));
    return entry;
  }

  /** Muokkaus (vain kuittaamaton): päivä, aika, kesto ja lisätiedot. */
  async function updateFixture(planId: UUID, input: FixtureInput): Promise<void> {
    await db.transaction('rw', [db.plannedSessions, db.fixtures, db.lineups, db.meta], async () => {
      const plan = await db.plannedSessions.get(planId);
      if (!plan || plan.deletedAt) throw new Error('Peliä ei löydy');
      if (plan.status === 'done') throw new Error('Pelattu peli: muokkaa tulosta pelin kerrasta');
      const next = await stamp({ ...plan, activityTypeId: FIXTURE_TYPE[input.kind], date: input.date, durationMin: input.durationMin });
      delete next.startTime;
      delete next.departTime;
      if (input.startTime) next.startTime = input.startTime;
      if (input.departTime) next.departTime = input.departTime;
      await db.plannedSessions.put(next);
      const row = fixtureRow(planId, input, next.updatedBy, next.updatedAt);
      // Ennakkokuvan kommentti ei ole kalenterilomakkeella: säilyy muokattaessa.
      const old = await db.fixtures.get(planId);
      if (old && !old.deletedAt && old.previewNote) row.previewNote = old.previewNote;
      await db.fixtures.put(row);
      // Pelien uusi aikajärjestys (8.12.2026): peluutuksen pelikohtaiset tiedot seuraavat pelejä, kun ohjelman pelit
      // vain järjestyvät uudelleen (sama määrä, kaikki rivit tunnettuja).
      const ins = input.kind === 'tournament' ? (input.games ?? []) : [];
      const from = timeOrder(ins).map((k) => ins[k].from);
      const lineup = await db.lineups.get(planId);
      if (
        lineup &&
        !lineup.deletedAt &&
        row.games?.length === ins.length &&
        lineup.games.length === ins.length &&
        from.every((v) => v !== undefined) &&
        new Set(from).size === ins.length &&
        from.every((v) => v! >= 0 && v! < ins.length) &&
        !isIdentityOrder(from as number[])
      )
        await db.lineups.put(await stamp(permuteLineupGames(lineup, from as number[])));
    });
    await rememberOpponents(fixtureOpponents(input));
  }

  /**
   * Turnausten otteluohjelmat aikajärjestykseen (8.12.2026; käynnistyksessä). Ennen 27.11.2026 tallennetut tai
   * vanhemmalta versiolta synkronoidut ohjelmat voivat olla syöttöjärjestyksessä. Peluutuksen pelikohtaiset tiedot
   * siirtyvät pelien mukana. Pelattuja (kuitattuja) ja tänään jo alkaneita päiviä ei muuteta.
   */
  async function normalizeFixtureOrder(today: ISODate): Promise<number> {
    let changed = 0;
    await db.transaction('rw', [db.plannedSessions, db.fixtures, db.lineups, db.meta], async () => {
      for (const f of live(await db.fixtures.toArray())) {
        if (!f.games || f.games.length < 2) continue;
        const order = timeOrder(f.games);
        if (isIdentityOrder(order)) continue;
        const plan = await db.plannedSessions.get(f.plannedSessionId);
        if (!plan || plan.deletedAt || plan.status === 'done' || plan.date < today) continue;
        const lineup = await db.lineups.get(f.plannedSessionId);
        const live2 = lineup && !lineup.deletedAt ? lineup : undefined;
        if (live2?.progress?.date === today) continue;
        await db.fixtures.put(await stamp({ ...f, games: order.map((i) => f.games![i]) }));
        if (live2 && live2.games.length === order.length) await db.lineups.put(await stamp(permuteLineupGames(live2, order)));
        changed++;
      }
    });
    return changed;
  }

  /**
   * Valmennusmerkinnät ajan tasalle (8.12.2026): Session.coaching ja PlannedSession.coaching johdetaan lajista ja
   * joukkueesta (domain/coaching). Merkintä on johdettu tieto, joten aikaleimaa ei päivitetä: jokainen laite
   * laskee sen itse, eikä synkronointi kuljeta muutosta. Palauttaa muutettujen rivien määrän.
   */
  async function syncCoachingFlags(): Promise<number> {
    let changed = 0;
    await db.transaction('rw', [db.sessions, db.plannedSessions, db.teams, db.activityTypes, db.templateItems, db.fixtures, db.footballDetails], async () => {
      const [teams, types, templateItems, fixtures, details, plans, sessions] = await Promise.all([
        db.teams.toArray(),
        db.activityTypes.toArray(),
        db.templateItems.toArray(),
        db.fixtures.toArray(),
        db.footballDetails.toArray(),
        db.plannedSessions.toArray(),
        db.sessions.toArray(),
      ]);
      const c = coachingContext({ teams, types, templateItems, fixtures, details });
      const planById = new Map(plans.map((p) => [p.id, p]));
      const sessionById = new Map(sessions.map((s) => [s.id, s]));
      const planRows: PlannedSession[] = [];
      for (const p of plans) {
        const on = planIsCoaching(p, c);
        if (on === !!p.coaching) continue;
        const { coaching: _drop, ...rest } = p;
        planRows.push(on ? { ...rest, coaching: true } : rest);
      }
      const sessionRows: Session[] = [];
      for (const s of sessions) {
        const on = sessionIsCoaching(s, c, planById, sessionById);
        if (on === !!s.coaching) continue;
        const { coaching: _drop, ...rest } = s;
        sessionRows.push(on ? { ...rest, coaching: true } : rest);
      }
      if (planRows.length) await db.plannedSessions.bulkPut(planRows);
      if (sessionRows.length) await db.sessions.bulkPut(sessionRows);
      changed = planRows.length + sessionRows.length;
    });
    return changed;
  }

  /** Ennakkokuvan kommentti (tyhjä poistaa); synkronoituu tapahtuman mukana. */
  async function setPreviewNote(planId: UUID, text: string): Promise<void> {
    noteLocalChange();
    await db.transaction('rw', [db.plannedSessions, db.fixtures, db.meta], async () => {
      const plan = await db.plannedSessions.get(planId);
      if (!plan || plan.deletedAt) throw new Error('Tapahtumaa ei löydy');
      const old = await db.fixtures.get(planId);
      const cur = old && !old.deletedAt ? old : undefined;
      const note = text.replace(/\s+/g, ' ').trim().slice(0, 140);
      if ((cur?.previewNote ?? '') === note) return;
      const next: Fixture = await stamp({ ...(cur ?? { plannedSessionId: planId }) } as Fixture);
      delete next.deletedAt;
      delete next.previewNote;
      if (note) next.previewNote = note;
      await db.fixtures.put(next);
    });
  }

  /** Poisto kalenterista (poistomerkintä); pelattua peliä ei poisteta täältä. */
  /**
   * Suunnitellun kerran poisto kokonaan (ei näy viikolla eikä toteutumassa). Kuitattua ei poisteta
   * (poista kerta ensin). Poistomerkintä saa overridden-tiedon, jotta viikkopohjan muokkaus ei
   * luo kertaa uudelleen; pelikalenterin tiedot poistetaan samalla. restorePlanned kumoaa.
   */
  async function deletePlanned(planId: UUID): Promise<void> {
    await db.transaction('rw', [db.plannedSessions, db.fixtures, db.meta], async () => {
      const plan = await db.plannedSessions.get(planId);
      if (!plan || plan.deletedAt) return;
      if (plan.status === 'done') throw new Error('Kuitattu kerta: poista ensin kirjattu kerta');
      const ts = nowTimestamp();
      await db.plannedSessions.put({ ...plan, overridden: true, deletedAt: ts, updatedAt: ts, updatedBy: await deviceId() });
      const f = await db.fixtures.get(planId);
      if (f && !f.deletedAt) await softDelete(db.fixtures, planId);
    });
  }

  // ---------- kalenterimerkinnät (27.11.2026) ----------

  /** Profiilin ja koko perheen merkinnät aikaväliltä (päivät mukaan lukien), aikajärjestyksessä. */
  async function listCalendarNotes(profileId: UUID, from: ISODate, to: ISODate): Promise<CalendarNote[]> {
    const rows = live(await db.calendarNotes.where('date').between(from, to, true, true).toArray());
    return rows.filter((n) => !n.profileId || n.profileId === profileId).sort(compareNotes);
  }

  /**
   * Uusi merkintä tai muokkaus (id). Tyhjä kellonaika poistaa ajan. Toistuva (28.11.2026): uusi merkintä toistolla
   * luo sarjan (jokainen kerta oma merkintänsä); `scope` 'following' korvaa sarjan tämän ja tulevat kerrat uusilla
   * (aiemmat säilyvät), 'one' muuttaa vain tämän kerran. Palauttaa ensimmäisen kerran.
   */
  async function saveCalendarNote(input: CalendarNoteInput, id?: UUID, scope: 'one' | 'following' = 'one'): Promise<CalendarNote> {
    const err = noteError(input);
    if (err) throw new Error(err);
    const fields = {
      date: input.date,
      title: input.title.trim(),
      ...(input.profileId ? { profileId: input.profileId } : {}),
      ...(input.startTime ? { startTime: input.startTime } : {}),
      ...(input.startTime && input.endTime ? { endTime: input.endTime } : {}),
      ...(input.departTime ? { departTime: input.departTime } : {}),
      ...(input.location?.trim() ? { location: input.location.trim() } : {}),
      ...(input.memo?.trim() ? { memo: input.memo.trim() } : {}),
    };
    const createSeries = async (seriesId?: UUID): Promise<CalendarNote> => {
      const dates = input.repeat ? repeatDates(input.date, input.repeat) : [input.date];
      const ts = nowTimestamp();
      const by = await deviceId();
      const series = dates.length > 1 && input.repeat ? { seriesId: seriesId ?? newId(), repeatEvery: input.repeat.every, repeatUntil: input.repeat.until } : {};
      const notes: CalendarNote[] = dates.map((date) => ({ id: newId(), ...fields, date, ...series, createdAt: ts, updatedAt: ts, updatedBy: by }));
      await db.calendarNotes.bulkAdd(notes);
      return notes[0];
    };
    return db.transaction('rw', db.calendarNotes, db.meta, async () => {
      if (id) {
        const current = await db.calendarNotes.get(id);
        if (!current || current.deletedAt) throw new Error('Merkintää ei löydy');
        // Tämä ja tulevat; myös yksittäisestä merkinnästä toistuva (sarja alkaa siitä).
        if (scope === 'following' && (current.seriesId || input.repeat)) {
          const from = input.date < current.date ? input.date : current.date;
          const series = current.seriesId ? live(await db.calendarNotes.filter((n) => n.seriesId === current.seriesId).toArray()) : [current];
          for (const n of series) if (n.date >= from) await softDelete(db.calendarNotes, n.id);
          return createSeries(current.seriesId);
        }
        const { profileId: _p, startTime: _s, endTime: _e, departTime: _d, location: _l, memo: _m, ...rest } = current;
        const next = await stamp({ ...rest, ...fields });
        await db.calendarNotes.put(next);
        return next;
      }
      return createSeries();
    });
  }

  /** Poisto (poistomerkintä, siirtyy synkronoinnissa); kumottavissa restoreCalendarNote-funktiolla. */
  async function deleteCalendarNote(id: UUID): Promise<void> {
    const n = await db.calendarNotes.get(id);
    if (!n || n.deletedAt) return;
    await softDelete(db.calendarNotes, id);
  }

  /**
   * Toistuvan merkinnän poisto (28.11.2026): 'following' = tämä ja tulevat kerrat, 'all' = koko sarja. Palauttaa
   * poistettujen tunnukset (Kumoa: restoreCalendarNotes). Ei sarjaa = vain tämä merkintä.
   */
  async function deleteCalendarNotes(id: UUID, scope: 'following' | 'all'): Promise<UUID[]> {
    return db.transaction('rw', db.calendarNotes, db.meta, async () => {
      const n = await db.calendarNotes.get(id);
      if (!n || n.deletedAt) return [];
      const rows = n.seriesId ? live(await db.calendarNotes.filter((x) => x.seriesId === n.seriesId).toArray()) : [n];
      const ids = rows.filter((x) => scope === 'all' || x.date >= n.date).map((x) => x.id);
      for (const x of ids) await softDelete(db.calendarNotes, x);
      return ids;
    });
  }

  async function restoreCalendarNotes(ids: UUID[]): Promise<void> {
    for (const id of ids) await restoreCalendarNote(id);
  }

  async function restoreCalendarNote(id: UUID): Promise<void> {
    const n = await db.calendarNotes.get(id);
    if (!n?.deletedAt) return;
    const next = await stamp({ ...n });
    delete next.deletedAt;
    await db.calendarNotes.put(next);
  }

  async function restorePlanned(planId: UUID, overridden = true): Promise<void> {
    await db.transaction('rw', [db.plannedSessions, db.fixtures, db.meta], async () => {
      const plan = await db.plannedSessions.get(planId);
      if (!plan?.deletedAt) return;
      const next = await stamp({ ...plan });
      delete next.deletedAt;
      // Poisto merkitsi kerran muutetuksi; muuttamaton kerta palaa muuttamattomaksi (26.12.2026).
      if (!overridden) delete next.overridden;
      await db.plannedSessions.put(next);
      const f = await db.fixtures.get(planId);
      if (f?.deletedAt) {
        const nf = await stamp({ ...f });
        delete nf.deletedAt;
        await db.fixtures.put(nf);
      }
    });
  }

  async function deleteFixture(planId: UUID): Promise<void> {
    await db.transaction('rw', [db.plannedSessions, db.fixtures, db.meta], async () => {
      const plan = await db.plannedSessions.get(planId);
      if (!plan || plan.deletedAt) return;
      if (plan.status === 'done') throw new Error('Pelattu peli: poista pelin kerta Viikko-näkymästä');
      await softDelete(db.plannedSessions, planId);
      if (await db.fixtures.get(planId)) await softDelete(db.fixtures, planId);
    });
  }

  // ---------- perusarviot (kerros 1) ----------

  /** Profiilin kaikki perusarviot (myös päättyneet; päiväkooste valitsee voimassa olevan). */
  async function listEstimates(profileId: UUID): Promise<Estimate[]> {
    const rows = live(await db.estimates.where('profileId').equals(profileId).toArray());
    return rows.sort((a, b) => a.category.localeCompare(b.category) || b.validFrom.localeCompare(a.validFrom));
  }

  /**
   * Välitunnit vain arkiliikunnassa (ESTIMATE_ONLY_CATEGORIES): erikseen kirjatut välituntikerrat
   * muutetaan arkiliikunnan vahvistuksiksi niinä päivinä, joille kategorialla on arvio. Minuutit
   * ja tehot säilyvät; kerta näkyy jatkossa päivän arkiliikuntarivillä eikä omana rivinään.
   * Samoin viikkorytmin välituntirivit poistetaan käytöstä ja avoimet välituntisuunnitelmat
   * arviopäiviltä poistetaan, jolloin arvio näkyy päivän arkiliikuntarivillä.
   * Idempotentti (ajetaan käynnistyksessä). Palauttaa muutettujen tietueiden määrän.
   */
  async function foldEstimateOnlySessions(today: ISODate): Promise<number> {
    const types = new Map((await db.activityTypes.toArray()).map((t) => [t.id, t]));
    const typeIds = [...types.values()].filter((t) => ESTIMATE_ONLY_CATEGORIES.includes(t.category)).map((t) => t.id);
    if (!typeIds.length) return 0;
    const estimatesByProfile = new Map<UUID, Estimate[]>();
    const estimatesOf = async (profileId: UUID) => {
      let e = estimatesByProfile.get(profileId);
      if (!e) estimatesByProfile.set(profileId, (e = live(await db.estimates.where('profileId').equals(profileId).toArray())));
      return e;
    };
    const categoryOf = (typeId: UUID) => types.get(typeId)!.category;
    // Siivouksen muutokset saavat johdetun aikaleiman (tietueen oma versio + 1 ms), eivät nykyhetkeä:
    // siivous on seurausta jo synkronoidusta tiedosta, joten se ei saa kumota toisella laitteella
    // myöhemmin tehtyä muokkausta (esim. kuittausta) eikä näy "odottaa siirtoa" -luvussa.
    const by = await deviceId();
    const after = (ts: Timestamp): Timestamp => new Date(Date.parse(ts) + 1).toISOString();
    let n = 0;

    // Kirjatut kerrat → arvion vahvistuksiksi.
    const sessions = live(await db.sessions.where('activityTypeId').anyOf(typeIds).toArray()).filter((s) => !isEstimateConfirmation(s));
    for (const s of sessions) {
      const e = activeEstimate(await estimatesOf(s.profileId), categoryOf(s.activityTypeId), s.date);
      if (!e) continue;
      await db.sessions.put({ ...s, estimateConfirmed: true, label: s.label || e.label, updatedAt: after(s.updatedAt), updatedBy: by });
      n++;
    }

    // Viikkorytmin rivit pois käytöstä, kun arvio on voimassa tänään tai alkaa myöhemmin.
    const items = live(await db.templateItems.toArray()).filter((i) => i.active && typeIds.includes(i.activityTypeId));
    for (const i of items) {
      const cat = categoryOf(i.activityTypeId);
      if (!(await estimatesOf(i.profileId)).some((e) => e.category === cat && (!e.validTo || e.validTo >= today))) continue;
      await deleteTemplateItem(i.id, today);
      n++;
    }

    // Jäljelle jääneet avoimet suunnitelmat (käsin lisätyt, kuittaamattomat menneet) arviopäiviltä.
    const plans = live(await db.plannedSessions.toArray()).filter((p) => p.status === 'open' && typeIds.includes(p.activityTypeId));
    for (const p of plans) {
      if (!activeEstimate(await estimatesOf(p.profileId), categoryOf(p.activityTypeId), p.date)) continue;
      const ts = after(p.updatedAt);
      await db.plannedSessions.put({ ...p, overridden: true, deletedAt: ts, updatedAt: ts, updatedBy: by });
      n++;
    }
    return n;
  }

  /**
   * Lomajaksot (SPEC 16): avoimet koululiikuntasuunnitelmat lomapäiviltä ohitetaan syyllä "Loma", ja
   * lomalla ohitetut avataan uudelleen, kun päivä ei enää ole lomaa (jakso poistettu tai lyhennetty).
   * Muutos on seurausta asetusrivistä, joten aikaleima ja tekijä johdetaan siitä (uudempi versioista
   * + 1 ms): molemmat laitteet tuottavat saman tietueen, eikä toisen laitteen muutos jää odottamaan.
   * Idempotentti. Palauttaa muutettujen suunnitelmien määrän.
   */
  async function applyHolidaySkips(): Promise<number> {
    const row = await db.settings.get(SETTINGS_ID);
    if (!row) return 0;
    const holidays = row.deletedAt ? {} : row;
    const peIds = new Set((await db.activityTypes.toArray()).filter((t) => t.category === 'school_pe').map((t) => t.id));
    if (!peIds.size) return 0;
    const plans = live(await db.plannedSessions.toArray()).filter((p) => peIds.has(p.activityTypeId));
    const stampOf = (ts: Timestamp): Pick<PlannedSession, 'updatedAt' | 'updatedBy'> => ({
      updatedAt: new Date(Math.max(Date.parse(ts), Date.parse(row.updatedAt)) + 1).toISOString(),
      updatedBy: row.updatedBy,
    });
    let n = 0;
    for (const p of plans) {
      const onHoliday = !!holidayOn(holidays, p.profileId, p.date);
      if (p.status === 'open' && onHoliday) {
        await db.plannedSessions.put({ ...p, status: 'skipped', skipReason: 'holiday', ...stampOf(p.updatedAt) });
        n++;
      } else if (p.status === 'skipped' && p.skipReason === 'holiday' && !onHoliday) {
        const { skipReason: _drop, ...rest } = p;
        await db.plannedSessions.put({ ...rest, status: 'open', ...stampOf(p.updatedAt) });
        n++;
      }
    }
    return n;
  }

  /**
   * Turnauksen saapumisaika (SPEC 16, 13.11.2026): paikalle 30 min ennen ensimmäistä peliä. Aiemmin
   * tallennettujen kuittaamattomien turnausten alku (1. peli − lämmittely) siirretään uuteen sääntöön.
   * Aikaleima johdetaan riveistä (uudempi versio + 1 ms, tekijä suunnitelmasta), joten molemmat laitteet
   * tuottavat saman tietueen. Käsin annettua alkua (kesto käsin) ei muuteta. Idempotentti.
   */
  async function alignTournamentArrivals(): Promise<number> {
    const plans = live(await db.plannedSessions.toArray()).filter((p) => p.activityTypeId === FIXTURE_TYPE.tournament && p.status === 'open' && p.startTime);
    let n = 0;
    for (const p of plans) {
      const f = await db.fixtures.get(p.id);
      if (!f || f.deletedAt || f.durationManual || !f.games?.length) continue;
      const warm = f.warmupMin ?? DEFAULT_WARMUP_MIN;
      const next = tournamentStart(f.games, warm);
      if (!next || next === p.startTime || p.startTime !== legacyTournamentStart(f.games, warm)) continue;
      await db.plannedSessions.put({
        ...p,
        startTime: next,
        updatedAt: new Date(Math.max(Date.parse(p.updatedAt), Date.parse(f.updatedAt)) + 1).toISOString(),
        updatedBy: p.updatedBy,
      });
      n++;
    }
    return n;
  }

  /** Tänään voimassa olevat perusarviot, yksi per kategoria. */
  async function activeEstimates(profileId: UUID, today: ISODate): Promise<Estimate[]> {
    const rows = (await listEstimates(profileId)).filter((e) => e.validFrom <= today && (!e.validTo || today <= e.validTo));
    const byCat = new Map<string, Estimate>();
    for (const e of rows) if (!byCat.has(e.category)) byCat.set(e.category, e); // uusin validFrom ensin
    return [...byCat.values()];
  }

  /**
   * Tallennus: "uusi arvio päättää vanhan" (SPEC 6). Jos kategorialla on tänään
   * voimassa oleva arvio, joka alkoi aiemmin, se päätetään eiliseen ja uusi alkaa
   * tänään, jolloin menneiden päivien luvut eivät muutu. Tänään alkanut arvio
   * päivitetään paikallaan.
   */
  async function saveEstimate(profileId: UUID, input: EstimateInput, today: ISODate, validFrom: ISODate = today): Promise<Estimate> {
    if (!isISODate(validFrom) || validFrom > today) throw new Error('Tarkista alkamispäivä');
    return db.transaction('rw', db.estimates, db.meta, async () => {
      const current = (await activeEstimates(profileId, today)).find((e) => e.category === input.category);
      const fields = estimateFields(input);
      if (current && current.validFrom === validFrom) {
        const next = await stamp({ ...current, ...fields });
        await db.estimates.put(next);
        return next;
      }
      await yieldTo(profileId, input.category, validFrom);
      const ts = nowTimestamp();
      const est: Estimate = {
        id: newId(),
        profileId,
        ...fields,
        validFrom,
        createdAt: ts,
        updatedAt: ts,
        updatedBy: await deviceId(),
      };
      await db.estimates.add(est);
      return est;
    });
  }

  /** Lopetus: päätetään eiliseen (historia säilyy); tänään alkanut poistetaan. */
  function estimateFields(input: EstimateInput) {
    return {
      category: input.category,
      label: input.label.trim(),
      weekdayMin: input.weekdayMin,
      weekendMin: input.weekendMin,
      shares: { ...input.shares },
    };
  }

  /**
   * Saman kategorian muut arviot väistyvät päivästä `from` alkaen: aiemmin alkanut päätetään
   * edelliseen päivään, samana päivänä tai myöhemmin alkanut poistetaan (uusi kattaa sen).
   */
  async function yieldTo(profileId: UUID, category: Category, from: ISODate, exceptId?: UUID): Promise<void> {
    for (const o of await listEstimates(profileId)) {
      if (o.category !== category || o.id === exceptId) continue;
      if (o.validFrom >= from) await softDelete(db.estimates, o.id);
      else if (!o.validTo || o.validTo >= from) await db.estimates.put(await stamp({ ...o, validTo: addDays(from, -1) }));
    }
  }

  /**
   * Arvion korjaus koko voimassaoloajalle: arvot ja alkamispäivä muuttuvat paikallaan
   * (myös menneiden päivien luvut). Aiemmat saman kategorian arviot väistyvät.
   */
  async function correctEstimate(id: UUID, input: EstimateInput, validFrom: ISODate, today: ISODate): Promise<Estimate> {
    if (!isISODate(validFrom) || validFrom > today) throw new Error('Tarkista alkamispäivä');
    return db.transaction('rw', db.estimates, db.meta, async () => {
      const e = await db.estimates.get(id);
      if (!e || e.deletedAt) throw new Error('Arviota ei löydy');
      if (e.validTo && e.validTo < validFrom) throw new Error('Alkamispäivä on päättymisen jälkeen');
      await yieldTo(e.profileId, e.category, validFrom, e.id);
      const next = await stamp({ ...e, ...estimateFields({ ...input, category: e.category }), validFrom });
      await db.estimates.put(next);
      return next;
    });
  }

  async function endEstimate(id: UUID, today: ISODate): Promise<void> {
    const e = await db.estimates.get(id);
    if (!e || e.deletedAt) return;
    if (e.validFrom >= today) await softDelete(db.estimates, id);
    else if (!e.validTo || e.validTo >= today) await db.estimates.put(await stamp({ ...e, validTo: addDays(today, -1) }));
  }

  /**
   * Arvion kategorian vaihto koko historiaan (SPEC 16, 17.11.2026): esim. "Muu"-kategoriaan tehty
   * päiväkotiarvio siirretään Päiväkoti-kategoriaan. Jos kohdekategorialla on päällekkäinen arvio,
   * uudempi alkamispäivä voittaa: siirretty päättyy uudemman alkua edeltävään päivään (tai väistää
   * kokonaan), ja vanhempi kohdekategorian arvio päättyy siirretyn alkua edeltävään päivään.
   * Siirretyn arvion vahvistukset siirtyvät mukaan kohdekategorian oletuslajiin minuutteineen; jos
   * päivälle on jo kohdekategorian vahvistus, vanha (päällekkäinen) vahvistus poistetaan.
   */
  async function changeEstimateCategory(id: UUID, category: Category): Promise<{ moved: number; removed: number; validTo?: ISODate; dropped: boolean }> {
    return db.transaction('rw', [db.estimates, db.sessions, db.activityTypes, db.meta], async () => {
      const e = await db.estimates.get(id);
      if (!e || e.deletedAt) throw new Error('Arviota ei löydy');
      if (e.category === category) return { moved: 0, removed: 0, validTo: e.validTo, dropped: false };
      const targetType = await db.activityTypes.get(activityTypeId(ESTIMATE_DEFAULT_TYPE_KEY[category]));
      if (!targetType) throw new Error('Kohdekategorian lajia ei löydy');
      // Alkuperäiset voimassaolot (vahvistusten kohdistus tehdään niillä).
      const all = await listEstimates(e.profileId);
      const fromCat = e.category;

      // Päällekkäisyydet kohdekategorian kanssa: uudempi alkamispäivä voittaa.
      let validTo = e.validTo;
      let dropped = false;
      for (const o of all) {
        if (o.category !== category || o.id === e.id) continue;
        const oEnd = o.validTo ?? '9999-12-31';
        const eEnd = validTo ?? '9999-12-31';
        if (o.validFrom > eEnd || e.validFrom > oEnd) continue; // ei päällekkäin
        if (o.validFrom >= e.validFrom) {
          if (o.validFrom === e.validFrom) dropped = true;
          else validTo = addDays(o.validFrom, -1);
        } else {
          await db.estimates.put(await stamp({ ...o, validTo: addDays(e.validFrom, -1) }));
        }
      }
      if (dropped) await softDelete(db.estimates, e.id);
      else await db.estimates.put(await stamp({ ...e, category, ...(validTo ? { validTo } : {}) }));

      // Vahvistukset: ne, jotka kohdistuivat juuri tähän arvioon.
      const types = new Map((await db.activityTypes.toArray()).map((t) => [t.id, t]));
      const sessions = live(await db.sessions.where('profileId').equals(e.profileId).toArray());
      const targetConfirmed = new Set(
        sessions.filter((s) => isEstimateConfirmation(s) && types.get(s.activityTypeId)?.category === category).map((s) => s.date),
      );
      let moved = 0;
      let removed = 0;
      // Päivä, jolle kohdekategorialla on oma arvio: siellä siirrettävä oli tupla.
      const overlapOn = (d: ISODate) => all.some((o) => o.category === category && o.id !== e.id && isEstimateValidOn(o, d));
      for (const s of sessions) {
        if (!isEstimateConfirmation(s) || types.get(s.activityTypeId)?.category !== fromCat) continue;
        if (activeEstimate(all, fromCat, s.date)?.id !== e.id) continue;
        // Tuplan "ei tänä päivänä" (0 min) ei koske oikeaa arviota: poistetaan, ettei kohde nollaudu.
        if (targetConfirmed.has(s.date) || (s.durationMin === 0 && overlapOn(s.date))) {
          await softDelete(db.sessions, s.id);
          removed++;
        } else {
          await db.sessions.put(await stamp({ ...s, activityTypeId: targetType.id, estimateConfirmed: true }));
          targetConfirmed.add(s.date);
          moved++;
        }
      }
      return { moved, removed, validTo: dropped ? undefined : validTo, dropped };
    });
  }


  /**
   * Tupla päiväkoti (käyttäjän havainto 17.11.2026): päiväkotiarvio tehty ensin muuhun kategoriaan ja
   * myöhemmin Päiväkoti-kategoriaan. Vanha arvio voi olla jo päättynyt, jolloin se ei näy voimassa olevien
   * listassa, mutta vanhoilla päivillä ovat voimassa molemmat. Palauttaa korjattavat: muun kategorian
   * päiväkotiarviot (myös päättyneet) ja irralliset muun kategorian päiväkotivahvistukset. Tyhjä, jos
   * profiililla ei ole Päiväkoti-kategorian arviota tai vahvistusta (silloin mikään ei ole kahdesti).
   */
  async function daycareDoubles(profileId: UUID): Promise<{ estimates: Estimate[]; sessions: number }> {
    const all = await listEstimates(profileId);
    const types = new Map((await db.activityTypes.toArray()).map((t) => [t.id, t]));
    const sessions = live(await db.sessions.where('profileId').equals(profileId).toArray()).filter(isEstimateConfirmation);
    const hasDaycare = all.some((e) => e.category === 'daycare') || sessions.some((s) => types.get(s.activityTypeId)?.category === 'daycare');
    if (!hasDaycare) return { estimates: [], sessions: 0 };
    const estimates = all.filter((e) => e.category !== 'daycare' && isDaycareLabel(e.label));
    const stray = sessions.filter((s) => types.get(s.activityTypeId)?.category !== 'daycare' && isDaycareLabel(s.label));
    return { estimates, sessions: stray.length };
  }

  /**
   * Tuplan korjaus yhdellä painalluksella: muun kategorian päiväkotiarviot siirretään Päiväkotiin koko
   * historiaan (changeEstimateCategory: uudempi voittaa, vahvistukset mukaan), sitten jäljelle jääneet
   * muun kategorian päiväkotivahvistukset siirretään Päiväkotiin tai poistetaan, jos päivälle on jo
   * Päiväkoti-vahvistus. Tavalliset kirjatut kerrat eivät muutu.
   */
  async function mergeDaycareDoubles(profileId: UUID): Promise<{ estimates: number; moved: number; removed: number }> {
    const { estimates } = await daycareDoubles(profileId);
    let moved = 0;
    let removed = 0;
    for (const e of estimates) {
      const r = await changeEstimateCategory(e.id, 'daycare');
      moved += r.moved;
      removed += r.removed;
    }
    await db.transaction('rw', [db.sessions, db.activityTypes, db.estimates, db.meta], async () => {
      const types = new Map((await db.activityTypes.toArray()).map((t) => [t.id, t]));
      const target = await db.activityTypes.get(activityTypeId(ESTIMATE_DEFAULT_TYPE_KEY.daycare));
      if (!target) return;
      const sessions = live(await db.sessions.where('profileId').equals(profileId).toArray()).filter(isEstimateConfirmation);
      const daycareDates = new Set(sessions.filter((s) => types.get(s.activityTypeId)?.category === 'daycare').map((s) => s.date));
      const daycareEstimates = (await listEstimates(profileId)).filter((e) => e.category === 'daycare');
      for (const s of sessions) {
        if (types.get(s.activityTypeId)?.category === 'daycare' || !isDaycareLabel(s.label)) continue;
        // Tuplan "ei tänä päivänä" (0 min) päivänä, jolle Päiväkoti-arvio on voimassa: poistetaan.
        if (daycareDates.has(s.date) || (s.durationMin === 0 && daycareEstimates.some((e) => isEstimateValidOn(e, s.date)))) {
          await softDelete(db.sessions, s.id);
          removed++;
        } else {
          await db.sessions.put(await stamp({ ...s, activityTypeId: target.id, estimateConfirmed: true }));
          daycareDates.add(s.date);
          moved++;
        }
      }
    });
    return { estimates: estimates.length, moved, removed };
  }

  // ---------- päivämerkinnät ----------

  async function dayFlagsInRange(profileId: UUID, from: ISODate, to: ISODate): Promise<DayFlag[]> {
    const rows = await db.dayFlags
      .where('[profileId+date]')
      .between([profileId, from], [profileId, to], true, true)
      .toArray();
    return live(rows);
  }

  /** Yhden päivän merkintä; tunniste f:<profileId>:<date>, poistettu herätetään henkiin. */
  async function setDayFlag(profileId: UUID, date: ISODate, reason: DayFlagReason, skipPlans?: boolean): Promise<void> {
    const flag: DayFlag = await stamp({ id: dayFlagId(profileId, date), profileId, date, reason, ...(skipPlans && reason !== 'injured' ? { skipPlans: true } : {}) });
    await db.dayFlags.put(flag); // put tyhjentää mahdollisen deletedAt-arvon
  }

  async function clearDayFlag(profileId: UUID, date: ISODate): Promise<void> {
    const id = dayFlagId(profileId, date);
    const existing = await db.dayFlags.get(id);
    if (existing && !existing.deletedAt) await softDelete(db.dayFlags, id);
  }

  // ---------- uni (15.12.2026) ----------

  async function sleepInRange(profileId: UUID, from: ISODate, to: ISODate): Promise<SleepLog[]> {
    const rows = await db.sleepLogs.where('[profileId+date]').between([profileId, from], [profileId, to], true, true).toArray();
    return live(rows);
  }

  type SleepPatch = Partial<Pick<SleepLog, 'bedtime' | 'wake' | 'napMin' | 'energy'>>;

  /**
   * Päivän unirivin muutos: patchin undefined tyhjentää kentän. Jos rivistä ei jää mitään (ei yötä, päiväunia eikä
   * jaksamista), se poistetaan. Poistettu rivi herätetään henkiin putilla. Palauttaa edellisen tilan kumoamista varten.
   */
  async function saveSleep(profileId: UUID, date: ISODate, patch: SleepPatch): Promise<SleepPatch | null> {
    const id = sleepLogId(profileId, date);
    return db.transaction('rw', db.sleepLogs, db.meta, async () => {
      const cur = await db.sleepLogs.get(id);
      const alive = cur && !cur.deletedAt ? cur : undefined;
      const prev: SleepPatch | null = alive ? { bedtime: alive.bedtime, wake: alive.wake, napMin: alive.napMin, energy: alive.energy } : null;
      const merged: SleepPatch = { ...(prev ?? {}), ...patch };
      const fields = Object.fromEntries(Object.entries(merged).filter(([, v]) => v !== undefined && v !== '')) as SleepPatch;
      if (Object.keys(fields).length === 0) {
        if (alive) await softDelete(db.sleepLogs, id);
        return prev;
      }
      const row: SleepLog = await stamp({ id, profileId, date, ...fields });
      await db.sleepLogs.put(row);
      return prev;
    });
  }

  /** Kumoaa saveSleepin: palauttaa edellisen tilan (null = riviä ei ollut). */
  async function restoreSleep(profileId: UUID, date: ISODate, prev: SleepPatch | null): Promise<void> {
    await saveSleep(profileId, date, prev ?? { bedtime: undefined, wake: undefined, napMin: undefined, energy: undefined });
  }

  // ---------- poissaolojakso (24.12.2026; loukkaantuminen 24.11.2026) ----------

  /** Päivän sisältävä yhtenäinen poissaolojakso (domain/absence), tai null. */
  async function absenceAt(profileId: UUID, date: ISODate): Promise<AbsenceRun | null> {
    return absenceRunAt(await dayFlagsInRange(profileId, addDays(date, -MAX_ABSENCE_DAYS), addDays(date, MAX_ABSENCE_DAYS)), date);
  }

  /** Päivän sisältävä loukkaantumisjakso, tai null. */
  async function injuryAt(profileId: UUID, date: ISODate): Promise<InjuryRun | null> {
    const r = await absenceAt(profileId, date);
    return r?.reason === 'injured' ? { start: r.start, returnDate: r.returnDate } : null;
  }

  /**
   * Tallentaa jakson: päivät alusta paluuta edeltävään päivään merkitään samalla syyllä (aiempi merkintä korvautuu).
   * `prev` = muokattava aiempi jakso: sen päivät, jotka eivät ole uudessa jaksossa, vapautetaan. Lopuksi suunnitellut
   * kerrat ohitetaan tai avataan uudelleen (applyAbsenceSkips). Palauttaa muuttuneiden päivien aiemmat merkinnät
   * (restoreDayFlags).
   */
  async function setAbsence(profileId: UUID, run: AbsenceRun | null, prev?: AbsenceRun | null): Promise<DayFlagSnapshot> {
    noteLocalChange();
    const daysOf = (r: AbsenceRun | null | undefined) => (r && r.returnDate > r.start ? datesBetween(r.start, addDays(r.returnDate, -1)).slice(0, MAX_ABSENCE_DAYS) : []);
    const days = daysOf(run);
    const keep = new Set(days);
    const before: DayFlagSnapshot = [];
    const current = async (d: ISODate) => {
      const f = await db.dayFlags.get(dayFlagId(profileId, d));
      return f && !f.deletedAt ? f : undefined;
    };
    for (const d of daysOf(prev)) {
      if (keep.has(d)) continue;
      const f = await current(d);
      if (f?.reason !== prev!.reason) continue;
      before.push({ date: d, reason: f.reason, skipPlans: f.skipPlans });
      await softDelete(db.dayFlags, f.id);
    }
    for (const d of days) {
      const f = await current(d);
      if (f && f.reason === run!.reason && flagSkipsPlans(f) === (run!.skipPlans || run!.reason === 'injured')) continue;
      before.push({ date: d, reason: f?.reason, skipPlans: f?.skipPlans });
      await setDayFlag(profileId, d, run!.reason, run!.skipPlans);
    }
    await applyAbsenceSkips();
    return before;
  }

  /** Kumoaa setAbsencen: päivien aiemmat merkinnät takaisin (reason puuttuu = päivällä ei ollut merkintää). */
  async function restoreDayFlags(profileId: UUID, before: DayFlagSnapshot): Promise<void> {
    noteLocalChange();
    for (const b of before) {
      if (b.reason) await setDayFlag(profileId, b.date, b.reason, b.skipPlans);
      else await clearDayFlag(profileId, b.date);
    }
    await applyAbsenceSkips();
  }

  /** Loukkaantumisjakso alku- ja paluupäivällä (setAbsence). */
  async function setInjury(profileId: UUID, run: InjuryRun | null, prev?: InjuryRun | null): Promise<void> {
    const injured = (r?: InjuryRun | null): AbsenceRun | null => (r ? { ...r, reason: 'injured', skipPlans: true } : null);
    await setAbsence(profileId, injured(run), injured(prev));
  }

  /**
   * Poissaolojakson suunnitellut kerrat: avoimet kerrat ohitetaan jakson syyllä (loukkaantuneena aina, muuten jakson
   * valinnan mukaan), ja sovelluksen näin ohittamat avataan uudelleen, kun päivä ei enää kuulu jaksoon. Käsin
   * ohitettuihin ja käsin palautettuihin (reopenedAt merkinnän jälkeen) ei kosketa. Aikaleima johdetaan
   * päivämerkinnästä (uudempi versioista + 1 ms), joten molemmat laitteet tuottavat saman tietueen. Idempotentti.
   */
  async function applyAbsenceSkips(): Promise<number> {
    const flags = new Map((await db.dayFlags.toArray()).map((f) => [`${f.profileId}|${f.date}`, f]));
    let n = 0;
    for (const p of live(await db.plannedSessions.toArray())) {
      const f = flags.get(`${p.profileId}|${p.date}`);
      const reason = f && flagSkipsPlans(f) ? ABSENCE_SKIP_REASON[f.reason] : undefined;
      const stampOf = (): Pick<PlannedSession, 'updatedAt' | 'updatedBy'> => ({
        updatedAt: new Date(Math.max(Date.parse(p.updatedAt), f ? Date.parse(f.updatedAt) : 0) + 1).toISOString(),
        updatedBy: f?.updatedBy ?? p.updatedBy,
      });
      const auto = p.status === 'skipped' && p.autoSkipped;
      if (reason && ((p.status === 'open' && !(p.reopenedAt && p.reopenedAt > f!.updatedAt)) || (auto && p.skipReason !== reason))) {
        await db.plannedSessions.put({ ...p, status: 'skipped', skipReason: reason, autoSkipped: true, ...stampOf() });
        n++;
      } else if (auto && !reason) {
        const { skipReason: _r, autoSkipped: _a, ...rest } = p;
        await db.plannedSessions.put({ ...rest, status: 'open', ...stampOf() });
        n++;
      }
    }
    return n;
  }

  /** Sovelluksen omat ohitukset: ensin poissaolojaksot, sitten lomat (lomapäivän koululiikunta jää lomaksi). */
  async function applyAutoSkips(): Promise<number> {
    return (await applyAbsenceSkips()) + (await applyHolidaySkips());
  }

  // ---------- asetukset (synkronoituva rivi) ----------

  async function getSettings(): Promise<Settings> {
    const row = await db.settings.get(SETTINGS_ID);
    const d = DEFAULT_SETTINGS;
    if (!row || row.deletedAt) return { ...d, vigorousDayByAge: { ...d.vigorousDayByAge }, holidays: [] };
    // Uudet kentät oletuksineen (vanhemmissa riveissä niitä ei ole).
    return {
      vigorousDayMin: row.vigorousDayMin ?? d.vigorousDayMin,
      vigorousDayRule: row.vigorousDayRule ?? d.vigorousDayRule,
      vigorousDayByAge: { ...(row.vigorousDayByAge ?? d.vigorousDayByAge) },
      primaryView: row.primaryView ?? d.primaryView,
      backupReminderDays: row.backupReminderDays ?? d.backupReminderDays,
      holidays: (row.holidays ?? []).map((h) => ({ ...h })),
      publicHolidays: row.publicHolidays ?? d.publicHolidays,
    };
  }

  async function updateSettings(changes: Partial<Settings>): Promise<void> {
    const current = await getSettings();
    const row: SettingsRow = await stamp({ id: SETTINGS_ID, ...current, ...changes });
    await db.settings.put(row);
    if (changes.holidays || changes.publicHolidays !== undefined) await applyHolidaySkips();
  }

  // ---------- laite ----------

  // ---------- sekuntikellot (25.11.2026; laitekohtaisia, yksi kello profiilia kohden) ----------
  async function listStopwatches(): Promise<Stopwatch[]> {
    return (await getMeta<Stopwatch[]>('stopwatches')) ?? [];
  }
  async function saveStopwatch(sw: Stopwatch): Promise<void> {
    await db.transaction('rw', db.meta, async () => {
      // Paikka säilyy (tauko ja jatko eivät vaihda kellojen järjestystä).
      const list = await listStopwatches();
      const i = list.findIndex((x) => x.profileId === sw.profileId);
      await setMeta('stopwatches', i < 0 ? [...list, sw] : list.map((x, j) => (j === i ? sw : x)));
    });
  }
  async function removeStopwatch(profileId: UUID): Promise<void> {
    await db.transaction('rw', db.meta, async () => {
      const list = (await listStopwatches()).filter((x) => x.profileId !== profileId);
      await setMeta('stopwatches', list);
    });
  }

  async function getDeviceRole(): Promise<DeviceRole | undefined> {
    return getMeta<DeviceRole>('deviceRole');
  }
  async function setDeviceRole(role: DeviceRole): Promise<void> {
    await setMeta('deviceRole', role);
  }

  return {
    db,
    listCalendarNotes,
    saveCalendarNote,
    deleteCalendarNote,
    restoreCalendarNote,
    deleteCalendarNotes,
    restoreCalendarNotes,
    getMeta,
    setMeta,
    listStopwatches,
    saveStopwatch,
    removeStopwatch,
    deviceId,
    softDelete,
    initialize,
    alignTournamentArrivals,
    listProfiles,
    createProfile,
    updateProfile,
    setProfileArchived,
    listActivityTypes,
    hasFootballData,
    markDigestSeen,
    setGroupChangeSeen,
    getActivityType,
    updateActivityType,
    createActivityType,
    setTypeHidden,
    restoreActivityTypeDefaults,
    recalculableSessions,
    recalculateSessions,
    sessionsInRange,
    recentActivityTypeIds,
    recentLabels,
    createSession,
    updateSession,
    deleteSession,
    undoDelete,
    setPreviewNote,
    setResultNote,
    setResultTitle,
    setQuickRecordDone,
    quickDoneKeys,
    getTrainingSelf,
    setTrainingSelf,
    trainingsWithoutSelf,
    addTrainingSelfFrom,
    removeTrainingSelves,
    /** Pohjan suunnitelmat + lomapäivien koululiikunnan ohitus uusille kerroille. */
    ensurePlanned: async (profileId: UUID, through: ISODate, today: ISODate, only?: { from: ISODate }) => {
      const n = await planner.ensurePlanned(profileId, through, today, only);
      if (n) await applyAutoSkips();
      return n;
    },
    applyHolidaySkips,
    applyAbsenceSkips,
    absenceAt,
    setAbsence,
    restoreDayFlags,
    applyAutoSkips,
    injuryAt,
    setInjury,
    getPlannedThrough: planner.getPlannedThrough,
    listTemplateItems,
    createTemplateItem,
    updateTemplateItem,
    deleteTemplateItem,
    backfillTemplateItem,
    plansInRange,
    unconfirmedPlans,
    isPlanOpen,
    confirmPlanned,
    confirmMany,
    recordTournamentGame,
    recordGameResult,
    recordFriendlyDay,
    undoConfirm,
    skipPlanned,
    setSkipNote,
    updatePlannedOccurrence,
    reopenPlanned,
    listTeams,
    setSessionTeam,
    setSessionIntensity,
    trainingsWithoutTeam,
    assignTrainingsTeam,
    clearTrainingsTeam,
    inferTemplateTeams,
    listClubs,
    saveClub,
    saveClubLogo,
    rewriteTeamNames,
    renameClub,
    editSquad,
    setGameComment,
    saveTeam,
    setTeamArchived,
    listPlayers,
    playerCounts,
    savePlayer,
    deletePlayer,
    restorePlayer,
    ensureSelfPlayer,
    getLineup,
    planDates,
    lineupPlanIds,
    listSeasonLineups,
    listTeamLineups,
    listGameNotes,
    listTeamEvents,
    saveLineup,
    updateLineup,
    deleteLineup,
    listTacticBoards,
    saveTacticBoard,
    listTacticPlays,
    saveTacticPlay,
    deleteTacticBoard,
    restoreTacticBoard,
    listFixtures,
    calendarTrainings,
    createFixture,
    createPlannedOnce,
    updateFixture,
    normalizeFixtureOrder,
    syncCoachingFlags,
    deleteFixture,
    deletePlanned,
    restorePlanned,
    getFootballDetails,
    footballDetailsFor,
    saveFootballDetails,
    restoreTemplateItem,
    setFootballNote,
    footballNameSuggestions,
    listEstimates,
    foldEstimateOnlySessions,
    activeEstimates,
    saveEstimate,
    correctEstimate,
    endEstimate,
    changeEstimateCategory,
    daycareDoubles,
    mergeDaycareDoubles,
    addOpponent,
    removeOpponentMark,
    saveClubSquad,
    removeClubSquad,
    dayFlagsInRange,
    setDayFlag,
    clearDayFlag,
    sleepInRange,
    saveSleep,
    restoreSleep,
    getSettings,
    updateSettings,
    getDeviceRole,
    setDeviceRole,
  };
}

export type Repositories = ReturnType<typeof createRepositories>;

export const repo = createRepositories();
