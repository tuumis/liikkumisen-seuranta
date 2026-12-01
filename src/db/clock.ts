import type { Timestamp } from '../domain/types';

let lastMs = 0;
/**
 * Aidosti kasvava aikaleima tällä laitteella: kaksi muutosta samassa
 * millisekunnissa saavat eri arvot, jotta "uudempi voittaa" -yhdistäminen ja
 * järjestys luontiajan mukaan pysyvät yksiselitteisinä.
 */
export const nowTimestamp = (): Timestamp => {
  lastMs = Math.max(Date.now(), lastMs + 1);
  return new Date(lastMs).toISOString();
};

/** Kuinka paljon kello voi nousta laitteen omaa aikaa edemmäs toisen laitteen aikaleimojen perusteella. */
export const CLOCK_MAX_AHEAD_MS = 2 * 86_400_000;

/**
 * Kellon nosto (1.12.2026, auditoinnin M1): seuraava aikaleima on aina uudempi kuin `ts`, enintään kaksi
 * vuorokautta laitteen omaa kelloa edellä. Kutsutaan yhdistämisen ja tuonnin jälkeen ja käynnistyksessä
 * (uusin tallennettu muutos), jotta synkronoinnin jälkeen tehty muokkaus voittaa aiemman version, vaikka
 * toisen laitteen kello olisi edellä tai tämän laitteen kello jäljessä.
 */
export function raiseClock(ts: Timestamp | undefined, now = Date.now()): void {
  if (!ts) return;
  const t = Date.parse(ts);
  if (Number.isNaN(t)) return;
  lastMs = Math.max(lastMs, Math.min(t, now + CLOCK_MAX_AHEAD_MS));
}
