// Sovelluksen omat kuvat (22.12.2026, 1.1.219; käyttäjän valinta B): lämmin täyttö sinisen ääriviivan alla. Asetuksista
// voi valita myös viivapiirroksen tai väriruudut (1.1.220, theme.ts ArtStyle).
// Piirrokset ovat pelkkiä polkuja (24 × 24), joten samat kuvat toimivat sivulla (Art.tsx) ja jakokuvan canvasissa (drawArt).

import type { ActivityType } from '../domain/types';
import { COLOR_ART, COLOR_STYLES, GLOSS, type ColorStyle } from './artworkColor';
import type { ArtStyle } from './theme';

/** Ympyrä polkuna. */
const c = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

export interface ArtDef {
  /** Täytetty alue ääriviivan alla. */
  fill: string;
  /** Ääriviivat. */
  line: string;
  /** Ohuet apuviivat (verkko, saumat). */
  thin?: string;
  /** Kasvojen piirteet ilman ympyrää: väriruututyylissä koko ympyrä on värillinen. */
  face?: string;
}

const BIKE = 'M6 16.3 9.5 9.5h6l2.5 6.8M9.5 9.5l3 6.8H6M12.5 16.3l3-6.8-.8-3h2.3M8 7h3';
const BIKE_WHEELS = c(6, 16.3, 3.7) + c(18, 16.3, 3.7);
const WALK = 'M12.3 9 11 14.5l3 2.7L15 21.5M11 14.5l-1.3 3.6L7 21.5M12.3 9l2.5 2.8 2.7.7';

const DEFS = {
  ball: {
    fill: c(12, 12, 8.5),
    line: c(12, 12, 8.5) + 'M12 7.8l3.7 2.7-1.4 4.3H9.7l-1.4-4.3z',
    thin: 'M12 3.5v4.3M15.7 10.5l4.3-1.4M14.3 14.8l2.6 3.7M9.7 14.8l-2.6 3.7M8.3 10.5 4 9.1',
  },
  goal: {
    fill: 'M4 6h16v12H4z',
    line: 'M3.5 19V6.5a1 1 0 0 1 1-1h15a1 1 0 0 1 1 1V19',
    thin: 'M8 5.5V17M12 5.5V17M16 5.5V17M3.5 9.5h17M3.5 13.5h17',
  },
  cup: {
    fill: 'M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0z',
    line: 'M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0zM7.5 5.5H4.2c0 3 1.2 4.7 3.6 5M16.5 5.5h3.3c0 3-1.2 4.7-3.6 5M12 14v3.5M8.5 20h7M10 17.5h4',
  },
  friendly: {
    fill: c(8, 8, 4.7),
    line: c(8, 8, 4.7) + 'M20.5 6.5h-5M18 4l2.5 2.5L18 9M3.5 17.5h5M6 15l-2.5 2.5L6 20' + c(16, 16, 4.7),
    thin: 'm8 5.9 2 1.5-.8 2.3H6.8L6 7.4zM16 13.9l2 1.5-.8 2.3h-2.4l-.8-2.3z',
  },
  boot: {
    fill: 'M4 6.5h5.5l1.2 3.2 6.3 1.8c2 .6 3 1.7 3 3.6v1.4H4z',
    line: 'M4 6.5h5.5l1.2 3.2 6.3 1.8c2 .6 3 1.7 3 3.6v1.4H4zM6 16.5v2.7M10 16.5v2.7M14 16.5v2.7M18 16.5v2.7',
    thin: 'M11.8 12.8l1-2.2M14.4 13.5l1-2.2',
  },
  shoe: {
    fill: 'M3.5 8.2c1.6 1 3.4.9 4.8-.7l5.2 4.3 4.6 1c1.6.4 2.4 1.3 2.4 2.7H3.5z',
    line: 'M3.5 8.2c1.6 1 3.4.9 4.8-.7l5.2 4.3 4.6 1c1.6.4 2.4 1.3 2.4 2.7v1.8a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1zM3.5 15.5h17',
    thin: 'M9.3 11.3l1.4-1.6M11.6 13l1.4-1.6',
  },
  clipboard: {
    fill: 'M5.5 5h13v15.5h-13z',
    line: 'M9 5H6.5a1 1 0 0 0-1 1v13.5a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1H15M9 3.5h6v3H9zM8.3 10.2l2.2 2.2M10.5 10.2l-2.2 2.2M9 17c3.5.3 6-1 6.3-4.6M13.4 13.8l2-1.9 1.7 2.2',
  },
  school: {
    fill: 'M4 10.5 12 5l8 5.5V20H4z',
    line: 'M4 10.5 12 5l8 5.5V20H4zM10 20v-4.5h4V20M12 5V2.5h3M7 14h.6M16.4 14h.6' + c(12, 11, 1.3),
  },
  slide: {
    fill: 'M9.5 7.5c1.3 6 4 9.6 11 10.2v2.3C12 19.6 8.4 15.5 7 9z',
    line: 'M4 20V7M8.5 7v2.3M4 10.5h4.3M4 14h5.6M4 17.5h7.6M4 7a2.25 2.25 0 0 1 4.5 0M8.5 7.5c1.4 6.2 4.5 9.7 12 10.2M20.5 20.3C12.8 20 9.3 16 8 9.5M20.5 17.7v2.6',
  },
  walk: { fill: c(13, 4.6, 2), line: c(13, 4.6, 2) + WALK + 'M12.3 9l-3.5 1.7-.8 3.2' },
  schoolwalk: {
    fill: c(13.5, 4.6, 2) + 'M6.3 8.8a1.3 1.3 0 0 1 1.3-1.3h3.2l-1.3 6.5H7.6a1.3 1.3 0 0 1-1.3-1.3z',
    line: c(13.5, 4.6, 2) + WALK + 'M12.3 9l-1.5-1.5H7.6a1.3 1.3 0 0 0-1.3 1.3v3.9A1.3 1.3 0 0 0 7.6 14h3.5',
  },
  bike: { fill: BIKE_WHEELS, line: BIKE_WHEELS + BIKE },
  schoolbike: {
    fill: BIKE_WHEELS + 'M3.5 4.5h5.2v4.3H3.5z',
    line: BIKE_WHEELS + 'M6 16.3 9.5 9.8h6l2.5 6.5M9.5 9.8l3 6.5H6M12.5 16.3l3-6.5-.8-3.3h2.3M3.5 4.5h5.2v4.3H3.5zM5 4.5V3.3h2.2v1.2',
  },
  scooter: {
    fill: c(6, 18, 2.3) + c(18.5, 18, 2.3),
    line: c(6, 18, 2.3) + c(18.5, 18, 2.3) + 'M8.3 18H14c.8-1.8 1.8-2.8 3.3-3.2L14.5 4.5h-3M14.5 4.5H17',
  },
  tree: {
    fill: 'M12 3a5 5 0 0 1 4.8 3.6 4.3 4.3 0 0 1-.8 8.4H8a4.3 4.3 0 0 1-.8-8.4A5 5 0 0 1 12 3z',
    line: 'M12 3a5 5 0 0 1 4.8 3.6 4.3 4.3 0 0 1-.8 8.4H8a4.3 4.3 0 0 1-.8-8.4A5 5 0 0 1 12 3zM12 21V10M12 14l2.8-2.5M12 12l-2.3-2M6 21h12',
  },
  trampoline: {
    fill: c(12, 3.9, 1.8) + 'M4 15.5h16l-1 2H5z',
    line: c(12, 3.9, 1.8) + 'M8.2 5.5 12 8l3.8-2.5M12 8v3l-2.6 2.2M12 11l2.6 2.2M3 16.5h18M5 16.5V21M19 16.5V21M9.5 16.5c1 1.7 4 1.7 5 0',
  },
  swim: {
    fill: c(17.3, 8.3, 2.2),
    line: c(17.3, 8.3, 2.2) + 'M3.5 13.5l6-5 5 5M3 17.8c1.5-1.4 3-1.4 4.5 0s3 1.4 4.5 0 3-1.4 4.5 0 3 1.4 4.5 0',
  },
  skate: {
    fill: 'M7 4h5l.7 3.5 4.3 1.2c1.7.5 2.5 1.3 2.5 2.8v1.7H7z',
    line: 'M7 4h5l.7 3.5 4.3 1.2c1.7.5 2.5 1.3 2.5 2.8v1.7H7zM9 13.2v4M16.5 13.2v4M5 17.2h13.6c1.2 0 2-.6 2.2-1.6M9.8 7.5h2.6',
  },
  ski: {
    fill: c(14.5, 4.6, 2),
    line: c(14.5, 4.6, 2) + 'M12.5 8.5 10 13l3.5 2.5-1 3.7M10 13l-3 4.7M12.5 8.5l2.5 3 3.2.3M18.5 9.5l1.3 9.8M12.5 8.5 8.8 9.8 5 17M2.5 18.5l17 2.3c1 .1 1.7-.3 2-1.2',
  },
  family: {
    fill: c(6.5, 6, 2.3) + c(17.5, 6, 2.3) + c(12, 11.5, 1.8),
    line: c(6.5, 6, 2.3) + c(17.5, 6, 2.3) + c(12, 11.5, 1.8) + 'M2.8 20v-5.3a3.7 3.7 0 0 1 5.8-3M21.2 20v-5.3a3.7 3.7 0 0 0-5.8-3M8.7 20v-1.7a3.3 3.3 0 0 1 6.6 0V20',
  },
  run: {
    fill: c(15, 4.6, 2),
    line: c(15, 4.6, 2) + 'M13 8.8l-2.6 5 3.6 2.4-.8 5.3M10.4 13.8 8.6 17H4.5M13 8.8l-3.6-.6-2.6 2.9M13 8.8l2.4 2.9 3.4-.5',
  },
  gym: {
    fill: 'M5.2 7.8a1 1 0 0 1 1-1h1.3a1 1 0 0 1 1 1v8.4a1 1 0 0 1-1 1H6.2a1 1 0 0 1-1-1zM15.5 7.8a1 1 0 0 1 1-1h1.3a1 1 0 0 1 1 1v8.4a1 1 0 0 1-1 1h-1.3a1 1 0 0 1-1-1z',
    line: 'M5.2 7.8a1 1 0 0 1 1-1h1.3a1 1 0 0 1 1 1v8.4a1 1 0 0 1-1 1H6.2a1 1 0 0 1-1-1zM15.5 7.8a1 1 0 0 1 1-1h1.3a1 1 0 0 1 1 1v8.4a1 1 0 0 1-1 1h-1.3a1 1 0 0 1-1-1zM8.5 12h7M2.8 9.8v4.4M21.2 9.8v4.4',
  },
  spark: {
    fill: 'm12 3.5 2.5 5.7 6 .6-4.5 4.1 1.3 6-5.3-3.1-5.3 3.1 1.3-6-4.5-4.1 6-.6z',
    line: 'm12 3.5 2.5 5.7 6 .6-4.5 4.1 1.3 6-5.3-3.1-5.3 3.1 1.3-6-4.5-4.1 6-.6z',
  },
  teddy: {
    fill: c(12, 12.5, 7) + c(6.3, 6.5, 2.5) + c(17.7, 6.5, 2.5),
    line: 'M8.3 6.5a7 7 0 1 0 7.4 0 7 7 0 0 0-7.4 0M5 10.1a2.7 2.7 0 1 1 3.7-3.8M19 10.1a2.7 2.7 0 1 0-3.7-3.8M9.3 11.3v.6M14.7 11.3v.6M10 15.3c1.2 1.1 2.8 1.1 4 0M12 13.7v.4',
  },
  park: {
    fill: 'M1.9 7.6 7.2 2.9l5.3 4.7zM10.4 10.3c5.6 0 4 7.2 10.6 7.2v3c-8.8 0-6.2-7.2-10.6-7.2z',
    line: 'M1.9 7.6 7.2 2.9l5.3 4.7zM4 7.6v12.9M10.4 7.6v12.9M4 12h6.4M4 16h6.4M10.4 10.3c5.6 0 4 7.2 10.6 7.2v3c-8.8 0-6.2-7.2-10.6-7.2',
  },
  swing: {
    fill: 'M8.5 14.5h7v2h-7z',
    line: 'M3 20.5 6.5 4h11L21 20.5M9.5 4v10.5M14.5 4v10.5M8.5 14.5h7v2h-7zM4.8 12h1M18.2 12h1',
  },
  mitten: {
    fill: 'M7.5 16.5V8.5a4 4 0 0 1 8 0v2.2c.7-1 1.5-1.6 2.5-1.6 1.5 0 2.2 1.6 1.3 2.9l-3.3 4.5z',
    line: 'M7.5 16.5V8.5a4 4 0 0 1 8 0v2.2c.7-1 1.5-1.6 2.5-1.6 1.5 0 2.2 1.6 1.3 2.9l-3.3 4.5zM6.8 16.5h9.9v4H6.8z',
    thin: 'M10 16.5v4M13.3 16.5v4',
  },
  roller: {
    fill: 'M7 3.5h5l.7 4 4.3 1.2c1.7.5 2.5 1.3 2.5 2.8v2.5H7z',
    line: 'M7 3.5h5l.7 4 4.3 1.2c1.7.5 2.5 1.3 2.5 2.8v2.5H7zM9.8 7.5h2.6M6 16.2h14.5' + c(8.3, 18.7, 1.7) + c(13.2, 18.7, 1.7) + c(18.2, 18.7, 1.7),
  },
  climb: {
    fill: 'M14.5 3H21v18h-3.5l-2-5 1.5-5z',
    line: 'M14.5 3H21M17.5 21l-2-5 1.5-5-2.5-8M21 3v18h-3.5' + c(8, 6.5, 1.9) + 'M15.8 6.5 11 10 8.7 14.5l3.3 1.5 3.3-.3M8.7 14.5 7 17.5l1.5 3.5M11 10l4.8 1',
  },
  sled: {
    fill: 'M4 12.5h14v2.5H4z',
    line: 'M4 12.5h14v2.5H4zM6.5 15v3.5M15.5 15v3.5M3 18.5h14.5a4 4 0 0 0 3.8-3M18 12.5l3-5.5',
    thin: 'M6 5v3.6M4.4 5.9l3.2 1.8M7.6 5.9 4.4 7.7M12.5 4v3.6M10.9 4.9l3.2 1.8M14.1 4.9l-3.2 1.8',
  },
  cartwheel: {
    fill: c(12, 15.5, 1.9),
    line: c(12, 15.5, 1.9) + 'M12 11.5 8 14.5 7.3 20.5M12 11.5l4 3 .7 6M12 11.5V8.8L5.5 5M12 8.8 18.5 5M4 20.5h16',
  },
  dance: {
    fill: c(12.5, 4.5, 2) + 'M10.5 11h3.8l3.2 5.5c-3 1.3-7 1.3-10 0z',
    line: c(12.5, 4.5, 2) + 'M12.3 8 10.5 11h3.8L12.3 8zM10.5 11l-3 5.5c3 1.3 7 1.3 10 0L14.3 11M12.3 8 8 7.5 5.8 4.5M12.3 8l4.2.7 2.7-2.5M10.8 17.5 10 21.3M14 17.5l1.8 3.6',
  },
  floorball: {
    fill: c(6.2, 17.7, 2.8),
    line: c(6.2, 17.7, 2.8) + 'M18.5 3 13.3 17.3c-.6 1.9 0 3.2 1.8 3.2h4.9v-2.6c-2.3.6-4 .4-4.7-.6',
    thin: 'M5.3 17h.1M7.1 17h.1M6.2 18.8h.1',
  },
  hockey: {
    fill: 'M3 17.3c0-1 1.7-1.8 3.8-1.8s3.7.8 3.7 1.8v1.9c0 1-1.6 1.8-3.7 1.8S3 20.2 3 19.2z',
    line: 'M3 17.3c0-1 1.7-1.8 3.8-1.8s3.7.8 3.7 1.8-1.6 1.8-3.7 1.8S3 18.3 3 17.3zM3 17.3v1.9C3 20.2 4.7 21 6.8 21s3.7-.8 3.7-1.8v-1.9M20 3l-6.2 14.3c-.6 1.6 0 2.7 1.5 2.7h5.2v-3h-4.6M17.7 8.3l1.9.8',
  },
  tent: {
    fill: 'M10.5 7.5 3 20h15z',
    line: 'M9.5 5.8 18 20H3L11.5 5.8M10.5 14 7.5 20M10.5 14l3 6M18.5 13.5V20M18.5 4.5l-3.2 5M18.5 4.5l3 5h-1.7l2 4h-5M21 20h-3',
  },
  medal: {
    fill: c(12, 15, 5.5),
    line: c(12, 15, 5.5) + 'M9.3 10.2 6 3h4l2 4.5L14 3h4l-3.3 7.2M11 13.7l1.3-1V17.5',
  },
  gi: {
    fill: 'M8.5 4 3 7l2 4.5 2.5-1V20h9v-9.5l2.5 1L21 7l-5.5-3-3.5 4z',
    line: 'M8.5 4 3 7l2 4.5 2.5-1V20h9v-9.5l2.5 1L21 7l-5.5-3M8.5 4l6 8.5M15.5 4l-3.3 4.6M7.5 14h9M12 14l-1.7 3.5M12 14l1.7 3.5',
  },
  basketball: {
    fill: c(12, 12, 8.5),
    line: c(12, 12, 8.5) + 'M3.5 12h17M12 3.5v17M6.2 5.8c3 3.4 3 9 0 12.4M17.8 5.8c-3 3.4-3 9 0 12.4',
  },
  bad: { fill: c(12, 12, 8.5), line: c(12, 12, 8.5) + 'M8.3 16c1.9-2.3 5.5-2.3 7.4 0M9 9.3v.8M15 9.3v.8', face: 'M8.3 16c1.9-2.3 5.5-2.3 7.4 0M9 9.3v.8M15 9.3v.8' },
  okay: { fill: c(12, 12, 8.5), line: c(12, 12, 8.5) + 'M8.5 14.3c1.9 1.3 5.1 1.3 7 0M9 9.3v.8M15 9.3v.8', face: 'M8.5 14.3c1.9 1.3 5.1 1.3 7 0M9 9.3v.8M15 9.3v.8' },
  good: { fill: c(12, 12, 8.5), line: c(12, 12, 8.5) + 'M7.8 13.2h8.4a4.2 4.2 0 0 1-8.4 0zM9 9v.8M15 9v.8', face: 'M7.8 13.2h8.4a4.2 4.2 0 0 1-8.4 0zM9 9v.8M15 9v.8' },
  calendar: {
    fill: 'M4 9.5V6.5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v3z',
    line: 'M5 5.5h14a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1zM4 9.5h16M8 3.5v3.5M16 3.5v3.5M8 13h.6M12 13h.6M16 13h.6M8 16.5h.6M12 16.5h.6',
  },
  moon: {
    fill: 'M19.5 14.5A8.3 8.3 0 0 1 9.5 4.5a8 8 0 1 0 10 10z',
    line: 'M19.5 14.5A8.3 8.3 0 0 1 9.5 4.5a8 8 0 1 0 10 10zM15 4.5h4.5L15 9.5h4.5',
  },
  bulb: {
    fill: 'M9 16.5c0-2-3-3.2-3-6.8a6 6 0 0 1 12 0c0 3.6-3 4.8-3 6.8z',
    line: 'M9 16.5c0-2-3-3.2-3-6.8a6 6 0 0 1 12 0c0 3.6-3 4.8-3 6.8zM9.5 19h5M10.8 21.3h2.4',
  },
  shirt: {
    fill: 'M8.5 4 3 7l2 4.5 2.5-1V20h9v-9.5l2.5 1L21 7l-5.5-3c-1 2.2-6 2.2-7 0z',
    line: 'M8.5 4 3 7l2 4.5 2.5-1V20h9v-9.5l2.5 1L21 7l-5.5-3c-1 2.2-6 2.2-7 0z',
  },
} satisfies Record<string, ArtDef>;

export type ArtName = keyof typeof DEFS;
export const ART: Record<ArtName, ArtDef> = DEFS;

/** Väriruutujen väri (ArtStyle tile): samantapaiset lajit samalla värillä. Valkoinen viiva erottuu kaikista (testi). */
const GREEN = '#2f7d5b';
const VIOLET = '#6b5ca5';
const ORANGE = '#b8692c';
const BLUE = '#2778a5';
const RED = '#a34860';
const OLIVE = '#6f7d26';
const PINK = '#ad4f86';
const SLATE = '#5b6b76';
export const TILE_COLOR: Record<ArtName, string> = {
  // Pallopelit
  ball: GREEN, goal: GREEN, cup: GREEN, friendly: GREEN, boot: GREEN, shoe: GREEN, clipboard: GREEN, floorball: GREEN, basketball: GREEN,
  // Koulu ja päiväkoti
  school: VIOLET, slide: VIOLET, teddy: VIOLET, mitten: VIOLET,
  // Kävely, juoksu, pyörät ja retket
  walk: ORANGE, schoolwalk: ORANGE, bike: ORANGE, schoolbike: ORANGE, scooter: ORANGE, roller: ORANGE, run: ORANGE, family: ORANGE, tent: ORANGE, medal: ORANGE,
  // Vesi ja talvi
  swim: BLUE, skate: BLUE, ski: BLUE, sled: BLUE, hockey: BLUE,
  // Voima ja kamppailu
  gym: RED, climb: RED, gi: RED,
  // Leikki
  tree: OLIVE, park: OLIVE, swing: OLIVE,
  // Hypyt, voimistelu ja tanssi
  trampoline: PINK, cartwheel: PINK, dance: PINK,
  // Fiilikset
  bad: '#b4534b', okay: '#b97a35', good: '#4a925a',
  // Muut
  spark: SLATE, calendar: SLATE, bulb: '#b97a35', shirt: SLATE, moon: '#4b5a94',
};
/** Väriruudun muoto: ruudun pyöristys, piirros ja sen koko. Kehyksessä (.art-tile) piirros on pienempi, index.css. */
export function tileOf(name: ArtName): { rx: number; line: string; thin?: string; scale: number } {
  const a = ART[name];
  return a.face ? { rx: 12, line: a.face, scale: 1.15 } : { rx: 6.5, line: a.line, thin: a.thin, scale: 0.78 };
}

/** Sisäänrakennetun lajin emoji → oma kuva. Emoji jää lajin tietoihin valikoita, vientejä ja kalenteria varten. */
const EMOJI_ART: Readonly<Record<string, ArtName>> = Object.freeze({
  '⚽': 'ball',
  '🥅': 'goal',
  '🏆': 'cup',
  '🤝': 'friendly',
  '🥾': 'boot',
  '👟': 'shoe',
  '📋': 'clipboard',
  '🏫': 'school',
  '🛝': 'slide',
  '🚶': 'schoolwalk',
  '🚶‍♀️': 'walk',
  '🚲': 'schoolbike',
  '🚴': 'bike',
  '🛴': 'scooter',
  '🌳': 'tree',
  '🤸': 'trampoline',
  '🏊': 'swim',
  '⛸️': 'skate',
  '⛷️': 'ski',
  '👨‍👩‍👧': 'family',
  '🏃': 'run',
  '🏋️': 'gym',
  '✳️': 'spark',
  '🧸': 'teddy',
  '🎢': 'park',
  '🎠': 'swing',
  '🧤': 'mitten',
  '🛼': 'roller',
  '🧗': 'climb',
  '🛷': 'sled',
  '🤸‍♀️': 'cartwheel',
  '💃': 'dance',
  '🏑': 'floorball',
  '🏒': 'hockey',
  '🌲': 'tent',
  '🏅': 'medal',
  '🥋': 'gi',
  '🏀': 'basketball',
  '📅': 'calendar',
});

/** Oma kuva sovelluksen itse valitsemalle emojille (pikatestin lajit, kalenterin tapahtumat). */
export const artOfEmoji = (emoji: string | undefined): ArtName | undefined => (emoji ? EMOJI_ART[emoji] : undefined);

/** Lajin oma kuva; käyttäjän lisäämän lajin emoji ja kuva näytetään sellaisinaan (undefined). */
export function artOfType(t: Pick<ActivityType, 'icon' | 'image'> & { builtIn?: boolean } | undefined): ArtName | undefined {
  return t?.builtIn && !t.image ? artOfEmoji(t.icon) : undefined;
}

/** Viihtyminen 1–3 (vaisu, hyvä, loistava). */
export const MOOD_ART: Record<1 | 2 | 3, ArtName> = { 1: 'bad', 2: 'okay', 3: 'good' };

/** Monivärikuva 24 × 24 -koordinaatistoon (sama järjestys kuin Art.tsx ColorLayers). */
function drawColorArt(ctx: CanvasRenderingContext2D, name: ArtName, style: ColorStyle): void {
  const { scale, edges, gloss } = COLOR_STYLES[style];
  const layers = COLOR_ART[name].map(([color, d, w]) => ({ color, w, path: new Path2D(d) }));
  const paint = (path: Path2D, color: string | CanvasGradient, w: number | undefined, extra = 0) => {
    ctx.fillStyle = ctx.strokeStyle = color;
    if (!w) ctx.fill(path);
    ctx.lineWidth = (w ?? 0) + extra;
    if (ctx.lineWidth && (w || extra)) ctx.stroke(path);
  };
  ctx.translate(12 * (1 - scale), 12 * (1 - scale));
  ctx.scale(scale, scale);
  for (const ed of edges) for (const l of layers) paint(l.path, ed.color, l.w, ed.width);
  const shine = ctx.createLinearGradient(0, 1, 0, 23);
  for (const [offset, color, opacity] of GLOSS) shine.addColorStop(offset, `${color}${Math.round(opacity * 255).toString(16).padStart(2, '0')}`);
  for (const l of layers) {
    paint(l.path, l.color, l.w);
    if (gloss) paint(l.path, shine, l.w);
  }
}

/** Piirtää kuvan canvasiin; x ja y ovat vasen yläkulma. */
export function drawArt(ctx: CanvasRenderingContext2D, name: ArtName, x: number, y: number, size: number, line: string, fill: string, style: ArtStyle): void {
  const a = ART[name];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.lineCap = ctx.lineJoin = 'round';
  if (style in COLOR_STYLES) {
    drawColorArt(ctx, name, style as ColorStyle);
    ctx.restore();
    return;
  }
  const tile = style === 'tile' ? tileOf(name) : undefined;
  if (tile) {
    ctx.fillStyle = TILE_COLOR[name];
    ctx.beginPath();
    ctx.roundRect(0, 0, 24, 24, tile.rx);
    ctx.fill();
    ctx.translate(12 * (1 - tile.scale), 12 * (1 - tile.scale));
    ctx.scale(tile.scale, tile.scale);
  }
  if (style === 'duo') {
    ctx.fillStyle = fill;
    ctx.fill(new Path2D(a.fill));
  }
  ctx.strokeStyle = tile ? '#ffffff' : line;
  ctx.lineWidth = 1.6;
  const d = tile ?? a;
  ctx.stroke(new Path2D(d.line));
  if (d.thin) {
    ctx.lineWidth = 1.1;
    ctx.stroke(new Path2D(d.thin));
  }
  ctx.restore();
}
