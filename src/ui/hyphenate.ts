// Suomen tavutus kapeisiin ruutuihin (24.12.2026): selaimet eivät tavuta suomea luotettavasti, joten pitkä lajin nimi
// katkesi mistä tahansa ("Omatoimin/en"). Perussääntö: tavuraja on ennen konsonanttia, jota seuraa vokaali.

const SHY = '\u00ad';
const VOWELS = 'aeiouyåäö';
const isLetter = (c: string) => c.toLowerCase() !== c.toUpperCase();
const isVowel = (c: string) => VOWELS.includes(c.toLowerCase());

/** Lisää pehmeät tavuviivat yli kuuden kirjaimen sanoihin. Näkyvä tavuviiva tulee vain rivin katketessa. */
export function hyphenate(text: string): string {
  return text
    .split(/(\s+)/)
    .map((word) => {
      if (word.length <= 6) return word;
      let out = '';
      let seenVowel = false;
      let run = 0; // kirjaimia sanan (tai edellisen välimerkin) alusta
      for (let i = 0; i < word.length; i++) {
        const c = word[i];
        const next = word[i + 1] ?? '';
        if (!isLetter(c)) {
          run = 0;
          seenVowel = false;
          out += c;
          continue;
        }
        if (run >= 2 && seenVowel && !isVowel(c) && isLetter(next) && isVowel(next)) out += SHY;
        out += c;
        run++;
        if (isVowel(c)) seenVowel = true;
      }
      return out;
    })
    .join('');
}
