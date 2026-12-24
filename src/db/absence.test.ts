// Poissaolojakso (24.12.2026): sairaus, matka ja muu poissaolo jaksona, suunnitelmien ohitus valinnan mukaan, kumoaminen.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppDB } from './schema';
import { createRepositories, type Repositories } from './repositories';
import { activityTypeId, plannedSessionId } from '../domain/ids';
import { absenceRunAt, type AbsenceRun } from '../domain/absence';
import { dayFlagSchema } from '../domain/schemas';
import type { DayFlag } from '../domain/types';

let n = 0;
let db: AppDB;
let repo: Repositories;
let itemId = '';
const WED = '2026-11-11';
const plan = (d: string) => db.plannedSessions.get(plannedSessionId(itemId, d)).then((p) => p!);
const reasons = async (from: string, to: string) => (await repo.dayFlagsInRange('p1', from, to)).map((f) => `${f.date.slice(8)}:${f.reason}`);
const run = (reason: AbsenceRun['reason'], start: string, returnDate: string, skipPlans: boolean): AbsenceRun => ({ reason, start, returnDate, skipPlans });

beforeEach(async () => {
  db = new AppDB(`absence-${++n}`);
  repo = createRepositories(db);
  await repo.initialize();
  itemId = (await repo.createTemplateItem('p1', { activityTypeId: activityTypeId('football_training'), weekdays: [1, 3], durationMin: 90, validFrom: '2026-08-01' }, WED)).id;
  await repo.ensurePlanned('p1', '2026-12-06', WED);
});
afterEach(async () => {
  await db.delete();
});

describe('absenceRunAt', () => {
  const flag = (date: string, reason: DayFlag['reason'], skipPlans?: boolean) => ({ id: `f:p1:${date}`, profileId: 'p1', date, reason, skipPlans, updatedAt: '2026-11-01T00:00:00.000Z', updatedBy: 'd' }) as DayFlag;
  it('jakso on saman syyn peräkkäiset päivät, myös kuun vaihteessa', () => {
    const flags = [flag('2026-11-29', 'travel'), flag('2026-11-30', 'sick', true), flag('2026-12-01', 'sick', true), flag('2026-12-03', 'sick')];
    expect(absenceRunAt(flags, '2026-12-01')).toEqual(run('sick', '2026-11-30', '2026-12-02', true));
    expect(absenceRunAt(flags, '2026-11-29')).toEqual(run('travel', '2026-11-29', '2026-11-30', false));
    expect(absenceRunAt(flags, '2026-12-03')?.skipPlans).toBe(false);
    expect(absenceRunAt(flags, '2026-12-02')).toBeNull();
  });
  it('virheellinen valinta toisesta versiosta jätetään pois', () => {
    expect(dayFlagSchema.parse({ ...flag('2026-11-11', 'sick'), skipPlans: 'x' }).skipPlans).toBeUndefined();
    expect(dayFlagSchema.parse(flag('2026-11-11', 'sick', true)).skipPlans).toBe(true);
  });
});

describe('poissaolojakso', () => {
  it('sairausjakso merkitsee päivät ja kerrat kerralla; lyhennys, poisto ja kumoaminen palauttavat', async () => {
    const a = run('sick', '2026-11-16', '2026-11-20', true);
    const undo = await repo.setAbsence('p1', a, null);
    expect(await repo.absenceAt('p1', '2026-11-18')).toEqual(a);
    expect(await repo.injuryAt('p1', '2026-11-18')).toBeNull();
    for (const d of ['2026-11-16', '2026-11-18']) expect(await plan(d)).toMatchObject({ status: 'skipped', skipReason: 'sick', autoSkipped: true });
    expect((await plan('2026-11-23')).status).toBe('open');
    expect(await repo.applyAbsenceSkips()).toBe(0);

    const b = run('sick', '2026-11-16', '2026-11-18', true);
    const undoShort = await repo.setAbsence('p1', b, a);
    expect((await plan('2026-11-18')).status).toBe('open');
    await repo.restoreDayFlags('p1', undoShort);
    expect(await repo.absenceAt('p1', '2026-11-16')).toEqual(a);
    expect((await plan('2026-11-18')).status).toBe('skipped');

    await repo.restoreDayFlags('p1', undo);
    expect(await reasons('2026-11-01', '2026-11-30')).toEqual([]);
    expect((await plan('2026-11-16')).status).toBe('open');
  });

  it('matkalla kerrat pysyvät avoimina, ellei toisin valita', async () => {
    const trip = run('travel', '2026-11-16', '2026-11-19', false);
    await repo.setAbsence('p1', trip, null);
    expect((await plan('2026-11-16')).status).toBe('open');
    // Sama jakso, valinta päälle: kerrat ohitetaan syyllä Muu meno.
    await repo.setAbsence('p1', { ...trip, skipPlans: true }, trip);
    expect(await plan('2026-11-16')).toMatchObject({ status: 'skipped', skipReason: 'other_commitment' });
  });

  it('syyn vaihto päivittää ohituksen syyn, ja kumoaminen palauttaa korvatun merkinnän', async () => {
    const sick = run('sick', '2026-11-16', '2026-11-19', true);
    await repo.setAbsence('p1', sick, null);
    const undo = await repo.setAbsence('p1', run('injured', '2026-11-18', '2026-11-25', true), null);
    expect((await plan('2026-11-16')).skipReason).toBe('sick');
    expect((await plan('2026-11-18')).skipReason).toBe('injured');
    await repo.restoreDayFlags('p1', undo);
    expect((await plan('2026-11-18')).skipReason).toBe('sick');
    expect((await plan('2026-11-23')).status).toBe('open');
    expect(await reasons('2026-11-16', '2026-11-30')).toEqual(['16:sick', '17:sick', '18:sick']);
  });

  it('käsin palautettu kerta ei ohitu uudelleen samasta jaksosta', async () => {
    await repo.setAbsence('p1', run('sick', '2026-11-16', '2026-11-19', true), null);
    await new Promise((r) => setTimeout(r, 5));
    await repo.reopenPlanned(plannedSessionId(itemId, '2026-11-18'));
    expect(await repo.applyAbsenceSkips()).toBe(0);
    expect((await plan('2026-11-18')).status).toBe('open');
  });

  it('aiemman version yhden päivän merkintä ei ohita kertoja', async () => {
    await repo.setDayFlag('p1', '2026-11-16', 'sick');
    expect(await repo.applyAbsenceSkips()).toBe(0);
    expect((await plan('2026-11-16')).status).toBe('open');
  });
});
