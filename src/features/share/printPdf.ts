// Tuloste valmiiksi PDF-tiedostoksi puhelimella (27.12.2026). Sama sisältö ja samat tulostussäännöt kuin selaimen
// tulostuksessa: näkymä kopioidaan paperin levyiseen kehykseen, jossa @media print -säännöt ovat voimassa, ja
// jokainen sivu piirretään kuvaksi. Ei verkkoa eikä kirjastoja.

import { buildPdf, fitPages, type Block, type PdfPage } from '../../domain/pdfFile';

const MM = 96 / 25.4;
const SCALE = 2;

/** Tulostussäännöt voimaan kehyksen tyyleissä (myös sisäkkäiset säännöt). */
function usePrintRules(rules: CSSRuleList) {
  for (const r of Array.from(rules)) {
    const media = (r as CSSMediaRule).media;
    if (media && media.mediaText === 'print') media.mediaText = 'all';
    const inner = (r as CSSGroupingRule).cssRules;
    if (inner?.length) usePrintRules(inner);
  }
}

async function copyStyles(doc: Document) {
  const jobs: Promise<void>[] = [];
  for (const node of Array.from(document.querySelectorAll<HTMLElement>('link[rel="stylesheet"], style'))) {
    if (node instanceof HTMLLinkElement) {
      const link = doc.createElement('link');
      link.rel = 'stylesheet';
      link.href = node.href;
      const sheet = node.sheet;
      jobs.push(
        new Promise<void>((res) => {
          link.onload = () => res();
          link.onerror = () => {
            // Tyylitiedosto ei latautunut kehykseen (esim. ilman verkkoa): säännöt suoraan avoimesta sovelluksesta.
            copyRules(doc, sheet);
            res();
          };
        }),
      );
      doc.head.append(link);
    } else {
      const st = doc.createElement('style');
      st.textContent = node.textContent;
      doc.head.append(st);
    }
  }
  await Promise.all(jobs);
  for (const s of [...Array.from(doc.styleSheets), ...(doc.adoptedStyleSheets ?? [])]) usePrintRules(s.cssRules);
}

function copyRules(doc: Document, from: CSSStyleSheet | null) {
  const Sheet = (doc.defaultView as (Window & { CSSStyleSheet?: typeof CSSStyleSheet }) | null)?.CSSStyleSheet;
  if (!from || !Sheet || !('adoptedStyleSheets' in doc)) return;
  const sheet = new Sheet();
  for (const r of Array.from(from.cssRules)) {
    try {
      sheet.insertRule(r.cssText, sheet.cssRules.length);
    } catch {
      // Sääntö, jota ei voi lisätä näin (esim. @import): ohitetaan.
    }
  }
  doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
}

/** Kopio näkymästä; tyylimääreet kopioidaan ominaisuuksina, koska tuotannon sisältökäytäntö estää style-tekstin. */
function copyNode(root: HTMLElement, doc: Document): HTMLElement {
  const copy = doc.importNode(root, true);
  const a = [root, ...Array.from(root.querySelectorAll<HTMLElement>('*'))];
  const b = [copy, ...Array.from(copy.querySelectorAll<HTMLElement>('*'))];
  a.forEach((el, i) => {
    const css = el.style?.cssText;
    if (css && b[i]?.style) b[i].style.cssText = css;
  });
  copy.querySelectorAll('.print-hide').forEach((el) => el.remove());
  return copy;
}

const px = (v: string) => parseFloat(v) || 0;
const clear = (c: string) => !c || c === 'transparent' || /^rgba\(.*, 0\)$/.test(c) || /\/ 0\)$/.test(c);
const fontOf = (s: CSSStyleDeclaration, size = px(s.fontSize)) => `${s.fontStyle === 'italic' ? 'italic ' : ''}${s.fontWeight} ${size}px ${s.fontFamily}`;

const SVG_PROPS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'opacity', 'stop-color', 'stop-opacity'] as const;

/** Vektorikuva kuvaksi ilman tekstejä (kuvan sisällä ei ole sovelluksen fontteja; tekstit piirretään erikseen). */
async function svgImage(svg: SVGSVGElement, view: Window): Promise<HTMLImageElement | undefined> {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const from = [svg, ...Array.from(svg.querySelectorAll<SVGElement>('*'))];
  const to = [copy, ...Array.from(copy.querySelectorAll<SVGElement>('*'))];
  from.forEach((el, i) => {
    const s = view.getComputedStyle(el);
    for (const p of SVG_PROPS) {
      const v = s.getPropertyValue(p);
      if (v) to[i].setAttribute(p, v.replace(/url\("?[^")]*#/g, 'url(#').replace(/"\)/g, ')'));
    }
    to[i].removeAttribute('style');
    to[i].removeAttribute('class');
  });
  copy.querySelectorAll('text').forEach((t) => t.remove());
  // Läpinäkyvyys piirretään kankaalla, ei kahteen kertaan.
  copy.removeAttribute('opacity');
  const r = svg.getBoundingClientRect();
  if (!r.width || !r.height) return undefined;
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copy.setAttribute('width', String(r.width * SCALE));
  copy.setAttribute('height', String(r.height * SCALE));
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await img.decode().catch(() => undefined);
  return img.naturalWidth ? img : undefined;
}

type Ctx = CanvasRenderingContext2D;

function box(ctx: Ctx, r: DOMRect, s: CSSStyleDeclaration, grow = 0) {
  const lim = Math.min(r.width, r.height) / 2;
  const rad = [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius].map((v) => {
    const n = v.includes('%') ? (px(v) / 100) * r.width : px(v);
    return n ? Math.max(0, Math.min(n, lim) + grow) : 0;
  });
  ctx.beginPath();
  ctx.roundRect(r.left - grow, r.top - grow, r.width + grow * 2, r.height + grow * 2, rad);
}

function paintBox(ctx: Ctx, el: Element, s: CSSStyleDeclaration) {
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return;
  // Pelkkä reunus varjona (ring): sumeat varjot jätetään pois paperilta.
  for (const part of s.boxShadow === 'none' ? [] : s.boxShadow.split(/,(?![^(]*\))/)) {
    const m = part.trim().match(/^(.+?\)|#\w+|\w+) (-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px (-?[\d.]+)px$/);
    if (!m || clear(m[1]) || px(m[2]) || px(m[3]) || px(m[4]) || px(m[5]) <= 0) continue;
    const w = px(m[5]);
    box(ctx, r, s, w / 2);
    ctx.strokeStyle = m[1];
    ctx.lineWidth = w;
    ctx.stroke();
  }
  if (!clear(s.backgroundColor)) {
    box(ctx, r, s);
    ctx.fillStyle = s.backgroundColor;
    ctx.fill();
  }
  const sides = (['Top', 'Right', 'Bottom', 'Left'] as const).map((k) => ({
    k,
    w: s[`border${k}Style`] === 'none' || s[`border${k}Style`] === 'hidden' ? 0 : px(s[`border${k}Width`]),
    c: s[`border${k}Color`],
  }));
  if (sides.every((x) => x.w && x.w === sides[0].w && x.c === sides[0].c)) {
    box(ctx, r, s, -sides[0].w / 2);
    ctx.strokeStyle = sides[0].c;
    ctx.lineWidth = sides[0].w;
    ctx.stroke();
    return;
  }
  for (const { k, w, c } of sides) {
    if (!w || clear(c)) continue;
    ctx.fillStyle = c;
    if (k === 'Top') ctx.fillRect(r.left, r.top, r.width, w);
    if (k === 'Bottom') ctx.fillRect(r.left, r.bottom - w, r.width, w);
    if (k === 'Left') ctx.fillRect(r.left, r.top, w, r.height);
    if (k === 'Right') ctx.fillRect(r.right - w, r.top, w, r.height);
  }
}

interface Line {
  text: string;
  rect: DOMRect;
}

/** Tekstisolmu näkyvinä riveinä paikkoineen. */
function linesOf(node: Text, range: Range): Line[] {
  const raw = node.data;
  if (!raw.trim()) return [];
  range.selectNodeContents(node);
  if (range.getClientRects().length === 1) return [{ text: raw.replace(/\s+/g, ' ').trim(), rect: trimmed(node, 0, raw.length, range) }];
  const out: { from: number; to: number; top: number }[] = [];
  const re = /\S+/g;
  for (let m = re.exec(raw); m; m = re.exec(raw)) {
    range.setStart(node, m.index);
    range.setEnd(node, m.index + m[0].length);
    const rects = range.getClientRects();
    if (!rects.length) continue;
    // Sana voi katketa riville (tavutus, pitkä sana): silloin merkki kerrallaan.
    const cuts = rects.length === 1 ? [[m.index, m.index + m[0].length]] : Array.from(m[0], (_, i) => [m!.index + i, m!.index + i + 1]);
    for (const [from, to] of cuts) {
      range.setStart(node, from);
      range.setEnd(node, to);
      const r = range.getBoundingClientRect();
      const last = out[out.length - 1];
      if (last && Math.abs(last.top - r.top) < r.height / 2) last.to = to;
      else out.push({ from, to, top: r.top });
    }
  }
  return out.map((l) => ({ text: raw.slice(l.from, l.to).replace(/\s+/g, ' '), rect: trimmed(node, l.from, l.to, range) }));
}

function trimmed(node: Text, from: number, to: number, range: Range): DOMRect {
  const t = node.data.slice(from, to);
  range.setStart(node, from + (t.length - t.trimStart().length));
  range.setEnd(node, to - (t.length - t.trimEnd().length));
  return range.getBoundingClientRect();
}

function paintText(ctx: Ctx, node: Text, s: CSSStyleDeclaration, range: Range, clip?: DOMRect) {
  const spacing = s.letterSpacing === 'normal' ? 0 : px(s.letterSpacing);
  ctx.font = fontOf(s);
  ctx.fillStyle = s.color;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  for (const { text, rect } of linesOf(node, range)) {
    if (!rect.width) continue;
    let t = s.textTransform === 'uppercase' ? text.toUpperCase() : s.textTransform === 'lowercase' ? text.toLowerCase() : text;
    const m = ctx.measureText(t);
    const asc = m.fontBoundingBoxAscent;
    const y = rect.top + (rect.height * asc) / (asc + m.fontBoundingBoxDescent);
    if (clip && rect.right > clip.right + 0.5) {
      const room = clip.right - rect.left;
      while (t.length > 1 && ctx.measureText(`${t}…`).width + spacing * t.length > room) t = t.slice(0, -1);
      t = `${t.trimEnd()}…`;
      ctx.fillText(t, rect.left, y);
      continue;
    }
    if (spacing) {
      let x = rect.left;
      for (const c of t) {
        ctx.fillText(c, x, y);
        x += ctx.measureText(c).width + spacing;
      }
    } else {
      // Leveys täsmälleen kuten asettelussa (tasalevyiset numerot, välistys).
      ctx.save();
      ctx.translate(rect.left, y);
      const k = rect.width / m.width;
      if (k > 0.8 && k < 1.25) ctx.scale(k, 1);
      ctx.fillText(t, 0, 0);
      ctx.restore();
    }
    const line = s.textDecorationLine;
    if (line.includes('line-through')) ctx.fillRect(rect.left, y - asc * 0.28, rect.width, Math.max(0.75, px(s.fontSize) / 16));
    if (line.includes('underline')) ctx.fillRect(rect.left, y + 1.5, rect.width, Math.max(0.75, px(s.fontSize) / 16));
  }
}

function paintSvgText(ctx: Ctx, svg: SVGSVGElement, view: Window) {
  const at = svg.getBoundingClientRect();
  const root = svg.getScreenCTM();
  if (!root) return;
  for (const t of Array.from(svg.querySelectorAll('text'))) {
    const text = t.textContent?.trim();
    const m = t.getScreenCTM();
    if (!text || !m || !t.getNumberOfChars()) continue;
    const s = view.getComputedStyle(t);
    const p = t.getStartPositionOfChar(0);
    ctx.save();
    // Sijainti suhteessa kuvaan: selaimet laskevat kehyksen paikan eri tavoin mukaan.
    const box0 = svg.viewBox.baseVal;
    const dx = at.left - (root.a * (box0?.x ?? 0) + root.e);
    const dy = at.top - (root.d * (box0?.y ?? 0) + root.f);
    ctx.translate(dx, dy);
    ctx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    ctx.font = fontOf(s);
    ctx.fillStyle = s.fill;
    ctx.globalAlpha *= Number(s.opacity) * Number(s.fillOpacity || 1);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillText(text, p.x, p.y);
    ctx.restore();
  }
}

function paint(ctx: Ctx, el: Element, view: Window, pics: Map<Element, HTMLImageElement>, range: Range, y0: number, y1: number, clip?: DOMRect) {
  const s = view.getComputedStyle(el);
  if (s.display === 'none') return;
  const r = el.getBoundingClientRect();
  const hides = s.overflowX !== 'visible' && s.display !== 'inline';
  if (hides && (r.bottom < y0 || r.top > y1)) return;
  ctx.save();
  ctx.globalAlpha *= Number(s.opacity);
  const shown = s.visibility !== 'hidden';
  if (el.tagName.toLowerCase() === 'svg') {
    const img = pics.get(el);
    if (shown && img && r.bottom >= y0 && r.top <= y1) {
      ctx.drawImage(img, r.left, r.top, r.width, r.height);
      paintSvgText(ctx, el as SVGSVGElement, view);
    }
    ctx.restore();
    return;
  }
  if (shown && r.bottom >= y0 && r.top <= y1) paintBox(ctx, el, s);
  if (el.tagName === 'IMG') {
    const img = pics.get(el);
    if (shown && img && r.width) {
      const fit = s.objectFit;
      const k = fit === 'contain' ? Math.min(r.width / img.naturalWidth, r.height / img.naturalHeight) : fit === 'cover' ? Math.max(r.width / img.naturalWidth, r.height / img.naturalHeight) : 0;
      const w = k ? img.naturalWidth * k : r.width;
      const h = k ? img.naturalHeight * k : r.height;
      box(ctx, r, s);
      ctx.clip();
      ctx.drawImage(img, r.left + (r.width - w) / 2, r.top + (r.height - h) / 2, w, h);
    }
    ctx.restore();
    return;
  }
  if (hides) {
    box(ctx, r, s);
    ctx.clip();
  }
  const inner = hides && s.textOverflow === 'ellipsis' ? new DOMRect(r.left + px(s.paddingLeft), r.top, r.width - px(s.paddingLeft) - px(s.paddingRight), r.height) : hides ? undefined : clip;
  for (const c of Array.from(el.childNodes)) {
    if (c.nodeType === 3) {
      if (shown && r.bottom >= y0 - 2 && r.top <= y1 + 2) paintText(ctx, c as Text, s, range, inner);
    } else if (c.nodeType === 1) paint(ctx, c as Element, view, pics, range, y0, y1, inner);
  }
  ctx.restore();
}

/** Osat, joita sivunvaihto ei saa katkaista. */
function blocksOf(root: Element, view: Window, range: Range): Block[] {
  const out: Block[] = [];
  for (const el of Array.from(root.querySelectorAll('*'))) {
    const tag = el.tagName.toLowerCase();
    const r = el.getBoundingClientRect();
    if (!r.height) continue;
    if (/^h[1-6]$/.test(tag)) out.push({ top: r.top, bottom: r.bottom, heading: true });
    else if (tag === 'tr' || tag === 'svg' || tag === 'img' || tag === 'header' || tag === 'footer' || view.getComputedStyle(el).breakInside.startsWith('avoid')) out.push({ top: r.top, bottom: r.bottom });
    for (const c of Array.from(el.childNodes)) if (c.nodeType === 3) for (const l of linesOf(c as Text, range)) out.push({ top: l.rect.top, bottom: l.rect.bottom });
  }
  return out;
}

const nextTask = () => new Promise<void>((r) => window.setTimeout(r, 0));

export interface PrintFile {
  file: File;
  pages: number;
  /** Ensimmäinen sivu esikatseluun. */
  preview: string;
}

/** Avoimen tulostettavan näkymän (`.print-report`) PDF-tiedosto. */
export async function printPdf(title: string, root = Array.from(document.querySelectorAll<HTMLElement>('body > .print-report')).pop()): Promise<PrintFile> {
  if (!root) throw new Error('Tulostettavaa näkymää ei ole auki.');
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  Object.assign(frame.style, { position: 'fixed', left: '0', top: '0', width: `${186 * MM}px`, height: `${273 * MM}px`, border: '0', opacity: '0', pointerEvents: 'none', zIndex: '-1' });
  document.body.append(frame);
  try {
    const view = frame.contentWindow;
    // Ilman dokumenttityyppiä kehys toimisi vanhassa yhteensopivuustilassa, jossa taulukot eivät peri tekstikokoa.
    frame.contentDocument?.open();
    frame.contentDocument?.write('<!doctype html><html><head></head><body></body></html>');
    frame.contentDocument?.close();
    const doc = frame.contentDocument;
    if (!view || !doc) throw new Error('Sivua ei voitu valmistella.');
    doc.documentElement.lang = 'fi';
    for (const a of Array.from(document.documentElement.attributes)) if (a.name.startsWith('data-')) doc.documentElement.setAttribute(a.name, a.value);
    doc.documentElement.className = Array.from(document.documentElement.classList).filter((c) => c !== 'dark').join(' ');
    await copyStyles(doc);
    doc.body.className = 'print-report-open';
    doc.body.style.margin = '0';
    const copy = copyNode(root, doc);
    doc.body.append(copy);
    // Vaakasivut: pelikalenterin kuukaudet ja peluutussuunnitelma; muut pystysivuna.
    const visible = (el: Element) => el.getBoundingClientRect().height > 0;
    const wide = Array.from(copy.querySelectorAll('.cal-landscape, .lineup-sheet')).filter(visible);
    const [mmW, mmH, margin] = wide.length ? [297, 210, 10] : [210, 297, 12];
    const pageW = (mmW - 2 * margin) * MM;
    const pageH = (mmH - 2 * margin) * MM;
    frame.style.width = `${pageW}px`;
    frame.style.height = `${pageH}px`;
    await doc.fonts?.ready;

    // Fontit ja kuvat valmiiksi ennen piirtoa.
    const all = [copy, ...Array.from(copy.querySelectorAll('*'))].filter(visible);
    const fonts = new Set(all.map((el) => fontOf(view.getComputedStyle(el), 16)));
    await Promise.all([...fonts].map((f) => document.fonts?.load(f, 'Aä1').catch(() => [])));
    const pics = new Map<Element, HTMLImageElement>();
    await Promise.all(
      all.map(async (el) => {
        const tag = el.tagName.toLowerCase();
        if (tag === 'svg') {
          const img = await svgImage(el as SVGSVGElement, view);
          if (img) pics.set(el, img);
        } else if (tag === 'img') {
          const img = new Image();
          img.src = (el as HTMLImageElement).src;
          await img.decode().catch(() => undefined);
          if (img.naturalWidth) pics.set(el, img);
        }
      }),
    );

    const range = doc.createRange();
    const parts = wide.length ? wide : Array.from(copy.querySelectorAll('.report-paper')).filter(visible);
    const pages: PdfPage[] = [];
    let preview = '';
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(mmW * MM * SCALE);
    canvas.height = Math.round(mmH * MM * SCALE);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Sivua ei voitu piirtää.');
    for (const part of parts) {
      const r = part.getBoundingClientRect();
      const { zoom, pages: ranges } = fitPages(r.top, r.bottom, pageH, blocksOf(part, view, range));
      const k = SCALE * zoom;
      for (const [y0, y1] of ranges) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.save();
        ctx.setTransform(k, 0, 0, k, (mmW * MM * SCALE) / 2 - (r.left + pageW / 2) * k, margin * MM * SCALE - y0 * k);
        ctx.beginPath();
        ctx.rect(r.left - margin * MM, y0 - 1, mmW * MM * 1.2, y1 - y0 + 2);
        ctx.clip();
        paint(ctx, part, view, pics, range, y0, y1);
        ctx.restore();
        const url = canvas.toDataURL('image/jpeg', 0.92);
        preview ||= url;
        const bin = atob(url.slice(url.indexOf(',') + 1));
        pages.push({ jpeg: Uint8Array.from(bin, (c) => c.charCodeAt(0)), width: canvas.width, height: canvas.height, mmW, mmH });
        await nextTask();
      }
    }
    if (!pages.length) throw new Error('Tulosteessa ei ole sisältöä.');
    canvas.width = 0;
    return { file: new File([buildPdf(pages, title)], `${title.replace(/[\\/:*?"<>|]/g, '-').trim()}.pdf`, { type: 'application/pdf' }), pages: pages.length, preview };
  } finally {
    frame.remove();
  }
}
