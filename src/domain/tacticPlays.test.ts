import { describe, expect, it } from 'vitest';
import { addPlayStep, arrowsFor, assignRoles, ballTarget, between, canAddStep, canShoot, carrierAt, copyPlay, frameAt, isDefence, isOppId, lineOf, MAX_PLAY_STEPS, movePlayToken, newPlay, oppHasBall, oppsOf, pickRole, PLAY_FORMATS, playFormat, playFormatFor, PLAYS, playersToSave, playsFor, removePlayStep, roleLabel, roleShort, rolesByStart, rolesFromBoard, rolesOf, savedRoles, setPlayBall, setStepText, stepText } from './tacticPlays';
import type { FieldPosition } from './types';

const dist = (a: readonly [number, number], b: readonly [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const p = (id: string, ...positions: FieldPosition[]) => ({ id, positions });

describe('taktiikkakuviot', () => {
  for (const play of PLAYS)
    for (const mirror of [false, true])
      it(`${playFormat(play)} ${play.name}${mirror ? ' (toinen laita)' : ''}: merkit kentällä ja irti toisistaan joka vaiheessa`, () => {
        for (let s = 0; s <= play.steps.length; s++) {
          const f = frameAt(play, s, mirror);
          const ids = [...rolesOf(play), ...oppsOf(play)];
          for (const id of ids) {
            expect(f[id][0], `${id} x, vaihe ${s}`).toBeGreaterThanOrEqual(6);
            expect(f[id][0], `${id} x, vaihe ${s}`).toBeLessThanOrEqual(145);
            expect(f[id][1], `${id} y, vaihe ${s}`).toBeGreaterThanOrEqual(6);
            expect(f[id][1], `${id} y, vaihe ${s}`).toBeLessThanOrEqual(72);
          }
          ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => expect(dist(f[a], f[b]), `${a}–${b}, vaihe ${s}`).toBeGreaterThanOrEqual(8)));
          // Pallo ei jää vastustajan alle; haltijan vierellä se on 5,2 yksikön päässä.
          for (const o of oppsOf(play)) expect(dist(f.ball, f[o]), `pallo–${o}, vaihe ${s}`).toBeGreaterThanOrEqual(4.8);
        }
      });

  it('syöttö, kuljetus ja laukaus eivät kulje vastustajan läpi, eikä oma pelaaja juokse vastustajan päälle', () => {
    const bad: string[] = [];
    for (const play of PLAYS)
      for (let s = 1; s <= play.steps.length; s++) {
        const a = frameAt(play, s - 1);
        const b = frameAt(play, s);
        const [c0, c1] = [carrierAt(play, s - 1), carrierAt(play, s)];
        for (const o of oppsOf(play)) {
          const hasBall = o === c0 || o === c1;
          // Piirretty nuoli vastustajan loppupaikan kohdalla.
          for (let k = 0; k <= 40; k++) {
            const q = [a.ball[0] + ((b.ball[0] - a.ball[0]) * k) / 40, a.ball[1] + ((b.ball[1] - a.ball[1]) * k) / 40] as const;
            if (!hasBall && dist(q, b[o]) < 4.8) bad.push(`${play.id} ${s}: nuoli–${o}`);
            const f = between(a, b, k / 40);
            if (!hasBall && dist(f.ball, f[o]) < 4.7) bad.push(`${play.id} ${s}: pallo–${o}`);
            for (const r of rolesOf(play)) if (dist(f[r], f[o]) < 6.5) bad.push(`${play.id} ${s}: ${r}–${o}`);
          }
        }
        // Uusissa kuvioissa pallo ei kulje oman pelaajankaan läpi.
        if (playFormat(play) === '5v5' && !isDefence(play)) continue;
        for (const r of rolesOf(play)) {
          if (r === c1 || r === c0) continue;
          for (let k = 0; k <= 40; k++) if (dist(between(a, b, k / 40).ball, b[r]) < 5) bad.push(`${play.id} ${s}: pallo–${r}`);
        }
      }
    expect([...new Set(bad)]).toEqual([]);
  });

  it('pelimuodot: kuvioita jokaisessa, pelaajia ja vastustajia yhtä monta, tunnisteet erillisiä', () => {
    for (const f of PLAY_FORMATS) {
      expect([4, 4]).toEqual([true, false].map((d) => playsFor(f).filter((p) => isDefence(p) === d).length));
      // Hyökkäyskuvio avautuu ensin.
      expect(isDefence(playsFor(f)[0])).toBe(false);
      for (const play of playsFor(f)) expect([rolesOf(play).length, oppsOf(play).length], play.id).toEqual([parseInt(f), parseInt(f)]);
    }
    expect(new Set(PLAYS.map((p) => p.id)).size).toBe(PLAYS.length);
    expect((['3v3', '5v5', '7v7', '8v8', '9v9', '11v11', undefined] as const).map(playFormatFor)).toEqual(['5v5', '5v5', '7v7', '8v8', '8v8', '8v8', '5v5']);
  });

  it('syötön vastaanottaja ei ole paitsiossa syöttöhetkellä', () => {
    const bad: string[] = [];
    for (const play of PLAYS.filter((p) => playFormat(p) !== '5v5' || isDefence(p)))
      for (let s = 1; s <= play.steps.length; s++) {
        const from = carrierAt(play, s - 1);
        const to = carrierAt(play, s);
        // Suorasta kulmapotkusta ei tule paitsiota.
        if (!to || !from || isOppId(to) || isOppId(from) || from === to || (play.id.includes('corner') && from === 'right')) continue;
        const f = frameAt(play, s - 1);
        const secondLast = oppsOf(play).map((o) => f[o][0]).sort((a, b) => b - a)[1];
        if (f[to][0] > Math.max(secondLast, f.ball[0], 75)) bad.push(`${play.id} ${s}: ${to}`);
      }
    expect(bad).toEqual([]);
  });

  it('tehtävien nimet 7v7- ja 8v8-kuviossa', () => {
    const [seven, eight] = [playsFor('7v7')[0], playsFor('8v8')[0]];
    expect(rolesOf(seven).map((r) => roleShort(seven, r))).toEqual(['MV', 'VP', 'OP', 'VL', 'KK', 'OL', 'H']);
    expect(rolesOf(eight).map((r) => roleShort(eight, r))).toEqual(['MV', 'VP', 'T', 'OP', 'VL', 'KK', 'OL', 'H']);
    for (const play of [seven, eight]) for (const r of rolesOf(play)) expect(roleLabel(copyPlay(play), r)).toBe(roleLabel(play, r));
    expect(frameAt(eight, 0, true).lb).toEqual([frameAt(eight, 0).rb[0], 78 - frameAt(eight, 0).rb[1]]);
  });

  it('hyökkäyskuvio päättyy maaliin ja puolustuskuvio omaan pallonhallintaan, ja joka vaiheessa on teksti ja jotain liikkuu', () => {
    for (const play of PLAYS) {
      const end = carrierAt(play, play.steps.length);
      if (end) expect([isDefence(play), isOppId(end)], play.id).toEqual([true, false]);
      else expect(frameAt(play, play.steps.length).ball[0]).toBeGreaterThan(147);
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
  it('7v7 ja 8v8: taulun pelaajat perusasetelman lähimmille paikoille, vajaallakin joukkueella', () => {
    const team = [at('g', 9, 39, { keeper: true }), at('vp', 38, 20), at('op', 38, 58), at('vl', 66, 12), at('kk', 62, 40), at('ol', 66, 66), at('h', 98, 38)];
    const seven = { gk: 'g', lb: 'vp', rb: 'op', left: 'vl', mid: 'kk', right: 'ol', fwd: 'h' };
    expect(rolesFromBoard(team, '7v7')).toEqual(seven);
    expect(rolesFromBoard([...team, at('t', 32, 40)], '8v8')).toEqual({ ...seven, def: 't' });
    expect(rolesFromBoard(team.slice(1), '7v7').gk).toBeUndefined();
    expect(rolesFromBoard([team[0], team[6]], '8v8')).toEqual({ gk: 'g', fwd: 'h' });
    // Muodostelma 3-2-1: kaikki seitsemän saavat eri tehtävän.
    const other = [team[0], at('a', 38, 14), at('b', 36, 39), at('c', 38, 64), at('d', 68, 26), at('e', 68, 52), team[6]];
    expect(new Set(Object.values(rolesFromBoard(other, '7v7'))).size).toBe(7);
  });
  it('7v7 ja 8v8 ilman kenttäpelaajia: kokoonpanon linjat', () => {
    const seg = { minutes: 0, gk: 'g', def: ['d1', 'd2'], mid: ['m1', 'm2', 'm3'], fwd: ['f'] };
    const all = ['g', 'd1', 'd2', 'm1', 'm2', 'm3', 'f', 'x'].map((id) => p(id));
    expect(assignRoles(all, seg, playsFor('7v7')[0])).toEqual({ gk: 'g', lb: 'd1', rb: 'd2', left: 'm1', mid: 'm2', right: 'm3', fwd: 'f' });
    expect(Object.keys(assignRoles(all, seg, playsFor('8v8')[0]))).toHaveLength(8);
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
    expect(rolesOf(play).map((r) => roleShort(play, r))).toEqual(['MV', 'P', 'VP', 'OL', 'KK']);
    expect(roleLabel(play, 'left')).toBe('Vasen pakki');
    // Peilattuna laitojen tehtävät vaihtuvat, puoli pysyy.
    expect(roleLabel(play, 'left', true)).toBe('Vasen laituri');
    expect(lineOf(play, 'right', true)).toBe('def');
    expect(newPlay([]).start).toEqual(PLAYS[0].start);
    for (const f of PLAY_FORMATS) {
      const n = newPlay(placed, f);
      expect(playFormat(n)).toBe(f);
      if (f !== '5v5') expect(new Set(rolesOf(n).map((r) => roleLabel(n, r))).size).toBe(rolesOf(n).length);
    }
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

  it('pallo vastustajalla: syöttö, riisto ja tekstit; vastustaja ei lauko', () => {
    const p3 = addPlayStep(addPlayStep(setPlayBall(play, 0, 'o1')));
    expect(p3.steps.map((s) => s.ball)).toEqual(['o1', 'o1', 'o1']);
    expect([isDefence(p3), isDefence(play), oppHasBall(p3), oppHasBall(play)]).toEqual([true, false, true, false]);
    // Pallo on vastustajan vierellä kohti omaa maalia.
    expect(frameAt(p3, 0).ball[0]).toBeLessThan(frameAt(p3, 0).o1[0]);
    expect(setPlayBall(p3, 3, 'goal')).toBe(p3);
    const won = setPlayBall(setPlayBall(p3, 1, 'o2'), 2, 'def');
    expect(won.steps.map((s) => s.ball)).toEqual(['o2', 'def', 'def']);
    expect([1, 2].map((s) => stepText(won, s))).toEqual(['Vastustaja syöttää', 'Pallo riistetään: pakki']);
    expect(stepText(setPlayBall(play, 1, 'o3'), 1)).toBe('Pallo menee vastustajalle');
    expect(stepText(movePlayToken(p3, 1, 'o1', 120, 39), 1)).toBe('Vastustaja kuljettaa');
    expect(arrowsFor(won, 1)).toEqual([expect.objectContaining({ kind: 'pass', opp: true })]);
    expect(arrowsFor(movePlayToken(p3, 1, 'o1', 120, 39), 1)).toEqual([expect.objectContaining({ kind: 'run', opp: true })]);
    const shot = setPlayBall(won, 3, 'goal');
    expect([canShoot(won, 3), canShoot(p3, 3), canShoot(won, 2)]).toEqual([true, false, false]);
    // Jos pallo annetaan ennen laukausta vastustajalle tai riisto poistetaan, laukaus poistuu.
    expect(setPlayBall(shot, 2, 'o4').steps[2].ball).toBe('o4');
    expect(removePlayStep(shot, 2).steps.map((s) => s.ball)).toEqual(['o2', 'o2']);
    const [x, y] = frameAt(play, 1).o3;
    expect(ballTarget(play, 1, x, y)).toBe('o3');
    expect(ballTarget({ ...play, noOpp: true }, 1, x, y)).not.toBe('o3');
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
