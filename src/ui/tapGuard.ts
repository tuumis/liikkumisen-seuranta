// Napautussuoja (1.1.178, käyttäjän toive): puhelimella vierityksen aikana tai heti sen jälkeen osunut kosketus ei
// saa painaa painiketta. Kosketuksella (ei hiirellä) napautus ohitetaan, jos
//  - sormi liikkui painalluksen aikana yli 10 px (pyyhkäisy),
//  - jokin vieri painalluksen aikana tai alle 350 ms ennen sitä (kosketus pysäytti vierityksen).
// Käytetään herkissä näkymissä (Pelaajat, Taidot, peluutus); muualla sovellus toimii kuten ennen.

import { useCallback, useRef } from 'react';

const MOVE_PX = 10;
const SCROLL_MS = 350;

let lastScroll = 0;
let installed = false;
function installScrollClock() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  // Kaappausvaiheessa ikkuna näkee myös vierivien elementtien scroll-tapahtumat (ne eivät kupli).
  window.addEventListener('scroll', () => (lastScroll = performance.now()), { capture: true, passive: true });
}

/** Ohittaako napautuksen: kosketuksen alku- ja nykytila (testattava ilman DOMia). */
export function tapBlocked(t: { downAt: number; moved: number; scrolledAt: number }): boolean {
  if (t.moved > MOVE_PX) return true;
  return t.scrolledAt > 0 && t.scrolledAt > t.downAt - SCROLL_MS;
}

/** Liittää napautussuojan elementtiin `el`; palauttaa irrotuksen. */
export function attachTapGuard(el: HTMLElement): () => void {
  installScrollClock();
  let touch: { x: number; y: number; downAt: number; moved: number } | null = null;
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
    if (tapBlocked({ downAt: t.downAt, moved: t.moved, scrolledAt: lastScroll })) {
      e.preventDefault();
      e.stopPropagation();
    }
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
