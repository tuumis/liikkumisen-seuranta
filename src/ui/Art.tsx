// Oma kuva (artwork.ts) laitteella valitulla kuvatyylillä (theme.ts ArtStyle). Ääriviiva seuraa tekstin väriä, joten kuva toimii vaaleassa ja tummassa teemassa
// ja värillisellä painikkeella; täyttö on teeman --art-fill. Väriruudussa (tile) viiva on valkoinen; .art-tile-kehyksessä
// ruutu täyttää koko kehyksen (index.css). Koko seuraa tekstin kokoa (em).

import { Fragment, type ReactNode } from 'react';
import { ART, artOfEmoji, MOOD_ART, TILE_COLOR, tileOf, type ArtName } from './artwork';
import { COLOR_ART, COLOR_STYLES, GLOSS, type ColorStyle } from './artworkColor';
import { useArtStyle, type ArtStyle } from './theme';

const isColor = (s: ArtStyle): s is ColorStyle => s in COLOR_STYLES;

/** Emojikuvien valon ja varjon liukuväri, kerran sivulla (main.tsx). Ilman sitä kuvat näkyvät tasaisina väreinä. */
export function ArtDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <linearGradient id="art-gloss" gradientUnits="userSpaceOnUse" x1="0" y1="1" x2="0" y2="23">
        {GLOSS.map(([offset, color, opacity]) => (
          <stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
        ))}
      </linearGradient>
    </svg>
  );
}

/** Monivärikuvan kerrokset: ensin reunat kaikkien kerrosten alle, sitten värit ja emojissa liukuväri päälle. */
function ColorLayers({ name, style }: { name: ArtName; style: ColorStyle }) {
  const { scale, edges, gloss } = COLOR_STYLES[style];
  const layers = COLOR_ART[name];
  const t = 12 * (1 - scale);
  return (
    <g stroke="none" transform={scale === 1 ? undefined : `translate(${t} ${t}) scale(${scale})`}>
      {edges.map((ed) => layers.map(([, d, w], i) => <path key={`${ed.color}${i}`} className={ed.onDark && 'art-halo'} d={d} fill={w ? 'none' : ed.color} stroke={ed.color} strokeWidth={(w ?? 0) + ed.width} />))}
      {layers.map(([color, d, w], i) => (
        <Fragment key={i}>
          {w ? <path d={d} stroke={color} strokeWidth={w} /> : <path d={d} fill={color} />}
          {gloss && (w ? <path d={d} stroke="url(#art-gloss) none" strokeWidth={w} /> : <path d={d} fill="url(#art-gloss) none" />)}
        </Fragment>
      ))}
    </g>
  );
}

export function Art({ name, size = '1.25em', className = '', label, artStyle }: { name: ArtName; size?: string; className?: string; /** Näytteessä kiinteä tyyli; muuten laitteen valinta. */ artStyle?: ArtStyle; /** Ruudunlukijalle, kun kuvan vieressä ei ole samaa tekstinä. */ label?: string }) {
  const a = ART[name];
  const chosen = useArtStyle();
  const style = artStyle ?? chosen;
  const attrs = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  if (isColor(style))
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" {...attrs} className={`art-p inline-block shrink-0 align-[-0.28em] ${className}`}>
        <ColorLayers name={name} style={style} />
      </svg>
    );
  const tile = style === 'tile' ? tileOf(name) : undefined;
  const d = tile ?? a;
  const drawing = (
    <>
      {style === 'duo' && <path d={a.fill} fill="var(--art-fill)" stroke="none" />}
      <path d={d.line} />
      {d.thin && <path d={d.thin} strokeWidth={1.1} />}
    </>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={tile ? '#ffffff' : 'currentColor'} strokeWidth={tile ? 1.8 : 1.6} strokeLinecap="round" strokeLinejoin="round" {...attrs} className={`inline-block shrink-0 align-[-0.28em] ${tile ? 'art-c' : ''} ${className}`}>
      {tile ? (
        <>
          <rect width="24" height="24" rx={tile.rx} fill={TILE_COLOR[name]} stroke="none" />
          <g className={a.face ? undefined : 'art-in'} transform={`translate(${12 * (1 - tile.scale)} ${12 * (1 - tile.scale)}) scale(${tile.scale})`}>{drawing}</g>
        </>
      ) : (
        drawing
      )}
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
