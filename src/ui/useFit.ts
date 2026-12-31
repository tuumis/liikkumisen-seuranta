import { useCallback, useRef } from 'react';

/**
 * Tiivistää pystypalkin, kun sisältö ei mahdu ikkunan korkeuteen (31.12.2026): asettaa elementille data-t1 (tiivis) ja
 * tarvittaessa data-t2 (tiivein); data-t3 kertoo, ettei sekään riitä, jolloin palkki vierii. Sisältö lukee tilan luokilla group-data-t1/side: ja group-data-t2/side:. Mitataan
 * todellinen sisältö, koska profiilien, kellojen ja ilmoitusten määrä vaihtelee.
 */
export function useFit() {
  const stop = useRef<() => void>(undefined);
  return useCallback((el: HTMLElement | null) => {
    stop.current?.();
    stop.current = undefined;
    if (!el) return;
    const over = () => el.scrollHeight > el.clientHeight + 1;
    const fit = () => {
      el.toggleAttribute('data-t1', false);
      el.toggleAttribute('data-t2', false);
      el.toggleAttribute('data-t3', false);
      if (over()) el.toggleAttribute('data-t1', true);
      if (over()) el.toggleAttribute('data-t2', true);
      if (over()) el.toggleAttribute('data-t3', true);
    };
    fit();
    const size = new ResizeObserver(fit);
    size.observe(el);
    // Rivien lisäys ja poisto (profiili, sekuntikello, päivitys); pelkkä tekstin vaihtuminen ei laukaise mittausta.
    const rows = new MutationObserver(fit);
    rows.observe(el, { childList: true, subtree: true });
    stop.current = () => {
      size.disconnect();
      rows.disconnect();
    };
  }, []);
}
