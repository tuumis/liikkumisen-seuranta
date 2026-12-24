// Samat valinnat kahdessa paikassa: henkilön omilla sivuilla ja uuden profiilin lomakkeella (24.12.2026).

import { Switch } from './DesktopSection';

export const SLEEP_TEXT =
  'Aamulla Viikko-näkymässä yöuni kuitataan yhdellä napautuksella; vertailu ikäsuositukseen ja halutessa päivän jaksaminen. Näkyy vain tässä sovelluksessa, ei jaettavissa koosteissa.';

/** Valmentajan valinta: sama asetuksissa ja uuden profiilin lomakkeella. */
export function CoachSwitch({ on, onChange, adult, name }: { on: boolean; onChange: (v: boolean) => void; adult: boolean; name: string }) {
  return (
    <Switch
      on={on}
      onChange={onChange}
      label={adult ? 'Valmennan joukkuetta' : `Valmennan ${name ? `joukkuetta, jossa ${name} pelaa` : 'lapsen joukkuetta'}`}
      text={
        adult
          ? 'Jalkapallo → Joukkueet: lisää joukkue, jota valmennat. Sen pelit, turnaukset ja Valmennus-kerrat näkyvät kalenterissa ja peluutuksessa, mutta niitä ei lasketa omaksi liikunnaksesi. Valmennus-kerran voi lisätä viikkorytmiin.'
          : 'Joukkueen tietoihin (Jalkapallo → Joukkueet) tulee Pelaajat: pelinumerot, pelipaikat ja taidot. Koskee vain tämän profiilin joukkueita. Pois päältä tiedot säilyvät piilossa.'
      }
    />
  );
}
