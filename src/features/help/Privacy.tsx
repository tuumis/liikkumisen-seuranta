// Tietosuojaseloste: sama sisältö alkusivulla (kutsukoodin takana olevalle kävijälle) ja ohjelman Ohjeessa.

import { useEffect, useState } from 'react';
import { contactAddress } from '../landing/contact';
import { Sheet } from '../../ui/Sheet';

export const PRIVACY_UPDATED = '24.12.2026';

const SECTIONS: { h: string; p: string[] }[] = [
  {
    h: 'Lyhyesti',
    p: [
      'Sovellus ei kerää, lähetä eikä tallenna tietojasi palvelimelle. Kaikki, mitä syötät, tallentuu vain käyttämäsi laitteen selaimeen. Tekijä ei näe tietojasi eikä pääse niihin käsiksi.',
    ],
  },
  {
    h: 'Mitä sovellukseen tallennetaan',
    p: [
      'Syötät tiedot itse: profiilien nimet tai kutsumanimet, syntymävuosi ja -kuukausi, koulun aloitus, liikuntakerrat ja arkiliikunnan arviot, kalenterimerkinnät, sairaus-, matka- ja loukkaantumispäivät, jalkapallon pelit, tulokset ja päiväkirja, valmentajan pelaajalistat ja peluutukset (jos otettu käyttöön), unen seurannan kellonajat ja jaksamismerkinnät (jos otettu käyttöön) sekä itse lisäämäsi kuvat. Asetukset, kuten teema, tallentuvat selaimen paikalliseen tallennustilaan.',
    ],
  },
  {
    h: 'Synkronointi ja varmuuskopiot',
    p: [
      'Jos otat synkronoinnin käyttöön, sovellus kirjoittaa tiedoston valitsemaasi kansioon, esimerkiksi OneDriveen tai iCloud Driveen. Tiedostoa säilyttää valitsemasi palvelu omien ehtojensa mukaan. Varmuuskopio tallentuu sinne, minne sen itse tallennat.',
    ],
  },
  {
    h: 'Verkkoliikenne',
    p: [
      'Sovellus ladataan GitHub Pages -palvelusta Cloudflaren välityksellä (osoite liikkumisenseuranta.fi). Kuten verkkopalvelimet yleensä, GitHub ja Cloudflare voivat kirjata sivun latauksesta teknisiä tietoja, kuten IP-osoitteen. Sovelluksen tekijä näkee Cloudflaresta vain koostetut luvut, kuten päivittäisten kävijöiden määrän, ei yksittäisiä käyttäjiä eikä sovellukseen tallennettuja tietoja. Sovellus ei tee muita verkkopyyntöjä, eikä siinä ole analytiikkaskriptejä, mainoksia tai evästeitä.',
      'Itse avaamasi linkit, kuten suositusten lähteet tai logon haku, avautuvat kyseiseen palveluun. Jakaminen tapahtuu laitteesi jakotoiminnolla siihen sovellukseen, jonka valitset.',
    ],
  },
  {
    h: 'Kutsukoodi ja pikatesti',
    p: ['Kutsukoodi tarkistetaan selaimessa, eikä sitä lähetetä minnekään. Pikatestin vastaukset lasketaan selaimessa, eikä niitä lähetetä tai tallenneta.'],
  },
  {
    h: 'Tietojen poistaminen',
    p: ['Kaikki tiedot poistuvat kohdasta Asetukset → Tietosuoja ja poisto → Tyhjennä kaikki tiedot tai tyhjentämällä tämän sivuston tiedot selaimen asetuksista.'],
  },
];

export function PrivacyContent() {
  const [address, setAddress] = useState<string>();
  useEffect(() => setAddress(contactAddress()), []);
  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-700">
      {SECTIONS.map((s) => (
        <section key={s.h}>
          <h3 className="font-semibold text-slate-900">{s.h}</h3>
          {s.p.map((p) => (
            <p key={p} className="mt-1">
              {p}
            </p>
          ))}
        </section>
      ))}
      <section>
        <h3 className="font-semibold text-slate-900">Yhteystiedot</h3>
        <p className="mt-1">
          Kysymykset ja kutsupyynnöt sähköpostilla{address ? ': ' : '.'}
          {address && (
            <a className="font-semibold text-green-800 underline underline-offset-2" href={`mailto:${address}`}>
              {address}
            </a>
          )}
          . Viestejä käytetään vain niihin vastaamiseen. Ohjeen Anna palautetta -pohjassa on valmiina sovelluksen versio ja laitetyyppi (esim. iPhone, selain), jotta mahdollisen vian voi selvittää; ne voi poistaa viestistä ennen lähettämistä.
        </p>
      </section>
      <p className="text-xs text-slate-500">Päivitetty {PRIVACY_UPDATED}</p>
    </div>
  );
}

export function PrivacySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="Tietosuoja">
      <PrivacyContent />
    </Sheet>
  );
}
