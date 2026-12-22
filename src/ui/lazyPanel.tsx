// Isot näkymät omina osinaan (22.12.2026, 1.1.218): käynnistys lataa vain sen, mitä ensimmäinen näkymä tarvitsee, ja
// loput haetaan taustalla heti sen jälkeen. Ladattu osa piirtyy samassa piirrossa kuin aiemmin, joten välähdystä ei
// synny. Service worker esivälimuistittaa osat, joten ne toimivat myös ilman verkkoa.

import { useEffect, useState, type ComponentType, type ReactNode } from 'react';

const RETRY_MS = 3000;

export type LazyPanel<P> = ComponentType<P> & { preload: () => Promise<unknown> };

export function lazyPanel<P extends object>(load: () => Promise<ComponentType<P>>, fallback: ReactNode = null): LazyPanel<P> {
  let loaded: ComponentType<P> | undefined;
  let pending: Promise<ComponentType<P>> | undefined;
  const preload = () =>
    (pending ??= load().then(
      (c) => (loaded = c),
      (e: unknown) => {
        pending = undefined; // epäonnistunut haku yritetään uudelleen
        throw e;
      },
    ));
  function Panel(props: P) {
    const [, setReady] = useState(!!loaded);
    useEffect(() => {
      if (loaded) return setReady(true);
      let timer = 0;
      let on = true;
      const attempt = () =>
        void preload().then(
          () => on && setReady(true),
          () => {
            if (on) timer = window.setTimeout(attempt, RETRY_MS);
          },
        );
      attempt();
      return () => {
        on = false;
        window.clearTimeout(timer);
      };
    }, []);
    const C = loaded;
    return C ? <C {...props} /> : <>{fallback}</>;
  }
  return Object.assign(Panel, { preload });
}
