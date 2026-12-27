import { describe, expect, it } from 'vitest';
import { buildPdf, fitPages, pageBreaks } from './pdfFile';

describe('PDF-tiedosto', () => {
  it('viittaustaulukko osoittaa jokaisen osan alkuun', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0x00, 0x80, 0xff, 0xd9]);
    const page = { jpeg, width: 10, height: 20, mmW: 210, mmH: 297 };
    const s = Array.from(buildPdf([page, page], 'Päivä'), (c) => String.fromCharCode(c)).join('');
    expect(s.startsWith('%PDF-1.4\n')).toBe(true);
    expect(s).toContain('/Count 2 /Kids [4 0 R 7 0 R]');
    expect(s).toContain('/MediaBox [0 0 595.28 841.89]');
    expect(s).toContain('<FEFF005000E40069007600E4>');
    const xref = Number(/startxref\n(\d+)/.exec(s)![1]);
    expect(s.slice(xref, xref + 4)).toBe('xref');
    const rows = [...s.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    expect(rows).toHaveLength(9);
    rows.forEach((at, i) => expect(s.slice(at).startsWith(`${i + 1} 0 obj\n`)).toBe(true));
  });

  it('sivunvaihto ei katkaise riviä eikä jätä otsikkoa sivun loppuun', () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ top: i * 30, bottom: i * 30 + 30 }));
    expect(pageBreaks(0, 300, 100, rows)).toEqual([[0, 90], [90, 180], [180, 270], [270, 300]]);
    expect(pageBreaks(0, 150, 100, [{ top: 70, bottom: 90, heading: true }, { top: 90, bottom: 120 }])).toEqual([[0, 70], [70, 150]]);
    // Sivua korkeampi osa katkeaa, eikä silmukka jää jumiin.
    expect(pageBreaks(0, 250, 100, [{ top: 0, bottom: 250 }])).toEqual([[0, 100], [100, 200], [200, 250]]);
    expect(pageBreaks(10, 60, 100, [])).toEqual([[10, 60]]);
    // Pieni ylitys mahdutetaan, iso ei.
    expect(fitPages(0, 210, 100, [])).toEqual({ zoom: 1 / 1.08, pages: [[0, 108], [108, 210]] });
    expect(fitPages(0, 250, 100, [])).toEqual({ zoom: 1, pages: [[0, 100], [100, 200], [200, 250]] });
  });
});
