// Taktiikkataulu (1.1.157): merkit, piirrokset, kumi ja tallennetun taulun säilyminen.
import { describe, expect, it } from 'vitest';
import { addStroke, applySituation, arrowHead, basisKey, clearOwn, distToStroke, eraseAt, freeSegment, freshBoard, moveToken, opponentStart, parseBoard, pushPoint, rebase, resetOwn, situationOf, tokenRole, type BoardState } from './tacticsBoard';

const own = [
  { id: 'g', x: 10, y: 39 },
  { id: 'a', x: 37, y: 20 },
  { id: 'b', x: 37, y: 58 },
  { id: 'c', x: 100, y: 39 },
  { id: 's' }, // vaihdossa
];

describe('merkin väri', () => {
  const seg = { minutes: 0, gk: 'g', def: ['d'], mid: ['m'], fwd: [] };
  it('kokoonpanon paikka ensin, vaihdosta tuodulla merkitty pelipaikka', () => {
    expect(tokenRole(seg, 'd', ['fwd'])).toBe('def');
    expect(tokenRole(seg, 'x', ['mid', 'def'])).toBe('mid');
    expect(tokenRole(undefined, 'x', ['fwd'])).toBe('fwd');
  });
  it('MV vain ainoana merkintänä, ilman merkintää harmaa', () => {
    expect(tokenRole(seg, 'x', ['gk', 'def'])).toBe('def');
    expect(tokenRole(seg, 'x', ['gk'])).toBe('gk');
    expect(tokenRole(seg, 'x', [])).toBeUndefined();
    expect(tokenRole(seg, 'x')).toBeUndefined();
  });
});

describe('taktiikkataulu', () => {
  it('kaikki omat vaihtoon: vastustaja, pallo ja viivat pysyvät, eikä tyhjennys peruunnu uudelleen avattaessa', () => {
    const b = addStroke(freshBoard('0:0:x', own, 5), { kind: 'pen', color: 'white', pts: [10, 10, 30, 30] });
    const c = clearOwn(b);
    expect(c.tokens.filter((t) => t.kind === 'own').every((t) => t.x === undefined && t.y === undefined)).toBe(true);
    expect(c.tokens.filter((t) => t.kind !== 'own')).toEqual(b.tokens.filter((t) => t.kind !== 'own'));
    expect(c.strokes).toEqual(b.strokes);
    expect(rebase(parseBoard(JSON.stringify(c)), '0:0:x', own, 5).tokens.filter((t) => t.kind === 'own' && t.x !== undefined)).toEqual([]);
  });
  it('uusi taulu: omat merkit kokoonpanon paikoille, vastustaja peilikuvana, pallo keskellä', () => {
    const b = freshBoard('0:0:x', own, 5);
    expect(b.tokens.filter((t) => t.kind === 'own').map((t) => t.id)).toEqual(['g', 'a', 'b', 'c', 's']);
    expect(b.tokens.find((t) => t.id === 's')!.x).toBeUndefined();
    const opp = b.tokens.filter((t) => t.kind === 'opp');
    expect(opp).toHaveLength(5);
    expect(opp[0]).toMatchObject({ x: 140, y: 39 });
    expect(b.tokens.find((t) => t.kind === 'ball')).toMatchObject({ x: 75, y: 39 });
    expect(b.opp).toBe(false);
  });
  it('vastustajia täydennetään, jos omia on kentällä vähemmän', () => {
    expect(opponentStart(own.slice(0, 2), 4).map((t) => [t.x, t.y])).toEqual([[140, 39], [113, 20], [90, 10], [90, 22]]);
  });
  it('siirto rajautuu kentälle; oma pelaaja voi palata vaihtoon, pallo ei', () => {
    let b = freshBoard('k', own, 5);
    b = moveToken(b, 'a', { x: 200, y: -5 });
    expect(b.tokens.find((t) => t.id === 'a')).toMatchObject({ x: 149, y: 1 });
    b = moveToken(b, 'a', undefined);
    expect(b.tokens.find((t) => t.id === 'a')!.x).toBeUndefined();
    b = moveToken(b, 'ball', undefined);
    expect(b.tokens.find((t) => t.id === 'ball')!.x).toBe(75);
  });
  it('sama kokoonpano: tallennetut paikat ja piirrokset säilyvät, pelaajalista päivittyy', () => {
    let b = freshBoard('k1', own, 5);
    b = moveToken(b, 'a', { x: 60, y: 30 });
    b = addStroke(b, { kind: 'pen', color: 'white', pts: [10, 10, 20, 20] });
    const r = rebase(b, 'k1', [...own.filter((o) => o.id !== 'b'), { id: 'n' }], 5);
    expect(r.tokens.find((t) => t.id === 'a')).toMatchObject({ x: 60, y: 30 });
    expect(r.tokens.some((t) => t.id === 'b')).toBe(false);
    expect(r.tokens.find((t) => t.id === 'n')).toEqual({ id: 'n', kind: 'own' });
    expect(r.strokes).toHaveLength(1);
  });
  it('kokoonpano vaihtui: omat merkit uusiin paikkoihin, piirrokset, vastustaja ja näkymä säilyvät', () => {
    let b: BoardState = { ...freshBoard('k1', own, 5), view: 'attack', opp: true };
    b = moveToken(b, 'opp-0', { x: 120, y: 10 });
    b = moveToken(b, 'a', { x: 60, y: 30 });
    b = addStroke(b, { kind: 'run', color: 'yellow', pts: [10, 10, 20, 20] });
    const r = rebase(b, 'k2', own, 5);
    expect(r.basis).toBe('k2');
    expect(r.tokens.find((t) => t.id === 'a')).toMatchObject({ x: 37, y: 20 });
    expect(r.tokens.find((t) => t.id === 'opp-0')).toMatchObject({ x: 120, y: 10 });
    expect(r).toMatchObject({ view: 'attack', opp: true });
    expect(r.strokes).toHaveLength(1);
    expect(resetOwn(moveToken(r, 'a', { x: 1, y: 1 }), own).tokens.find((t) => t.id === 'a')).toMatchObject({ x: 37, y: 20 });
  });
  it('viivat: napautus ohitetaan, pisteitä harvennetaan, kumi poistaa lähellä olevan', () => {
    let b = freshBoard('k', own, 5);
    expect(addStroke(b, { kind: 'pen', color: 'red', pts: [5, 5, 5.5, 5.2] }).strokes).toHaveLength(0);
    expect(pushPoint([0, 0], 0.2, 0.2)).toEqual([0, 0]);
    expect(pushPoint([0, 0], 1, 1)).toEqual([0, 0, 1, 1]);
    b = addStroke(b, { kind: 'pass', color: 'white', pts: [10, 10, 50, 10] });
    b = addStroke(b, { kind: 'pen', color: 'red', pts: [10, 60, 50, 60] });
    expect(distToStroke([10, 10, 50, 10], 30, 12)).toBeCloseTo(2);
    const e = eraseAt(b, 30, 11);
    expect(e.strokes.map((s) => s.color)).toEqual(['red']);
    expect(eraseAt(e, 100, 40)).toBe(e);
  });
  it('nuolenkärki osoittaa viivan suuntaan', () => {
    const h = arrowHead([0, 10, 20, 10])!.split(' ').map((p) => p.split(',').map(Number));
    expect(h[0]).toEqual([20, 10]);
    expect(h[1][0]).toBeLessThan(20);
    expect(h[2][0]).toBeLessThan(20);
    expect(arrowHead([0, 0])).toBeUndefined();
  });
  it('tallennettu taulu luetaan turvallisesti', () => {
    const b = addStroke(freshBoard('k', own, 5), { kind: 'pen', color: 'white', pts: [1, 1, 9, 9] });
    expect(parseBoard(JSON.stringify(b))).toEqual(b);
    expect(parseBoard('{"v":2}')).toBeUndefined();
    expect(parseBoard('rikki')).toBeUndefined();
    const bad = parseBoard(JSON.stringify({ ...b, strokes: [{ kind: 'x', color: 'white', pts: [] }], tokens: [...b.tokens, { id: 1 }] }))!;
    expect(bad.strokes).toHaveLength(0);
    expect(bad.tokens).toHaveLength(b.tokens.length);
  });
  it('tallennettu tilanne: poissa olevat pois, muut paikalla olevat vaihtoon, piirrokset ja näkymä tilanteesta', () => {
    let saved: BoardState = { ...freshBoard('k1', own, 5), view: 'attack', opp: true };
    saved = moveToken(saved, 'a', { x: 120, y: 20 });
    saved = moveToken(saved, 'x', { x: 1, y: 1 });
    saved = { ...saved, tokens: [...saved.tokens, { id: 'gone', kind: 'own', x: 100, y: 50 }] };
    saved = addStroke(saved, { kind: 'run', color: 'red', pts: [100, 20, 130, 20] });
    const s = situationOf(saved);
    expect(s).not.toHaveProperty('basis');
    const cur = freshBoard('k2', [...own, { id: 'n', x: 50, y: 50 }], 5);
    const r = applySituation(cur, s, [...own, { id: 'n', x: 50, y: 50 }], 5);
    expect(r.basis).toBe('k2');
    expect(r).toMatchObject({ view: 'attack', opp: true });
    expect(r.strokes).toHaveLength(1);
    expect(r.tokens.find((t) => t.id === 'a')).toMatchObject({ x: 120, y: 20 });
    expect(r.tokens.some((t) => t.id === 'gone')).toBe(false);
    expect(r.tokens.find((t) => t.id === 'n')).toEqual({ id: 'n', kind: 'own' });
  });
  it('vapaa taulu: maalivahti MV-merkinnästä, linjat pelipaikkojen mukaan, loput vaihtoon', () => {
    const ps = [
      { id: 'a', positions: ['fwd' as const] },
      { id: 'b', positions: [] },
      { id: 'k', positions: ['gk' as const] },
      { id: 'd', positions: ['def' as const] },
      { id: 'e', positions: [] },
      { id: 'f', positions: [] },
    ];
    expect(freeSegment(ps, '5v5')).toEqual({ minutes: 0, gk: 'k', def: ['d'], mid: ['b', 'e'], fwd: ['a'] });
    expect(freeSegment(ps.slice(0, 2), '3v3')).toEqual({ minutes: 0, gk: undefined, def: ['b'], mid: [], fwd: ['a'] });
  });
  it('kokoonpanon tunniste muuttuu pelaajien ja paikkojen mukaan', () => {
    const s = { minutes: 5, gk: 'g', def: ['a'], mid: ['b'], fwd: ['c'] };
    expect(basisKey(0, 1, s)).toBe(basisKey(0, 1, { ...s }));
    expect(basisKey(0, 1, s)).not.toBe(basisKey(0, 1, { ...s, def: ['b'], mid: ['a'] }));
    expect(basisKey(0, 1, undefined)).toBe('0:1:-');
    // Käänteinen laituri kentällä (keskikenttä tai hyökkäys) muuttaa tunnisteen; muuten tunniste ennallaan (B6).
    expect(basisKey(0, 1, s, new Set())).toBe(basisKey(0, 1, s));
    expect(basisKey(0, 1, s, new Set(['zz']))).toBe(basisKey(0, 1, s));
    expect(basisKey(0, 1, s, new Set(['b', 'a']))).toBe(`${basisKey(0, 1, s)}|inv:b`);
  });
});
