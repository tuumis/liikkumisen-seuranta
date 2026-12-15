// Dexie-skeema (SPEC 6). Olemassa olevaa db.version(n)-määrittelyä ei koskaan
// muuteta: muutos on aina uusi versio, jossa on upgrade() (SPEC 10).
//
// Versio 1 = SPECin skeema + updatedAt-indeksi jokaiseen synkronoitavaan
// tauluun (SPEC 6: "Dexie-skeemaan lisätään jokaiseen synkronoitavaan tauluun
// indeksi updatedAt"). Huom: IndexedDB ei indeksoi boolean-arvoja, joten
// indeksejä `archived` ja `active` ei käytetä hakuihin; repositoriot suodattavat
// ne muistissa.

import { Dexie, type EntityTable } from 'dexie';
import { DEMO, DEMO_DB_NAME } from '../demo/demoMode';
import type {
  ActivityType,
  CalendarNote,
  Club,
  DayFlag,
  Estimate,
  Fixture,
  FootballDetails,
  Lineup,
  TacticBoard,
  MetaRow,
  PlannedSession,
  Player,
  Profile,
  Session,
  SettingsRow,
  SleepLog,
  Team,
  TemplateItem,
} from '../domain/types';

export const DB_NAME = 'liikkumisseuranta';

export class AppDB extends Dexie {
  profiles!: EntityTable<Profile, 'id'>;
  activityTypes!: EntityTable<ActivityType, 'id'>;
  estimates!: EntityTable<Estimate, 'id'>;
  templateItems!: EntityTable<TemplateItem, 'id'>;
  plannedSessions!: EntityTable<PlannedSession, 'id'>;
  sessions!: EntityTable<Session, 'id'>;
  footballDetails!: EntityTable<FootballDetails, 'sessionId'>;
  dayFlags!: EntityTable<DayFlag, 'id'>;
  settings!: EntityTable<SettingsRow, 'id'>;
  teams!: EntityTable<Team, 'id'>;
  fixtures!: EntityTable<Fixture, 'plannedSessionId'>;
  clubs!: EntityTable<Club, 'id'>;
  calendarNotes!: EntityTable<CalendarNote, 'id'>;
  players!: EntityTable<Player, 'id'>;
  lineups!: EntityTable<Lineup, 'plannedSessionId'>;
  tacticBoards!: EntityTable<TacticBoard, 'id'>;
  sleepLogs!: EntityTable<SleepLog, 'id'>;
  meta!: EntityTable<MetaRow, 'key'>;

  constructor(name = DB_NAME) {
    super(name);
    this.version(1).stores({
      profiles: 'id, archived, sortOrder, updatedAt',
      activityTypes: 'id, &key, category, archived, updatedAt',
      estimates: 'id, profileId, [profileId+category], updatedAt',
      templateItems: 'id, profileId, active, updatedAt',
      plannedSessions: 'id, profileId, status, [profileId+date], &[templateItemId+date], updatedAt',
      sessions: 'id, activityTypeId, [profileId+date], &plannedSessionId, updatedAt',
      footballDetails: 'sessionId, updatedAt',
      dayFlags: 'id, &[profileId+date], updatedAt',
      settings: 'id, updatedAt',
      meta: 'key',
    });
    // Versio 2: joukkueet ja pelikalenteri. Uudet taulut alkavat tyhjinä, joten upgrade ei muuta
    // olemassa olevaa dataa (migrateV1ToV2 tekee saman varmuuskopion tuonnissa).
    this.version(2)
      .stores({
        teams: 'id, profileId, updatedAt',
        fixtures: 'plannedSessionId, updatedAt',
      })
      .upgrade(async (tx) => {
        await tx.table('meta').put({ key: 'schemaVersion', value: 2 });
      });
    // Versio 3: seurat (logot joukkuekirjastoon). Uusi taulu alkaa tyhjänä (migrateV2ToV3).
    this.version(3)
      .stores({ clubs: 'id, updatedAt' })
      .upgrade(async (tx) => {
        await tx.table('meta').put({ key: 'schemaVersion', value: 3 });
      });
    // Versio 4: kalenterimerkinnät (27.11.2026). Uusi taulu alkaa tyhjänä (migrateV3ToV4).
    this.version(4)
      .stores({ calendarNotes: 'id, date, updatedAt' })
      .upgrade(async (tx) => {
        await tx.table('meta').put({ key: 'schemaVersion', value: 4 });
      });
    // Versio 5: joukkueen pelaajat valmentajalle (1.12.2026). Uusi taulu alkaa tyhjänä (migrateV4ToV5).
    this.version(5)
      .stores({ players: 'id, teamId, profileId, updatedAt' })
      .upgrade(async (tx) => {
        await tx.table('meta').put({ key: 'schemaVersion', value: 5 });
      });
    // Versio 6: peluutussuunnitelmat (1.12.2026). Uusi taulu alkaa tyhjänä (migrateV5ToV6).
    this.version(6)
      .stores({ lineups: 'plannedSessionId, profileId, updatedAt' })
      .upgrade(async (tx) => {
        await tx.table('meta').put({ key: 'schemaVersion', value: 6 });
      });
    // Versio 7: taktiikkataulun tallennetut tilanteet (2.12.2026). Uusi taulu alkaa tyhjänä (migrateV6ToV7).
    this.version(7)
      .stores({ tacticBoards: 'id, teamId, profileId, updatedAt' })
      .upgrade(async (tx) => {
        await tx.table('meta').put({ key: 'schemaVersion', value: 7 });
      });
    // Versio 8: uni (15.12.2026). Uusi taulu alkaa tyhjänä (migrateV7ToV8).
    this.version(8)
      .stores({ sleepLogs: 'id, &[profileId+date], updatedAt' })
      .upgrade(async (tx) => {
        await tx.table('meta').put({ key: 'schemaVersion', value: 8 });
      });
  }
}

/** Esimerkkitilassa (demo/demoMode) käytetään erillistä tietokantaa; omat tiedot eivät muutu. */
export const db = new AppDB(DEMO ? DEMO_DB_NAME : DB_NAME);
