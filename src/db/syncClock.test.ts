// Kellosuojaus (1.12.2026, auditoinnin M1): kellon nosto yhdistämisen jälkeen ja varoitus kellojen erosta.

import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { AppDB } from './schema';
import { createRepositories, type Repositories } from './repositories';
import { buildSyncFile, clockAheadMinutes, mergeSyncFile, toJson, type SyncFile } from './backup';
import { CLOCK_MAX_AHEAD_MS, nowTimestamp, raiseClock } from './clock';
import { dataChecksum } from '../domain/checksum';
import { activityTypeId } from '../domain/ids';
import { summaryText } from '../features/sync/useSync';

let n = 0;
const dbs: AppDB[] = [];
async function device(name: string): Promise<{ db: AppDB; repo: Repositories; id: string }> {
  const db = new AppDB(`clock-${name}-${++n}`);
  dbs.push(db);
  const repo = createRepositories(db);
  await repo.initialize();
  return { db, repo, id: await repo.deviceId() };
}
afterEach(async () => {
  while (dbs.length) await dbs.pop()!.delete();
});

const input = (profileId: string, durationMin: number) => ({
  profileId,
  activityTypeId: activityTypeId('football_training'),
  date: '2026-11-10',
  durationMin,
  effort: 0 as const,
  muscle: false,
  bone: true,
});

/** Siirtää tiedoston laitteen omat aikaleimat `ms` eteenpäin (toisen laitteen kello edellä) ja allekirjoittaa uudelleen. */
async function shifted(file: SyncFile, ms: number): Promise<string> {
  const f = structuredClone(file);
  const move = (ts: string) => new Date(Date.parse(ts) + ms).toISOString();
  for (const rows of Object.values(f.data)) for (const r of rows ?? []) if (r.updatedBy === f.deviceId) r.updatedAt = move(r.updatedAt as string);
  f.exportedAt = move(f.exportedAt);
  f.checksum = await dataChecksum(f.data);
  return toJson(f);
}

describe('synkronointi, kun toisen laitteen kello on edellä', () => {
  it('synkronoinnin jälkeen tehty muokkaus voittaa; varoitus näkyy ja poistuu, kun ero korjautuu', async () => {
    const pc = await device('pc');
    const phone = await device('phone');
    const p = await pc.repo.createProfile({ name: 'Aino', kind: 'child', birthYear: 2017, birthMonth: 5, color: '#16a34a' });
    const s = await pc.repo.createSession(input(p.id, 60));
    await phone.db.transaction('rw', [phone.db.profiles, phone.db.sessions], async () => {
      await phone.db.profiles.put(p);
      await phone.db.sessions.put(s);
    });

    // Puhelin muokkaa kertaa; sen kello on 3 h edellä.
    await phone.repo.updateSession(s.id, input(p.id, 75));
    const ahead = 3 * 3_600_000;
    const text = await shifted(await buildSyncFile(phone.db, phone.id, 'phone'), ahead);
    const sum = await mergeSyncFile(pc.db, text, pc.id);
    const phoneVersion = (await pc.db.sessions.get(s.id))!;
    expect(phoneVersion.durationMin).toBe(75);
    expect(sum.clockAheadMin).toBeGreaterThanOrEqual(179);
    expect(summaryText(sum)).toMatch(/kello on noin 3 h/);
    expect(await pc.repo.getMeta('clockSkew')).toMatchObject({ aheadMin: sum.clockAheadMin });

    // PC muokkaa heti perään: uusi versio on puhelimen (tulevaisuuden) versiota uudempi.
    const edited = await pc.repo.updateSession(s.id, input(p.id, 90));
    expect(edited.updatedAt > phoneVersion.updatedAt).toBe(true);

    // Puhelimen kello korjattu: seuraava tiedosto ilman eroa poistaa varoituksen.
    // (Testissä laitteet jakavat saman kellon, joten vientiaika asetetaan laitteen oikeaan aikaan.)
    const fixed = await buildSyncFile(phone.db, phone.id, 'phone');
    fixed.exportedAt = new Date().toISOString();
    await mergeSyncFile(pc.db, toJson(fixed), pc.id);
    expect(await pc.repo.getMeta('clockSkew')).toBeUndefined();
    expect((await pc.db.sessions.get(s.id))!.durationMin).toBe(90);
  });
});

// Viimeisenä: nostaa saman tiedoston yhteistä kelloa.
describe('kellon nosto', () => {
  it('seuraava aikaleima on nostettua uudempi, enintään kaksi vuorokautta edellä', () => {
    const now = Date.now();
    const hour = new Date(now + 3_600_000).toISOString();
    raiseClock(hour, now);
    expect(nowTimestamp() > hour).toBe(true);
    raiseClock(new Date(now + 30 * 86_400_000).toISOString(), now);
    expect(Date.parse(nowTimestamp())).toBeLessThanOrEqual(now + CLOCK_MAX_AHEAD_MS + 5);
    raiseClock('ei aikaleima');
    raiseClock(undefined);
  });

  it('kellojen ero tunnistetaan vain toisen laitteen omista aikaleimoista ja yli 10 min erosta', () => {
    const now = Date.parse('2026-12-01T12:00:00.000Z');
    const data = { sessions: [{ id: 'a', updatedAt: '2026-12-01T15:00:00.000Z', updatedBy: 'puhelin' }, { id: 'b', updatedAt: '2026-12-09T00:00:00.000Z', updatedBy: 'pc' }] };
    expect(clockAheadMinutes('2026-12-01T11:00:00.000Z', data, 'puhelin', now)).toBe(180);
    expect(clockAheadMinutes('2026-12-01T12:05:00.000Z', {}, 'puhelin', now)).toBeUndefined();
    expect(clockAheadMinutes('2026-12-01T09:00:00.000Z', {}, 'puhelin', now)).toBeUndefined();
  });
});
