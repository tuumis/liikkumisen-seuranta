// Poistetun Yksinkertainen-näkymän siirto korttiasetteluun (1.12.2026).

import { describe, expect, it } from 'vitest';
import { simpleViewLayout, WEEK_CARDS, WEEK_DEFAULT_LAYOUT } from './layout';

const ALL = WEEK_CARDS.map((c) => c.id);

describe('yksinkertaisen näkymän siirto', () => {
  it('näkyviin jäävät vain viikon tilanne ja päivät; tallennettu järjestys ja palstat säilyvät', () => {
    const stored = JSON.stringify({ order: ['days', 'hero', ...ALL.filter((id) => id !== 'days' && id !== 'hero')], hidden: ['recent'], side: ['hours'] });
    const l = simpleViewLayout(stored, false);
    expect(ALL.filter((id) => !l.hidden.includes(id))).toEqual(['hero', 'days']);
    expect(l.order.slice(0, 2)).toEqual(['days', 'hero']);
    expect(l.side).toEqual(['hours']);
  });

  it('ilman tallennettua asettelua käytetään oletusta (uusi tai vanha laite); rikki JSON ei kaada', () => {
    expect(simpleViewLayout(null, false)).toMatchObject({ order: WEEK_DEFAULT_LAYOUT.order, side: WEEK_DEFAULT_LAYOUT.side });
    const legacy = simpleViewLayout('{rikki', true);
    expect(legacy.order).toEqual(ALL);
    expect(legacy.side).toEqual(WEEK_CARDS.filter((c) => c.side).map((c) => c.id));
    expect(ALL.filter((id) => !legacy.hidden.includes(id))).toEqual(['hero', 'days']);
  });
});
