import { describe, expect, it } from 'vitest';
import { addPlayStep, arrowsFor, assignRoles, ballTarget, between, canAddStep, carrierAt, copyPlay, frameAt, lineOf, MAX_PLAY_STEPS, movePlayToken, newPlay, OPP_IDS, pickRole, PLAY_ROLES, PLAYS, playersToSave, removePlayStep, roleLabel, roleShort, rolesByStart, rolesFromBoard, savedRoles, setPlayBall, setStepText, stepText } from './tacticPlays';
import type { FieldPosition } from './types';

const dist = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const p = (id: string, ...positions: FieldPosition[]) => ({ id, positions });

describe('taktiikkakuviot', () => {
  for (const play of PLAYS)
    for (const mirror of [false, true])
      it(`${play.name}${mirror ? ' (toinen laita)' : ''}: merkit kentällä ja irti toisistaan joka vaiheessa`, () => {
        for (let s = 0; s <= play.steps.length; s++) {
          const f = frameAt(play, s, mirror);
          const ids = [...PLAY_ROLES, ...OPP_IDS];
          for (const id of ids) {
            expect(f[id][0], `${id} x, vaihe ${s}`).toBeGreaterThanOrEqual(6);
            expect(f[id][0], `${id} x, vaihe ${s}`).toBeLessThanOrEqual(145);
            expect(f[id][1], `${id} y, vaihe ${s}`).toBeGreaterThanOrEqual(6);
            expect(f[id][1], `${id} y, vaihe ${s}`).toBeLessThanOrEqual(72);
          }
          ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => expect(dist(f[a], f[b]), `${a}–${b}, vaihe ${s}`).toBeGreaterThanOrEqual(8)));
          // Pallo ei jää vastustajan alle.
          for (const o of OPP_IDS) expect(dist(f.ball, f[o]), `pallo–${o}, vaihe ${s}`).toBeGreaterThanOrEqual(4.8);
        }
      });

  it('syöttö, kuljetus ja laukaus eivät kulje vastustajan läpi, eikä oma pelaaja juokse vastustajan päälle', () => {
    const bad: string[] = [];
    for (const play of PLAYS)
      for (let s = 1; s <= play.steps.length; s++) {
        const a = frameAt(play, s - 1);
        const b = frameAt(play, s);
        for (const o of OPP_IDS) {
          // Piirretty nuoli vastustajan loppupaikan kohdalla.
          for (let k = 0; k <= 40; k++) {
            const q = [a.ball[0] + ((b.ball[0] - a.ball[0]) * k) / 40, a.ball[1] + ((b.ball[1] - a.ball[1]) * k) / 40] as const;
            if (dist(q, b[o]) < 4.8) bad.push(`${play.name} ${s}: nuoli–${o}`);
            const f = between(a, b, k / 40);
            if (dist(f.ball, f[o]) < 4.7) bad.push(`${play.name} ${s}: pallo–${o}`);
            for (const r of PLAY_ROLES) if (dist(f[r], f[o]) < 6.5) bad.push(`${play.name} ${s}: ${r}–${o}`);
          }
        }
      }
    expect([...new Set(bad)]).toEqual([]);
  });

  it('jokainen kuvio päättyy maaliin, ja joka vaiheessa on teksti ja jotain liikkuu', () => {
    for (const play of PLAYS) {
      expect(carrierAt(play, play.steps.length)).toBeUndefined();
      expect(frameAt(play, play.steps.length).ball[0]).toBeGreaterThan(147);
      play.steps.forEach((s, i) => {
        expect(s.text!.length).toBeGreaterThan(5);
        expect(arrowsFor(play, i + 1).length, `${play.name} ${i + 1}`).toBeGreaterThan(0);
      });
    }
  });

  it('toinen laita: vasen laituri pysyy vasemmalla ja saa oikean laiturin tehtävän', () => {
    const play = PLAYS[0];
    expect(carrierAt(play, 2)).toBe('right');
    expect(carrierAt(play, 2, true)).toBe('left');
    const [x, y] = frameAt(play, 2).right;
    expect(frameAt(play, 2, true).left).toEqual([x, 78 - y]);
  });

  it('väliasennot alkavat ja päättyvät vaiheisiin', () => {
    const a = frameAt(PLAYS[0], 0);
    const b = frameAt(PLAYS[0], 1);
    expect(between(a, b, 0)).toEqual(a);
    expect(between(a, b, 1)).toEqual(b);
  });
});

describe('pelaajat rooleihin', () => {
  it('kokoonpanon linjat ensin, sitten pelipaikat', () => {
    const seg = { minutes: 0, gk: 'g', def: ['d'], mid: ['m1', 'm2'], fwd: ['f'] };
    const all = [p('x', 'gk'), p('f'), p('m2'), p('m1'), p('d'), p('g')];
    expect(assignRoles(all, seg)).toEqual({ gk: 'g', def: 'd', left: 'm1', right: 'm2', fwd: 'f' });
    expect(assignRoles([p('a', 'fwd'), p('b', 'gk'), p('c')])).toEqual({ gk: 'b', def: 'c', fwd: 'a' });
  });
  const at = (id: string, x: number, y: number, more: { keeper?: boolean; positions?: FieldPosition[] } = {}) => ({ id, x, y, positions: [], ...more });
  it('taulun paikat: neljä kenttäpelaajaa ilman maalivahtia, maalivahdin paikka jää tyhjäksi', () => {
    expect(rolesFromBoard([at('kärki', 90, 38), at('ala', 58, 60), at('ylä', 57, 17), at('taka', 30, 40)])).toEqual({ def: 'taka', left: 'ylä', right: 'ala', fwd: 'kärki' });
  });
  it('taulun paikat: maalivahti merkin, maalin edustan tai viiden pelaajan mukaan', () => {
    const four = [at('p', 30, 40), at('y', 57, 17), at('a', 58, 60), at('h', 90, 38)];
    expect(rolesFromBoard([...four, at('g', 40, 39, { keeper: true })])).toEqual({ gk: 'g', def: 'p', left: 'y', right: 'a', fwd: 'h' });
    expect(rolesFromBoard([...four.slice(1), at('g', 9, 39)])).toEqual({ gk: 'g', def: 'y', right: 'a', fwd: 'h' });
    expect(rolesFromBoard([...four, at('g', 50, 39, { positions: ['gk', 'mid'] })]).gk).toBe('g');
    expect(rolesFromBoard([...four, at('g', 25, 39)]).gk).toBe('g');
  });
  it('taulun paikat: isommassa kokoonpanossa viisi eri pelaajaa, tyhjällä taululla ei ketään', () => {
    const r = rolesFromBoard([at('g', 9, 39, { keeper: true }), at('p1', 38, 25), at('p2', 38, 53), at('m1', 70, 12), at('m2', 70, 66), at('h1', 100, 26), at('h2', 100, 52)]);
    expect(r).toEqual({ gk: 'g', def: 'p1', left: 'm1', right: 'm2', fwd: 'h1' });
    expect(rolesFromBoard([])).toEqual({});
  });
  it('valinta vaihtaa kahden roolin pelaajat', () => {
    expect(pickRole({ gk: 'a', def: 'b' }, 'gk', 'b')).toEqual({ gk: 'b', def: 'a' });
    expect(pickRole({ def: 'b' }, 'gk', 'b')).toEqual({ gk: 'b' });
    expect(pickRole({ gk: 'a' }, 'gk', 'z')).toEqual({ gk: 'z' });
  });
});

describe('omat kuviot', () => {
  const at = (id: string, x: number, y: number, more: { keeper?: boolean; line?: FieldPosition } = {}) => ({ id, x, y, positions: [], ...more });
  const placed = [at('g', 9, 39, { keeper: true }), at('p', 30, 40, { line: 'def' }), at('y', 57, 17, { line: 'def' }), at('a', 58, 60, { line: 'mid' }), at('h', 90, 38, { line: 'mid' })];
  const play = newPlay(placed);

  it('alkaa taulun paikoista, ja tehtävät nimetään pelipaikan mukaan', () => {
    expect(play.start).toMatchObject({ gk: [9, 39], def: [30, 40], left: [57, 17], right: [58, 60], fwd: [90, 38] });
    expect(PLAY_ROLES.map((r) => roleShort(play, r))).toEqual(['MV', 'P', 'VP', 'OL', 'KK']);
    expect(roleLabel(play, 'left')).toBe('Vasen pakki');
    // Peilattuna laitojen tehtävät vaihtuvat, puoli pysyy.
    expect(roleLabel(play, 'left', true)).toBe('Vasen laituri');
    expect(lineOf(play, 'right', true)).toBe('def');
    expect(newPlay([]).start).toEqual(PLAYS[0].start);
  });

  it('siirto: alkupaikka, vaiheen liike ja liikkeen poisto; myöhemmät vaiheet seuraavat', () => {
    const p2 = addPlayStep(movePlayToken(play, 1, 'left', 80, 15));
    expect(frameAt(p2, 0).left).toEqual([57, 17]);
    expect(frameAt(p2, 2).left).toEqual([80, 15]);
    expect(movePlayToken(p2, 1, 'left', 57.2, 17).steps[0].move).toEqual({});
    expect(movePlayToken(play, 0, 'o1', 999, -5).start.o1).toEqual([145, 5]);
    expect(play.steps[0].move).toEqual({});
  });

  it('pallo: syöttö kulkee seuraaviin vaiheisiin, laukaus vain viimeisessä ja päättää kuvion', () => {
    const p3 = addPlayStep(addPlayStep(play));
    const passed = setPlayBall(p3, 2, 'left');
    expect(passed.steps.map((s) => s.ball)).toEqual(['gk', 'left', 'left']);
    expect(setPlayBall(passed, 0, 'def')).toMatchObject({ ball: 'def', steps: [{ ball: 'def' }, { ball: 'left' }, { ball: 'left' }] });
    expect(setPlayBall(passed, 1, 'goal')).toBe(passed);
    const shot = setPlayBall(passed, 3, 'goal');
    expect(carrierAt(shot, 3)).toBeUndefined();
    expect(canAddStep(shot)).toBe(false);
    expect(addPlayStep(shot)).toBe(shot);
    expect(setPlayBall(shot, 3, 'left').steps[2].ball).toBe('left');
  });

  it('vedetty pallo osuu lähimpään pelaajaan tai viimeisessä vaiheessa maaliin', () => {
    const p2 = addPlayStep(play);
    expect(ballTarget(p2, 1, 60, 20)).toBe('left');
    expect(ballTarget(p2, 1, 75, 39)).toBeUndefined();
    expect(ballTarget(p2, 1, 147, 40)).toBeUndefined();
    expect(ballTarget(p2, 2, 147, 40)).toBe('goal');
    expect(ballTarget(p2, 0, 147, 40)).toBeUndefined();
  });

  it('vaiheet: enimmäismäärä, poisto ja viimeinen vaihe säilyy', () => {
    let p = play;
    for (let i = 0; i < 20; i++) p = addPlayStep(p);
    expect(p.steps).toHaveLength(MAX_PLAY_STEPS);
    expect(removePlayStep(p, 3).steps).toHaveLength(MAX_PLAY_STEPS - 1);
    expect(removePlayStep(play, 1)).toBe(play);
  });

  it('teksti: oma tai pallon liikkeen mukaan', () => {
    expect(stepText(setPlayBall(play, 1, 'left'), 1)).toBe('Syöttö: maalivahti → vasen pakki');
    expect(stepText(setPlayBall(play, 1, 'goal'), 1)).toBe('Laukaus maaliin.');
    expect(stepText(movePlayToken(play, 1, 'gk', 30, 39), 1)).toBe('Kuljetus: maalivahti');
    expect(stepText(play, 1)).toBe('Liikkuminen ilman palloa');
    const t = setStepText(play, 1, 'Oma teksti');
    expect(stepText(t, 1)).toBe('Oma teksti');
    expect('text' in setStepText(t, 1, '  ').steps[0]).toBe(false);
  });

  it('kopio valmiista kuviosta liikkuu samoin eikä muuta alkuperäistä', () => {
    for (const p of PLAYS) {
      const c = copyPlay(p);
      for (let s = 0; s <= p.steps.length; s++) expect(frameAt(c, s)).toEqual(frameAt(p, s));
    }
    const c = movePlayToken(copyPlay(PLAYS[0]), 1, 'left', 80, 40);
    expect(c.steps[0].move.left).toEqual([80, 40]);
    expect(PLAYS[0].steps[0].move.left).toBeUndefined();
  });

  it('tallennetut pelaajat ensin; poissa olevan paikalle taulun pelaaja, ja alkuperäinen säilyy tallennuksessa', () => {
    const players = { gk: 'g2', def: 'd2', left: 'l2', right: 'r2', fwd: 'f2' };
    const mine = { ...play, players };
    expect(savedRoles(mine, placed, () => true)).toEqual(players);
    const has = (id: string) => id !== 'd2';
    const shown = savedRoles(mine, placed, has);
    expect(shown).toEqual({ ...players, def: 'p' });
    expect(playersToSave(shown, players, has)).toEqual(players);
    expect(playersToSave({ ...shown, def: 'y' }, players, has, 'def')).toEqual({ ...players, def: 'y' });
    // Taulun pelaaja, joka on jo kuviossa, ei tule toiseen tehtävään; ilman taulun pelaajia tehtävä jää tyhjäksi.
    const r = savedRoles({ ...play, players: { ...players, fwd: 'p' } }, placed, has);
    expect(new Set(Object.values(r)).size).toBe(5);
    expect(savedRoles(mine, [], has).def).toBeUndefined();
    // Tyhjäksi jätetty maalivahdin paikka pysyy tyhjänä, vaikka taululla olisi maalivahti.
    expect(savedRoles({ ...play, players: { def: 'd', left: 'l' } }, placed, () => true)).toEqual({ def: 'd', left: 'l' });
  });

  it('pelaajat lähimmän paikan mukaan: viisi, neljä ilman maalivahtia ja seitsemän', () => {
    expect(rolesByStart(play, placed)).toEqual({ gk: 'g', def: 'p', left: 'y', right: 'a', fwd: 'h' });
    expect(rolesByStart(play, placed.slice(1))).toEqual({ def: 'p', left: 'y', right: 'a', fwd: 'h' });
    const seven = rolesByStart(play, [...placed, at('x', 100, 70), at('z', 100, 5)]);
    expect(seven).toEqual({ gk: 'g', def: 'p', left: 'y', right: 'a', fwd: 'h' });
    expect(rolesByStart(play, [])).toEqual({});
  });
});
