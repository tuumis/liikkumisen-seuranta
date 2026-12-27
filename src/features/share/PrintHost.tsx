// Tulostus kaikista näkymistä samalla tavalla (27.12.2026): PC:llä selaimen tulostusikkuna, puhelimella valmis
// PDF, jonka voi jakaa, tallentaa tai tulostaa jakovalikosta. iPhonen Koti-valikon sovelluksessa window.print ei
// tee mitään, eikä siitä tule virhettä.

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { Button } from '../../ui/components';
import { IconShare } from '../../ui/icons';
import { Sheet } from '../../ui/Sheet';
import { useToast } from '../../ui/Toast';
import { currentInstallPlatform } from '../settings/install';
import { printPdf, type PrintFile } from './printPdf';

/** Tulostuksen neuvoteksti raporttien yläosaan. */
export const printHint = () =>
  currentInstallPlatform() === 'desktop'
    ? 'Valitse tulostusikkunassa kohteeksi ”Tallenna PDF-muodossa”, jos haluat tiedoston.'
    : 'Saat valmiin PDF-tiedoston, jonka voit jakaa, tallentaa tai tulostaa.';

/** Selaimen tulostus: tiedostonimi sivun otsikosta, joka palautetaan tulostuksen jälkeen. */
function browserPrint(title: string, done?: () => void) {
  const old = document.title;
  document.title = title.replace(/[\\/:*?"<>|]/g, '-');
  const restore = () => {
    document.title = old;
    window.removeEventListener('afterprint', restore);
    done?.();
  };
  window.addEventListener('afterprint', restore);
  window.print();
}

type Print = (title: string, done?: () => void) => void;
const PrintContext = createContext<Print>(browserPrint);
/** Tulosta avoin `.print-report`-näkymä; `done`, kun sisältöä ei enää tarvita. */
export const usePrint = () => useContext(PrintContext);

export function PrintProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [title, setTitle] = useState<string | null>(null);
  const [ready, setReady] = useState<PrintFile | null>(null);
  const [failed, setFailed] = useState(false);
  const run = useRef(0);

  const print = useCallback<Print>((name, done) => {
    if (currentInstallPlatform() === 'desktop') return browserPrint(name, done);
    const id = ++run.current;
    setReady(null);
    setFailed(false);
    setTitle(name);
    // Paneeli näkyviin ennen raskasta työtä.
    window.setTimeout(() => {
      printPdf(name)
        .then((f) => id === run.current && setReady(f))
        .catch((e: unknown) => {
          console.error(e);
          if (id === run.current) setFailed(true);
        })
        .finally(() => done?.());
    }, 60);
  }, []);
  const close = useCallback(() => {
    run.current++;
    setTitle(null);
    setReady(null);
  }, []);

  function save(f: PrintFile) {
    const url = URL.createObjectURL(f.file);
    const a = document.createElement('a');
    a.href = url;
    a.download = f.file.name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    toast('PDF tallennettu', undefined, 'success');
  }
  // Ei odotuksia ennen jakoa: iPhone vaatii jaon suoraan napautuksesta.
  function share(f: PrintFile) {
    navigator.share({ files: [f.file] }).catch((e: unknown) => {
      if (!(e instanceof DOMException && e.name === 'AbortError')) save(f);
    });
  }
  const canShare = !!ready && !!navigator.canShare?.({ files: [ready.file] });

  return (
    <PrintContext.Provider value={print}>
      {children}
      <Sheet open={title !== null} onClose={close} title={ready ? 'PDF on valmis' : failed ? 'PDF ei onnistunut' : 'Valmistellaan PDF:ää'} layer="z-[90]">
        {ready ? (
          <div className="space-y-3">
            <div className="flex justify-center rounded-2xl bg-[var(--surface-sunk)] p-3">
              <img src={ready.preview} alt={`Tulosteen ensimmäinen sivu: ${title ?? ''}`} className="h-auto max-h-[42dvh] w-auto max-w-full rounded-md ring-1 ring-[var(--line)]" />
            </div>
            <p className="text-sm text-slate-600">
              {ready.pages === 1 ? '1 sivu' : `${ready.pages} sivua`}. {canShare ? 'Jakovalikosta löytyvät myös tulostus ja tallennus tiedostoihin.' : 'Avaa tallennettu tiedosto, niin voit tulostaa tai jakaa sen.'}
            </p>
            <div className="flex gap-2">
              {canShare && (
                <Button className="flex-1" onClick={() => share(ready)}>
                  <IconShare size="1.1rem" />
                  Jaa tai tulosta
                </Button>
              )}
              <Button variant={canShare ? 'secondary' : undefined} className={canShare ? '' : 'flex-1'} onClick={() => save(ready)}>
                Tallenna
              </Button>
            </div>
          </div>
        ) : failed ? (
          <p className="text-sm text-slate-600">Tiedostoa ei voitu tehdä tällä laitteella. Sulje ja yritä uudelleen, tai tulosta tietokoneella.</p>
        ) : (
          <p className="py-6 text-center text-sm text-slate-600" role="status">
            Hetki, sivut piirretään tällä laitteella.
          </p>
        )}
      </Sheet>
    </PrintContext.Provider>
  );
}
