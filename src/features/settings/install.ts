// Asennusohjeet (4.12.2026): sama sisältö esittelysivulla, tervetulosivulla, aloituksessa, asetuksissa ja Ohjeessa.
// Sovellus asennetaan selaimesta (ei sovelluskauppaa). iPhonessa Koti-valikon sovellus ja Safari eivät jaa
// tietoja, joten asennus kannattaa tehdä ennen omien tietojen lisäämistä. Androidin Chromessa sekä PC:n Edgessä ja
// Chromessa asennettu sovellus käyttää samoja tietoja kuin selain.

export type InstallPlatform = 'ios' | 'android' | 'desktop';

/** Laitetyyppi selaimen tunnisteesta; iPad ilmoittaa itsensä Maciksi, joten kosketus ratkaisee. */
export function installPlatform(ua: string, touchPoints = 0): InstallPlatform {
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

export const currentInstallPlatform = (): InstallPlatform =>
  typeof navigator === 'undefined' ? 'desktop' : installPlatform(navigator.userAgent, navigator.maxTouchPoints ?? 0);

export const INSTALL_GUIDE: Record<InstallPlatform, { title: string; steps: string[]; note: string }> = {
  ios: {
    title: 'iPhone ja iPad',
    steps: [
      'Napauta Safarissa Jaa-painiketta (neliö, josta nuoli ylös). Jos sitä ei näy, napauta ensin •••.',
      'Valitse "Lisää Koti-valikkoon". Jos sitä ei näy, vieritä valikkoa alaspäin.',
      'Napauta Lisää. Avaa sovellus jatkossa Koti-valikon kuvakkeesta.',
    ],
    note: 'Asenna ennen omien tietojen lisäämistä: Koti-valikon sovellus ja Safari eivät jaa tietoja, ja kutsukoodi kysytään asennetussa sovelluksessa uudelleen.',
  },
  android: {
    title: 'Android',
    steps: [
      'Napauta Chromessa oikean yläkulman valikkoa ⋮.',
      'Valitse "Asenna sovellus" tai "Lisää aloitusnäyttöön".',
      'Vahvista. Sovellus löytyy aloitusnäytöltä ja sovelluslistasta.',
    ],
    note: 'Asennettu sovellus käyttää samoja tietoja kuin selain, joten asennuksen voi tehdä milloin vain.',
  },
  desktop: {
    title: 'PC',
    steps: [
      'Avaa sivu Edgessä tai Chromessa ja napauta osoiterivin oikeassa reunassa olevaa asennuskuvaketta.',
      'Jos kuvaketta ei näy, valitse selaimen valikosta Asenna (Edgessä Sovellukset-kohdan alla). Macin Safarissa: Arkisto → Lisää Dockiin.',
      'Sovellus aukeaa omaan ikkunaansa. Kiinnitä se tehtäväpalkkiin hiiren oikealla painikkeella.',
    ],
    note: 'Asennettu sovellus käyttää samoja tietoja kuin selain, joten asennuksen voi tehdä milloin vain.',
  },
};

export const INSTALL_ORDER: InstallPlatform[] = ['ios', 'android', 'desktop'];
