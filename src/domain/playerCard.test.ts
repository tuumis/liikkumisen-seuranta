// Pelaajakortti (1.12.2026): kauden luvut, pelipaikat, peliaika, treenit, osallistuminen ja ura.

import { describe, expect, it } from 'vitest';
import { activityTypeId } from './ids';
import { playerCard, playerCardCareer, playerCardSeasonDate, playerCardTiles } from './playerCard';
import { planned, session, typesMap } from './test-helpers';
import type { FootballDetails, Session } from './types';

const GAME = activityTypeId('football_game');
const FRIENDLY = activityTypeId('football_friendly');
const TRAINING = activityTypeId('football_training');
const M = { light: 0, moderate: 0, vigorous: 0 };
const fd = (sessionId: string, over: Partial<FootballDetails> = {}): FootballDetails => ({ sessionId, attendance: 'full', focusTags: [], updatedAt: 'x', updatedBy: 'd', ...over });

function input(today = '2026-11-20') {
  const sessions: Session[] = [
    session({ id: 'k1', date: '2026-04-10', activityTypeId: GAME, minutes: M }),
    session({ id: 'g1', date: '2026-09-05', activityTypeId: GAME, minutes: M, durationMin: 60 }),
    session({ id: 'g2', date: '2026-10-03', activityTypeId: GAME, minutes: M, durationMin: 60 }),
    session({ id: 'f1', date: '2026-10-20', activityTypeId: FRIENDLY, minutes: M }),
    session({ id: 'f2', date: '2026-10-25', activityTypeId: FRIENDLY, minutes: M }),
    session({ id: 't1', date: '2026-09-01', activityTypeId: TRAINING, minutes: M, plannedSessionId: 'p1' }),
    session({ id: 't2', date: '2026-09-08', activityTypeId: TRAINING, minutes: M, plannedSessionId: 'p2' }),
  ];
  const details = new Map<string, FootballDetails>([
    ['t1', fd('t1', { focusTags: ['one_v_one', 'small_sided'] })],
    ['t2', fd('t2', { focusTags: ['small_sided', 'passing'] })],
    ['k1', fd('k1', { team: 'Kevätjoukkue', opponent: 'HJK', goalsFor: 1, goalsAgainst: 0, playerGoals: 1 })],
    ['g1', fd('g1', { team: 'P2017 Sininen', opponent: 'HJK', goalsFor: 3, goalsAgainst: 1, playerGoals: 2, positions: ['fwd'], played: 'full' })],
    ['g2', fd('g2', { team: 'P2017 Valkoinen', opponent: 'PK-35', goalsFor: 0, goalsAgainst: 0, positions: ['fwd', 'mid'], played: 'none' })],
    ['f1', fd('f1', { team: 'P2017 Sininen', inStats: true, games: [{ opponent: 'KäPa', goalsFor: 1, goalsAgainst: 2, playerGoals: 1 }] })],
    ['f2', fd('f2', { team: 'P2017 Sininen', games: [{ opponent: 'Ilves', goalsFor: 5, goalsAgainst: 0, playerGoals: 3 }] })],
  ]);
  const plans = [
    planned({ id: 'p1', date: '2026-09-01', status: 'done', sessionId: 't1' }),
    planned({ id: 'p2', date: '2026-09-08', status: 'done', sessionId: 't2' }),
    planned({ id: 'p3', date: '2026-09-15', status: 'skipped', skipReason: 'sick' }),
    planned({ id: 'p4', date: '2026-09-22', status: 'skipped', skipReason: 'cancelled' }),
  ];
  return { sessions, details, types: typesMap(), planned: plans, today };
}

describe('pelaajakortti', () => {
  it('kauden luvut: pelit ja tilastoihin valitut harjoituspelit, maalit, V–T–H, paikat, peliaika, treenit ja osallistuminen', () => {
    const c = playerCard(input(), '2026-11-20');
    expect(c.season).toBe('Syksy 2026');
    expect(c).toMatchObject({ games: 3, wins: 1, draws: 1, losses: 1, goals: 3, trainings: 2, team: 'P2017 Sininen' });
    expect(c.positions).toEqual([
      { position: 'fwd', share: 1 },
      { position: 'mid', share: 0.5 },
    ]);
    expect(c.playShare).toBe(0.5);
    expect(c.participation).toBeCloseTo(2 / 3);
    expect(c.career).toEqual({ seasons: 2, games: 4, goals: 4 });
    // Harjoitusmuodot vain treeneistä: pienpelit kummassakin, 1v1 ja syöttely kerran.
    expect(c.focus.tagged).toBe(2);
    expect(c.focus.tags[0]).toEqual({ tag: 'small_sided', count: 2, share: 1 });
    expect(c.focus.tags.map((t) => t.tag).sort()).toEqual(['one_v_one', 'passing', 'small_sided']);
  });

  it('omatoiminen jalkapallo kuuluu treeneihin, Mukana-lukuun ja harjoitusmuotoihin; erittely omana lukunaan', () => {
    const SELF = activityTypeId('football_self');
    const base = input();
    const sessions = [...base.sessions, session({ id: 's1', date: '2026-09-10', activityTypeId: SELF, minutes: M, durationMin: 45 })];
    const details = new Map(base.details).set('s1', fd('s1', { focusTags: ['one_v_one'] }));
    const plans = [...base.planned, planned({ id: 'p5', date: '2026-09-12', activityTypeId: SELF, status: 'skipped', skipReason: 'other' })];
    const c = playerCard({ ...base, sessions, details, planned: plans }, '2026-11-20');
    expect(c.trainings).toBe(3);
    expect(c.selfTrainings).toBe(1);
    expect(c.participation).toBeCloseTo(2 / 4); // omatoimisen väliin jäänyt suunnitelma on poissaolo
    expect(c.focus.total).toBe(3);
    expect(c.focus.tagged).toBe(3);
    expect(c.focus.tags.find((t) => t.tag === 'one_v_one')?.count).toBe(2);
  });

  it('luvut ja uran rivi: omat maalit piilossa → maaliero eikä maaleja', () => {
    const c = playerCard(input(), '2026-11-20');
    expect(playerCardTiles(c, true).map(([l, v]) => `${l} ${v}`)).toEqual(['Pelit 3', 'Maalit 3', 'V–T–H 1–1–1', 'Peliaika 50 %', 'Treenit 2', 'Mukana 67 %']);
    expect(playerCardTiles(c, false)[1]).toEqual(['Maaliero', '4–3']);
    expect(playerCardCareer(c, true)).toBe('Ura: 2 kautta · 4 peliä · 4 maalia');
    expect(playerCardCareer(c, false)).toBe('Ura: 2 kautta · 4 peliä');
  });

  it('kausi: valittu, kuluva tai viimeisin pelattu', () => {
    const i = input();
    expect(playerCardSeasonDate(i, 'Kevät 2026')).toBe('2026-04-10');
    expect(playerCardSeasonDate(i, undefined)).toBe('2026-11-20');
    // Uuden kauden alussa ilman kirjauksia: edellinen kausi, jolla on pelejä.
    const later = { ...i, today: '2027-02-01' };
    expect(playerCardSeasonDate(later, undefined)).toBe('2026-10-20');
    expect(playerCard(later, playerCardSeasonDate(later, undefined)).season).toBe('Syksy 2026');
  });
});
