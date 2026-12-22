// Tulosten ja V–T–H:n koko laatikon mukaan (22.12.2026): pitkä luku (16–5–10, 217–159) pienenee, ettei se mene
// laatikon yli tai katkea kahdelle riville. Laatikon pitää olla mittasäiliö (@container).

/** Yhden merkin enimmäisleveys fonttikoosta (numerot ja ajatusviiva, kaikki sovelluksen fontit). */
export const CHAR_EM = 0.62;

/** Fonttikoko: enintään max, mutta teksti mahtuu aina laatikon leveyteen. */
export function fitNumber(value: string, max: string): string {
  return `min(${max}, calc(100cqi / ${(Math.max(1, value.length) * CHAR_EM).toFixed(2)}))`;
}

/** Kauden koosteen lukuruudut rivissä: yhteinen koko, jolla kaikki mahtuvat (ruudut levenevät luvun mukaan). */
export function fitStats(values: string[]): string {
  const chars = Math.max(1, values.reduce((n, v) => n + v.length, 0));
  // Ruutujen reunat ja välit sekä lyhyen luvun otsikon vaatima tila.
  const fixed = values.length * 2.1 + 0.9;
  return `clamp(0.875rem, calc((100cqi - ${fixed.toFixed(1)}rem) / ${(chars * CHAR_EM).toFixed(2)}), 1.75rem)`;
}

/**
 * Sama jakokuvaan: ruutujen leveydet, kun need = kunkin sisällön vaatima leveys. Tasaleveät, jos kaikki mahtuvat;
 * muuten leveä ruutu saa tarvitsemansa ja loput jakavat muun. null = ei mahdu tällä koolla.
 */
export function fitColumns(need: number[], total: number): number[] | null {
  if (need.reduce((a, b) => a + b, 0) > total) return null;
  const out = need.map(() => 0);
  let open = need.map((_, i) => i);
  let left = total;
  for (;;) {
    const share = left / open.length;
    const wide = open.filter((i) => need[i] > share);
    if (!wide.length) {
      open.forEach((i) => (out[i] = share));
      return out;
    }
    wide.forEach((i) => {
      out[i] = need[i];
      left -= need[i];
    });
    open = open.filter((i) => !wide.includes(i));
  }
}
