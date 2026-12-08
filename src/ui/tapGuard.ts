// Napautussuoja (1.1.178, käyttäjän toive): puhelimella vierityksen aikana tai heti sen jälkeen osunut kosketus ei
// saa painaa painiketta. Kosketuksella (ei hiirellä) napautus ohitetaan, jos
//  - sormi liikkui painalluksen aikana yli 10 px (pyyhkäisy),
//  - napautetun kohdan vieritettävä alue (tai sivu) vieri alle 350 ms ennen painallusta (kosketus pysäytti vierityksen).
// Käytetään herkissä näkymissä (Pelaajat, Taidot, peluutus); muualla sovellus toimii kuten ennen.
//
// 8.12.2026 (1.1.206, käyttäjän havainto: peluutuksessa yhtäkkiä mikään painike ei reagoinut, vaikka vierittää pystyi):
// ennen mikä tahansa vieritys missä tahansa sivun osassa, myös painalluksen aikana, esti napautuksen. Jos jokin vieri
// toistuvasti (esim. sisällön koon muutos ja selaimen vierityksen ankkurointi), kaikki napautukset estyivät. Nyt
// huomioidaan vain napautetun kohdan omat vieritettävät alueet ja vain juuri ennen painallusta, ja toinen napautus
// samaan kohtaan menee aina läpi (varaventtiili).

import { useCallback, useRef } from 'react';

const MOVE_PX = 10;
const SCROLL_MS = 350;
/** Vierityksen pysäyttävä kosketus voi saada vielä yhden vieritystapahtuman heti painalluksen jälkeen. */
const AFTER_DOWN_MS = 120;
/** Estetyn napautuksen jälkeen toinen napautus samaan kohtaan tämän ajan sisällä menee läpi. */
const RETRY_MS = 1500;
const RETRY_PX = 40;

/** Viimeisin vieritys elementeittäin (ikkunan vieritys: document). */
const lastScroll = new WeakMap<EventTarget, number>();
let installed = false;
function installScrollClock() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  // Kaappausvaiheessa ikkuna näkee myös vierivien elementtien scroll-tapahtumat (ne eivät kupli).
  window.addEventListener('scroll', (e) => e.target && lastScroll.set(e.target, performance.now()), { capture: true, passive: true });
}

/** Napautetun kohdan vieritettävien alueiden (esivanhemmat ja sivu) viimeisin vieritys, 0 = ei koskaan. */
function scrolledAround(target: EventTarget | null): number {
  let latest = lastScroll.get(document) ?? 0;
  for (let n = target instanceof Node ? target : null; n; n = n.parentNode) latest = Math.max(latest, lastScroll.get(n) ?? 0);
  return latest;
}

/** Ohittaako napautuksen: kosketuksen alku- ja nykytila (testattava ilman DOMia). */
export function tapBlocked(t: { downAt: number; moved: number; scrolledAt: number }): boolean {
  if (t.moved > MOVE_PX) return true;
  return t.scrolledAt > 0 && t.scrolledAt > t.downAt - SCROLL_MS && t.scrolledAt < t.downAt + AFTER_DOWN_MS;
}

/** Varaventtiili: päästetäänkö estetyn napautuksen jälkeinen toinen napautus samaan kohtaan läpi. */
export function retryAllowed(prev: { x: number; y: number; at: number } | null, cur: { x: number; y: number; at: number }): boolean {
  return !!prev && cur.at - prev.at < RETRY_MS && Math.hypot(cur.x - prev.x, cur.y - prev.y) < RETRY_PX;
}

type Spot = { x: number; y: number; at: number };
/**
 * Napautuksen päätös (testattava ilman DOMia): estetäänkö, ja muistettava estetty kohta varaventtiiliä varten.
 * Pyyhkäisy estetään aina; paikallaan pysynyt toinen napautus samaan kohtaan menee läpi.
 */
export function decideTap(t: { x: number; y: number; downAt: number; moved: number; scrolledAt: number }, prevBlocked: Spot | null): { block: boolean; blocked: Spot | null } {
  if (!tapBlocked(t)) return { block: false, blocked: null };
  const cur = { x: t.x, y: t.y, at: t.downAt };
  if (t.moved <= MOVE_PX && retryAllowed(prevBlocked, cur)) return { block: false, blocked: null };
  return { block: true, blocked: t.moved <= MOVE_PX ? cur : null };
}

/** Liittää napautussuojan elementtiin `el`; palauttaa irrotuksen. */
export function attachTapGuard(el: HTMLElement): () => void {
  installScrollClock();
  let touch: { x: number; y: number; downAt: number; moved: number } | null = null;
  let blocked: Spot | null = null;
  const down = (e: PointerEvent) => {
    touch = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY, downAt: performance.now(), moved: 0 };
  };
  const move = (e: PointerEvent) => {
    if (touch && e.pointerType !== 'mouse') touch.moved = Math.max(touch.moved, Math.hypot(e.clientX - touch.x, e.clientY - touch.y));
  };
  const click = (e: MouseEvent) => {
    // Näppäimistöllä (detail 0) ja hiirellä painallus menee aina läpi.
    if (!touch || e.detail === 0) return;
    const t = touch;
    touch = null;
    const d = decideTap({ ...t, scrolledAt: scrolledAround(e.target) }, blocked);
    blocked = d.blocked;
    if (!d.block) return;
    e.preventDefault();
    e.stopPropagation();
  };
  el.addEventListener('pointerdown', down, { capture: true, passive: true });
  el.addEventListener('pointermove', move, { capture: true, passive: true });
  el.addEventListener('click', click, true);
  return () => {
    el.removeEventListener('pointerdown', down, { capture: true });
    el.removeEventListener('pointermove', move, { capture: true });
    el.removeEventListener('click', click, true);
  };
}

/** Callback-ref, joka liittää napautussuojan elementtiin (koskee sen sisällä olevia painikkeita ja rivejä). */
export function useTapGuard() {
  const detach = useRef<() => void>(undefined);
  return useCallback((el: HTMLElement | null) => {
    detach.current?.();
    detach.current = el ? attachTapGuard(el) : undefined;
  }, []);
}
