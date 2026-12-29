// Viikko-näkymän kortit: näkyvyys, järjestys ja PC:llä palsta (laitekohtainen). Päivät ovat aina näkyvissä.

import { mergeStoredCard, useCardLayout, type CardDef, type CardLayout } from '../../ui/cardLayout';
import { legacyDefaults } from '../../ui/theme';

export type WeekCardId = 'oneDay' | 'hero' | 'daily' | 'rhythm' | 'hours' | 'hoursDetail' | 'upcoming' | 'days' | 'recent' | 'details';

export const WEEK_CARDS: CardDef<WeekCardId>[] = [
  // Valinnainen (30.12.2026), ensimmäisenä, jotta se tulee myös vanhoissa asetteluissa sivupalstan ylimmäksi.
  { id: 'oneDay', title: 'Päivä kerrallaan', text: 'Viikon päivät yhtenä rivinä ja valittu päivä sen alla: kuittaa ja lisää kertoja ilman vierittämistä', side: true },
  { id: 'hero', title: 'Viikon tilanne', text: 'Reipas ja rasittava liikunta, kokonaismäärä ja viikon päivät tiiviisti' },
  { id: 'daily', title: 'Päivittäinen kaavio', text: 'Liikunta päivittäin pylväinä' },
  { id: 'rhythm', title: 'Viikon rytmi', text: 'Rasittavat sekä lihaksia ja luustoa vahvistavat päivät' },
  { id: 'hours', title: 'Viikon liikuntatunnit', text: 'Toteutunut ja arvio koko viikolle, kouluikäisillä myös liikunnan määrän luokka', side: true },
  { id: 'hoursDetail', title: 'Tunnit päivittäin ja lajeittain', text: 'Erittely: toteuma ja arvio päivittäin, lajit ja viikkorytmi', side: true },
  { id: 'upcoming', title: 'Tulevat kerrat', text: 'Seuraavat suunnitellut kerrat ja pelit', side: true },
  { id: 'days', title: 'Päivät', text: 'Viikon päivät kirjauksineen', locked: true },
  { id: 'recent', title: 'Viimeisimmät kirjaukset', text: 'Viisi viimeksi kirjattua kertaa', side: true },
  { id: 'details', title: 'Tarkemmat luvut', text: 'Tavoitteet ja suositusvertailu yksityiskohtaisesti', side: true },
];

/**
 * Uuden laitteen oletus (27.11.2026, ylläpitäjän oma näkymä): pääpalstassa viikon tilanne ja päivät, sivupalstassa
 * liikuntatunnit, päiväkaavio ja tunnit päivittäin. Puhelimella päivät heti tilanteen jälkeen.
 * Jo käytössä olevat laitteet pitävät vanhan oletuksen (legacyDefaults).
 */
export const WEEK_DEFAULT_LAYOUT: CardLayout<WeekCardId> = {
  order: ['oneDay', 'hero', 'days', 'hours', 'daily', 'rhythm', 'hoursDetail', 'upcoming', 'recent', 'details'],
  hidden: ['oneDay', 'rhythm', 'upcoming', 'recent', 'details'],
  side: ['oneDay', 'hours', 'daily', 'rhythm', 'hoursDetail', 'upcoming', 'recent', 'details'],
};

/**
 * Poistetun "Yksinkertainen"-näkymän (Asetukset → Ulkoasu → Näkymä, poistettu 1.12.2026) valinta korttiasetteluksi:
 * näkyviin vain viikon tilanne ja päivät, järjestys ja palstat ennallaan. `stored` = tallennettu weekLayout (JSON).
 */
export function simpleViewLayout(stored: string | null, legacy: boolean): CardLayout<WeekCardId> {
  let v: Partial<CardLayout<WeekCardId>> | null = null;
  try {
    v = JSON.parse(stored ?? 'null') as Partial<CardLayout<WeekCardId>> | null;
  } catch {
    v = null;
  }
  const base = legacy ? { order: WEEK_CARDS.map((c) => c.id), side: WEEK_CARDS.filter((c) => c.side).map((c) => c.id) } : WEEK_DEFAULT_LAYOUT;
  return {
    order: Array.isArray(v?.order) ? v.order : base.order,
    hidden: WEEK_CARDS.map((c) => c.id).filter((id) => id !== 'hero' && id !== 'days'),
    side: Array.isArray(v?.side) ? v.side : base.side,
  };
}

/** Kerran käynnistyksessä: vanha viewMode-valinta siirretään korttiasetteluun ja poistetaan. */
function migrateSimpleView(): void {
  try {
    if (localStorage.getItem('viewMode') === 'simple') localStorage.setItem('weekLayout', JSON.stringify(simpleViewLayout(localStorage.getItem('weekLayout'), legacyDefaults())));
    localStorage.removeItem('viewMode');
  } catch {
    // ei tallennusta
  }
}
migrateSimpleView();
// 1.1.219: Liikuntaa viikossa -mittari yhdistettiin Viikon liikuntatunteihin.
mergeStoredCard('weekLayout', 'gauge', 'hours');

export const useWeekLayout = () => useCardLayout('weekLayout', WEEK_CARDS, ['oneDay', 'hoursDetail'], legacyDefaults() ? undefined : WEEK_DEFAULT_LAYOUT);
