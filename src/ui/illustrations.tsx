// Tyhjien tilojen kuvitukset (SPEC 16; uudistettu 1.12.2026): oikeita esineitä lapsen liikunta-arjesta
// ohuella viivalla, ilman taustamöykkyä, koristepisteitä tai valintamerkkejä. Viiva perii tekstin värin
// (teeman korostusväri), täytöt tulevat teeman pinnoista, joten kuvat toimivat myös tummassa teemassa.
// 1.12.2026 (käyttäjän palaute: oranssit täytöt eivät sovi ilmeeseen, varsinkaan tummassa tilassa): vain viivat;
// korostusväri (--hero-accent) jää ainoastaan pieneksi yksityiskohdaksi (kalenterin ympyröity päivä).

import type { ReactNode } from 'react';

export type IllustrationName = 'calendar' | 'ball' | 'notebook' | 'chart' | 'shirt' | 'people' | 'search' | 'sprout' | 'scoreboard' | 'repeat';

const L = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const SURF = 'var(--surface)';
const ACC = 'var(--hero-accent)';

/** Maa tai pöytä: lyhyt vaalea viiva esineen alla. */
const Ground = ({ y = 98 }: { y?: number }) => <path d={`M30 ${y}h100`} {...L} opacity="0.4" />;

/** Jalkapallo (keskellä kuvio), keskipiste ja säde. */
function Ball({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  const k = r / 12;
  const p = (x: number, y: number) => `${cx + x * k} ${cy + y * k}`;
  return (
    <>
      <circle cx={cx} cy={cy} r={r} {...L} fill={SURF} />
      <path d={`M${p(0, -6)} L${p(5, -2.4)} L${p(3.1, 3.4)} L${p(-3.1, 3.4)} L${p(-5, -2.4)}Z`} fill="currentColor" />
      <path d={`M${p(0, -6)}L${p(0, -12)}M${p(5, -2.4)}L${p(10.6, -4.6)}M${p(3.1, 3.4)}L${p(6.6, 8.2)}M${p(-3.1, 3.4)}L${p(-6.6, 8.2)}M${p(-5, -2.4)}L${p(-10.6, -4.6)}`} {...L} strokeWidth={1.3} />
    </>
  );
}

const ART: Record<IllustrationName, ReactNode> = {
  // Seinäkalenteri renkailla; yksi päivä ympyröity tussilla.
  calendar: (
    <>
      <path d="M44 30h72v64H44Z" {...L} fill={SURF} />
      <path d="M54 25v10M66 25v10M78 25v10M90 25v10M102 25v10" {...L} strokeWidth={2.6} />
      <path d="M44 42h72" {...L} opacity="0.6" />
      <path d="M54 54h4M66 54h4M78 54h4M90 54h4M102 54h4M54 66h4M66 66h4M78 66h4M102 66h4M54 78h4M66 78h4M78 78h4M90 78h4" {...L} strokeWidth={2.2} opacity="0.45" />
      <path d="M86 65.5c1-4.6 9-5.4 11-1.4 1.8 3.8-2.6 6.6-6.4 6.2-4-.4-5.6-3-3.4-6.6" {...L} stroke={ACC} strokeWidth={2.4} />
    </>
  ),
  // Pallo maalin verkossa.
  ball: (
    <>
      <Ground />
      <path d="M34 98V36h92v62" {...L} />
      <path d="M34 36l12 10h68l12-10M46 46v52M114 46v52" {...L} opacity="0.55" />
      <path d="M46 58h68M46 70h68M46 82h68M60 46v52M74 46v52M88 46v52M102 46v52" {...L} strokeWidth={1} opacity="0.3" />
      <Ball cx={94} cy={86} r={12} />
    </>
  ),
  // Kierrevihko ja lyijykynä.
  notebook: (
    <>
      <path d="M50 24h54a3 3 0 0 1 3 3v66a3 3 0 0 1-3 3H50Z" {...L} fill={SURF} />
      <path d="M46 32a4 4 0 0 0 8 0M46 44a4 4 0 0 0 8 0M46 56a4 4 0 0 0 8 0M46 68a4 4 0 0 0 8 0M46 80a4 4 0 0 0 8 0" {...L} strokeWidth={1.8} />
      <path d="M62 40h34M62 50h28M62 60h32M62 70h18" {...L} opacity="0.45" />
      <g transform="rotate(38 116 70)">
        <path d="M111 44h10v40h-10Z" {...L} fill={SURF} />
        <path d="M111 84l5 10 5-10" {...L} fill={SURF} />
        <path d="M114.6 91.2 116 94l1.4-2.8Z" fill="currentColor" />
        <path d="M111 49h10" {...L} />
      </g>
    </>
  ),
  // Valmentajan fläppitaulu: tukkimiehen kirjanpito.
  chart: (
    <>
      <path d="M48 28h64a6 6 0 0 1 6 6v58a6 6 0 0 1-6 6H48a6 6 0 0 1-6-6V34a6 6 0 0 1 6-6Z" {...L} fill={SURF} />
      <path d="M68 22h24a3 3 0 0 1 3 3v8H65v-8a3 3 0 0 1 3-3Z" {...L} fill={SURF} />
      <path d="M56 48v14M61 48v14M66 48v14M71 48v14M52 60l24-10" {...L} />
      <path d="M86 48v14M91 48v14M96 48v14M101 48v14M82 60l24-10" {...L} />
      <path d="M56 72v14M61 72v14M66 72v14" {...L} />
    </>
  ),
  // Pelipaita numerolla.
  shirt: (
    <>
      <path d="m62 34-22 14 8 16 10-5v41h44V59l10 5 8-16-22-14c-2 8-8 12-18 12s-16-4-18-12Z" {...L} fill={SURF} />
      <path d="M58.6 64h42.8v9H58.6Z" {...L} strokeWidth={1.4} opacity="0.5" />
      <path d="M68 38c3 4 7 6 12 6s9-2 12-6" {...L} />
      <text x="80" y="93" textAnchor="middle" fontSize="18" fontWeight="700" fill="currentColor" fontFamily="var(--font-display)">
        9
      </text>
    </>
  ),
  // Isot ja pienet nappulakengät rinnakkain (perhe, joukkue).
  people: (
    <>
      <Ground y={96} />
      {/* Piirretty pienempänä ja suurennettu: viivat ohennettu samassa suhteessa. */}
      <g transform="translate(80 96) scale(1.3) translate(-82 -94)">
        <path d="M36 88h40c4 0 6-3 6-6 0-4-4-6-9-7l-13-4-4-9H42c-2 6-4 12-6 18v8Z" {...L} strokeWidth={1.55} fill={SURF} />
        <path d="M58 72l3-3M62 74l3-3M66 75l3-3" {...L} strokeWidth={1.25} />
        <path d="M44 88v5M58 88v5M72 88v5" {...L} strokeWidth={1.85} />
        <path d="M92 89h30c3 0 5-2 5-5 0-3-3-5-7-5l-10-3-3-7H96c-1 5-3 9-4 13v7Z" {...L} strokeWidth={1.55} fill={SURF} />
        <path d="M109 78l2.4-2.4M112 79.4l2.4-2.4" {...L} strokeWidth={1.1} />
        <path d="M98 89v4M108 89v4M118 89v4" {...L} strokeWidth={1.7} />
      </g>
    </>
  ),
  // Suurennuslasi nurmen yllä.
  search: (
    <>
      <path d="M32 98c1-6 0-10-3-14M40 98c0-7 2-11 6-14M48 98c-1-5-3-8-6-10M112 98c1-6 3-9 7-11M120 98c0-5-1-9-4-12M128 98c1-4 2-6 5-8" {...L} strokeWidth={1.6} opacity="0.6" />
      <Ground />
      <circle cx="74" cy="54" r="22" {...L} fill={SURF} />
      <path d="M62 46c3-5 8-8 14-8" {...L} opacity="0.45" />
      <path d="m90 70 18 18" {...L} strokeWidth={8} />
      <path d="m90 70 18 18" stroke="currentColor" strokeWidth={4} strokeLinecap="round" />
    </>
  ),
  // Kääntönumerotaulu jalustalla.
  scoreboard: (
    <>
      <Ground />
      <path d="M54 80 46 98M106 80l8 18" {...L} />
      <path d="M44 30h72a4 4 0 0 1 4 4v42a4 4 0 0 1-4 4H44a4 4 0 0 1-4-4V34a4 4 0 0 1 4-4Z" {...L} fill={SURF} />
      <path d="M50 40h24v32H50ZM86 40h24v32H86Z" {...L} fill={SURF} />
      <path d="M50 56h24M86 56h24" {...L} strokeWidth={1.2} opacity="0.4" />
      <path d="M56 40v-4M68 40v-4M92 40v-4M104 40v-4M78 56h4" {...L} />
      <text x="62" y="66" textAnchor="middle" fontSize="20" fontWeight="700" fill="currentColor" fontFamily="var(--font-display)">
        0
      </text>
      <text x="98" y="66" textAnchor="middle" fontSize="20" fontWeight="700" fill="currentColor" fontFamily="var(--font-display)">
        0
      </text>
    </>
  ),
  // Kartiot rivissä ja pujottelureitti (toistuva harjoite, viikkorytmi).
  repeat: (
    <>
      <Ground y={92} />
      <path d="M30 62c10 0 14-14 26-12s12 18 24 16 12-18 24-16 12 14 24 12" {...L} strokeDasharray="2 6" opacity="0.6" />
      <path d="m124 57 5 4-5 4" {...L} opacity="0.6" />
      {[44, 80, 116].map((x) => (
        <g key={x}>
          <path d={`M${x - 7} 88l5-22h4l5 22Z`} {...L} fill={SURF} />
          <path d={`M${x - 5} 80h10`} {...L} strokeWidth={1.6} />
          <path d={`M${x - 11} 88h22`} {...L} strokeWidth={2.4} />
        </g>
      ))}
    </>
  ),
  // Taimi ruukussa (aloitus, arviot).
  sprout: (
    <>
      <Ground />
      <path d="M60 98h40l4-22H56Z" {...L} fill={SURF} />
      <path d="M54 70h52v6H54Z" {...L} fill={SURF} />
      <path d="M80 70V48" {...L} />
      <path d="M80 60c-12 0-18-6-19-16 11 0 18 5 19 16Z" {...L} fill={SURF} />
      <path d="M80 52c1-11 8-17 19-17 0 10-7 17-19 17Z" {...L} fill={SURF} />
      <path d="M68 52c4 1 8 4 12 8M92 41c-4 3-8 7-12 11" {...L} strokeWidth={1.2} opacity="0.5" />
    </>
  ),
};

/** Kuvitus tyhjään tilaan (koristeellinen, ei ruudunlukijalle). */
export function Illustration({ name, className = '' }: { name: IllustrationName; className?: string }) {
  return (
    <svg viewBox="0 0 160 120" className={`illustration h-24 w-32 text-green-800 ${className}`} aria-hidden>
      {ART[name]}
    </svg>
  );
}
