// Lähtö kotoa viikkorytmissä (1.1.218): pohjarivi → suunnitelmat, myös toisen laitteen muutos ja kalenterin treenit.
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppDB } from './schema';
import { createRepositories, type Repositories } from './repositories';
import { activityTypeId, plannedSessionId } from '../domain/ids';
import { templateItemSchema } from '../domain/schemas';

let n = 0;
let db: AppDB;
let repo: Repositories;
beforeEach(async () => {
  db = new AppDB(`tdep-${++n}`);
  repo = createRepositories(db);
  await repo.initialize();
});
afterEach(async () => {
  await db.delete();
});

const TRAINING = activityTypeId('football_training');
const TODAY = '2026-11-23'; // ma
const base = { activityTypeId: TRAINING, weekdays: [1, 3, 6] as (1 | 3 | 6)[], startTime: '09:00', durationMin: 60, validFrom: '2026-11-01' };

describe('viikkorytmin lähtöaika', () => {
  it('siirtyy suunnitelmiin; muutos päivittää tulevat avoimet, yksittäin muutettu säilyy; tyhjennys poistaa', async () => {
    const item = await repo.createTemplateItem('p1', { ...base, departTime: '08:15' }, TODAY);
    await repo.ensurePlanned('p1', '2026-11-29', TODAY);
    const get = async (d: string) => (await db.plannedSessions.get(plannedSessionId(item.id, d)))!;
    expect((await get('2026-11-28')).departTime).toBe('08:15');
    await repo.updatePlannedOccurrence(plannedSessionId(item.id, '2026-11-25'), { durationMin: 60, startTime: '09:00', departTime: '07:30' });
    await repo.updateTemplateItem(item.id, { ...base, departTime: '08:00' }, TODAY);
    expect((await get('2026-11-28')).departTime).toBe('08:00');
    expect((await get('2026-11-25')).departTime).toBe('07:30');
    await repo.updateTemplateItem(item.id, base, TODAY);
    expect((await get('2026-11-28')).departTime).toBeUndefined();
    expect((await db.templateItems.get(item.id))!.departTime).toBeUndefined();
  });

  it('toisella laitteella muuttunut rivi korjaa olemassa olevat suunnitelmat', async () => {
    const item = await repo.createTemplateItem('p1', base, TODAY);
    await repo.ensurePlanned('p1', '2026-11-29', TODAY);
    await db.templateItems.put({ ...item, departTime: '08:10', updatedAt: '2030-01-01T00:00:00.000Z', updatedBy: 'toinen' });
    await repo.ensurePlanned('p1', '2026-11-29', TODAY);
    expect((await db.plannedSessions.get(plannedSessionId(item.id, '2026-11-28')))!.departTime).toBe('08:10');
  });

  it('kalenterin treenit saavat lähtöajan, myös vielä luomattomat viikot', async () => {
    await repo.createTemplateItem('p1', { ...base, departTime: '08:15' }, TODAY);
    const list = await repo.calendarTrainings('p1', TODAY, '2027-02-28', TODAY);
    expect(list.length).toBeGreaterThan(20);
    expect(list.every((t) => t.departTime === '08:15')).toBe(true);
  });

  it('virheellinen lähtöaika toisen laitteen tiedostosta luetaan puuttuvaksi', () => {
    const row = { id: 'x', profileId: 'p', activityTypeId: TRAINING, weekdays: [1], durationMin: 60, validFrom: '2026-11-01', active: true, createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z', updatedBy: 'd' };
    expect((templateItemSchema.parse({ ...row, departTime: '25:99' }) as { departTime?: string }).departTime).toBeUndefined();
    expect((templateItemSchema.parse({ ...row, departTime: '07:45' }) as { departTime?: string }).departTime).toBe('07:45');
  });
});
