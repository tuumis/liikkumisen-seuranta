// Oma kaksivärinen kuva (artwork.ts). Ääriviiva seuraa tekstin väriä, joten kuva toimii vaaleassa ja tummassa teemassa
// ja värillisellä painikkeella; täyttö on teeman --art-fill. Koko seuraa tekstin kokoa (em).

import { Fragment, type ReactNode } from 'react';
import { ART, artOfEmoji, MOOD_ART, type ArtName } from './artwork';

export function Art({ name, size = '1.25em', className = '', label }: { name: ArtName; size?: string; className?: string; /** Ruudunlukijalle, kun kuvan vieressä ei ole samaa tekstinä. */ label?: string }) {
  const a = ART[name];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} className={`inline-block shrink-0 align-[-0.28em] ${className}`}>
      <path d={a.fill} fill="var(--art-fill)" stroke="none" />
      <path d={a.line} />
      {a.thin && <path d={a.thin} strokeWidth={1.1} />}
    </svg>
  );
}

/** Sovelluksen valmis emoji omana kuvana; tuntematon emoji näytetään sellaisenaan. */
export function EmojiArt({ emoji, className }: { emoji?: string; className?: string }) {
  const art = artOfEmoji(emoji);
  return art ? <Art name={art} className={className} /> : <>{emoji}</>;
}

/** Viihtymisen kasvot. */
export function MoodIcon({ level, label, className }: { level: 1 | 2 | 3; label?: string; className?: string }) {
  return <Art name={MOOD_ART[level]} label={label} className={className} />;
}

/** Pelaajan maalit: pallo ja luku. */
export function GoalMark({ n }: { n: number }) {
  return (
    <span className="whitespace-nowrap">
      <Art name="ball" label="maalit" /> {n}
    </span>
  );
}

/** Osat peräkkäin erottimella; tyhjät jäävät pois (tekstin join, kun mukana on kuvia). */
export function JoinNodes({ parts, sep = ' · ' }: { parts: ReactNode[]; sep?: string }) {
  return (
    <>
      {parts
        .filter((x) => x !== undefined && x !== null && x !== false && x !== '')
        .map((x, i) => (
          <Fragment key={i}>
            {i > 0 && sep}
            {x}
          </Fragment>
        ))}
    </>
  );
}
