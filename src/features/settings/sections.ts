// Asetusten kohdat (erillään näkymästä, 1.1.218: pikahaku käyttää luetteloa, ja itse näkymä latautuu omana osanaan).
// 24.12.2026 (1.1.226): kohdat on ryhmitelty sen mukaan, ketä ne koskevat: henkilöä, koko perhettä vai tätä laitetta.

import { IconBall, IconContrast, IconDevices, IconHoliday, IconLock, IconMoon, IconRepeat, IconSun, IconSync, IconTarget, IconUser, IconUsers, IconWeek } from '../../ui/icons';

export type SettingsSectionId =
  | 'basics'
  | 'routine'
  | 'everyday'
  | 'sleep'
  | 'football'
  | 'weekview'
  | 'holidays'
  | 'goals'
  | 'profiles'
  | 'appearance'
  | 'sync'
  | 'device'
  | 'privacy';

export type SettingsGroupId = 'person' | 'family' | 'device';

export const SETTINGS_GROUPS: { id: SettingsGroupId; title: string }[] = [
  { id: 'person', title: 'Henkilö' },
  { id: 'family', title: 'Koko perhe' },
  { id: 'device', title: 'Tämä laite' },
];

/** `words` = pikahaun lisäsanat (esim. aiemmat paikat ja puhekielen nimet). Henkilön kohdat koskevat valittua profiilia. */
export const SETTINGS_SECTIONS: { id: SettingsSectionId; group: SettingsGroupId; Icon: typeof IconUser; title: string; text: string; words?: string }[] = [
  { id: 'basics', group: 'person', Icon: IconUser, title: 'Perustiedot', text: 'Nimi, ikä, koulu, kuva ja väri', words: 'profiili muokkaa syntymävuosi suositusryhmä seurannan alku' },
  { id: 'routine', group: 'person', Icon: IconRepeat, title: 'Viikkorytmi', text: 'Toistuvat treenit ja liikuntakerrat', words: 'harrastus joka viikko' },
  { id: 'everyday', group: 'person', Icon: IconSun, title: 'Arkiliikunta', text: 'Arvio arjen liikkumisesta', words: 'välitunnit koulumatkat perusarvio' },
  { id: 'sleep', group: 'person', Icon: IconMoon, title: 'Uni', text: 'Unen seuranta ja unirytmi', words: 'nukkumaanmeno herätys aamutoimet yöuni päiväunet' },
  { id: 'football', group: 'person', Icon: IconBall, title: 'Jalkapallo', text: 'Käyttöönotto ja valmentaminen', words: 'valmentaja sisäiset pelit joukkue' },
  { id: 'weekview', group: 'person', Icon: IconWeek, title: 'Viikko-näkymä', text: 'Viikon huomiot ja pääkortin väri', words: 'teema kuormitus liikkumissuositus' },
  { id: 'holidays', group: 'family', Icon: IconHoliday, title: 'Lomat ja pyhäpäivät', text: 'Lomajaksot ja Suomen pyhäpäivät', words: 'loma joulu vapaapäivä' },
  { id: 'goals', group: 'family', Icon: IconTarget, title: 'Tavoitteet ja lajit', text: 'Rasittavan päivän raja ja lajien tehot', words: 'suosikit pääluku oma laji' },
  { id: 'profiles', group: 'family', Icon: IconUsers, title: 'Profiilit', text: 'Lisää, arkistoi tai palauta henkilö', words: 'lapsi aikuinen uusi' },
  { id: 'appearance', group: 'device', Icon: IconContrast, title: 'Ulkoasu ja äänet', text: 'Teema, lajien kuvat, fontti ja tausta', words: 'tumma vaalea väri' },
  { id: 'sync', group: 'device', Icon: IconSync, title: 'Synkronointi ja varmuuskopio', text: 'PC ja puhelin, vienti ja tuonti', words: 'pilvikansio siirto json laitteen rooli' },
  { id: 'device', group: 'device', Icon: IconDevices, title: 'Asennus ja ilmoitukset', text: 'Muistutukset ja laitteen tiedot', words: 'laite työpöytätila iltamuistutus' },
  { id: 'privacy', group: 'device', Icon: IconLock, title: 'Tietosuoja ja poisto', text: 'Mitä tallennetaan ja tietojen poistaminen', words: 'tyhjennä' },
];
