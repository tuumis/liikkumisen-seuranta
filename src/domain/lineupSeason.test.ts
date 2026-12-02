import { describe, expect, it } from 'vitest';
import { computeLineup, type LineupPlayer } from './lineup';
import { dayShare, playPercent, playRows, seasonPrior, seasonPriorGk, seasonRatio, seasonRows, type SeasonDay, type SeasonRow } from './lineupSeason';

const seg = (minutes: number, on: string[], gk?: string) => ({ minutes, def: on.slice(0, 1), mid: on.slice(1, 2), fwd: on.slice(2), ...(gk ? { gk } : {}) });

describe('seasonRows', () => {
  it('laskee kenttäminuutit, MV-minuutit ja tasaosuuden mukana olleista', () => {
    const days: SeasonDay[] = [
      { present: ['a', 'b', 'c', 'd'], games: [{ segments: [seg(10, ['a', 'b', 'c'], 'd'), seg(10, ['a', 'b', 'd'], 'c')] }] },
      { present: ['a', 'b'], games: [{ segments: [seg(10, ['a', 'b'])] }] },
    ];
    const r = seasonRows(days);
    expect(r.get('a')).toEqual({ days: 2, field: 30, gk: 0, gkGames: 0, fair: 25 });
    expect(r.get('d')).toEqual({ days: 1, field: 10, gk: 10, gkGames: 1, fair: 15 });
    expect(r.get('c')!.gk).toBe(10);
    expect(seasonRatio(r.get('a'))).toBeCloseTo(1.2);
    expect(seasonRatio(undefined)).toBeUndefined();
  });

  it('käyttää toteumaa, kun vaihdot on kirjattu', () => {
    const days: SeasonDay[] = [{ present: ['a', 'b'], actual: { '0:1': 900 }, games: [{ segments: [seg(10, ['a']), seg(10, ['b'])] }] }];
    const r = seasonRows(days);
    expect(r.get('a')!.field).toBe(15);
    expect(r.get('b')!.field).toBe(5);
  });
});

describe('seasonPrior', () => {
  it('enemmän pelanneet aloittavat edellä, ero rajattu 30 %:iin', () => {
    const rows = new Map([
      ['a', { days: 3, field: 150, gk: 0, gkGames: 0, fair: 100 }],
      ['b', { days: 3, field: 100, gk: 0, gkGames: 0, fair: 100 }],
      ['c', { days: 3, field: 60, gk: 0, gkGames: 0, fair: 100 }],
    ]);
    const p = seasonPrior(rows, ['a', 'b', 'c', 'new'], 40);
    expect(p.c).toBe(0);
    expect(p.b).toBe(8);
    expect(p.a).toBe(12);
    expect(p.new).toBe(Math.round(20 / 3));
  });

  it('ei tasausta ilman vertailukelpoista kautta', () => {
    expect(seasonPrior(new Map(), ['a', 'b'], 40)).toEqual({});
    expect(seasonPrior(new Map([['a', { days: 1, field: 10, gk: 0, gkGames: 0, fair: 10 }]]), ['a', 'b'], 40)).toEqual({});
  });

  it('vähemmän pelannut saa päivän laskennassa enemmän kenttäaikaa', () => {
    const players: LineupPlayer[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].map((id) => ({ id, positions: [], skills: {} }));
    const share = dayShare([25, 25, 25], 6, players.length);
    const rows = new Map(players.map((p) => [p.id, { days: 4, field: p.id === 'a' ? 60 : 100, gk: 0, gkGames: 0, fair: 100 }]));
    const prior = seasonPrior(rows, players.map((p) => p.id), share);
    const r = computeLineup({ players, games: [25, 25, 25], format: '7v7', intervalMin: 5, develop: false, prior, priorGk: { a: 1 } }); // a ei maalivahdiksi, jotta kenttäaika on vertailukelpoinen
    const field = (id: string) => r.games.reduce((a, g) => a + g.segments.reduce((b, s) => b + ([...s.def, ...s.mid, ...s.fwd].includes(id) ? s.minutes : 0), 0), 0);
    const others = players.filter((p) => p.id !== 'a').map((p) => field(p.id));
    const avg = others.reduce((x, y) => x + y, 0) / others.length;
    expect(field('a')).toBeGreaterThan(avg + 5);
  });
});

describe('seasonPriorGk', () => {
  it('maalivahtivuorot kiertävät kauden yli', () => {
    const row = (gkGames: number): SeasonRow => ({ days: 2, field: 50, gk: gkGames * 20, gkGames, fair: 50 });
    const rows = new Map([
      ['a', row(3)],
      ['b', row(1)],
      ['c', row(0)],
    ]);
    expect(seasonPriorGk(rows, ['a', 'b', 'c', 'new'])).toEqual({ a: 3, b: 1 });
    expect(seasonPriorGk(new Map([['a', row(2)]]), ['a', 'b'])).toEqual({});
  });
});

describe('kauden lähdedata (M4)', () => {
  it('lähteneen päivä ja pelaamatta jääneet pelit eivät tule mukaan', () => {
    const day: SeasonDay = {
      present: ['a', 'b', 'c'],
      left: ['c'],
      playedTo: 0,
      games: [{ segments: [seg(10, ['a', 'c'])] }, { segments: [seg(10, ['b'])] }],
    };
    const r = seasonRows([day]);
    expect(r.has('c')).toBe(false);
    expect(r.get('a')).toMatchObject({ days: 1, field: 10, fair: 5 });
    expect(r.get('b')).toMatchObject({ days: 1, field: 0, fair: 5 });
  });
});

// Peliaika (kenttä + maali) samana lukuna Pelaajat-näkymässä ja peluutuksen Kausi-osiossa (1.1.166, B1).
describe('playRows', () => {
  it('maalivahdin aika lasketaan peliaikaan; kesken lähtenyt ei vaikuta tasaosuuteen', () => {
    const days: SeasonDay[] = [
      { present: ['a', 'b', 'g'], left: ['x'], games: [{ segments: [seg(10, ['a', 'b'], 'g'), seg(10, ['a', 'x'], 'g')] }] },
    ];
    const r = playRows(days);
    // Päivän peliaika: a 20 + b 10 + g 20 = 50 min kolmelle → tasaosuus 17 min.
    expect(r.get('g')).toMatchObject({ field: 0, gk: 20, play: 20, fairPlay: 17 });
    expect(playPercent(r.get('g'))).toBe(118);
    expect(playPercent(r.get('b'))).toBe(59);
    expect(seasonRatio(r.get('g'))).toBe(0); // tasaus käyttää edelleen kenttäaikaa
    expect(playPercent(undefined)).toBeUndefined();
  });
});
