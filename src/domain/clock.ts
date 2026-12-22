// Kellonaika suomalaisittain (1.1.181, koko sovelluksen tarkistus 3.12.2026): sama muoto kaikissa näkymissä,
// "09:30" → "9.30", "17:30" → "17.30". Aiemmin näkymissä oli kolme eri muotoa (17:30, 09.30, 9.30).

/** "09:30" → "9.30"; tyhjä → undefined. */
export function clockText(t: string): string;
export function clockText(t?: string): string | undefined;
export function clockText(t?: string): string | undefined {
  return t ? t.replace(/^0(\d)/, '$1').replace(':', '.') : undefined;
}

/** Lähtö kotoa riveille ja kalenteriin (1.1.218): "07:45" → "lähtö 7.45"; tyhjä → undefined. */
export const departText = (t?: string): string | undefined => (t ? `lähtö ${clockText(t)}` : undefined);

/** "HH:mm" → minuutit vuorokauden alusta. */
export function toMinutes(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Minuutit vuorokauden alusta → "HH:mm"; vuorokauden yli menevä aika jatkuu seuraavasta vuorokaudesta. */
export function fromMinutes(min: number): string {
  const x = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
}
