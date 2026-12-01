// Joukkueen pelaajat valmentajalle (1.12.2026, peluutussuunnitelman vaihe 1): tallennus, oma lapsi, poisto ja
// palautus, synkronointi ja profiilin poisto.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { AppDB } from './schema';
import { createRepositories, type Repositories } from './repositories';
import { buildSyncFile, mergeSyncFile, purgeProfile, toJson } from './backup';
import { cleanPlayerInput, numberTakenBy, skillSummary, sortPlayers } from '../domain/players';
import { playerSchema, profileSchema } from '../domain/schemas';

let n = 0;
const dbs: AppDB[] = [];
async function device(): Promise<{ db: AppDB; repo: Repositories; id: string }> {
  const db = new AppDB(`players-${++n}`);
  dbs.push(db);
  const repo = createRepositories(db);
  await repo.initialize();
  return { db, repo, id: await repo.deviceId() };
}
afterEach(async () => {
  while (dbs.length) await dbs.pop()!.delete();
});

const child = { name: 'Aino', kind: 'child' as const, birthYear: 2017, birthMonth: 5, color: '#0891b2', football: true, shirtNumber: 9 };

describe('pelaajan tiedot', () => {
  it('siistii nimen, pelipaikat ja taidot; perustasoa ei tallenneta', () => {
    const skills = { finishing: 'strength', passing: 'develop', defending: 'basic', x: 'strength' } as never;
    expect(cleanPlayerInput({ name: '  Veeti  ', number: 7, positions: ['fwd', 'gk', 'fwd'], skills, note: ' vasenjalkainen ' })).toEqual({
      name: 'Veeti',
      number: 7,
      positions: ['gk', 'fwd'],
      skills: { finishing: 'strength', passing: 'develop' },
      note: 'vasenjalkainen',
    });
    expect(cleanPlayerInput({ name: ' ' })).toBe('Anna pelaajan nimi');
    expect(cleanPlayerInput({ name: 'A', number: 100 })).toBe('Pelinumero on 0–99');
    expect(cleanPlayerInput({ self: true, name: 'ei käytetä', number: 5 })).toEqual({ name: '', self: true, positions: [], skills: {} });
    // Vahvempi jalka (1.12.2026): vain sallitut arvot.
    expect(cleanPlayerInput({ name: 'Ella', foot: 'left' })).toMatchObject({ foot: 'left' });
    expect(cleanPlayerInput({ name: 'Ella', foot: 'kumpi' as never })).not.toHaveProperty('foot');
    expect(skillSummary({ skills: { finishing: 'strength', passing: 'strength', defending: 'develop' } })).toBe('2 vahvuutta · 1 kehityskohde');
  });

  it('järjestys numeron mukaan (oma lapsi profiilin numerolla) ja numeron varaus', () => {
    const profile = { name: 'Aino', shirtNumber: 9 };
    const list = [
      { id: 'a', name: 'Veeti', number: 12 },
      { id: 'b', name: 'Eemil' },
      { id: 's', self: true, name: '' },
      { id: 'c', name: 'Oona', number: 3 },
    ];
    expect(sortPlayers(list, profile).map((p) => p.id)).toEqual(['c', 's', 'a', 'b']);
    expect(numberTakenBy(list, profile, 9)).toBe('Aino');
    expect(numberTakenBy(list, profile, 12, 'a')).toBeUndefined();
  });
});

describe('joukkueen pelaajat', () => {
  it('tallennus, muokkaus, oma lapsi kerran, poisto ja palautus', async () => {
    const { repo } = await device();
    const p = await repo.createProfile(child);
    const team = await repo.saveTeam(p.id, { name: 'FC Testi P2017', format: '5v5' });
    const veeti = await repo.savePlayer(team.id, { name: 'Veeti', number: 7, positions: ['def'], skills: { defending: 'strength' } });
    expect(veeti).toMatchObject({ teamId: team.id, profileId: p.id, name: 'Veeti', number: 7 });
    const self = await repo.savePlayer(team.id, { self: true, positions: ['mid', 'fwd'], skills: { finishing: 'strength' } });
    await expect(repo.savePlayer(team.id, { self: true })).rejects.toThrow('Oma lapsi on jo listalla');
    const edited = await repo.savePlayer(team.id, { name: 'Veeti', positions: ['def', 'gk'], skills: {} }, veeti.id);
    expect(edited.number).toBeUndefined();
    expect(edited.positions).toEqual(['gk', 'def']);
    expect((await repo.listPlayers(team.id)).map((x) => x.id).sort()).toEqual([veeti.id, self.id].sort());
    expect((await repo.playerCounts(p.id)).get(team.id)).toBe(1); // oma lapsi lasketaan näkymässä erikseen
    await repo.deletePlayer(veeti.id);
    expect((await repo.listPlayers(team.id)).map((x) => x.id)).toEqual([self.id]);
    await repo.restorePlayer(veeti.id);
    expect(await repo.listPlayers(team.id)).toHaveLength(2);
    await expect(repo.savePlayer('ei-ole', { name: 'X' })).rejects.toThrow('Joukkuetta ei löydy');
  });

  it('valmentaja-asetus tallentuu profiiliin ja poistuu tyhjennettäessä', async () => {
    const { repo, db } = await device();
    const p = await repo.createProfile(child);
    await repo.updateProfile(p.id, { coach: true });
    expect((await db.profiles.get(p.id))!.coach).toBe(true);
    expect(profileSchema.safeParse(await db.profiles.get(p.id)).success).toBe(true);
    await repo.updateProfile(p.id, { coach: undefined });
    expect('coach' in (await db.profiles.get(p.id))!).toBe(false);
  });

  it('pelaajat synkronoituvat ja poistuvat profiilin poistossa', async () => {
    const pc = await device();
    const phone = await device();
    const p = await pc.repo.createProfile(child);
    const team = await pc.repo.saveTeam(p.id, { name: 'FC Testi P2017' });
    const pl = await pc.repo.savePlayer(team.id, { name: 'Oona', number: 3, positions: ['gk'] });
    expect(playerSchema.safeParse(pl).success).toBe(true);
    await mergeSyncFile(phone.db, toJson(await buildSyncFile(pc.db, pc.id, 'pc')), phone.id);
    expect(await phone.repo.listPlayers(team.id)).toMatchObject([{ id: pl.id, name: 'Oona', number: 3, positions: ['gk'] }]);
    await purgeProfile(pc.db, p.id, pc.id);
    const row = await pc.db.players.get(pl.id);
    expect(row).toMatchObject({ id: pl.id, deletedAt: expect.any(String) });
    expect(row && 'name' in row).toBe(false);
  });
});
