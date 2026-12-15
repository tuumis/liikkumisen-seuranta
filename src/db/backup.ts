// Varmuuskopio, tuonti, synkronointitiedostot ja poistot (SPEC 10, 11).
//
// Tuonti: jäsennys → zod-validointi → tarkistussumma → migraatio → kaikkien taulujen
// tyhjennys ja lisäys YHDESSÄ rw-transaktiossa. Mikä tahansa virhe perii transaktion,
// eikä data muutu. Yhdistäminen (synkronointi) samoin yhdessä transaktiossa.

import { canonicalJson, dataChecksum } from '../domain/checksum';
import { keyOf, mergeSnapshot, type MergeResult } from '../domain/merge';
import { CURRENT_SCHEMA_VERSION, migrateToCurrent, SYNCED_TABLES, type SyncedTable } from '../domain/migrations';
import { backupFileSchema, fileHeaderSchema, syncFileSchema } from '../domain/schemas';
import type { DeviceId, MetaRow, SyncFields, Timestamp, UUID } from '../domain/types';
import { APP_VERSION, BACKUP_FORMAT, SYNC_FORMAT } from '../domain/version';
import { nowTimestamp, raiseClock } from './clock';
import type { AppDB } from './schema';

export type DeviceRole = 'pc' | 'phone';
type Rows = Record<string, unknown>[];
type TableMap = Partial<Record<SyncedTable, Rows>>;

/** Laitekohtaiset meta-avaimet, jotka säilyvät tuonnissa (vahvistettu tulkinta). */
export const DEVICE_META_KEYS = [
  'deviceId',
  'deviceRole',
  'syncFolderHandle',
  'lastSyncAt',
  'lastSyncRunAt',
  'lastSentAt',
  'lastIncomingExportedAt',
  'phoneFileReadAt',
  'deliveredKeys',
  'pendingThere',
  'autoBackupAt',
  'stopwatches',
  'clockSkew',
];
/** Ei voi tallentaa JSONiin (kahva) tai kuuluu vain tälle laitteelle (käynnissä olevat sekuntikellot). */
const NON_EXPORTABLE_META = ['syncFolderHandle', 'stopwatches'];

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  appVersion: string;
  exportedAt: Timestamp;
  checksum: string;
  data: TableMap & { meta: MetaRow[] };
}

export interface SyncFile {
  format: typeof SYNC_FORMAT;
  schemaVersion: number;
  appVersion: string;
  exportedAt: Timestamp;
  checksum: string;
  deviceId: DeviceId;
  deviceRole: DeviceRole;
  data: TableMap;
}

export class ImportError extends Error {}

/** Kellovaroituksen raja: toisen laitteen aikaleimat yli 10 min tämän laitteen kelloa edellä. */
export const CLOCK_WARN_MS = 10 * 60_000;

/** Havaittu kellojen ero (meta clockSkew): toisen laitteen kello minuutteina edellä ja havaintohetki. */
export interface ClockSkew {
  aheadMin: number;
  at: Timestamp;
}

/** Uusin aikaleima tiedoston tietueista (valinnaisesti vain annetun laitteen muutoksista). */
function maxUpdatedAt(data: TableMap, by?: DeviceId): Timestamp | undefined {
  let max = '';
  for (const rows of Object.values(data)) {
    for (const r of rows ?? []) {
      const u = r.updatedAt;
      if (typeof u === 'string' && u > max && (!by || r.updatedBy === by)) max = u;
    }
  }
  return max || undefined;
}

/**
 * Toisen laitteen kello edellä (minuutteina), jos sen omat aikaleimat ovat yli 10 min tämän laitteen kelloa
 * edellä; muuten undefined. Jäljessä olevaa kelloa ei voi erottaa vanhasta tiedostosta, joten se havaitaan
 * toisella laitteella sen yhdistäessä tämän laitteen tiedoston.
 */
export function clockAheadMinutes(exportedAt: Timestamp, data: TableMap, device: DeviceId, now = Date.now()): number | undefined {
  const own = [exportedAt, maxUpdatedAt(data, device)].filter((x): x is Timestamp => !!x).sort().pop();
  const ahead = own ? Date.parse(own) - now : 0;
  return ahead > CLOCK_WARN_MS ? Math.round(ahead / 60_000) : undefined;
}

const tables = (db: AppDB) => SYNCED_TABLES.map((t) => db.table(t));

async function readSynced(db: AppDB): Promise<TableMap> {
  const out: TableMap = {};
  for (const t of SYNCED_TABLES) out[t] = (await db.table(t).toArray()) as Rows;
  return out;
}

const getMeta = async <T>(db: AppDB, key: string) => (await db.meta.get(key))?.value as T | undefined;

// ---------- vienti ----------

export async function buildBackup(db: AppDB): Promise<BackupFile> {
  // Luku yhdessä transaktiossa (yhtenäinen tilannekuva); tarkistussumma vasta sen jälkeen,
  // koska crypto.subtle-lupaus sulkisi Dexie-transaktion ennenaikaisesti.
  const data = await db.transaction('r', [...tables(db), db.meta], async () => {
    const synced = await readSynced(db);
    const meta = (await db.meta.toArray()).filter((m) => !NON_EXPORTABLE_META.includes(m.key));
    return { ...synced, meta };
  });
  return {
    format: BACKUP_FORMAT,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: nowTimestamp(),
    checksum: await dataChecksum(data),
    data,
  };
}

/** Synkronointitiedosto: kaikki synkronoitavat taulut poistomerkintöineen täytenä tilannekuvana. */
export async function buildSyncFile(db: AppDB, deviceId: DeviceId, deviceRole: DeviceRole): Promise<SyncFile> {
  const data = await db.transaction('r', tables(db), () => readSynced(db));
  return {
    format: SYNC_FORMAT,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: nowTimestamp(),
    checksum: await dataChecksum(data),
    deviceId,
    deviceRole,
    data,
  };
}

export const toJson = (f: BackupFile | SyncFile) => JSON.stringify(f, null, 1);

// ---------- jäsennys ja tarkistus ----------

export type FileKind = 'backup' | 'sync' | 'other-json' | 'not-json';

/**
 * Tunnistaa tiedoston tyypin sisällöstä (ei tiedostonimestä): iOS voi nimetä tiedoston uudelleen
 * tai käyttäjä voi valita synkronointitiedoston varmuuskopion sijaan.
 */
export function detectFileKind(text: string): FileKind {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, '').trim());
  } catch {
    return 'not-json';
  }
  const format = (raw as { format?: unknown } | null)?.format;
  return format === BACKUP_FORMAT ? 'backup' : format === SYNC_FORMAT ? 'sync' : 'other-json';
}

/** Selkeä virheilmoitus tunnistetun tyypin mukaan. */
export function wrongFileMessage(kind: FileKind, text: string): string {
  if (kind === 'not-json') {
    const start = text.trim().slice(0, 20).toLowerCase();
    const wrapped = start.startsWith('<') || start.includes('bplist');
    return wrapped
      ? 'Tiedosto ei ole JSON-tiedosto: se näyttää tallentuneen verkkosivuna tai iOS-arkistona. Vie varmuuskopio uudelleen ja valitse jakovalikosta "Tallenna Tiedostoihin".'
      : 'Tiedosto ei ole JSON-tiedosto (esim. CSV-vienti ei käy tuontiin). Valitse liikkumisseuranta-varmuuskopio-….json tai liikkuminen.json.';
  }
  return 'Tiedosto on JSON-muodossa, mutta se ei ole liikkumisseurannan varmuuskopio eikä synkronointitiedosto.';
}

async function parse<T extends 'backup' | 'sync'>(text: string, kind: T): Promise<T extends 'backup' ? BackupFile : SyncFile> {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, '').trim());
  } catch {
    throw new ImportError('Tiedosto ei ole kelvollinen JSON-tiedosto.');
  }
  const header = fileHeaderSchema.safeParse(raw);
  const expected = kind === 'backup' ? BACKUP_FORMAT : SYNC_FORMAT;
  if (!header.success || header.data.format !== expected) {
    throw new ImportError(kind === 'backup' ? 'Tiedosto ei ole liikkumisseurannan varmuuskopio.' : 'Tiedosto ei ole liikkumisseurannan synkronointitiedosto.');
  }
  if (header.data.schemaVersion > CURRENT_SCHEMA_VERSION) throw new ImportError('Päivitä sovellus tällä laitteella ensin');

  const parsed = (kind === 'backup' ? backupFileSchema : syncFileSchema).safeParse(raw);
  if (!parsed.success) throw new ImportError('Tiedoston sisältö ei ole kelvollinen.');

  // Tarkistussumma alkuperäisestä data-osasta (ennen oletusarvojen lisäystä).
  const rawData = (raw as { data: unknown }).data;
  if ((await dataChecksum(rawData)) !== parsed.data.checksum) {
    throw new ImportError('Tarkistussumma ei täsmää: tiedostoa on muutettu tai se on vioittunut. Tietoja ei tuotu.');
  }

  const file = parsed.data as unknown as { schemaVersion: number; data: Record<string, unknown[]> };
  const migrated = migrateToCurrent(file.data, file.schemaVersion);
  return { ...file, schemaVersion: CURRENT_SCHEMA_VERSION, data: migrated } as never;
}

export const parseBackup = (text: string) => parse(text, 'backup');
export const parseSyncFile = (text: string) => parse(text, 'sync');

// ---------- varmuuskopion tuonti (korvaa kaiken) ----------

/**
 * @param onSafetyBackup kutsutaan nykytilan varmuuskopiolla ENNEN tuontia (C4); virhe keskeyttää tuonnin.
 * Käyttöliittymä käyttää importWithSafetyCopy-funktiota, joka tuo vain tallennetun turvakopion jälkeen.
 */
export async function importBackup(db: AppDB, text: string, onSafetyBackup: (current: BackupFile) => void | Promise<void>): Promise<BackupFile> {
  const file = await parseBackup(text);
  await onSafetyBackup(await buildBackup(db));
  await db.transaction('rw', [...tables(db), db.meta], async () => {
    const keep = (await db.meta.bulkGet(DEVICE_META_KEYS)).filter((m): m is MetaRow => !!m);
    for (const t of SYNCED_TABLES) {
      await db.table(t).clear();
      const rows = (file.data as TableMap)[t] ?? [];
      if (rows.length) await db.table(t).bulkAdd(rows);
    }
    await db.meta.clear();
    const meta = (file.data.meta ?? []).filter((m) => !DEVICE_META_KEYS.includes(m.key));
    if (meta.length) await db.meta.bulkAdd(meta);
    if (keep.length) await db.meta.bulkPut(keep);
    await db.meta.put({ key: 'schemaVersion', value: CURRENT_SCHEMA_VERSION });
  });
  raiseClock(maxUpdatedAt(file.data as TableMap));
  return file;
}

/** Tiedoston tallennuksen tulos (fileIO.saveFile). */
export type SaveResult = 'shared' | 'downloaded' | 'cancelled';

export const SAFETY_CANCELLED = 'Varmuuskopiota nykyisistä tiedoista ei tallennettu, joten tietoja ei tuotu. Mitään ei muutettu.';
export const SAFETY_STALE = 'Tiedot muuttuivat sen jälkeen, kun tiedosto valittiin (esim. synkronointi). Mitään ei tuotu: valitse tiedosto uudelleen.';

/** Käyttäjän tietojen tarkistussumma (laitekohtainen meta ei vaikuta). */
const userDataChecksum = (f: BackupFile) => dataChecksum(Object.fromEntries(Object.entries(f.data).filter(([k]) => k !== 'meta')));

/**
 * Varmuuskopion tuonti turvakopion kautta (1.12.2026, auditoinnin H1). Nykytila `safety` tallennetaan ensin
 * (`save`); jos tallennus perutaan tai epäonnistuu, tuontia ei tehdä. Jos tiedot ovat muuttuneet turvakopion
 * luonnin jälkeen (esim. synkronointi), tuonti keskeytetään, jotta turvakopio vastaa korvattavaa tilaa.
 */
export async function importWithSafetyCopy(
  db: AppDB,
  text: string,
  safety: BackupFile,
  save: (f: BackupFile) => Promise<SaveResult>,
): Promise<{ file: BackupFile; saved: Exclude<SaveResult, 'cancelled'> }> {
  const saved = await save(safety);
  if (saved === 'cancelled') throw new ImportError(SAFETY_CANCELLED);
  const expected = await userDataChecksum(safety);
  const file = await importBackup(db, text, async (now) => {
    if ((await userDataChecksum(now)) !== expected) throw new ImportError(SAFETY_STALE);
  });
  return { file, saved };
}

// ---------- synkronointi ----------

export interface MergeSummary extends MergeResult {
  incomingDevice: DeviceId;
  incomingRole: DeviceRole;
  incomingExportedAt: Timestamp;
  /** Toisen laitteen kello edellä (min), jos ero on yli 10 min (1.12.2026). */
  clockAheadMin?: number;
}

/** Yhdistää toisen laitteen tiedoston yhdessä rw-transaktiossa. */
export async function mergeSyncFile(db: AppDB, text: string, thisDevice: DeviceId): Promise<MergeSummary> {
  const file = await parseSyncFile(text);
  return db.transaction('rw', [...tables(db), db.meta], async () => {
    const local = await readSynced(db);
    const lastSyncAt = await getMeta<Timestamp>(db, 'lastSyncAt');
    const result = mergeSnapshot(local as never, file.data as never, { thisDevice, incomingDevice: file.deviceId, lastSyncAt });
    for (const [t, rows] of Object.entries(result.writes)) await db.table(t).bulkPut(rows!);
    // Kello tiedoston uusimman muutoksen yli ennen lastSyncAt-aikaa: tämän jälkeiset muokkaukset voittavat (M1).
    raiseClock(maxUpdatedAt(file.data as TableMap));
    const other = file.deviceId !== thisDevice;
    const clockAheadMin = other ? clockAheadMinutes(file.exportedAt, file.data as TableMap, file.deviceId) : undefined;
    if (clockAheadMin) await db.meta.put({ key: 'clockSkew', value: { aheadMin: clockAheadMin, at: new Date().toISOString() } satisfies ClockSkew });
    else if (other) await db.meta.delete('clockSkew');
    await db.meta.bulkPut([
      { key: 'lastSyncAt', value: nowTimestamp() },
      { key: 'lastIncomingExportedAt', value: file.exportedAt },
    ]);
    if (other) await acknowledgeDelivered(db, file.data as TableMap, thisDevice);
    return { ...result, incomingDevice: file.deviceId, incomingRole: file.deviceRole, incomingExportedAt: file.exportedAt, ...(clockAheadMin ? { clockAheadMin } : {}) };
  });
}

/**
 * Yhdistää varmuuskopion tiedot nykyisiin (ei korvaa): samat säännöt kuin synkronoinnissa.
 * Käytetään, kun "Päivitä PC:ltä" -toiminnossa valitaan varmuuskopio synkronointitiedoston sijaan.
 */
export async function mergeBackupFile(db: AppDB, text: string, thisDevice: DeviceId): Promise<MergeSummary> {
  const file = await parseBackup(text);
  const incoming: TableMap = {};
  for (const t of SYNCED_TABLES) incoming[t] = (file.data as TableMap)[t] ?? [];
  return db.transaction('rw', [...tables(db), db.meta], async () => {
    const local = await readSynced(db);
    const result = mergeSnapshot(local as never, incoming as never, { thisDevice, incomingDevice: 'backup' });
    for (const [t, rows] of Object.entries(result.writes)) await db.table(t).bulkPut(rows!);
    raiseClock(maxUpdatedAt(incoming));
    return { ...result, incomingDevice: 'backup', incomingRole: 'pc' as const, incomingExportedAt: file.exportedAt };
  });
}

/** Yhdistää kumman tahansa tiedostotyypin; muu sisältö hylätään selkeällä viestillä. */
export async function mergeAnyFile(db: AppDB, text: string, thisDevice: DeviceId): Promise<MergeSummary & { kind: 'backup' | 'sync' }> {
  const kind = detectFileKind(text);
  if (kind === 'sync') return { ...(await mergeSyncFile(db, text, thisDevice)), kind };
  if (kind === 'backup') return { ...(await mergeBackupFile(db, text, thisDevice)), kind };
  throw new ImportError(wrongFileMessage(kind, text));
}

const SYNC_KEYS = new Set(['updatedAt', 'updatedBy', 'createdAt']);
/** Sama sisältö synkronointikenttiä lukuun ottamatta (esim. molemmilla laitteilla luotu sama viikkorytmin kerta). */
function sameContent(a: Record<string, unknown>, b: Record<string, unknown>): boolean {
  const strip = (r: Record<string, unknown>) => Object.fromEntries(Object.entries(r).filter(([k]) => !SYNC_KEYS.has(k)));
  return canonicalJson(strip(a)) === canonicalJson(strip(b));
}

type PendingRow = SyncFields & Record<string, unknown>;
/** Odottava tämän laitteen muutos. */
export interface PendingChange {
  table: SyncedTable;
  key: string;
  row: PendingRow;
  /** Viimeksi tuodun toisen laitteen tiedoston versio samasta tietueesta (erittelyä varten). */
  there?: PendingThere;
}

/** Toisen laitteen tiedoston tila tietueelle: puuttuu, poistettu tai olemassa (suunnitelmalla tila). */
export interface PendingThere {
  state: 'missing' | 'deleted' | 'open' | 'done' | 'skipped' | 'present';
  updatedAt?: Timestamp;
}

/** Kuitatun muutoksen tunniste: sama tietue samassa versiossa (uusi muokkaus on taas odottava). */
const deliveredKey = (t: SyncedTable, key: string, updatedAt: Timestamp) => `${t}|${key}|${updatedAt}`;

/** Tämän laitteen muutokset lastSentAt-ajan jälkeen (ennen kuittauksia). */
async function ownChangesSince(db: AppDB, thisDevice: DeviceId): Promise<PendingChange[]> {
  const since = (await getMeta<Timestamp>(db, 'lastSentAt')) ?? '';
  const out: PendingChange[] = [];
  for (const t of SYNCED_TABLES) {
    const rows = (await db
      .table(t)
      .where('updatedAt')
      .above(since)
      .filter((r: SyncFields) => r.updatedBy === thisDevice)
      .toArray()) as PendingRow[];
    for (const row of rows) out.push({ table: t, key: keyOf(t, row), row });
  }
  return out;
}

/**
 * Toisen laitteen tiedoston tuonnin jälkeen (puhelin: "Päivitä PC:ltä"): tämän laitteen odottavat muutokset,
 * jotka tiedostossa jo ovat, kuitataan siirretyiksi. Perillä on muutos, jonka toisella laitteella on
 * sama tai uudempi versio, sama sisältö (eri aikaleimat) tai joka on poistettu molemmilla; samoin poisto
 * tietueesta, jota toisella laitteella ei ole koskaan ollut (esim. puhelimen luoma ja heti siivoama kerta).
 * lastSentAt siirtyy enintään vanhimpaan puuttuvaan asti; sen jälkeiset perillä olevat muistetaan
 * tietuekohtaisesti (deliveredKeys), joten yksi puuttuva muutos ei pidä kaikkia myöhempiä odottamassa.
 */
async function acknowledgeDelivered(db: AppDB, incoming: TableMap, thisDevice: DeviceId): Promise<void> {
  const since = (await getMeta<Timestamp>(db, 'lastSentAt')) ?? '';
  const pending = await ownChangesSince(db, thisDevice);
  const index = new Map<SyncedTable, Map<string, PendingRow>>();
  const there = (t: SyncedTable) => {
    let m = index.get(t);
    if (!m) index.set(t, (m = new Map(((incoming[t] ?? []) as PendingRow[]).map((r) => [keyOf(t, r), r]))));
    return m;
  };
  const delivered: PendingChange[] = [];
  const info: Record<string, PendingThere> = {};
  let firstMissing: Timestamp | undefined;
  for (const p of pending) {
    const r = p.row;
    const inc = there(p.table).get(p.key);
    const ok = inc ? inc.updatedAt >= r.updatedAt || (!!inc.deletedAt && !!r.deletedAt) || sameContent(inc, r) : !!r.deletedAt;
    if (ok) delivered.push(p);
    else {
      if (!firstMissing || r.updatedAt < firstMissing) firstMissing = r.updatedAt;
      const status = inc?.status;
      info[`${p.table}|${p.key}`] = !inc
        ? { state: 'missing' }
        : { state: inc.deletedAt ? 'deleted' : status === 'open' || status === 'done' || status === 'skipped' ? status : 'present', updatedAt: inc.updatedAt };
    }
  }
  await db.meta.put({ key: 'pendingThere', value: info });
  // Kaikki perillä: nykyhetki tai uusin kuitattu (jos kello on ollut edellä), muuten viimeinen ennen puuttuvaa.
  const times = delivered.map((p) => p.row.updatedAt);
  const upTo = firstMissing ? times.filter((ts) => ts < firstMissing!).sort().pop() : delivered.length ? [nowTimestamp(), ...times].sort().pop() : undefined;
  const mark = upTo && upTo > since ? upTo : since;
  if (mark !== since) await db.meta.put({ key: 'lastSentAt', value: mark });
  const rest = delivered.filter((p) => p.row.updatedAt > mark).map((p) => deliveredKey(p.table, p.key, p.row.updatedAt));
  await db.meta.put({ key: 'deliveredKeys', value: rest });
}

/** Odottavat muutokset: tämän laitteen muutokset edellisen "Lähetä PC:lle" jälkeen, joita toisella laitteella ei vielä ole. */
export async function pendingChanges(db: AppDB, thisDevice: DeviceId): Promise<PendingChange[]> {
  const done = new Set((await getMeta<string[]>(db, 'deliveredKeys')) ?? []);
  const info = (await getMeta<Record<string, PendingThere>>(db, 'pendingThere')) ?? {};
  return (await ownChangesSince(db, thisDevice))
    .filter((p) => !done.has(deliveredKey(p.table, p.key, p.row.updatedAt)))
    .map((p) => ({ ...p, there: info[`${p.table}|${p.key}`] }));
}

/** Odottavien kirjausten määrä (Lähetä PC:lle -palkki). */
export async function pendingCount(db: AppDB, thisDevice: DeviceId): Promise<number> {
  const done = (await getMeta<string[]>(db, 'deliveredKeys')) ?? [];
  if (done.length) return (await pendingChanges(db, thisDevice)).length;
  // Nopea polku: ei tietuekohtaisia kuittauksia.
  const since = (await getMeta<Timestamp>(db, 'lastSentAt')) ?? '';
  let n = 0;
  for (const t of SYNCED_TABLES) {
    n += await db
      .table(t)
      .where('updatedAt')
      .above(since)
      .filter((r: SyncFields) => r.updatedBy === thisDevice)
      .count();
  }
  return n;
}

/** Muuttuneet tietueet (mikä tahansa laite) annetun ajan jälkeen; automaattisen synkronoinnin tarve. */
export async function changedSince(db: AppDB, since: Timestamp): Promise<number> {
  let n = 0;
  for (const t of SYNCED_TABLES) n += await db.table(t).where('updatedAt').above(since).count();
  return n;
}

export async function markSent(db: AppDB): Promise<void> {
  await db.meta.bulkPut([
    { key: 'lastSentAt', value: nowTimestamp() },
    { key: 'deliveredKeys', value: [] },
    { key: 'pendingThere', value: {} },
  ]);
}

// ---------- poistot (SPEC 11) ----------

/** "Tyhjennä kaikki tiedot": kaikki taulut tällä laitteella (vahvistettu: vain tämä laite). */
export async function clearAll(db: AppDB): Promise<void> {
  await db.transaction('rw', [...tables(db), db.meta], async () => {
    for (const t of [...SYNCED_TABLES, 'meta']) await db.table(t).clear();
  });
}

/**
 * "Poista profiili ja kaikki sen tiedot": tietueet korvataan tyhjennetyillä poistomerkinnöillä
 * (vain avain ja synkronointikentät), jotta poisto siirtyy myös toiselle laitteelle eikä
 * sisältöä jää talteen (vahvistettu tulkinta).
 */
export async function purgeProfile(db: AppDB, profileId: UUID, deviceId: DeviceId): Promise<number> {
  return db.transaction('rw', [...tables(db), db.meta], async () => {
    const ts = nowTimestamp();
    const stub = { updatedAt: ts, updatedBy: deviceId, deletedAt: ts };
    let n = 0;
    const purge = async (table: SyncedTable, ids: string[], key: 'id' | 'sessionId' | 'plannedSessionId' = 'id') => {
      if (!ids.length) return;
      await db.table(table).bulkPut(ids.map((id) => ({ [key]: id, ...stub })));
      n += ids.length;
    };
    const ownIds = async (table: SyncedTable) =>
      (await db.table(table).toArray()).filter((r: { profileId?: string }) => r.profileId === profileId).map((r: { id: string }) => r.id);

    const sessionIds = await ownIds('sessions');
    const football = (await db.footballDetails.bulkGet(sessionIds)).filter(Boolean).map((d) => d!.sessionId);
    await purge('footballDetails', football, 'sessionId');
    await purge('sessions', sessionIds);
    const planIds = await ownIds('plannedSessions');
    const fixtures = (await db.fixtures.bulkGet(planIds)).filter(Boolean).map((f) => f!.plannedSessionId);
    await purge('fixtures', fixtures, 'plannedSessionId');
    // Kalenterimerkinnöistä vain profiilin omat; koko perheen merkinnät jäävät (27.11.2026).
    for (const t of ['estimates', 'templateItems', 'plannedSessions', 'dayFlags', 'teams', 'calendarNotes', 'players', 'tacticBoards', 'sleepLogs'] as const) await purge(t, await ownIds(t));
    const lineups = (await db.lineups.toArray()).filter((r) => r.profileId === profileId).map((r) => r.plannedSessionId);
    await purge('lineups', lineups, 'plannedSessionId');
    await purge('profiles', [profileId]);
    await db.meta.delete(`plannedThrough:${profileId}`);
    return n;
  });
}
