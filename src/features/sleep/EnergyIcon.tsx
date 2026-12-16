// Jaksamisen kuva (16.12.2026, 1.1.217): patteri, jonka lataus kertoo tason (käyttäjän valinta B hymiöiden tilalle).
// Ääriviiva seuraa tekstin väriä (vaalea ja tumma teema), latauksen värit ovat kiinteät: punainen, keltainen, vihreä.

import type { Energy } from '../../domain/types';

const FILL: Record<Energy, { w: number; color: string }> = {
  1: { w: 3.5, color: '#d9534f' },
  2: { w: 7.5, color: '#e3a33b' },
  3: { w: 12.5, color: '#4f9a5e' },
};

export function EnergyIcon({ level, size = '1.25em', className = '' }: { level: Energy; size?: string; className?: string }) {
  const f = FILL[level];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden className={`shrink-0 ${className}`}>
      <rect x="2.5" y="7" width="17" height="10" rx="2.6" stroke="currentColor" strokeWidth="1.75" />
      <path d="M21.5 10.4v3.2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <rect x="4.75" y="9.25" width={f.w} height="5.5" rx="1.1" fill={f.color} />
    </svg>
  );
}
