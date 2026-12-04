// Ohje kotinäytölle asentamiseen (SPEC 10: iPhonessa selaimen tallennus voi tyhjentyä ilman asennusta).
// 4.12.2026: tämän laitteen askeleet (settings/install.ts) ja Asenna sovellus -painike, kun selain tarjoaa asennusta
// (Android, PC:n Edge ja Chrome).

import { Button } from '../../ui/components';
import { useInstallPrompt } from '../desktop/settings';
import { currentInstallPlatform, INSTALL_GUIDE } from './install';

export function isStandalone(): boolean {
  return window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function InstallHint() {
  const install = useInstallPrompt();
  if (isStandalone()) return <p className="mt-3 text-xs text-green-800">Sovellus on asennettu tälle laitteelle.</p>;
  const g = INSTALL_GUIDE[currentInstallPlatform()];
  return (
    <div className="mt-3 card-sunk p-3 text-xs leading-relaxed text-slate-700">
      <div className="flex flex-wrap items-center gap-2">
        <strong className="min-w-0 flex-1">Asenna sovellus tälle laitteelle</strong>
        {install && (
          <Button onClick={() => void install()} className="shrink-0">
            Asenna sovellus
          </Button>
        )}
      </div>
      {!install && (
        <ol className="mt-1.5 list-decimal space-y-0.5 pl-4">
          {g.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      )}
      <p className="mt-1.5">{g.note} Asennettuna sovellus toimii myös ilman verkkoyhteyttä.</p>
    </div>
  );
}
