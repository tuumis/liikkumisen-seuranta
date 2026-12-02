// Esimerkkitilan opas valmentajan työkaluihin (2.12.2026): Jalkapallo-välilehden ylimpänä, kun esimerkin
// profiili valmentaa. Pelaajat avaa Pelaajat-näkymän; Pelipäivä tänään siirtää esimerkin Talviturnauksen tälle
// päivälle, jolloin Pelipäivä-kortti (peluutus, pelikello, taulu) tulee näkyviin. Piilota muistetaan välilehdellä.

import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { IconBoard, IconSparkle, IconUsers } from '../ui/icons';
import { useToast } from '../ui/Toast';
import { today as todayFn } from '../ui/today';
import { demoGameDayIsToday, demoGameDayToday } from './demoCoach';

const HIDE = 'demoCoachHidden';

export function DemoCoachCard({ name, onPlayers }: { name: string; onPlayers: () => void }) {
  const toast = useToast();
  const today = todayFn();
  const isToday = useLiveQuery(() => demoGameDayIsToday(today), [today]);
  const [hidden, setHidden] = useState(() => {
    try {
      return sessionStorage.getItem(HIDE) === '1';
    } catch {
      return false;
    }
  });
  if (hidden) return null;
  const hide = () => {
    setHidden(true);
    try {
      sessionStorage.setItem(HIDE, '1');
    } catch {
      // ei estä
    }
  };
  const gameDay = async () => {
    const id = await demoGameDayToday(today);
    if (!id) return toast('Esimerkin turnausta ei löytynyt');
    toast('Talviturnaus siirrettiin tälle päivälle: Pelipäivä-kortti on nyt ylimpänä.');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  return (
    <section className="rounded-2xl bg-amber-50 p-4 text-amber-950 ring-1 ring-amber-200 dark:bg-[#2b2210] dark:text-amber-100 dark:ring-[#5a4416]" aria-labelledby="demo-coach-title">
      <div className="flex items-start gap-3">
        <IconSparkle size="1.2rem" className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-300" />
        <div className="min-w-0 flex-1">
          <h2 id="demo-coach-title" className="font-semibold">
            Esimerkki: valmentajan työkalut
          </h2>
          <p className="mt-1 text-sm leading-snug">
            Esimerkissä {name} pelaa joukkueessa, jota valmennat. Joukkueessa on hänen lisäkseen kahdeksan keksittyä pelaajaa, ja tulevaan Talviturnaukseen on valmis peluutus.
          </p>
          <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-sm leading-snug">
            <li>Pelaajat: koko joukkue, taidot ja kauden peliajat yhdellä silmäyksellä.</li>
            <li>Pelipäivä tänään: Talviturnaus siirtyy tälle päivälle, ja Pelipäivä-kortista avautuvat peluutus, pelikello ja taktiikkataulu.</li>
            <li>Kalenteri: muut pelit ja turnaukset; Joukkueet: taktiikkataulun tallennetut tilanteet.</li>
          </ol>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={onPlayers} className="press inline-flex min-h-10 items-center gap-1.5 rounded-full bg-amber-900 px-4 text-sm font-semibold text-[#ffffff] hover:bg-amber-950 dark:bg-amber-300 dark:text-[#2b2210]">
              <IconUsers size="1rem" /> Pelaajat
            </button>
            {isToday === false && (
              <button type="button" onClick={() => void gameDay()} className="press inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ring-1 ring-amber-300 hover:bg-amber-100 dark:ring-[#7a5c1c] dark:hover:bg-[#3a2e14]">
                <IconBoard size="1rem" /> Pelipäivä tänään
              </button>
            )}
            {isToday && <span className="self-center text-sm">Pelipäivä on tänään: avaa peluutus, pelikello tai taulu Pelipäivä-kortista.</span>}
            <button type="button" onClick={hide} className="press ml-auto min-h-10 rounded-full px-3 text-sm font-semibold text-amber-900 hover:bg-amber-100 dark:text-amber-200 dark:hover:bg-[#3a2e14]">
              Piilota
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
