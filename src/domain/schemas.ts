// zod-skeemat varmuuskopion ja synkronointitiedoston tuonnille (SPEC 10).
// looseObject säilyttää tuntemattomat kentät, jotta tuonti ei muuta dataa (tarkistussumma).
// Tyhjennetty poistomerkintä sisältää vain tunnisteen ja synkronointikentät.

import { z } from 'zod';
import { isISODate } from './dates';

const iso = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const ts = z.string().min(1);
const sync = { updatedAt: ts, updatedBy: z.string().min(1), deletedAt: ts.optional() };
const shares = z.object({ light: z.number().min(0).max(1), moderate: z.number().min(0).max(1), vigorous: z.number().min(0).max(1) });
const minutes = z.object({ light: z.number().min(0), moderate: z.number().min(0), vigorous: z.number().min(0) });
/** Pienennetty kuva (lisäys 16): vain base64-kuva-data-URL, ei ulkoisia osoitteita. */
const photo = z.string().max(300_000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/);
const category = z.enum(['hobby', 'school_pe', 'school_recess', 'daycare', 'commute', 'self_directed', 'family', 'other']);
const homeAway = z.enum(['home', 'away']);
// Viikkorytmin teho (26.11.2026): tuntematon arvo (uudempi versio) luetaan lajin arvioksi.
const preset = z.enum(['light', 'moderate', 'vigorous']).optional().catch(undefined);

/** Tyhjennetty poistomerkintä (profiilin poisto): vain avain ja synkronointikentät. */
const tombstone = (key: 'id' | 'sessionId' | 'plannedSessionId') => z.looseObject({ [key]: z.string().min(1), updatedAt: ts, updatedBy: z.string().min(1), deletedAt: ts });

const either = <T extends z.ZodType>(full: T, key: 'id' | 'sessionId' | 'plannedSessionId' = 'id') => z.union([full, tombstone(key)]);

export const profileSchema = either(
  z.looseObject({
    id: z.string().min(1),
    name: z.string(),
    kind: z.enum(['child', 'adult']),
    birthYear: z.number().int(),
    birthMonth: z.number().int().min(1).max(12),
    schoolStart: z.object({ year: z.number().int(), month: z.number().int().min(1).max(12) }).optional(),
    groupOverride: z.enum(['early_years', 'school_age', 'adult']).optional(),
    color: z.string(),
    photo: photo.optional(),
    trackingStart: iso.optional(),
    football: z.boolean().optional(),
    sleep: z.boolean().optional(),
    // Unirytmi (1.1.213): virheellinen rytmi luetaan puuttuvaksi, ei hylkää profiilia.
    sleepRhythm: z
      .object({
        days: z.array(z.object({ bedtime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), wake: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), napMin: z.number().int().min(0).max(600).optional() })).length(7),
        perDay: z.boolean().optional(),
      })
      .optional()
      .catch(undefined),
    sleepPrepMin: z.number().int().min(15).max(240).optional().catch(undefined),
    sleepMorningMin: z.number().int().min(15).max(240).optional().catch(undefined),
    digestSeenWeek: iso.optional(),
    groupChangeSeen: iso.optional().catch(undefined),
    hiddenTypeIds: z.array(z.string()).optional(),
    insightsRec: z.boolean().optional(),
    insightsLoad: z.boolean().optional(),
    // Tuntematon teema (uudempi versio toisella laitteella) luetaan oletukseksi.
    heroTheme: z.enum(['app', 'evening', 'pitch', 'morning', 'graphite', 'profile']).optional().catch(undefined),
    heroThemeDark: z.enum(['app', 'evening', 'pitch', 'morning', 'graphite', 'profile']).optional().catch(undefined),
    heroPattern: z.enum(['arcs', 'waves', 'dots', 'lines']).optional().catch(undefined),
    shirtNumber: z.number().int().min(0).max(99).optional().catch(undefined),
    coach: z.boolean().optional(),
    internalInStats: z.boolean().optional(),
    sortOrder: z.number(),
    archived: z.boolean(),
    createdAt: ts,
    ...sync,
  }),
);

export const activityTypeSchema = either(
  z.looseObject({
    id: z.string().min(1),
    key: z.string().optional(),
    name: z.string(),
    icon: z.string(),
    image: photo.optional(),
    category,
    movementGroup: z.string(),
    shares,
    muscleDefault: z.enum(['yes', 'ask', 'no']),
    boneDefault: z.enum(['yes', 'ask', 'no']),
    usesPlayedMinutes: z.boolean(),
    multiActivity: z.boolean().optional(),
    favorite: z.boolean().optional(),
    builtIn: z.boolean(),
    archived: z.boolean(),
    sortOrder: z.number(),
    ...sync,
  }),
);

export const estimateSchema = either(
  z.looseObject({
    id: z.string().min(1),
    profileId: z.string(),
    category,
    label: z.string(),
    weekdayMin: z.number().min(0),
    weekendMin: z.number().min(0),
    shares,
    validFrom: iso,
    validTo: iso.optional(),
    createdAt: ts,
    ...sync,
  }),
);

export const templateItemSchema = either(
  z.looseObject({
    id: z.string().min(1),
    profileId: z.string(),
    activityTypeId: z.string(),
    weekdays: z.array(z.number().int().min(1).max(7)),
    durationMin: z.number().min(0),
    validFrom: iso,
    validTo: iso.optional(),
    departTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().catch(undefined),
    active: z.boolean(),
    selfBeforeMin: z.number().min(0).optional(),
    selfAfterMin: z.number().min(0).optional(),
    intensityPreset: preset,
    createdAt: ts,
    ...sync,
  }),
);

export const plannedSessionSchema = either(
  z.looseObject({
    id: z.string().min(1),
    profileId: z.string(),
    activityTypeId: z.string(),
    date: iso,
    durationMin: z.number().min(0),
    templateItemId: z.string().optional(),
    status: z.enum(['open', 'done', 'skipped']),
    // Tuntematon syy (uudemman version tiedostosta) luetaan muotoon 'other'.
    skipReason: z.enum(['sick', 'injured', 'cancelled', 'holiday', 'other_commitment', 'other']).catch('other').optional(),
    skipNote: z.string().max(200).optional(),
    departTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional().catch(undefined),
    sessionId: z.string().optional(),
    intensityPreset: preset,
    createdAt: ts,
    ...sync,
  }),
);

export const sessionSchema = either(
  z.looseObject({
    id: z.string().min(1),
    profileId: z.string(),
    activityTypeId: z.string(),
    date: iso,
    durationMin: z.number().min(0),
    timedSec: z.number().min(0).optional(),
    playedMin: z.number().min(0).optional(),
    effort: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
    intensitySource: z.enum(['profile', 'manual']),
    sharesSnapshot: shares.optional(),
    minutes,
    muscle: z.boolean(),
    bone: z.boolean(),
    plannedSessionId: z.string().optional(),
    parts: z.array(z.object({ activityTypeId: z.string().min(1), durationMin: z.number().min(0) })).optional(),
    linkedTo: z.string().optional(),
    selfBeforeMin: z.number().min(0).optional(),
    selfAfterMin: z.number().min(0).optional(),
    createdAt: ts,
    ...sync,
  }),
);

export const footballDetailsSchema = either(
  z.looseObject({
    sessionId: z.string().min(1),
    attendance: z.enum(['full', 'partial']),
    focusTags: z.array(z.string()),
    parentRating: z.number().int().min(1).max(5).optional(),
    enjoyment: z.number().int().min(1).max(3).optional(),
    games: z.array(z.looseObject({})).optional(),
    link: z.string().max(600).optional(),
    series: z.string().max(40).optional(),
    homeAway: homeAway.optional(),
    shareNote: z.string().max(200).optional(),
    shareTitle: z.string().max(80).optional(),
    ...sync,
  }),
  'sessionId',
);

export const dayFlagSchema = either(
  z.looseObject({ id: z.string().min(1), profileId: z.string(), date: iso, reason: z.enum(['sick', 'travel', 'other', 'injured']).catch('other'), skipPlans: z.boolean().optional().catch(undefined), ...sync }),
);

export const settingsSchema = z.looseObject({
  id: z.literal('settings'),
  vigorousDayMin: z.number(),
  primaryView: z.enum(['logged_plus_estimate', 'logged']),
  backupReminderDays: z.number(),
  holidays: z
    .array(z.looseObject({ id: z.string().min(1), label: z.string(), start: iso, end: iso, profileIds: z.array(z.string()).optional() }))
    .optional(),
  publicHolidays: z.boolean().optional(),
  ...sync,
});

const level = z.enum(['elite', 'kilpa', 'haaste']);

export const teamSchema = either(
  z.looseObject({ id: z.string().min(1), profileId: z.string(), name: z.string(), level: level.optional(), photo: photo.optional(), archived: z.boolean(), createdAt: ts, ...sync }),
);

export const fixtureSchema = either(
  z.looseObject({ plannedSessionId: z.string().min(1), level: level.optional(), infoMissing: z.boolean().optional(), missingNote: z.string().max(200).optional(), previewNote: z.string().max(200).optional(), link: z.string().max(600).optional(), series: z.string().max(40).optional(), homeAway: homeAway.optional(), ...sync }),
  'plannedSessionId',
);

export const clubSchema = either(z.looseObject({ id: z.string().min(1), name: z.string(), logo: photo.optional(), country: z.string().max(10).optional(), city: z.string().max(80).optional(), shareColor: z.string().max(20).optional(), opponent: z.boolean().optional(), squads: z.array(z.looseObject({ group: z.string().max(60).optional(), age: z.string().max(30).optional() })).max(100).optional(), createdAt: ts, ...sync }));

// Kalenterimerkintä (skeema v4, 27.11.2026).
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
// Uni (skeema v8, 15.12.2026). Tuntematon jaksaminen (uudempi versio) luetaan puuttuvaksi.
export const sleepLogSchema = either(
  z.looseObject({
    id: z.string().min(1),
    profileId: z.string().min(1),
    date: iso,
    bedtime: clock.optional(),
    wake: clock.optional(),
    napMin: z.number().int().min(0).max(600).optional(),
    energy: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional().catch(undefined),
    ...sync,
  }),
);

export const calendarNoteSchema = either(
  z.looseObject({
    id: z.string().min(1),
    profileId: z.string().min(1).optional(),
    date: z.string().refine(isISODate),
    title: z.string().min(1).max(120),
    startTime: clock.optional(),
    departTime: clock.optional().catch(undefined),
    endTime: clock.optional(),
    location: z.string().max(200).optional(),
    memo: z.string().max(2000).optional(),
    seriesId: z.string().min(1).optional(),
    repeatEvery: z.union([z.literal(1), z.literal(2)]).optional(),
    repeatUntil: z.string().refine(isISODate).optional(),
    createdAt: ts,
    ...sync,
  }),
);

// Joukkueen pelaaja (skeema v5, 1.12.2026). Pelipaikat ja taidot luetaan sallivasti (sovellus suodattaa tuntemattomat).
export const playerSchema = either(
  z.looseObject({
    id: z.string().min(1),
    teamId: z.string().min(1),
    profileId: z.string().min(1),
    self: z.boolean().optional(),
    name: z.string().max(60),
    number: z.number().int().min(0).max(99).optional(),
    positions: z.array(z.string()).max(10),
    skills: z.record(z.string(), z.string()),
    foot: z.string().max(10).optional(),
    inverted: z.boolean().optional(),
    note: z.string().max(400).optional(),
    createdAt: ts,
    ...sync,
  }),
);

// Peluutussuunnitelma (skeema v6, 1.12.2026).
export const lineupSchema = either(
  z.looseObject({
    plannedSessionId: z.string().min(1),
    profileId: z.string().min(1),
    teamId: z.string().min(1),
    present: z.array(z.string()).max(60),
    develop: z.boolean(),
    gameLengths: z.array(z.number().min(0)).max(30),
    games: z.array(z.looseObject({ segments: z.array(z.looseObject({ minutes: z.number().min(0) })).max(60) })).max(30),
    createdAt: ts,
    ...sync,
  }),
  'plannedSessionId',
);

// Taktiikkataulun tallennettu tilanne (skeema v7, 2.12.2026).
const boardNum = z.number().finite();
const playPoint = z.tuple([boardNum, boardNum]);
const PLAY_ROLE_IDS = ['gk', 'lb', 'def', 'rb', 'left', 'mid', 'right', 'fwd'] as const;
const PLAY_TOKEN_IDS = [...PLAY_ROLE_IDS, 'o1', 'o2', 'o3', 'o4', 'o5', 'o6', 'o7', 'o8'] as const;
const playBall = z.enum(PLAY_TOKEN_IDS);
const everyId = <K extends string, T>(ids: readonly K[], v: T) => Object.fromEntries(ids.map((id) => [id, v])) as Record<K, T>;
const playTokens = everyId(PLAY_TOKEN_IDS, playPoint);
const playLine = z.enum(['gk', 'def', 'mid', 'fwd']);
/** Oma taktiikkakuvio (1.1.268; 7v7 ja 8v8 1.1.271; pallo vastustajalla 1.1.272). Pallo voi olla vain mukana olevalla. */
const playSchema = z.looseObject({
  start: z.looseObject(playTokens).partial(),
  ball: playBall,
  steps: z.array(z.looseObject({ text: z.string().max(400).optional(), move: z.looseObject(playTokens).partial(), ball: z.union([playBall, z.looseObject({ goal: playPoint })]) })).max(20),
  lines: z.looseObject(everyId(PLAY_ROLE_IDS, playLine)).partial().optional(),
  noOpp: z.boolean().optional(),
  players: z.looseObject(everyId(PLAY_ROLE_IDS, z.string())).partial().optional(),
}).refine((p) => [p.ball, ...p.steps.map((s) => s.ball)].every((b) => typeof b === 'object' || !!p.start[b]));

export const tacticBoardSchema = either(
  z.looseObject({
    id: z.string().min(1),
    profileId: z.string().min(1),
    teamId: z.string().min(1),
    name: z.string().max(60),
    view: z.enum(['full', 'attack', 'defend']).catch('full'),
    opp: z.boolean(),
    tokens: z.array(z.looseObject({ id: z.string().min(1), kind: z.enum(['own', 'opp', 'ball']), x: boardNum.optional(), y: boardNum.optional() })).max(80),
    strokes: z.array(z.looseObject({ kind: z.enum(['pen', 'pass', 'run']), color: z.enum(['white', 'yellow', 'red']), pts: z.array(boardNum).max(1200) })).max(200),
    play: playSchema.optional(),
    createdAt: ts,
    ...sync,
  }),
);

export const metaSchema = z.looseObject({ key: z.string().min(1), value: z.unknown() });

const syncedData = {
  profiles: z.array(profileSchema),
  activityTypes: z.array(activityTypeSchema),
  estimates: z.array(estimateSchema),
  templateItems: z.array(templateItemSchema),
  plannedSessions: z.array(plannedSessionSchema),
  sessions: z.array(sessionSchema),
  footballDetails: z.array(footballDetailsSchema),
  dayFlags: z.array(dayFlagSchema),
  settings: z.array(settingsSchema).default([]),
  // Skeema v2; v1-tiedostoissa näitä ei ole.
  teams: z.array(teamSchema).default([]),
  fixtures: z.array(fixtureSchema).default([]),
  // Skeema v3.
  clubs: z.array(clubSchema).default([]),
  // Skeema v4.
  calendarNotes: z.array(calendarNoteSchema).default([]),
  // Skeema v5.
  players: z.array(playerSchema).default([]),
  // Skeema v6.
  lineups: z.array(lineupSchema).default([]),
  // Skeema v7.
  tacticBoards: z.array(tacticBoardSchema).default([]),
  // Skeema v8.
  sleepLogs: z.array(sleepLogSchema).default([]),
};

const header = {
  schemaVersion: z.number().int().min(1),
  appVersion: z.string(),
  exportedAt: ts,
  checksum: z.string().regex(/^sha256:[0-9a-f]{64}$/),
};

export const backupFileSchema = z.object({
  format: z.literal('liikkumisseuranta-backup'),
  ...header,
  data: z.looseObject({ ...syncedData, meta: z.array(metaSchema).default([]) }),
});

export const syncFileSchema = z.object({
  format: z.literal('liikkumisseuranta-sync'),
  ...header,
  deviceId: z.string().min(1),
  deviceRole: z.enum(['pc', 'phone']),
  data: z.looseObject(syncedData),
});

/** Vain otsakkeen tarkistus ennen täyttä validointia (skeemaversio ja muoto). */
export const fileHeaderSchema = z.looseObject({ format: z.string(), schemaVersion: z.number().int() });
