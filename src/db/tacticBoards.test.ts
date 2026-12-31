// Taktiikkataulun tallennetut tilanteet (skeema v7, 2.12.2026): tallennus nimellä, sama nimi korvaa, poisto ja
// palautus, synkronointi PC ↔ puhelin ja profiilin poisto.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { AppDB } from './schema';
import { createRepositories, type Repositories } from './repositories';
import { buildSyncFile, mergeSyncFile, purgeProfile, toJson } from './backup';
import { tacticBoardSchema } from '../domain/schemas';
import { copyPlay, newPlay, PLAYS, playsFor } from '../domain/tacticPlays';

let n = 0;
const dbs: AppDB[] = [];
async function device(): Promise<{ db: AppDB; repo: Repositories; id: string }> {
  const db = new AppDB(`boards-${++n}`);
  dbs.push(db);
  const repo = createRepositories(db);
  await repo.initialize();
  return { db, repo, id: await repo.deviceId() };
}
afterEach(async () => {
  while (dbs.length) await dbs.pop()!.delete();
});

const child = { name: 'Aino', kind: 'child' as const, birthYear: 2017, birthMonth: 5, color: '#0891b2', football: true };
const situation = {
  view: 'attack' as const,
  opp: true,
  tokens: [
    { id: 'p1', kind: 'own' as const, x: 100, y: 30 },
    { id: 'opp-0', kind: 'opp' as const, x: 120, y: 40 },
    { id: 'ball', kind: 'ball' as const, x: 140, y: 39 },
  ],
  strokes: [{ kind: 'pass' as const, color: 'yellow' as const, pts: [100, 30, 130, 35] }],
};

describe('taulun tilanteet', () => {
  it('tallennus nimellä; sama nimi korvaa, tyhjä nimi hylätään; poisto ja palautus', async () => {
    const { repo } = await device();
    const p = await repo.createProfile(child);
    const team = await repo.saveTeam(p.id, { name: 'FC Testi P2017', format: '7v7' });
    const a = await repo.saveTacticBoard(team.id, { name: '  Kulmapotku  ', ...situation });
    expect(a).toMatchObject({ name: 'Kulmapotku', teamId: team.id, profileId: p.id, view: 'attack', opp: true });
    expect(tacticBoardSchema.safeParse(a).success).toBe(true);
    await repo.saveTacticBoard(team.id, { name: 'Aloitus', ...situation, strokes: [] });
    const b = await repo.saveTacticBoard(team.id, { name: 'kulmapotku', ...situation, opp: false });
    expect(b.id).toBe(a.id);
    expect((await repo.listTacticBoards(team.id)).map((s) => [s.name, s.opp])).toEqual([
      ['Aloitus', true],
      ['kulmapotku', false],
    ]);
    await expect(repo.saveTacticBoard(team.id, { name: ' ', ...situation })).rejects.toThrow('Anna tilanteelle nimi');
    await repo.deleteTacticBoard(a.id);
    expect((await repo.listTacticBoards(team.id)).map((s) => s.name)).toEqual(['Aloitus']);
    await repo.restoreTacticBoard(a.id);
    expect(await repo.listTacticBoards(team.id)).toHaveLength(2);
  });

  it('omat kuviot erillään tilanteista: tallennus, muokkaus, saman nimen esto, poisto ja synkronointi', async () => {
    const pc = await device();
    const phone = await device();
    const p = await pc.repo.createProfile(child);
    const team = await pc.repo.saveTeam(p.id, { name: 'FC Testi P2017' });
    await pc.repo.saveTacticBoard(team.id, { name: 'KK haastaa', ...situation });
    const a = await pc.repo.saveTacticPlay(team.id, { name: ' KK haastaa ', play: copyPlay(PLAYS[0]) });
    expect(tacticBoardSchema.safeParse(a).success).toBe(true);
    expect(tacticBoardSchema.safeParse({ ...a, play: { ...a.play, ball: 'x' } }).success).toBe(false);
    // 7v7 ja 8v8 (1.1.271): kaikki kuviot kelpaavat; pallo ei voi olla tehtävällä, jota kuviossa ei ole.
    for (const play of [...playsFor('7v7'), ...playsFor('8v8')].map(copyPlay).concat(newPlay([], '8v8'))) expect(tacticBoardSchema.safeParse({ ...a, play }).success).toBe(true);
    expect(tacticBoardSchema.safeParse({ ...a, play: { ...a.play, ball: 'mid' } }).success).toBe(false);
    expect(await pc.repo.listTacticBoards(team.id)).toHaveLength(1);
    expect((await pc.repo.listTacticPlays(team.id)).map((x) => x.name)).toEqual(['KK haastaa']);
    await expect(pc.repo.saveTacticPlay(team.id, { name: 'kk haastaa', play: a.play! })).rejects.toThrow('on jo kuvio');
    await expect(pc.repo.saveTacticPlay(team.id, { name: ' ', play: a.play! })).rejects.toThrow('Anna kuviolle nimi');
    const b = await pc.repo.saveTacticPlay(team.id, { id: a.id, name: 'KK kuljettaa', play: { ...a.play!, noOpp: true, players: { gk: 'p1', fwd: 'p2' } } });
    expect(tacticBoardSchema.safeParse(b).success).toBe(true);
    expect(b).toMatchObject({ id: a.id, name: 'KK kuljettaa', createdAt: a.createdAt });
    await mergeSyncFile(phone.db, toJson(await buildSyncFile(pc.db, pc.id, 'pc')), phone.id);
    expect(await phone.repo.listTacticPlays(team.id)).toMatchObject([{ id: a.id, name: 'KK kuljettaa', play: b.play }]);
    await pc.repo.deleteTacticBoard(a.id);
    expect(await pc.repo.listTacticPlays(team.id)).toHaveLength(0);
    await pc.repo.restoreTacticBoard(a.id);
    expect(await pc.repo.listTacticPlays(team.id)).toHaveLength(1);
  });

  it('tilanteet synkronoituvat ja poistuvat profiilin poistossa', async () => {
    const pc = await device();
    const phone = await device();
    const p = await pc.repo.createProfile(child);
    const team = await pc.repo.saveTeam(p.id, { name: 'FC Testi P2017' });
    const s = await pc.repo.saveTacticBoard(team.id, { name: 'Prässi', ...situation });
    await mergeSyncFile(phone.db, toJson(await buildSyncFile(pc.db, pc.id, 'pc')), phone.id);
    expect(await phone.repo.listTacticBoards(team.id)).toMatchObject([{ id: s.id, name: 'Prässi', tokens: situation.tokens, strokes: situation.strokes }]);
    await purgeProfile(pc.db, p.id, pc.id);
    const row = await pc.db.tacticBoards.get(s.id);
    expect(row).toMatchObject({ id: s.id, deletedAt: expect.any(String) });
    expect(row && 'name' in row).toBe(false);
  });
});
