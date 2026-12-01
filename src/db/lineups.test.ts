// Peluutuksen tallennus (1.1.153): transaktiollinen muutos (auditoinnin M1), siivous, kauden ja pohjien haut,
// pelimuistiinpanot.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { AppDB } from './schema';
import { createRepositories, type Repositories } from './repositories';
import { LINEUP_NOTE_MAX } from '../domain/players';
import type { Lineup } from '../domain/types';

let n = 0;
const dbs: AppDB[] = [];
async function setup(): Promise<{ repo: Repositories; profileId: string; teamId: string; plan: (date: string) => Promise<string> }> {
  const db = new AppDB(`lineups-${++n}`);
  dbs.push(db);
  const repo = createRepositories(db);
  await repo.initialize();
  const p = await repo.createProfile({ name: 'Aino', kind: 'child', birthYear: 2017, birthMonth: 5, color: '#0891b2', football: true });
  const team = await repo.saveTeam(p.id, { name: 'FC Testi P2017', format: '5v5' });
  const plan = async (date: string) => (await repo.createPlannedOnce(p.id, { activityTypeId: 't:football_game', date, durationMin: 60 })).id;
  return { repo, profileId: p.id, teamId: team.id, plan };
}
afterEach(async () => {
  while (dbs.length) await dbs.pop()!.delete();
});

const games = (ids: string[]): Lineup['games'] => [{ segments: [{ minutes: 10, def: ids.slice(0, 2), mid: [], fwd: ids.slice(2, 3) }] }];
const base = (planId: string, teamId: string, present = ['a', 'b', 'c', 'd']) => ({ plannedSessionId: planId, teamId, present, develop: false, gameLengths: [10], games: games(present) });

describe('updateLineup', () => {
  it('peräkkäiset muutokset eivät korvaa toisiaan (muistiinpano ja toteuma samaan aikaan)', async () => {
    const { repo, teamId, plan } = await setup();
    const id = await plan('2026-12-01');
    await repo.saveLineup(base(id, teamId));
    await Promise.all([
      repo.updateLineup(id, (cur) => ({ ...cur!, notes: { ...cur!.notes, a: 'hyvä peli' } })),
      repo.updateLineup(id, (cur) => ({ ...cur!, actual: { ...cur!.actual, '0:1': 320 } })),
      repo.updateLineup(id, (cur) => ({ ...cur!, notes: { ...cur!.notes, b: 'rohkea' } })),
    ]);
    const l = await repo.getLineup(id);
    expect(l?.notes).toEqual({ a: 'hyvä peli', b: 'rohkea' });
    expect(l?.actual).toEqual({ '0:1': 320 });
  });

  it('virhe muutoksessa ei kirjoita mitään', async () => {
    const { repo, teamId, plan } = await setup();
    const id = await plan('2026-12-01');
    await repo.saveLineup(base(id, teamId));
    await expect(
      repo.updateLineup(id, () => {
        throw new Error('Mukana ei ole pelaajia');
      }),
    ).rejects.toThrow('Mukana ei ole pelaajia');
    expect((await repo.getLineup(id))?.games).toEqual(games(['a', 'b', 'c', 'd']));
  });

  it('siivoaa tyhjät kentät ja rajaa muistiinpanon pituuden', async () => {
    const { repo, teamId, plan } = await setup();
    const id = await plan('2026-12-01');
    const l = await repo.saveLineup({ ...base(id, teamId), notes: { a: '  ', b: ` ${'x'.repeat(500)} ` }, left: [], actual: {}, season: false, progress: undefined });
    expect(l.notes).toEqual({ b: 'x'.repeat(LINEUP_NOTE_MAX) });
    expect('left' in l || 'actual' in l || 'season' in l || 'progress' in l).toBe(false);
  });
});

describe('kauden ja pohjien haut', () => {
  it('kausi: sama kausi, ennen tapahtumaa ja tätä päivää, ei väliin jääneitä eikä toisen joukkueen', async () => {
    const { repo, profileId, teamId, plan } = await setup();
    const other = await repo.saveTeam(profileId, { name: 'FC Toinen', format: '7v7' });
    const ids = { summer: await plan('2026-08-20'), sep: await plan('2026-09-10'), oct: await plan('2026-10-10'), skipped: await plan('2026-10-20'), now: await plan('2026-11-15'), later: await plan('2026-11-20') };
    // Pelatuksi tiedetty = pelikellolla pelattu (tai kuitattu); avoin mennyt ilman kelloa ei tule mukaan.
    const played = (d: string) => ({ progress: { date: d, game: 0, sec: 600 } });
    for (const [k, id] of Object.entries(ids)) await repo.saveLineup({ ...base(id, teamId), ...(k === 'oct' ? {} : played('2026-01-01')) });
    const otherPlan = await plan('2026-10-11');
    await repo.saveLineup({ ...base(otherPlan, other.id), ...played('2026-10-11') });
    await repo.skipPlanned(ids.skipped);
    const rows = await repo.listSeasonLineups(ids.now, teamId, '2026-12-01');
    expect(rows.map((r) => r.date)).toEqual(['2026-09-10']);
    // Tuleva tapahtuma: vain tähän päivään asti pelatut.
    expect((await repo.listSeasonLineups(ids.later, teamId, '2026-10-15')).map((r) => r.date)).toEqual(['2026-09-10']);
    // Pohjat: kaikki muut joukkueen peluutukset uusimmasta alkaen.
    expect((await repo.listTeamLineups(ids.now, teamId)).map((r) => r.date)).toEqual(['2026-11-20', '2026-10-20', '2026-10-10', '2026-09-10', '2026-08-20']);
  });

  it('pelimuistiinpanot pelaajalle uusimmasta alkaen', async () => {
    const { repo, teamId, plan } = await setup();
    const a = await plan('2026-10-01');
    const b = await plan('2026-11-01');
    await repo.saveLineup({ ...base(a, teamId), notes: { a: 'syksyn alku' } });
    await repo.saveLineup({ ...base(b, teamId), notes: { a: 'kehittynyt', b: 'muu' } });
    const { profileId } = { profileId: (await repo.getLineup(a))!.profileId };
    expect((await repo.listGameNotes(profileId, 'a')).map((x) => [x.date, x.note])).toEqual([
      ['2026-11-01', 'kehittynyt'],
      ['2026-10-01', 'syksyn alku'],
    ]);
  });
});

describe('synkronointi (M3)', () => {
  it('toisen laitteen peluutukset siirtyvät omina tietueinaan, ja muistiinpanot ja toteuma yhdistyvät', async () => {
    const { buildSyncFile, mergeSyncFile, toJson } = await import('./backup');
    const pc = await setup();
    const a = await pc.plan('2026-12-01');
    const b = await pc.plan('2026-12-02');
    await pc.repo.saveLineup(base(a, pc.teamId));
    await pc.repo.saveLineup(base(b, pc.teamId));
    // Puhelin saa PC:n tiedot.
    const phoneDb = new AppDB(`lineups-${++n}`);
    dbs.push(phoneDb);
    const phone = createRepositories(phoneDb);
    await phone.initialize();
    const phoneId = await phone.deviceId();
    await mergeSyncFile(phoneDb, toJson(await buildSyncFile(dbs[0], await pc.repo.deviceId(), 'pc')), phoneId);
    expect((await phone.getLineup(a))?.present).toEqual(['a', 'b', 'c', 'd']);
    expect((await phone.getLineup(b))?.present).toEqual(['a', 'b', 'c', 'd']);
    // Puhelimella toteumaa, PC:llä (myöhemmin) muistiinpano samaan peluutukseen.
    await phone.updateLineup(a, (cur) => ({ ...cur!, progress: { date: '2026-12-01', game: 0, sec: 600 }, actual: { '0:1': 320 } }));
    await new Promise((r) => setTimeout(r, 5));
    await pc.repo.updateLineup(a, (cur) => ({ ...cur!, notes: { a: 'hyvä peli' } }));
    await mergeSyncFile(dbs[0], toJson(await buildSyncFile(phoneDb, phoneId, 'phone')), await pc.repo.deviceId());
    const l = await pc.repo.getLineup(a);
    expect(l?.notes).toEqual({ a: 'hyvä peli' });
    expect(l?.actual).toEqual({ '0:1': 320 });
    expect(l?.progress).toEqual({ date: '2026-12-01', game: 0, sec: 600 });
    expect((await pc.repo.getLineup(b))?.present).toEqual(['a', 'b', 'c', 'd']);
  });
});

describe('synkronoinnin avain (M3)', () => {
  it('peluutuksen avain on tapahtuma: puhelimella tehty peluutus ei häviä PC:n uudempien alle', async () => {
    const { keyOf } = await import('../domain/merge');
    expect(keyOf('lineups', { plannedSessionId: 'x' })).toBe('x');
    const { buildSyncFile, mergeSyncFile, toJson } = await import('./backup');
    const pc = await setup();
    const pcDb = dbs[dbs.length - 1];
    const [a, b, c] = [await pc.plan('2026-12-01'), await pc.plan('2026-12-02'), await pc.plan('2026-12-03')];
    await pc.repo.saveLineup(base(a, pc.teamId));
    await pc.repo.saveLineup(base(b, pc.teamId));
    const phoneDb = new AppDB(`lineups-${++n}`);
    dbs.push(phoneDb);
    const phone = createRepositories(phoneDb);
    await phone.initialize();
    const phoneId = await phone.deviceId();
    await mergeSyncFile(phoneDb, toJson(await buildSyncFile(pcDb, await pc.repo.deviceId(), 'pc')), phoneId);
    await phone.saveLineup(base(c, pc.teamId, ['a', 'b', 'c']));
    await new Promise((r) => setTimeout(r, 5));
    await pc.repo.updateLineup(a, (cur) => ({ ...cur!, notes: { a: 'x' } }));
    await pc.repo.updateLineup(b, (cur) => ({ ...cur!, notes: { b: 'y' } }));
    await mergeSyncFile(pcDb, toJson(await buildSyncFile(phoneDb, phoneId, 'phone')), await pc.repo.deviceId());
    expect((await pc.repo.getLineup(c))?.present).toEqual(['a', 'b', 'c']);
    expect((await pc.repo.getLineup(a))?.notes).toEqual({ a: 'x' });
    expect((await pc.repo.getLineup(b))?.notes).toEqual({ b: 'y' });
  });
});
