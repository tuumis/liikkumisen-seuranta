// Valmis PDF-tiedosto sivukuvista (27.12.2026): iPhonen Koti-valikon sovelluksessa window.print ei tee mitään,
// joten puhelimella tuloste tehdään itse. Puhtaat funktiot, ei kirjastoja.

export interface PdfPage {
  /** Sivun kuva JPEG-muodossa ja sen koko kuvapisteinä. */
  jpeg: Uint8Array;
  width: number;
  height: number;
  /** Paperin koko millimetreinä. */
  mmW: number;
  mmH: number;
}

const pt = (mm: number) => ((mm * 72) / 25.4).toFixed(2);
/** Teksti PDF:n tietoihin UTF-16BE-heksana, jotta ä ja ö säilyvät. */
const hexText = (t: string) => `<FEFF${[...t].flatMap((c) => c.split('')).map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('').toUpperCase()}>`;

export function buildPdf(pages: PdfPage[], title: string): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let size = 0;
  const put = (x: string | Uint8Array) => {
    const b = typeof x === 'string' ? enc.encode(x) : x;
    parts.push(b);
    size += b.length;
  };
  const obj = (n: number, body: () => void) => {
    offsets[n] = size;
    put(`${n} 0 obj\n`);
    body();
    put('\nendobj\n');
  };
  put('%PDF-1.4\n');
  put(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  // 1 luettelo, 2 sivut, 3 tiedot; sitten jokaisesta sivusta sivu, sisältö ja kuva.
  const base = (i: number) => 4 + i * 3;
  obj(1, () => put('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => put(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${base(i)} 0 R`).join(' ')}] >>`));
  obj(3, () => put(`<< /Title ${hexText(title)} >>`));
  pages.forEach((p, i) => {
    const [w, h] = [pt(p.mmW), pt(p.mmH)];
    const content = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;
    obj(base(i), () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${base(i) + 2} 0 R >> >> /Contents ${base(i) + 1} 0 R >>`));
    obj(base(i) + 1, () => put(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
    obj(base(i) + 2, () => {
      put(`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
      put(p.jpeg);
      put('\nendstream');
    });
  });
  const xref = size;
  const count = 4 + pages.length * 3;
  put(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let n = 1; n < count; n++) put(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
  put(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(size);
  let at = 0;
  for (const b of parts) {
    out.set(b, at);
    at += b.length;
  }
  return out;
}

export interface Block {
  top: number;
  bottom: number;
  /** Otsikko: ei jää sivun viimeiseksi. */
  heading?: boolean;
}

/** Sivut ja pienennys: pieni ylitys mahdutetaan edelliselle sivulle, ettei loppuun jää lähes tyhjää sivua. */
export function fitPages(top: number, bottom: number, pageH: number, blocks: Block[]): { zoom: number; pages: [number, number][] } {
  let best = { zoom: 1, pages: pageBreaks(top, bottom, pageH, blocks) };
  for (const k of [1.04, 1.08, 1.12]) {
    const pages = pageBreaks(top, bottom, pageH * k, blocks);
    if (pages.length < best.pages.length) best = { zoom: 1 / k, pages };
  }
  return best;
}

/** Sivujen rajat: yksikään jakamaton osa (rivi, kuva, taulukon rivi) ei katkea, ellei se ole sivua korkeampi. */
export function pageBreaks(top: number, bottom: number, pageH: number, blocks: Block[]): [number, number][] {
  const out: [number, number][] = [];
  const keep = blocks.filter((b) => b.bottom - b.top <= pageH);
  let y = top;
  while (y < bottom - 0.5) {
    let end = Math.min(bottom, y + pageH);
    if (end < bottom) {
      for (let moved = true; moved; ) {
        moved = false;
        for (const b of keep) {
          if (b.top > y + 1 && b.top < end - 0.5 && (b.bottom > end + 0.5 || (b.heading && b.bottom > end - 24))) {
            end = b.top;
            moved = true;
          }
        }
      }
    }
    out.push([y, end]);
    y = end;
  }
  return out;
}
