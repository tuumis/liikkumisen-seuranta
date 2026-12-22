// Asetusten osiot (erillään näkymästä, 1.1.218: pikahaku käyttää luetteloa, ja itse näkymä latautuu omana osanaan).

import { IconContrast, IconDevices, IconLock, IconRepeat, IconSun, IconTarget, IconUser } from '../../ui/icons';

export type SettingsSectionId = 'profiles' | 'routine' | 'everyday' | 'goals' | 'devices' | 'appearance' | 'privacy';

export const SETTINGS_SECTIONS: { id: SettingsSectionId; Icon: typeof IconUser; title: string; text: string; needsProfile?: boolean }[] = [
  { id: 'profiles', Icon: IconUser, title: 'Profiilit', text: 'Lapset ja aikuiset, syntymävuosi ja koulun aloitus' },
  { id: 'routine', Icon: IconRepeat, title: 'Viikkorytmi', text: 'Toistuvat treenit ja liikuntakerrat, jotka kuitataan viikolla', needsProfile: true },
  { id: 'everyday', Icon: IconSun, title: 'Arkiliikunta', text: 'Arvio arjen liikkumisesta: välitunnit, matkat, kävely', needsProfile: true },
  { id: 'goals', Icon: IconTarget, title: 'Tavoitteet ja lajit', text: 'Rasittavan päivän raja, pääluku ja lajien tehot' },
  { id: 'devices', Icon: IconDevices, title: 'Laitteet ja varmuuskopio', text: 'PC ja puhelin, synkronointi, ilmoitukset, vienti ja tuonti' },
  { id: 'appearance', Icon: IconContrast, title: 'Ulkoasu', text: 'Teema, lajien kuvat, fontti ja äänet' },
  { id: 'privacy', Icon: IconLock, title: 'Tietosuoja ja poisto', text: 'Mitä tallennetaan ja tietojen poistaminen' },
];
