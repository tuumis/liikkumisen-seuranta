// Valmennus (8.12.2026, kaikenikäisille vaihe C1): valmennettavan joukkueen kerrat ja Valmennus-laji eivät ole
// valmentajan omaa liikuntaa; merkintä johdetaan lajista ja joukkueesta.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { AppDB } from './schema';
import { createRepositories } from './repositories';
import { periodReport } from '../domain/report';
import { weekPeriod } from '../domain/dates';
import { DEFAULT_SETTINGS } from '../domain/recommendations';

let n = 0;
const dbs: AppDB[] = [];
async function setup() {
  const db = new AppDB(`coaching-${++n}`);
  dbs.push(db);
  const repo = createRepositories(db);
  await repo.initialize();
  const coach = await repo.createProfile({ name: 'Valmentaja', kind: 'adult', birthYear: 1985, birthMonth: 3, color: '#0891b2', football: true, coach: true });
  return { db, repo, coach };
}
afterEach(async () => {
  while (dbs.length) await dbs.pop()!.delete();
});

const DAY = '2026-12-07';

describe('valmennusmerkintä', () => {
  it('valmennettavan joukkueen peli ja Valmennus-kerta eivät ole omaa liikuntaa', async () => {
    const { db, repo, coach } = await setup();
    const team = await repo.saveTeam(coach.id, { name: 'FC Testi P2016', format: '7v7', coached: true });
    expect(team.coached).toBe(true);
    const game = await repo.createFixture(coach.id, { kind: 'game', date: DAY, durationMin: 60, teamId: team.id, opponent: 'Vastus' });
    const coaching = await repo.createPlannedOnce(coach.id, { activityTypeId: 't:football_coaching', date: DAY, durationMin: 90, teamId: team.id });
    const run = await repo.createPlannedOnce(coach.id, { activityTypeId: 't:running', date: DAY, durationMin: 30 });
    await repo.syncCoachingFlags();
    expect((await db.plannedSessions.get(game.plan.id))?.coaching).toBe(true);
    expect((await db.plannedSessions.get(coaching.id))?.coaching).toBe(true);
    expect((await db.plannedSessions.get(run.id))?.coaching).toBeUndefined();

    for (const id of [game.plan.id, coaching.id, run.id]) await repo.confirmPlanned(id, DAY);
    await repo.syncCoachingFlags();
    const sessions = await repo.sessionsInRange(coach.id, '2026-12-07', '2026-12-13');
    expect(sessions.filter((s) => s.coaching)).toHaveLength(2);
    // Toinen kierros ei muuta mitään.
    expect(await repo.syncCoachingFlags()).toBe(0);

    const types = new Map((await repo.listActivityTypes({ includeArchived: true })).map((t) => [t.id, t]));
    const report = periodReport({
      profile: coach,
      period: weekPeriod(DAY),
      sessions,
      estimates: [],
      flags: [],
      planned: await repo.plansInRange(coach.id, '2026-12-07', '2026-12-13'),
      types,
      settings: DEFAULT_SETTINGS,
      today: DAY,
    });
    const day = report.allDays.find((d) => d.date === DAY)!;
    expect(day.sessionCount).toBe(1); // vain juoksu
    expect(day.moving).toBe(30);
  });

  it('Pelaan itse -joukkue lasketaan omaksi liikunnaksi; roolin vaihto päivittää merkinnän', async () => {
    const { db, repo, coach } = await setup();
    const team = await repo.saveTeam(coach.id, { name: 'Harrastefutis', coached: false });
    const game = await repo.createFixture(coach.id, { kind: 'game', date: DAY, durationMin: 60, teamId: team.id });
    await repo.syncCoachingFlags();
    expect((await db.plannedSessions.get(game.plan.id))?.coaching).toBeUndefined();
    await repo.saveTeam(coach.id, { name: 'Harrastefutis', coached: true }, team.id);
    await repo.syncCoachingFlags();
    expect((await db.plannedSessions.get(game.plan.id))?.coaching).toBe(true);
    await repo.saveTeam(coach.id, { name: 'Harrastefutis', coached: false }, team.id);
    await repo.syncCoachingFlags();
    expect((await db.plannedSessions.get(game.plan.id))?.coaching).toBeUndefined();
  });

  it('valmennettavalle joukkueelle ei tule omaa pelaajariviä', async () => {
    const { repo, coach } = await setup();
    const coached = await repo.saveTeam(coach.id, { name: 'FC Testi P2016', coached: true });
    expect(await repo.ensureSelfPlayer(coached.id)).toBeUndefined();
    expect(await repo.listPlayers(coached.id)).toHaveLength(0);
    const own = await repo.saveTeam(coach.id, { name: 'Harrastefutis' });
    expect((await repo.ensureSelfPlayer(own.id))?.self).toBe(true);
  });
});
