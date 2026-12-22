// Lajin kuvake: oma kuva (ActivityType.image), jos sellainen on. Sisäänrakennetut lajit näkyvät sovelluksen
// omina kaksivärisinä kuvina (1.1.219); käyttäjän lisäämän lajin emoji näytetään sellaisenaan.

import type { ActivityType } from '../domain/types';
import { artOfType } from './artwork';
import { Art } from './Art';

export function TypeGlyph({ t, className = '' }: { t?: Pick<ActivityType, 'icon' | 'image'> & { builtIn?: boolean }; className?: string }) {
  if (t?.image) return <img src={t.image} alt="" draggable={false} className={`inline-block size-[1.35em] shrink-0 rounded-[0.35em] object-cover align-[-0.3em] ${className}`} />;
  const art = artOfType(t);
  return art ? <Art name={art} className={className} /> : <>{t?.icon ?? '•'}</>;
}
