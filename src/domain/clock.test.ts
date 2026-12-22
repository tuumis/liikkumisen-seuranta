import { describe, expect, it } from 'vitest';
import { departText, fromMinutes, toMinutes } from './clock';
import { csvCell } from './csv';

describe('kellonajan apufunktiot (1.1.218)', () => {
  it('minuutit ja takaisin, vuorokauden yli', () => {
    expect(toMinutes('07:45')).toBe(465);
    expect(fromMinutes(465)).toBe('07:45');
    expect(fromMinutes(1440 + 30)).toBe('00:30');
    expect(fromMinutes(-30)).toBe('23:30');
  });
  it('lähtöaika riville', () => {
    expect(departText('07:45')).toBe('lähtö 7.45');
    expect(departText(undefined)).toBeUndefined();
  });
});

describe('CSV-solu', () => {
  it('kaavalta näyttävä teksti saa heittomerkin, luvut eivät', () => {
    expect(csvCell('- hyvä peli')).toBe("'- hyvä peli");
    expect(csvCell('=1+1')).toBe("'=1+1");
    expect(csvCell('@koti')).toBe("'@koti");
    expect(csvCell('=A1;B1')).toBe('"\'=A1;B1"');
    expect(csvCell(-3)).toBe('-3');
    expect(csvCell('-3')).toBe('-3');
    expect(csvCell('+2,5')).toBe('+2,5');
    expect(csvCell('Peli - voitto')).toBe('Peli - voitto');
    expect(csvCell(undefined)).toBe('');
  });
});
