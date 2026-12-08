// Yhteysosoite kootaan vasta selaimessa, jottei se ole lähdekoodissa yhtenä merkkijonona (vähemmän roskapostia).
const flip = (s: string) => s.split('').reverse().join('');
/** Sovelluksen Instagram-tili (8.12.2026): vinkit ja uudet ominaisuudet, kutsukoodia voi pyytää viestillä. */
export const INSTAGRAM_URL = 'https://www.instagram.com/liikkumisenseuranta/';
export const INSTAGRAM_HANDLE = '@liikkumisenseuranta';

export const contactAddress = () => `${flip('atnaruesnesimukkiil')}@${flip('moc.liamg')}`;
