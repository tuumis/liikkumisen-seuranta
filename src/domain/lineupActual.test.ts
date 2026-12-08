import { describe, expect, it } from 'vitest';
import { actualDurations, advanceProgress, dayPoint, fieldMinutes, gamePlayedMinutes, minuteAdjust, rebalanceSignature, recordAck, restartedDay, rewindProgress } from './lineupActual';

const seg = (def: string[], minutes = 5) => ({ minutes, def, mid: [], fwd: [] });
const g = { segments: [seg(['a']), seg(['b']), seg(['c'])] };

describe('toteuma', () => {
  it('ilman kirjauksia toteuma = suunnitelma', () => {
    expect(actualDurations(g, 0, undefined)).toEqual([300, 300, 300]);
  });
  it('myöhäinen kuittaus pidentää edellistä jaksoa', () => {
    const a = recordAck(undefined, 0, 0, 1, 380);
    expect(actualDurations(g, 0, a)).toEqual([380, 220, 300]);
    const rows = fieldMinutes([g], a, [0]);
    expect(rows.get('a')).toEqual({ planned: 5, actual: 6.3 });
    expect(rows.get('b')).toEqual({ planned: 5, actual: 3.7 });
    expect(minuteAdjust(rows)).toEqual({ a: 1, b: -1 });
  });
  it('ohitettu jakso jää nollaan ja alut eivät mene taaksepäin', () => {
    const a = recordAck(undefined, 0, 0, 2, 700);
    expect(a).toEqual({ '0:1': 700, '0:2': 700 });
    expect(actualDurations(g, 0, a)).toEqual([700, 0, 200]);
    expect(actualDurations(g, 0, { '0:1': 650, '0:2': 500 })).toEqual([650, 0, 250]);
  });
});

describe('pelipäivän edistyminen (H1)', () => {
  const g = (mins: number[]) => ({ segments: mins.map((m) => ({ minutes: m, def: [], mid: [], fwd: [] })) });
  const plan = [g([5, 5]), g([5, 5]), g([5, 5])];
  const D = '2026-12-01';

  it('ei alkanut ilman tämän päivän edistymistä (vanha kokeilu tai tuleva tapahtuma)', () => {
    expect(dayPoint(plan, undefined, { game: 0, t: 30 }, D)).toBeUndefined();
    expect(dayPoint(plan, { date: '2026-11-30', game: 0, sec: 30 }, { game: 0, t: 30 }, D)).toBeUndefined();
  });

  it('kello vie eteenpäin mutta ei taaksepäin', () => {
    const p = { date: D, game: 1, sec: 240 };
    expect(dayPoint(plan, p, { game: 1, t: 300 }, D)).toEqual({ game: 1, sec: 300 });
    // Pelivalikosta takaisin peliin 1: pelattu osa pysyy pelattuna.
    expect(dayPoint(plan, p, { game: 0, t: 0 }, D)).toEqual({ game: 1, sec: 240 });
    // Seuraava-painike: uusi peli 0:00.
    expect(dayPoint(plan, p, { game: 2, t: 0 }, D)).toEqual({ game: 2, sec: 0 });
    // Päättynyt peli → seuraavan alku; viimeinen peli → loppu.
    expect(dayPoint(plan, { date: D, game: 0, sec: 600 }, undefined, D)).toEqual({ game: 1, sec: 0 });
    expect(dayPoint(plan, { date: D, game: 2, sec: 600 }, undefined, D)).toEqual({ game: 2, sec: 600 });
  });

  it('advanceProgress: vain eteenpäin, uusi päivä korvaa ja tyhjentää toteuman', () => {
    const l = { progress: { date: D, game: 1, sec: 100 }, actual: { '0:1': 320 } };
    expect(advanceProgress(l, D, 0, 500)).toBe(l);
    expect(advanceProgress(l, D, 1, 99)).toBe(l);
    expect(advanceProgress(l, D, 1, 160.4).progress).toEqual({ date: D, game: 1, sec: 160 });
    expect(advanceProgress(l, D, 2, 0)).toMatchObject({ progress: { game: 2, sec: 0 }, actual: { '0:1': 320 } });
    const old = { progress: { date: '2026-11-30', game: 0, sec: 30 }, actual: { '0:1': 20 } };
    expect(advanceProgress(old, D, 0, 5)).toEqual({ progress: { date: D, game: 0, sec: 5 }, actual: undefined });
  });

  it('rewindProgress: Kello alkuun pisimmälle edenneessä pelissä', () => {
    const l = { progress: { date: D, game: 1, sec: 100 }, actual: { '0:1': 320, '1:1': 290 } };
    expect(rewindProgress(l, D, 1, 600)).toEqual({ progress: { date: D, game: 0, sec: 600 }, actual: { '0:1': 320 } });
    expect(rewindProgress(l, D, 0, 0)).toBe(l);
    expect(rewindProgress({ progress: { date: D, game: 0, sec: 40 }, actual: { '0:1': 30 } }, D, 0, 0)).toEqual({ progress: undefined, actual: undefined });
  });
});

describe('tasaustarve (H2)', () => {
  const g2 = (on: string[]) => ({ segments: [{ minutes: 5, def: [on[0]], mid: [], fwd: [] }, { minutes: 5, def: [on[1]], mid: [], fwd: [] }] });
  const plan = [g2(['a', 'b']), g2(['a', 'b']), g2(['a', 'b'])];
  const D = '2026-12-01';
  const late = { '0:1': 480 }; // vaihto 3 min myöhässä: a +3, b −3

  it('ei tarvetta ennen päivän alkua, toisen päivän toteumalla tai jo aloitetussa pelissä', () => {
    expect(rebalanceSignature(plan, late, undefined, 1, D)).toBeUndefined();
    expect(rebalanceSignature(plan, late, { date: '2026-11-30', game: 0, sec: 600 }, 1, D)).toBeUndefined();
    expect(rebalanceSignature(plan, late, { date: D, game: 1, sec: 0 }, 1, D)).toBeUndefined();
    expect(rebalanceSignature(plan, undefined, { date: D, game: 0, sec: 600 }, 1, D)).toBeUndefined();
  });

  it('etukäteen katsottu peli ei estä myöhempää tasausta: tunniste muuttuu toteuman mukana', () => {
    const p = { date: D, game: 0, sec: 300 };
    // Peli 2 katsottu ennen kuin pelissä 1 on eroja → ei tunnistetta, ei merkintää.
    expect(rebalanceSignature(plan, undefined, p, 1, D)).toBeUndefined();
    const sig = rebalanceSignature(plan, late, { date: D, game: 0, sec: 600 }, 1, D);
    expect(sig).toBe(JSON.stringify({ a: 3, b: -3 }));
    expect(rebalanceSignature(plan, { '0:1': 420 }, { date: D, game: 0, sec: 600 }, 1, D)).not.toBe(sig);
  });
  it('päivä alusta: edistyminen ja toteuma pois, lähteneet jäävät poissaoleviksi', () => {
    const l = { present: ['a', 'b', 'c'], left: ['b'], progress: { date: '2026-12-02', game: 1, sec: 30 }, actual: { '0:1': 300 }, edited: true };
    expect(restartedDay(l)).toEqual({ present: ['a', 'c'], left: undefined, progress: undefined, actual: undefined, edited: true });
    expect(dayPoint([{ segments: [{ minutes: 10, def: [], mid: [], fwd: [] }] }], restartedDay(l).progress, undefined, '2026-12-02')).toBeUndefined();
  });
});

describe('pikakirjauksen peliaika peluutuksesta (8.12.2026)', () => {
  const plan = [{ segments: [{ minutes: 5, gk: 'k', def: ['a'], mid: [], fwd: [] }, { minutes: 5, gk: 'k', def: ['b'], mid: [], fwd: [] }, { minutes: 5, gk: 'k', def: ['a'], mid: [], fwd: [] }] }];
  const present = ['a', 'b', 'k'];
  it('suunnitelman mukaan: kenttä- ja maalivahtiaika', () => {
    expect(gamePlayedMinutes(plan, undefined, 0, 'a', present)).toEqual({ min: 10, fromClock: false });
    expect(gamePlayedMinutes(plan, undefined, 0, 'k', present)).toEqual({ min: 15, fromClock: false });
    expect(gamePlayedMinutes(plan, undefined, 0, 'b', present)).toEqual({ min: 5, fromClock: false });
  });
  it('pelikellon kuittaukset korvaavat jaksojen kestot', () => {
    // Toinen jakso alkoi 7:00 ja kolmas 9:00: a pelasi 7 + 6 min.
    expect(gamePlayedMinutes(plan, { '0:1': 420, '0:2': 540 }, 0, 'a', present)).toEqual({ min: 13, fromClock: true });
  });
  it('ei mukana tai peliä ei ole: ei ehdotusta', () => {
    expect(gamePlayedMinutes(plan, undefined, 0, 'x', present)).toBeUndefined();
    expect(gamePlayedMinutes(plan, undefined, 1, 'a', present)).toBeUndefined();
    expect(gamePlayedMinutes(plan, undefined, 0, 'c', ['a', 'b', 'k', 'c'])).toEqual({ min: 0, fromClock: false });
  });
});
