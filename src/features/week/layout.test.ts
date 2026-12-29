// Poistetun Yksinkertainen-näkymän siirto korttiasetteluun (1.12.2026).

import { describe, expect, it } from 'vitest';
import { mergedLayout, parseLayout } from '../../ui/cardLayout';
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

describe('Päivä kerrallaan -kortti (30.12.2026)', () => {
  it('on oletuksena piilossa ja sivupalstan ylimpänä', () => {
    expect(WEEK_DEFAULT_LAYOUT.hidden).toContain('oneDay');
    expect(WEEK_DEFAULT_LAYOUT.order.filter((id) => WEEK_DEFAULT_LAYOUT.side.includes(id))[0]).toBe('oneDay');
  });

  it('tulee tallennettuun asetteluun piilotettuna ja ensimmäiseksi; muut valinnat säilyvät', () => {
    const order = ALL.filter((id) => id !== 'oneDay').reverse();
    const stored = JSON.stringify({ order, hidden: ['recent'], side: ['hours'] });
    const l = parseLayout(stored, WEEK_CARDS, WEEK_DEFAULT_LAYOUT);
    expect(l).toEqual({ order: ['oneDay', ...order], hidden: ['recent', 'oneDay'], side: ['hours', 'oneDay'] });
  });
});

describe('yhdistetyn kortin siirto (1.1.219: gauge → hours)', () => {
  const merge = (v: unknown) => mergedLayout(JSON.stringify(v), 'gauge', 'hours');

  it('näkyvissä ollut mittari tuo yhdistetyn kortin näkyviin; järjestys ja palstat säilyvät', () => {
    expect(JSON.parse(merge({ order: ['hero', 'gauge', 'hours'], hidden: ['hours', 'recent'], side: ['gauge', 'hours'] })!)).toEqual({ order: ['hero', 'hours'], hidden: ['recent'], side: ['hours'] });
  });

  it('piilotettu mittari ei muuta tuntikortin näkyvyyttä', () => {
    expect(JSON.parse(merge({ order: ['hours', 'gauge'], hidden: ['gauge', 'hours'] })!)).toEqual({ order: ['hours'], hidden: ['hours'] });
    expect(JSON.parse(merge({ order: ['hours', 'gauge'], hidden: ['gauge'] })!)).toEqual({ order: ['hours'], hidden: [] });
  });

  it('jo siirretty, puuttuva tai rikkinäinen tallennus jää ennalleen', () => {
    expect(merge({ order: ['hero', 'hours'], hidden: [] })).toBeUndefined();
    expect(mergedLayout(null, 'gauge', 'hours')).toBeUndefined();
    expect(mergedLayout('{rikki', 'gauge', 'hours')).toBeUndefined();
  });
});
