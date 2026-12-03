// Anna palautetta (3.12.2026, pilotti ja tuki): palaute sähköpostilla, ei verkkopyyntöjä sovelluksesta.
// Viestin runko on valmiina; mukana vain versio ja laitetyyppi (ei lapsen tai käyttäjän tietoja), jotta
// esimerkiksi iPhonen selainkohtaiset viat voi selvittää ilman lisäkysymyksiä. Käyttäjä näkee rungon ennen lähetystä.

import { APP_VERSION } from '../../domain/version';
import { contactAddress } from '../landing/contact';

export const FEEDBACK_SUBJECT = 'Palaute: Liikkumisen seuranta';

/** Karkea laitetyyppi selaimen tunnisteesta, esim. "iPhone, asennettu sovellus". */
export function deviceText(ua: string, standalone: boolean): string {
  const os = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua) || (/Macintosh/.test(ua) && /Mobile/.test(ua))
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Macintosh|Mac OS X/.test(ua)
            ? 'Mac'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'muu laite';
  return `${os}, ${standalone ? 'asennettu sovellus' : 'selain'}`;
}

/** Viestin runko: kolme kysymystä ja tekniset tiedot lopussa. */
export function feedbackBody(device: string, version = APP_VERSION): string {
  return `Mikä toimii hyvin?



Mikä ei toimi tai on hankalaa?



Mitä toivoisit lisää?



---
Versio ${version} · ${device}`;
}

export function feedbackHref(address: string, device: string, version = APP_VERSION): string {
  return `mailto:${address}?subject=${encodeURIComponent(FEEDBACK_SUBJECT)}&body=${encodeURIComponent(feedbackBody(device, version))}`;
}

const standaloneNow = () =>
  typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

/** Avaa sähköpostin valmiilla palautepohjalla. */
export function openFeedback(): void {
  window.location.href = feedbackHref(contactAddress(), deviceText(navigator.userAgent, standaloneNow()));
}
