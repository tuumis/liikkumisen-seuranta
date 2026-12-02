// Pelaajat-näkymän koosteet (2.12.2026).
import { describe, expect, it } from 'vitest';
import { eventPlayers, fairPercent, teamNotes, teamSeason, type OverviewEvent } from './playersOverview';

const game = { segments: [{ minutes: 10, gk: 'g', def: ['a'], mid: ['b'], fwd: [] }, { minutes: 10, gk: 'g', def: ['c'], mid: ['b'], fwd: [] }] };
const ev = (date: string, extra: Partial<OverviewEvent> = {}): OverviewEvent => ({
  planId: date,
  date,
  skipped: false,
  played: true,
  lineup: { games: [game], present: ['g', 'a', 'b', 'c'] },
  ...extra,
});

describe('Pelaajat-näkymän koosteet', () => {
  it('kauden luvut: vain tämän kauden pelatut tähän päivään asti', () => {
    const rows = teamSeason([ev('2026-11-01'), ev('2026-11-20'), ev('2026-08-01'), ev('2026-12-10'), ev('2026-11-05', { played: false }), ev('2026-11-06', { skipped: true })], '2026-12-02');
    expect(rows.get('b')).toMatchObject({ days: 2, field: 40 });
    expect(rows.get('a')).toMatchObject({ days: 2, field: 20 });
    expect(rows.get('g')).toMatchObject({ days: 2, gk: 40, gkGames: 2, field: 0 });
    // Peliaika kenttä + maali: päivässä 60 min / 4 pelaajaa = 15 min tasaosuus.
    expect(rows.get('b')).toMatchObject({ play: 40, fairPlay: 30 });
    expect(fairPercent(rows.get('b'))).toBe(133);
    expect(fairPercent(rows.get('g'))).toBe(133);
    expect(fairPercent(rows.get('a'))).toBe(67);
    expect(fairPercent(undefined)).toBeUndefined();
  });
  it('muistiinpanot kaikille pelaajille uusin ensin; suodattimen pelaajat', () => {
    const n = teamNotes([
      ev('2026-11-01', { opponent: 'X', lineup: { games: [], present: ['a'], notes: { a: 'hyvä', b: '' } } }),
      ev('2026-11-20', { eventName: 'Turnaus', lineup: { games: [], present: ['a'], left: ['c'], notes: { a: 'paras' } } }),
    ]);
    expect(n.get('a')!.map((x) => x.note)).toEqual(['paras', 'hyvä']);
    expect(n.has('b')).toBe(false);
    expect([...eventPlayers(ev('d', { lineup: { games: [], present: ['a'], left: ['c'] } }))!]).toEqual(['a', 'c']);
    expect(eventPlayers(undefined)).toBeUndefined();
  });
});
