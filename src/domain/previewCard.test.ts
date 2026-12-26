import { describe, expect, it } from 'vitest';
import { availableBoxes, fieldLabel, previewCard, previewKicker, previewTimeBoxes } from './previewCard';
import type { Fixture } from './types';

const fx = (f: Partial<Fixture>): Fixture => ({ plannedSessionId: 'p1', updatedAt: '2026-11-14T10:00:00.000Z', updatedBy: 'd', ...f }) as Fixture;

describe('otteluennakko', () => {
  it('ottelu: aloitus, paikalla 30 min ennen, paikka ja pelimuoto joukkueelta', () => {
    const c = previewCard({ activityTypeId: 't:football_game', date: '2026-11-21', startTime: '14:00' }, fx({ opponent: ' HJK  · Valkoinen ', location: 'Tapiolan urheilupuisto', level: 'elite' }), { name: 'FC Honka · Musta · 2016', format: '8v8' });
    expect(c).toMatchObject({ kind: 'game', kickoff: '14:00', arrival: '13:30', location: 'Tapiolan urheilupuisto', format: '8v8', team: 'FC Honka · Musta · 2016', games: [{ opponent: 'HJK · Valkoinen', time: '14:00' }] });
    expect(previewKicker(c)).toBe('Otteluennakko · Elite · 8v8');
  });

  it('ottelu ilman kellonaikaa ja vastustajaa', () => {
    const c = previewCard({ activityTypeId: 't:football_game', date: '2026-11-21' }, undefined);
    expect(c.kickoff).toBeUndefined();
    expect(c.arrival).toBeUndefined();
    expect(c.games).toEqual([{}]);
  });

  it('turnaus: otteluohjelma kellonajan mukaan, yhteinen paikka kerran ja paikalla ennen 1. peliä', () => {
    const c = previewCard(
      { activityTypeId: 't:football_tournament', date: '2026-11-22', startTime: '08:30' },
      fx({ eventName: 'Syyscup', games: [{ opponent: 'B', time: '11:00', location: 'Kenttä 2' }, { opponent: 'A', time: '09:00', location: 'Kenttä 2' }, { opponent: 'C' }] }),
    );
    expect(c).toMatchObject({ kind: 'tournament', eventName: 'Syyscup', kickoff: '09:00', arrival: '08:30', location: 'Kenttä 2' });
    expect(c.games).toEqual([{ opponent: 'A', time: '09:00' }, { opponent: 'B', time: '11:00' }, { opponent: 'C' }]);
    expect(previewKicker(c)).toBe('Turnausennakko');
  });

  it('turnaus: eri paikat näkyvät pelirivillä; ilman ohjelmaa pelien määrä tyhjinä riveinä', () => {
    const c = previewCard({ activityTypeId: 't:football_tournament', date: '2026-11-22' }, fx({ games: [{ opponent: 'A', location: 'K1' }, { opponent: 'B', location: 'K2' }] }));
    expect(c.location).toBeUndefined();
    expect(c.games.map((g) => g.location)).toEqual(['K1', 'K2']);
    const d = previewCard({ activityTypeId: 't:football_tournament', date: '2026-11-22', startTime: '09:00' }, fx({ gamesCount: 3 }));
    expect(d.games).toHaveLength(3);
    expect(d.arrival).toBe('09:00');
  });
});

describe('ennakon laatikot ja kommentti (17.11.2026)', () => {
  it('ottelu: Paikalla ja Peli alkaa, piilotus poistaa laatikon; kommentti siistitään', () => {
    const c = previewCard({ activityTypeId: 't:football_game', date: '2026-11-21', startTime: '14:00' }, fx({ location: 'Tali', previewNote: '  Tervetuloa   kannustamaan! ' }));
    expect(c.comment).toBe('Tervetuloa kannustamaan!');
    expect(availableBoxes(c)).toEqual(['arrival', 'kickoff', 'place']);
    expect(previewTimeBoxes(c)).toEqual([['Paikalla', '13.30'], ['Peli alkaa', '14.00']]);
    expect(previewTimeBoxes(c, new Set(['arrival']))).toEqual([['Peli alkaa', '14.00']]);
  });

  it('turnaus: 1. peli ja Pelit; tuntemattomat laatikot puuttuvat', () => {
    const c = previewCard({ activityTypeId: 't:football_tournament', date: '2026-11-22' }, fx({ games: [{ opponent: 'A', time: '09:00' }, { opponent: 'B' }] }));
    expect(availableBoxes(c)).toEqual(['arrival', 'kickoff', 'games']);
    expect(previewTimeBoxes(c, new Set(['kickoff']))).toEqual([['Paikalla', '8.30'], ['Pelit', '2']]);
    const empty = previewCard({ activityTypeId: 't:football_game', date: '2026-11-21' }, undefined);
    expect(availableBoxes(empty)).toEqual([]);
    expect(empty.comment).toBeUndefined();
  });
});

describe('harjoituspelin ennakko (17.11.2026)', () => {
  it('vastustajat, alku ja loppu; ei paikalla-aikaa eikä pelien määrää', () => {
    const c = previewCard(
      { activityTypeId: 't:football_friendly', date: '2026-11-25', startTime: '17:30', durationMin: 90 },
      fx({ games: [{ opponent: ' HJK  · Musta ' }, { opponent: '' }, { opponent: 'PK-35' }], location: 'Tali', level: 'haaste' }),
    );
    expect(c).toMatchObject({ kind: 'friendly', kickoff: '17:30', end: '19:00', location: 'Tali', games: [{ opponent: 'HJK · Musta' }, { opponent: 'PK-35' }] });
    expect(c.arrival).toBeUndefined();
    expect(previewKicker(c)).toBe('Harjoituspeli · Haaste');
    expect(availableBoxes(c)).toEqual(['kickoff', 'end', 'place']);
    expect(previewTimeBoxes(c)).toEqual([['Alkaa', '17.30'], ['Päättyy', '19.00']]);
  });

  it('ilman vastustajia ja aikaa yksi tyhjä rivi; yli puolenyön ei loppuaikaa', () => {
    const c = previewCard({ activityTypeId: 't:football_friendly', date: '2026-11-25' }, undefined);
    expect(c.games).toEqual([{}]);
    expect(availableBoxes(c)).toEqual([]);
    expect(previewCard({ activityTypeId: 't:football_friendly', date: '2026-11-25', startTime: '23:30', durationMin: 60 }, undefined).end).toBeUndefined();
  });
});

describe('pelien kentät kuvassa (26.12.2026)', () => {
  it('pelkkä kentän tunnus saa otsikon, selkeä nimi näytetään sellaisenaan', () => {
    expect(fieldLabel('C A2')).toBe('Kenttä: C A2');
    expect(fieldLabel('1')).toBe('Kenttä: 1');
    expect(fieldLabel('Kenttä 2')).toBe('Kenttä 2');
    expect(fieldLabel('Harjun halli')).toBe('Harjun halli');
  });

  it('valinta tarjotaan vain, kun peleillä on omia kenttiä, eikä se tee aikalaatikkoa', () => {
    const plan = { activityTypeId: 't:football_tournament', date: '2026-12-28' };
    const c = previewCard(plan, fx({ location: 'Messukeskus', games: [{ opponent: 'A', time: '10:30', location: 'C A2' }, { opponent: 'B', time: '13:00', location: 'C A1' }] }));
    expect(availableBoxes(c)).toContain('field');
    expect(previewTimeBoxes(c).map(([l]) => l)).toEqual(['Paikalla', '1. peli', 'Pelit']);
    // Yhteinen kenttä ilman tapahtuman paikkaa siirtyy Paikka-kohtaan otsikkoineen eikä toistu riveillä.
    const same = previewCard(plan, fx({ games: [{ opponent: 'A', location: 'C A2' }, { opponent: 'B', location: 'C A2' }] }));
    expect(same.location).toBe('Kenttä: C A2');
    expect(same.games.map((g) => g.location)).toEqual([undefined, undefined]);
    expect(availableBoxes(same)).not.toContain('field');
  });
});
