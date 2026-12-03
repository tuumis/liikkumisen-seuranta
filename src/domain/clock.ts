// Kellonaika suomalaisittain (1.1.181, koko sovelluksen tarkistus 3.12.2026): sama muoto kaikissa näkymissä,
// "09:30" → "9.30", "17:30" → "17.30". Aiemmin näkymissä oli kolme eri muotoa (17:30, 09.30, 9.30).

/** "09:30" → "9.30"; tyhjä → undefined. */
export function clockText(t: string): string;
export function clockText(t?: string): string | undefined;
export function clockText(t?: string): string | undefined {
  return t ? t.replace(/^0(\d)/, '$1').replace(':', '.') : undefined;
}
