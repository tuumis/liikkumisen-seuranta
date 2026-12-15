// Skeemamigraatiot (SPEC 10, "Tietokannan versiohallinta").
// Jokainen migraatio on puhdas funktio migrateVnToVn1(data). Samaa funktiota
// käyttävät sekä Dexien upgrade() että vanhan varmuuskopion tuonti.
// Versio 1 on lähtötaso, joten migraatioita ei vielä ole.

export const CURRENT_SCHEMA_VERSION = 8;

export const SYNCED_TABLES = [
  'profiles',
  'activityTypes',
  'estimates',
  'templateItems',
  'plannedSessions',
  'sessions',
  'footballDetails',
  'dayFlags',
  'settings',
  'teams',
  'fixtures',
  'clubs',
  'calendarNotes',
  'players',
  'lineups',
  'tacticBoards',
  'sleepLogs',
] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

export type TableData = Record<string, unknown[]>;

type Migration = (data: TableData) => TableData;

/**
 * v1 → v2: uudet taulut teams (omat joukkueet) ja fixtures (tulevat pelit ja turnaukset).
 * Olemassa oleva data ei muutu; jalkapallon lisätietojen uudet kentät (teamId, level) ovat valinnaisia.
 */
export function migrateV1ToV2(data: TableData): TableData {
  return { ...data, teams: data.teams ?? [], fixtures: data.fixtures ?? [] };
}

/** v2 → v3: uusi taulu clubs (seurojen logot joukkuekirjastossa). Olemassa oleva data ei muutu. */
export function migrateV2ToV3(data: TableData): TableData {
  return { ...data, clubs: data.clubs ?? [] };
}

/** v3 → v4: uusi taulu calendarNotes (arjen kalenterimerkinnät, 27.11.2026). Olemassa oleva data ei muutu. */
export function migrateV3ToV4(data: TableData): TableData {
  return { ...data, calendarNotes: data.calendarNotes ?? [] };
}

/** v4 → v5: uusi taulu players (joukkueen pelaajat valmentajalle, 1.12.2026). Olemassa oleva data ei muutu. */
export function migrateV4ToV5(data: TableData): TableData {
  return { ...data, players: data.players ?? [] };
}

/** v5 → v6: uusi taulu lineups (peluutussuunnitelmat, 1.12.2026). Olemassa oleva data ei muutu. */
export function migrateV5ToV6(data: TableData): TableData {
  return { ...data, lineups: data.lineups ?? [] };
}

/** v6 → v7: uusi taulu tacticBoards (taktiikkataulun tallennetut tilanteet, 2.12.2026). Olemassa oleva data ei muutu. */
export function migrateV6ToV7(data: TableData): TableData {
  return { ...data, tacticBoards: data.tacticBoards ?? [] };
}

/** v7 → v8: uusi taulu sleepLogs (unen seuranta, 15.12.2026). Olemassa oleva data ei muutu. */
export function migrateV7ToV8(data: TableData): TableData {
  return { ...data, sleepLogs: data.sleepLogs ?? [] };
}

/** MIGRATIONS[n] muuntaa version n datan versioksi n + 1. */
export const MIGRATIONS: Readonly<Record<number, Migration>> = Object.freeze({ 1: migrateV1ToV2, 2: migrateV2ToV3, 3: migrateV3ToV4, 4: migrateV4ToV5, 5: migrateV5ToV6, 6: migrateV6ToV7, 7: migrateV7ToV8 });

/** Ajaa ketjun fromVersion → CURRENT_SCHEMA_VERSION. */
export function migrateToCurrent(data: TableData, fromVersion: number): TableData {
  if (!Number.isInteger(fromVersion) || fromVersion < 1) throw new Error(`Tuntematon skeemaversio ${fromVersion}`);
  if (fromVersion > CURRENT_SCHEMA_VERSION) throw new Error('Päivitä sovellus tällä laitteella ensin');
  let out = data;
  for (let v = fromVersion; v < CURRENT_SCHEMA_VERSION; v++) {
    const m = MIGRATIONS[v];
    if (!m) throw new Error(`Migraatio v${v} → v${v + 1} puuttuu`);
    out = m(out);
  }
  return out;
}
