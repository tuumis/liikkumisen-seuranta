// Kalenterimerkinnät (27.11.2026): tallennus, profiili / koko perhe, poisto ja palautus, profiilin poisto ja synkronointi.
import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { AppDB } from './schema';
import { createRepositories, type Repositories } from './repositories';
import { buildBackup, buildSyncFile, mergeSyncFile, purgeProfile, toJson } from './backup';
import { defaultRepeatUntil, noteError, noteTimeText, repeatDates, repeatText } from '../domain/calendarNotes';
import { calendarNoteSchema } from '../domain/schemas';

let n = 0;
const dbs: AppDB[] = [];
async function device(): Promise<{ db: AppDB; repo: Repositories; id: string }> {
  const db = new AppDB(`notes-${++n}`);
  dbs.push(db);
  const repo = createRepositories(db);
  await repo.initialize();
  return { db, repo, id: await repo.deviceId() };
}
afterEach(async () => {
  while (dbs.length) await dbs.pop()!.delete();
});

const child = { name: 'Lapsi', kind: 'child' as const, birthYear: 2017, birthMonth: 5, color: '#0891b2' };

describe('kalenterimerkinnät', () => {
  it('profiilin ja koko perheen merkinnät näkyvät oikeilla profiileilla aikajärjestyksessä', async () => {
    const { repo } = await device();
    const a = await repo.createProfile(child);
    const b = await repo.createProfile({ ...child, name: 'Toinen' });
    await repo.saveCalendarNote({ profileId: a.id, date: '2026-11-27', title: ' Hammaslääkäri ', startTime: '14:30', endTime: '15:00' });
    await repo.saveCalendarNote({ date: '2026-11-27', title: 'Mummolaan', startTime: '09:00' });
    await repo.saveCalendarNote({ profileId: b.id, date: '2026-11-27', title: 'Kampaaja' });
    await repo.saveCalendarNote({ profileId: a.id, date: '2026-12-05', title: 'Myöhemmin' });

    const forA = await repo.listCalendarNotes(a.id, '2026-11-23', '2026-11-29');
    expect(forA.map((x) => x.title)).toEqual(['Mummolaan', 'Hammaslääkäri']);
    expect(forA[1]).toMatchObject({ startTime: '14:30', endTime: '15:00' });
    expect(forA[0].profileId).toBeUndefined();
    const forB = await repo.listCalendarNotes(b.id, '2026-11-23', '2026-11-29');
    expect(forB.map((x) => x.title)).toEqual(['Kampaaja', 'Mummolaan']);
  });

  it('muokkaus voi poistaa ajan ja vaihtaa koko perheeseen; poisto ja palautus', async () => {
    const { repo } = await device();
    const a = await repo.createProfile(child);
    const note = await repo.saveCalendarNote({ profileId: a.id, date: '2026-11-27', title: 'Hammaslääkäri', startTime: '14:30', endTime: '15:00' });
    const placed = await repo.saveCalendarNote({ profileId: a.id, date: '2026-11-27', title: 'Hammaslääkäri', location: ' Terveyskeskus ', memo: ' Kela-kortti mukaan ' }, note.id);
    expect(placed).toMatchObject({ location: 'Terveyskeskus', memo: 'Kela-kortti mukaan' });
    const next = await repo.saveCalendarNote({ date: '2026-11-28', title: 'Hammaslääkäri', location: ' ', memo: '' }, note.id);
    expect(next).toMatchObject({ id: note.id, date: '2026-11-28', createdAt: note.createdAt });
    expect('startTime' in next || 'endTime' in next || 'profileId' in next || 'location' in next || 'memo' in next).toBe(false);

    await repo.deleteCalendarNote(note.id);
    expect(await repo.listCalendarNotes(a.id, '2026-11-23', '2026-11-29')).toEqual([]);
    await repo.restoreCalendarNote(note.id);
    expect((await repo.listCalendarNotes(a.id, '2026-11-23', '2026-11-29')).map((x) => x.id)).toEqual([note.id]);
  });

  it('tarkistus: nimi, päivä ja kellonajat', async () => {
    const { repo } = await device();
    expect(noteError({ date: '2026-11-27', title: '  ' })).toBe('Kirjoita merkinnän nimi');
    expect(noteError({ date: '2026-11-27', title: 'x', endTime: '10:00' })).toBe('Anna myös alkamisaika');
    expect(noteError({ date: '2026-11-27', title: 'x', startTime: '10:00', endTime: '09:00' })).toBe('Päättymisajan pitää olla alkamisajan jälkeen');
    expect(noteError({ date: '2026-11-27', title: 'x', startTime: '25:00' })).toBe('Tarkista alkamisaika');
    expect(noteError({ date: '2026-11-27', title: 'x', memo: 'a'.repeat(501) })).toMatch(/^Muistiinpanot ovat liian pitkät/);
    await expect(repo.saveCalendarNote({ date: '27.11.2026', title: 'x' })).rejects.toThrow('Tarkista päivä');
    expect(noteTimeText({ startTime: '14:30', endTime: '15:00' })).toBe('klo 14.30–15.00');
    expect(noteTimeText({})).toBe('');
  });

  it('profiilin poisto poistaa sen merkinnät; koko perheen merkintä jää', async () => {
    const { db, repo, id } = await device();
    const a = await repo.createProfile(child);
    await repo.saveCalendarNote({ profileId: a.id, date: '2026-11-27', title: 'Oma' });
    const family = await repo.saveCalendarNote({ date: '2026-11-27', title: 'Yhteinen' });
    await purgeProfile(db, a.id, id);
    const rows = await db.calendarNotes.toArray();
    expect(rows.filter((r) => !r.deletedAt).map((r) => r.id)).toEqual([family.id]);
    expect(rows.find((r) => r.id !== family.id)).not.toHaveProperty('title'); // sisältö ei jää talteen
  });

  it('siirtyy synkronoinnissa ja varmuuskopiossa, myös poisto', async () => {
    const pc = await device();
    const phone = await device();
    const a = await pc.repo.createProfile(child);
    const note = await pc.repo.saveCalendarNote({ profileId: a.id, date: '2026-11-27', title: 'Hammaslääkäri', startTime: '14:30' });
    expect((await buildBackup(pc.db)).data.calendarNotes).toHaveLength(1);

    await mergeSyncFile(phone.db, toJson(await buildSyncFile(pc.db, pc.id, 'pc')), phone.id);
    expect((await phone.repo.listCalendarNotes(a.id, '2026-11-27', '2026-11-27')).map((x) => x.title)).toEqual(['Hammaslääkäri']);

    await phone.repo.deleteCalendarNote(note.id);
    await mergeSyncFile(pc.db, toJson(await buildSyncFile(phone.db, phone.id, 'phone')), pc.id);
    expect(await pc.repo.listCalendarNotes(a.id, '2026-11-27', '2026-11-27')).toEqual([]);
  });

  it('skeema hyväksyy merkinnän ja poistomerkinnän, hylkää virheellisen ajan', () => {
    const base = { id: 'n1', date: '2026-11-27', title: 'x', createdAt: 't', updatedAt: 't', updatedBy: 'd' };
    expect(calendarNoteSchema.safeParse(base).success).toBe(true);
    expect(calendarNoteSchema.safeParse({ id: 'n1', updatedAt: 't', updatedBy: 'd', deletedAt: 't' }).success).toBe(true);
    expect(calendarNoteSchema.safeParse({ ...base, startTime: '9:00' }).success).toBe(false);
  });
});

describe('toistuvat merkinnät (28.11.2026)', () => {
  it('päivät, oletusloppu ja tarkistukset', () => {
    expect(repeatDates('2026-12-01', { every: 1, until: '2026-12-20' })).toEqual(['2026-12-01', '2026-12-08', '2026-12-15']);
    expect(repeatDates('2026-12-01', { every: 2, until: '2026-12-29' })).toEqual(['2026-12-01', '2026-12-15', '2026-12-29']);
    expect(repeatDates('2026-12-01', { every: 1, until: '2028-01-01' })).toHaveLength(53);
    expect(defaultRepeatUntil('2026-12-01')).toBe('2026-12-20');
    expect(defaultRepeatUntil('2026-12-22')).toBe('2027-05-31');
    expect(defaultRepeatUntil('2027-02-02')).toBe('2027-05-31');
    expect(defaultRepeatUntil('2027-06-10')).toBe('2027-07-31');
    expect(defaultRepeatUntil('2027-08-10')).toBe('2027-12-20');
    const base = { date: '2026-12-01', title: 'Pianotunti' };
    expect(noteError({ ...base, repeat: { every: 1, until: '2026-11-30' } })).toBe('Viimeinen kerta ei voi olla ennen ensimmäistä');
    expect(noteError({ ...base, repeat: { every: 1, until: '2028-01-01' } })).toBe('Toisto voi kestää enintään vuoden');
    expect(noteError({ ...base, repeat: { every: 2, until: '2027-05-31' } })).toBeUndefined();
  });

  it('sarja: luonti, yksi kerta, tämä ja tulevat sekä poistot ja palautus', async () => {
    const { repo } = await device();
    const a = await repo.createProfile(child);
    const first = await repo.saveCalendarNote({ profileId: a.id, date: '2026-12-01', title: 'Pianotunti', startTime: '18:30', repeat: { every: 1, until: '2026-12-29' } });
    expect(first).toMatchObject({ date: '2026-12-01', repeatEvery: 1, repeatUntil: '2026-12-29' });
    expect(repeatText(first)).toBe('joka viikko');
    const all = () => repo.listCalendarNotes(a.id, '2026-11-01', '2027-12-31');
    let notes = await all();
    expect(notes.map((n) => n.date)).toEqual(['2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22', '2026-12-29']);
    expect(new Set(notes.map((n) => n.seriesId)).size).toBe(1);

    // Vain tämä kerta: muut ennallaan, sarjatunnus säilyy.
    await repo.saveCalendarNote({ profileId: a.id, date: '2026-12-08', title: 'Pianotunti', startTime: '17:00' }, notes[1].id);
    notes = await all();
    expect(notes.map((n) => n.startTime)).toEqual(['18:30', '17:00', '18:30', '18:30', '18:30']);
    expect(notes[1].seriesId).toBe(first.seriesId);

    // Tämä ja tulevat: 15.12. alkaen joka toinen viikko klo 19, aiemmat säilyvät.
    await repo.saveCalendarNote({ profileId: a.id, date: '2026-12-15', title: 'Piano', startTime: '19:00', repeat: { every: 2, until: '2027-01-31' } }, notes[2].id, 'following');
    notes = await all();
    expect(notes.map((n) => `${n.date} ${n.title} ${n.startTime}`)).toEqual([
      '2026-12-01 Pianotunti 18:30',
      '2026-12-08 Pianotunti 17:00',
      '2026-12-15 Piano 19:00',
      '2026-12-29 Piano 19:00',
      '2027-01-12 Piano 19:00',
      '2027-01-26 Piano 19:00',
    ]);
    expect(new Set(notes.map((n) => n.seriesId)).size).toBe(1);

    // Tämä ja tulevat pois, Kumoa palauttaa.
    const gone = await repo.deleteCalendarNotes(notes[3].id, 'following');
    expect(gone).toHaveLength(3);
    expect((await all()).map((n) => n.date)).toEqual(['2026-12-01', '2026-12-08', '2026-12-15']);
    await repo.restoreCalendarNotes(gone);
    expect(await all()).toHaveLength(6);

    // Koko sarja pois; muu merkintä säilyy.
    await repo.saveCalendarNote({ profileId: a.id, date: '2026-12-02', title: 'Hammaslääkäri' });
    expect(await repo.deleteCalendarNotes(notes[4].id, 'all')).toHaveLength(6);
    expect((await all()).map((n) => n.title)).toEqual(['Hammaslääkäri']);
  });

  it('yksittäisestä merkinnästä toistuva: sarja alkaa siitä', async () => {
    const { repo } = await device();
    const one = await repo.saveCalendarNote({ date: '2026-12-01', title: 'Uinti' });
    await repo.saveCalendarNote({ date: '2026-12-01', title: 'Uinti', repeat: { every: 2, until: '2026-12-31' } }, one.id, 'following');
    const a = await repo.createProfile(child);
    const notes = await repo.listCalendarNotes(a.id, '2026-11-01', '2027-01-31');
    expect(notes.map((n) => n.date)).toEqual(['2026-12-01', '2026-12-15', '2026-12-29']);
    expect(notes.every((n) => n.seriesId && n.seriesId === notes[0].seriesId && n.id !== one.id)).toBe(true);
  });

  it('toisto ilman uusia kertoja ei luo sarjaa; skeema hyväksyy sarjan kentät', async () => {
    const { repo } = await device();
    const one = await repo.saveCalendarNote({ date: '2026-12-01', title: 'Kerran', repeat: { every: 1, until: '2026-12-05' } });
    expect(one.seriesId).toBeUndefined();
    const base = { id: 'n1', date: '2026-12-01', title: 'Piano', createdAt: 't', updatedAt: 't', updatedBy: 'd' };
    expect(calendarNoteSchema.safeParse({ ...base, seriesId: 's1', repeatEvery: 2, repeatUntil: '2027-05-31' }).success).toBe(true);
    expect(calendarNoteSchema.safeParse({ ...base, repeatEvery: 3 }).success).toBe(false);
  });
});
