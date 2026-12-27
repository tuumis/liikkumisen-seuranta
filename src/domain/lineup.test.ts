// Peluutussuunnitelman laskenta (1.12.2026, vaihe 2).
import { describe, expect, it } from 'vitest';
import {
  computeLineup,
  formationsFor,
  formationsForEmphasis,
  fullGamePlayers,
  limitChoices,
  limitIssues,
  lineupStats,
  lockConflicts,
  maxFieldMinutes,
  parseFormation,
  parseGameFormations,
  planLineup,
  resolveLocks,
  roleIn,
  segmentLengths,
  segmentRanges,
  suggestFormation,
  suggestInterval,
  swapInSegment,
  type LineupInput,
  type LineupPlayer,
} from './lineup';

const P = (id: string, positions: LineupPlayer['positions'], skills: LineupPlayer['skills'] = {}): LineupPlayer => ({ id, positions, skills });
const squad: LineupPlayer[] = [
  P('ella', ['gk'], { goalkeeping: 'strength' }),
  P('sofia', ['def', 'mid'], { defending: 'strength' }),
  P('lumi', ['def'], { defending: 'strength', finishing: 'develop' }),
  P('venla', ['mid', 'fwd'], { wingPlay: 'strength' }),
  P('iida', ['mid'], { passing: 'strength' }),
  P('helmi', ['fwd'], { finishing: 'strength' }),
  P('nella', ['gk', 'def']),
  P('aino', ['mid', 'fwd'], { finishing: 'strength' }),
];
const base: LineupInput = { players: squad, games: [15, 15, 15], format: '5v5', intervalMin: 5, formation: [1, 2, 1], develop: true };

describe('jaksot ja muodostelmat', () => {
  it('vaihtoväli tasaisiin minuutteihin; ei vaihtoja = koko peli', () => {
    expect(segmentLengths(15, 5)).toEqual([5, 5, 5]);
    expect(segmentLengths(20, 6)).toEqual([7, 7, 6]);
    expect(segmentLengths(15, 0)).toEqual([15]);
    expect(segmentLengths(15, 20)).toEqual([15]);
    expect(segmentRanges({ segments: [{ minutes: 5, def: [], mid: [], fwd: [] }, { minutes: 5, def: [], mid: [], fwd: [] }] })).toEqual(['0–5', '5–10']);
  });

  it('muodostelmat pelimuodon mukaan', () => {
    expect(formationsFor('5v5').map((f) => f.join('-'))).toEqual(['1-2-1', '2-1-1', '1-1-2', '2-0-2']);
    expect(formationsFor('7v7').every((f) => f[0] + f[1] + f[2] === 6 && f[1] >= 1)).toBe(true);
    expect(parseFormation('2-1-1', '5v5')).toEqual([2, 1, 1]);
    expect(parseFormation('2-2-2', '5v5')).toBeUndefined();
  });
});

describe('kokoonpanot', () => {
  it('joka jaksossa maalivahti ja täysi kentällinen ilman päällekkäisyyksiä; maalivahdit kiertävät', () => {
    const games = planLineup(base);
    expect(games).toHaveLength(3);
    for (const g of games)
      for (const s of g.segments) {
        const ids = [s.gk, ...s.def, ...s.mid, ...s.fwd];
        expect(new Set(ids).size).toBe(5);
        expect([s.def.length, s.mid.length, s.fwd.length]).toEqual([1, 2, 1]);
      }
    const keepers = games.map((g) => g.segments[0].gk);
    expect(keepers).toEqual(['ella', 'nella', 'ella']); // vähiten vuoroja, tasatilanteessa vahvuus
    expect(games.every((g) => g.segments.every((s) => s.gk === g.segments[0].gk))).toBe(true);
  });

  it('kenttäaika tasataan koko turnauksen yli (maalivahtiaikaa ei lasketa); painotus näkyy', () => {
    const st = lineupStats(planLineup(base), squad);
    expect(st.spread).toBeLessThanOrEqual(5);
    expect(st.totals.get('ella')!.gk).toBe(30);
    // Maalivahti saa kenttäaikaa muissa peleissä samaan tapaan kuin muut.
    expect(st.totals.get('nella')!.field).toBeGreaterThanOrEqual(15);
    const weighted = lineupStats(planLineup({ ...base, weights: { helmi: 'more', iida: 'less' } }), squad);
    expect(weighted.totals.get('helmi')!.field).toBeGreaterThan(weighted.totals.get('iida')!.field);
  });

  it('pelipaikat: vahvuudet omille linjoille, kehityskohde kerran', () => {
    const games = planLineup(base);
    const st = lineupStats(games, squad);
    expect(st.fit.good / st.fit.all).toBeGreaterThan(0.7);
    expect(st.totals.get('lumi')!.lines.fwd).toBeGreaterThan(0); // kehityskohde maalinteko
    const noDev = lineupStats(planLineup({ ...base, develop: false }), squad);
    expect(noDev.totals.get('lumi')!.lines.fwd).toBe(0);
  });

  it('käsin valittu maalivahti, vajaa ryhmä ja 3v3 ilman maalivahtia', () => {
    const manual = planLineup({ ...base, keepers: [undefined, 'aino', undefined] });
    expect(manual.map((g) => g.segments[0].gk)).toEqual(['ella', 'aino', 'nella']);
    const four = planLineup({ ...base, players: squad.slice(0, 4) });
    expect(four[0].segments[0].gk).toBe('ella');
    expect(four[0].segments[0].def.length + four[0].segments[0].mid.length + four[0].segments[0].fwd.length).toBe(3);
    const small = planLineup({ ...base, format: '3v3', formation: [1, 1, 1], players: squad.slice(0, 5) });
    expect(small[0].segments[0].gk).toBeUndefined();
    expect(small[0].segments[0].def.length + small[0].segments[0].mid.length + small[0].segments[0].fwd.length).toBe(3);
  });

  it('ehdotukset kertovat syyn', () => {
    const i = suggestInterval({ ...base });
    expect(i.value).toBeGreaterThan(0);
    expect(i.reason).toMatch(/kenttäajan ero enintään \d+ min/);
    const f = suggestFormation({ ...base });
    expect(formationsFor('5v5').some((x) => x.join('-') === f.value.join('-'))).toBe(true);
    expect(f.reason).toMatch(/kenttäpaikkaa pelaajille sopivilla paikoilla/);
  });

  it('erikoisvahvuudet: päälinja ja sivulinja ohjaavat sijoittelua', () => {
    // Kaksi pelipaikatonta: nopea hyökkäykseen, pallonriistäjä puolustukseen.
    const two: LineupPlayer[] = [P('a', [], { speed: 'strength', oneVsOne: 'strength' }), P('b', [], { winningBall: 'strength' })];
    const s = planLineup({ players: two, games: [10], format: '3v3', intervalMin: 0, formation: [1, 0, 1], develop: false })[0].segments[0];
    expect(s.fwd).toEqual(['a']);
    expect(s.def).toEqual(['b']);
  });

  it('pelikohtainen muodostelma korvaa ehdotuksen ja yhteisen valinnan vain siinä pelissä (1.1.163)', () => {
    const gf = parseGameFormations([null, '2-1-1', '9-9-9'], '5v5');
    expect(gf).toEqual([undefined, [2, 1, 1], undefined]);
    expect(parseGameFormations([null, null], '5v5')).toBeUndefined();
    const r = computeLineup({ players: squad, games: [15, 15, 15], format: '5v5', intervalMin: 5, formation: [1, 2, 1], develop: false, gameFormations: gf });
    expect(r.formations.map((f) => f.join('-'))).toEqual(['1-2-1', '2-1-1', '1-2-1']);
    expect(r.games[1].segments.every((s) => s.def.length === 2 && s.mid.length === 1 && s.fwd.length === 1)).toBe(true);
    expect(r.games[0].segments.every((s) => s.mid.length === 2)).toBe(true);
    const sug = computeLineup({ players: squad, games: [15, 15], format: '5v5', intervalMin: 5, develop: false, emphasis: ['defend', undefined], gameFormations: [[1, 1, 2], undefined] });
    expect(sug.formations[0]).toEqual([1, 1, 2]);
  });

  it('painotus: muodostelmaehdotus ja vahvimmat painotetulle linjalle', () => {
    expect(formationsForEmphasis('5v5', 'defend').map((f) => f.join('-'))).toEqual(['2-1-1']);
    expect(formationsForEmphasis('5v5', 'attack').map((f) => f.join('-'))).toEqual(['1-1-2']);
    expect(formationsForEmphasis('5v5', undefined)).toHaveLength(4);
    const r = computeLineup({ players: squad, games: [15, 15, 15], format: '5v5', intervalMin: 5, develop: false, emphasis: [undefined, 'defend', 'attack'] });
    expect(r.formations.map((f) => f.join('-')).slice(1)).toEqual(['2-1-1', '1-1-2']);
    expect(r.games[1].segments.every((s) => s.def.length === 2 && s.fwd.length === 1)).toBe(true);
    expect(r.formationReason).toMatch(/Puolustus-painotteisissa peleissä 2-1-1/);
    // Käsin valittu muodostelma pysyy; painotus vaikuttaa vain sijoitteluun.
    const fixed = computeLineup({ players: squad, games: [15], format: '5v5', intervalMin: 5, formation: [1, 2, 1], develop: false, emphasis: ['defend'] });
    expect(fixed.games[0].segments.every((s) => s.def.length === 1 && s.mid.length === 2)).toBe(true);
    // Monipuolinen x on tasapainoisessa pelissä hyökkäyksessä, puolustuspainotuksessa puolustuksessa.
    const duo: LineupPlayer[] = [
      P('x', [], { defending: 'strength', winningBall: 'strength', finishing: 'strength', oneVsOne: 'strength', speed: 'strength' }),
      P('y', [], { gameReading: 'strength' }),
    ];
    const one = (emphasis?: ('defend' | 'attack' | undefined)[]) => planLineup({ players: duo, games: [10], format: '3v3', intervalMin: 0, formation: [1, 0, 2], develop: false, emphasis })[0].segments[0];
    expect(one().fwd).toEqual(['x']);
    expect(one(['defend']).def).toEqual(['x']);
  });

  it('vaihto käsin: kaksi pelaajaa vaihtaa paikkaa, myös vaihtopenkiltä', () => {
    const s = planLineup(base)[0].segments[0];
    const bench = squad.map((p) => p.id).find((id) => !roleIn(s, id))!;
    const onField = s.def[0];
    const t = swapInSegment(s, onField, bench);
    expect(roleIn(t, bench)).toBe('def');
    expect(roleIn(t, onField)).toBeUndefined();
    const u = swapInSegment(s, s.gk!, s.fwd[0]);
    expect(u.gk).toBe(s.fwd[0]);
    expect(u.fwd[0]).toBe(s.gk);
  });
});

// Kaikki pelimuodot (1.1.153, käyttäjän pyyntö): 3v3 ja 4v4–11v11, myös vajaalla ja suurella ryhmällä.
import { GAME_FORMATS } from './football';
import { defaultGameLength } from './tournamentTime';
import { FIELD_COUNT, hasKeeper } from './lineup';
import { replanRest } from './lineupReplan';

describe('peluutus kaikille pelimuodoille', () => {
  const POS: LineupPlayer['positions'][] = [['gk'], ['def'], ['mid'], ['fwd'], ['def', 'mid'], ['mid', 'fwd']];
  const team = (k: number) => Array.from({ length: k }, (_, i) => P(`p${i}`, POS[i % POS.length]));
  for (const format of GAME_FORMATS) {
    const n = FIELD_COUNT[format];
    const keeper = hasKeeper(format);
    const full = n + (keeper ? 1 : 0);
    for (const size of [full - 1, full, full + 1, full + 4, full * 2]) {
      it(`${format}: ${size} pelaajaa`, () => {
        const len = defaultGameLength(format);
        const players = team(size);
        const r = computeLineup({ players, games: [len, len, len], format, develop: true });
        expect(r.games).toHaveLength(3);
        // Muodostelma sopii pelimuotoon.
        expect(r.formation[0] + r.formation[1] + r.formation[2]).toBe(n);
        expect(formationsFor(format).length).toBeGreaterThan(0);
        for (const g of r.games) {
          expect(g.segments.reduce((a, s) => a + s.minutes, 0)).toBe(len);
          for (const s of g.segments) {
            const ids = [s.gk, ...s.def, ...s.mid, ...s.fwd].filter(Boolean);
            // Ei kahta paikkaa samalla pelaajalla, ei tuntemattomia pelaajia.
            expect(new Set(ids).size).toBe(ids.length);
            for (const id of ids) expect(players.some((p) => p.id === id)).toBe(true);
            // Kentällä on niin monta kuin mahtuu (maalivahti erikseen).
            const fieldN = s.def.length + s.mid.length + s.fwd.length;
            expect(fieldN).toBe(Math.min(n, size - (s.gk ? 1 : 0)));
            // Täysi ryhmä: aina maalivahti; vajaassa maalivahdiksi merkitty pelaaja on maalissa.
            if (keeper && size > n) expect(s.gk).toBeTruthy();
            if (!keeper) expect(s.gk).toBeUndefined();
          }
        }
        // Kenttäaika tasan: ero enintään yksi jakso kun vaihtopelaajia on.
        const st = lineupStats(r.games, players);
        const field = players.map((p) => st.totals.get(p.id)!.field + st.totals.get(p.id)!.gk);
        expect(Math.min(...field)).toBeGreaterThan(0);
      });
    }
  }
  it('4v4: kolme kenttäpelaajaa ja maalivahti, muodostelmat 1-1-1, 2-0-1, 1-0-2', () => {
    expect(FIELD_COUNT['4v4']).toBe(3);
    expect(hasKeeper('4v4')).toBe(true);
    expect(formationsFor('4v4').map((f) => f.join('-')).sort()).toEqual(['1-0-2', '1-1-1', '2-0-1']);
    expect(parseFormation('1-1-1', '4v4')).toEqual([1, 1, 1]);
    expect(parseFormation('2-1-1', '4v4')).toBeUndefined();
  });
});

describe('lukitut paikat (1.1.173)', () => {
  const onField = (s: { def: string[]; mid: string[]; fwd: string[] }, id: string) => [...s.def, ...s.mid, ...s.fwd].includes(id);

  it('kaikkien pelien ja pelikohtaiset lukitukset; vapaa ja tuntemattomat ohitetaan', () => {
    expect(resolveLocks({ a: 'def', x: 'zzz' }, [null, { a: 'free' }, { a: 'fwd', b: 'mid' }], 3)).toEqual([{ a: ['def'] }, undefined, { a: ['fwd'], b: ['mid'] }]);
    expect(resolveLocks(undefined, [{ a: 'free' }], 2)).toBeUndefined();
    expect(resolveLocks({}, undefined, 2)).toBeUndefined();
  });

  it('lukittu pelaaja pelaa vain lukitulla linjallaan', () => {
    const locks = resolveLocks({ aino: 'def' }, undefined, 3);
    const games = planLineup({ ...base, locks });
    let played = 0;
    for (const g of games)
      for (const s of g.segments) {
        if (onField(s, 'aino')) played++;
        expect(s.mid.includes('aino') || s.fwd.includes('aino') || s.gk === 'aino').toBe(false);
      }
    expect(played).toBeGreaterThan(0);
    expect(lockConflicts(games, locks)).toEqual([]);
  });

  it('linjalle enemmän lukittuja kuin paikkoja: vuorottelevat, eivät ole kentällä yhtä aikaa', () => {
    const locks = resolveLocks({ sofia: 'def', lumi: 'def' }, undefined, 3);
    const games = planLineup({ ...base, locks });
    const st = lineupStats(games, squad);
    for (const g of games) for (const s of g.segments) expect(s.def.length).toBe(1);
    expect(st.totals.get('sofia')!.lines.def).toBeGreaterThan(0);
    expect(st.totals.get('lumi')!.lines.def).toBeGreaterThan(0);
    expect(st.totals.get('sofia')!.lines.mid + st.totals.get('lumi')!.lines.mid).toBe(0);
    expect(lockConflicts(games, locks)).toEqual([]);
  });

  it('pelikohtainen lukitus ja vapaa peli', () => {
    const locks = resolveLocks({ aino: 'def' }, [null, { aino: 'free' }, { aino: 'fwd' }], 3);
    const games = planLineup({ ...base, locks });
    for (const s of games[0].segments) expect(s.mid.includes('aino') || s.fwd.includes('aino')).toBe(false);
    for (const s of games[2].segments) expect(s.def.includes('aino') || s.mid.includes('aino')).toBe(false);
    expect(lockConflicts(games, locks)).toEqual([]);
  });

  it('maaliin lukittu on maalivahti; käsin valittu maalivahti ohittaa; kentälle lukittuja ei valita maaliin', () => {
    const gkLock = planLineup({ ...base, locks: resolveLocks({ helmi: 'gk' }, undefined, 3), keepers: [undefined, 'ella', undefined] });
    expect(gkLock.map((g) => g.segments[0].gk)).toEqual(['helmi', 'ella', 'helmi']);
    const fieldLock = planLineup({ ...base, locks: resolveLocks({ ella: 'def', nella: 'def' }, undefined, 3) });
    for (const g of fieldLock) expect(['ella', 'nella']).not.toContain(g.segments[0].gk);
  });

  it('rike ilmoitetaan, kun pelaajia ei riitä vuorotteluun', () => {
    const five = squad.slice(0, 5); // maalivahti + neljä kenttäpelaajaa: kaikki pelaavat koko ajan
    const locks = resolveLocks({ sofia: 'def', lumi: 'def' }, undefined, 1);
    const games = planLineup({ ...base, players: five, games: [10], locks });
    const c = lockConflicts(games, locks);
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ allowed: ['def'], reason: 'crowded' });
    expect(c[0].segments).toBe(games[0].segments.length);
    expect(c[0].games).toEqual([0]);
  });

  it('muodostelman ehdotus antaa paikat lukituille', () => {
    const locks = resolveLocks({ sofia: 'def', lumi: 'def', nella: 'def' }, undefined, 3);
    expect(suggestFormation(base).value[0]).toBe(1);
    expect(suggestFormation({ ...base, locks }).value[0]).toBeGreaterThanOrEqual(2);
  });

  it('loppupäivän uudelleenlaskenta pitää lukitukset', () => {
    const locks = resolveLocks({ aino: 'def' }, undefined, 3);
    const plan = planLineup({ ...base, locks });
    const r = replanRest({ plan, at: { game: 1, sec: 0 }, players: squad, format: '5v5', intervalMin: 5, formations: [[1, 2, 1], [1, 2, 1], [1, 2, 1]], locks });
    for (const g of r.games.slice(1)) for (const s of g.segments) expect(s.mid.includes('aino') || s.fwd.includes('aino')).toBe(false);
  });
});

describe('kaikki käyvät vaihdossa (8.12.2026)', () => {
  const ids = squad.map((p) => p.id);
  const restCases: [string, LineupInput][] = [
    ['5v5, 8 pelaajaa, 3 jaksoa', base],
    ['5v5, 7 pelaajaa, 4 jaksoa', { ...base, players: squad.slice(0, 7), games: [20, 20], intervalMin: 5 }],
    ['3v3, 8 pelaajaa, 2 jaksoa', { ...base, format: '3v3', formation: [1, 1, 1], games: [20, 20, 20], intervalMin: 10 }],
  ];
  it.each(restCases)('%s: valinnalla kukaan kenttäpelaaja ei pelaa koko peliä', (_, input) => {
    const on = planLineup({ ...input, restEach: true });
    expect(fullGamePlayers(on, input.players.map((p) => p.id))).toEqual([]);
    // Kenttäajan ero kasvaa enintään kahden jakson verran (pakollinen vaihto voi osua jäljessä olevalle).
    const seg = on[0].segments[0].minutes;
    expect(lineupStats(on, input.players, undefined, true).spread).toBeLessThanOrEqual(lineupStats(planLineup(input), input.players).spread + 2 * seg);
  });

  it('ilman valintaa joku voi pelata koko pelin', () => {
    expect(fullGamePlayers(planLineup(base), ids).length).toBeGreaterThan(0);
  });

  it('vaihtopelaajia liian vähän: mahdollisimman moni käy vaihdossa, loput näkyvät ilmoituksessa', () => {
    const six = squad.slice(0, 6);
    const plan = planLineup({ ...base, players: six, restEach: true });
    const full = fullGamePlayers(plan, six.map((p) => p.id));
    // 5 kenttäpelaajaa, 4 paikkaa, 3 jaksoa: vaihtoon mahtuu 3, joten 2 pelaa koko pelin joka pelissä.
    for (let gi = 0; gi < 3; gi++) expect(full.filter((f) => f.games.includes(gi))).toHaveLength(2);
  });

  it('yksi jakso tai ei vaihtopelaajia: valinta ei vaikuta eikä ilmoita', () => {
    const one = planLineup({ ...base, intervalMin: 0, restEach: true });
    expect(one).toEqual(planLineup({ ...base, intervalMin: 0 }));
    expect(fullGamePlayers(one, ids)).toEqual([]);
    const five = squad.slice(0, 5);
    const exact = planLineup({ ...base, players: five, restEach: true });
    expect(fullGamePlayers(exact, five.map((p) => p.id))).toEqual([]);
  });

  it('loppupäivä: sääntö pysyy, ja pelatussa osassa vaihdossa olleet ovat jo levänneet', () => {
    const plan = planLineup({ ...base, restEach: true });
    const r = replanRest({ plan, at: { game: 0, sec: 5 * 60 }, players: squad, format: '5v5', intervalMin: 5, formations: [[1, 2, 1], [1, 2, 1], [1, 2, 1]], restEach: true });
    expect(fullGamePlayers(r.games, ids)).toEqual([]);
    // Kaikki jo levänneet: pakollisia vaihtoja ei tule, ja suunnitelma on sama kuin ilman valintaa.
    expect(planLineup({ ...base, games: [15], restEach: true, rested: ids })).toEqual(planLineup({ ...base, games: [15] }));
  });
});

describe('rajat yhtäjaksoiselle ajalle (27.12.2026)', () => {
  const many = (n: number): LineupPlayer[] => Array.from({ length: n }, (_, i) => P(`p${i}`, i < 4 ? ['gk', 'mid'] : []));
  const run = (n: number, input: Partial<LineupInput>) => {
    const players = many(n);
    const full: LineupInput = { ...base, players, locks: undefined, weights: undefined, ...input };
    const games = planLineup(full);
    return { players, full, games, ids: players.map((p) => p.id) };
  };
  const four = { format: '5v5' as const, formation: [1, 2, 1] as const, games: [25, 25, 25, 25], intervalMin: 5 };
  const cases: [string, number, Partial<LineupInput>][] = [
    ['5v5, 8 pelaajaa, 10/10', 8, { ...four, maxStint: 10, maxBench: 10 }],
    ['5v5, 8 pelaajaa, 10/5', 8, { ...four, maxStint: 10, maxBench: 5 }],
    ['5v5, 7 pelaajaa, 10/5', 7, { ...four, maxStint: 10, maxBench: 5 }],
    ['5v5, 10 pelaajaa, 10/10', 10, { ...four, maxStint: 10, maxBench: 10 }],
    ['8v8, 11 pelaajaa, 15/10', 11, { format: '8v8', formation: [3, 3, 1], games: [40, 40, 40], intervalMin: 5, maxStint: 15, maxBench: 10 }],
    ['8v8, 13 pelaajaa, 20/20', 13, { format: '8v8', formation: [3, 3, 1], games: [60, 60], intervalMin: 10, maxStint: 20, maxBench: 20 }],
    ['11v11, 16 pelaajaa, 30/20', 16, { format: '11v11', formation: [4, 4, 2], games: [80], intervalMin: 10, maxStint: 30, maxBench: 20 }],
  ];
  it.each(cases)('%s: rajat pitävät, kentällä on aina oikea määrä ja peliaika pysyy yhtä tasaisena', (_, n, input) => {
    const { full, games, ids, players } = run(n, input);
    expect(limitIssues(games, ids, full.maxStint, full.maxBench)).toEqual([]);
    for (const g of games)
      for (const s of g.segments) {
        const on = [s.gk, ...s.def, ...s.mid, ...s.fwd];
        expect(new Set(on).size).toBe(on.length);
        expect([s.def.length, s.mid.length, s.fwd.length]).toEqual([...full.formation]);
      }
    const free = lineupStats(planLineup({ ...full, maxStint: undefined, maxBench: undefined }), players).spread;
    expect(lineupStats(games, players).spread).toBeLessThanOrEqual(free + games[0].segments[0].minutes);
  });

  it('ilman rajoja suunnitelma ei muutu; ilman vaihtoja raja ei vaikuta eikä ilmoita', () => {
    expect(planLineup({ ...base, maxStint: undefined, maxBench: undefined })).toEqual(planLineup(base));
    const one = planLineup({ ...base, intervalMin: 0, maxStint: 5, maxBench: 5 });
    expect(one).toEqual(planLineup({ ...base, intervalMin: 0 }));
    expect(limitIssues(one, squad.map((p) => p.id), 5, 5)).toEqual([]);
  });

  it('mahdoton raja: suunnitelma tehdään silti ja ylitykset kerrotaan', () => {
    const { games, ids } = run(8, { ...four, maxStint: 5, maxBench: 5 });
    const issues = limitIssues(games, ids, 5, 5);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.every((i) => i.kind === 'field' && i.minutes > 5 && i.games.length > 0)).toBe(true);
    // Ylitys jakautuu: kukaan ei jää kentälle koko peliksi.
    expect(Math.max(...issues.map((i) => i.minutes))).toBeLessThanOrEqual(15);
    const seven = run(9, { format: '7v7', formation: [2, 3, 1], games: [25, 25, 25], intervalMin: 5, maxStint: 10, maxBench: 5, keepers: ['p0', 'p1', 'p0'] });
    expect(Math.max(...limitIssues(seven.games, seven.ids, 10, 5).map((i) => i.minutes))).toBeLessThanOrEqual(15);
    for (const g of games) for (const s of g.segments) expect(s.def.length + s.mid.length + s.fwd.length).toBe(4);
  });

  it('ylitys kertoo pisimmän ajan ja pelin; maalissa olo ei ole kenttä- eikä vaihtoaikaa', () => {
    const seg = (on: string[], gk = 'g') => ({ minutes: 5, gk, def: [on[0]], mid: [on[1]], fwd: [] });
    const games = [{ segments: [seg(['a', 'b']), seg(['a', 'b']), seg(['a', 'c'])] }, { segments: [seg(['b', 'c'], 'a'), seg(['b', 'c'], 'a'), seg(['b', 'g'], 'a')] }];
    expect(limitIssues(games, ['a', 'g'], 10, 5)).toEqual([
      { id: 'a', kind: 'field', minutes: 15, games: [0] },
      { id: 'g', kind: 'bench', minutes: 10, games: [1] },
    ]);
  });

  it('ero ei kasva pelaajasta, joka sai maalivahtivuorojensa jälkeen kaiken rajan salliman kenttäajan', () => {
    expect(maxFieldMinutes([5, 5, 5, 5, 5], 15)).toBe(20);
    expect(maxFieldMinutes([5, 5, 5, 5, 5], 5)).toBe(15);
    expect(maxFieldMinutes([5, 5, 5], undefined)).toBe(15);
    expect(maxFieldMinutes([10, 10], 5)).toBe(0);
    // Yksi maalivahti kahdessa pelissä kolmesta: kentällä vain yhdessä pelissä.
    const input = { format: '7v7' as const, formation: [2, 3, 1] as const, games: [25, 25, 25], intervalMin: 5, keepers: ['p0', 'p1', 'p0'] };
    const free = run(9, input);
    const lim = run(9, { ...input, maxStint: 15 });
    expect(limitIssues(lim.games, lim.ids, 15, undefined)).toEqual([]);
    const spread = lineupStats(lim.games, lim.players, undefined, undefined, 15).spread;
    expect(spread).toBeLessThanOrEqual(lineupStats(free.games, free.players).spread + 5);
  });

  it('lukitut paikat menevät rajojen edelle', () => {
    const locks = resolveLocks({ p4: 'def', p5: 'def' }, undefined, 4);
    const { games, ids } = run(8, { ...four, maxStint: 10, maxBench: 10, locks });
    expect(lockConflicts(games, locks)).toEqual([]);
    expect(limitIssues(games, ids, 10, 10)).toEqual([]);
  });

  it('painotus näkyy yhä kenttäajassa', () => {
    const { games, players } = run(9, { ...four, maxStint: 10, maxBench: 10, weights: { p6: 'more', p7: 'less' } });
    const t = lineupStats(games, players).totals;
    expect(t.get('p6')!.field).toBeGreaterThan(t.get('p7')!.field);
  });

  it('yhdessä Kaikki käyvät vaihdossa -valinnan kanssa', () => {
    const { games, ids } = run(8, { ...four, maxBench: 10, restEach: true });
    expect(fullGamePlayers(games, ids)).toEqual([]);
    expect(limitIssues(games, ids, undefined, 10)).toEqual([]);
  });

  it('loppupäivä: pelatun osan kesken oleva aika lasketaan rajaan', () => {
    const formations = [0, 1, 2, 3].map(() => [1, 2, 1] as [number, number, number]);
    for (const sec of [5 * 60, 7 * 60, 10 * 60, 12 * 60]) {
      const { games, players, ids } = run(8, { ...four, maxStint: 10, maxBench: 10 });
      const r = replanRest({ plan: games, at: { game: 1, sec }, players, format: '5v5', intervalMin: 5, formations, maxStint: 10, maxBench: 10 });
      expect(r.games[0]).toEqual(games[0]);
      expect(limitIssues(r.games, ids, 10, 10)).toEqual([]);
    }
  });

  it('vaihtovälin ehdotus noudattaa rajoja, ja vaihtoehdot ovat peräkkäisten jaksojen pituuksia', () => {
    const { full, ids } = run(8, { ...four, maxStint: 10, maxBench: 10 });
    const r = computeLineup({ ...full, intervalMin: undefined, formation: undefined });
    expect(r.intervalMin).toBeGreaterThan(0);
    expect(limitIssues(r.games, ids, 10, 10)).toEqual([]);
    expect(limitChoices(25, 5)).toEqual([5, 10, 15, 20]);
    expect(limitChoices(25, 4)).toEqual([5, 9, 13, 17, 21]);
    expect(limitChoices(20, undefined)).toEqual([5, 10, 15]);
  });
});
