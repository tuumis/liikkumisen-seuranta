// Peluutuksen jakokuva (1.1.153, jatkosuunnitelman vaihe 3): pystykuva yhdestä pelistä joukkueen viestiryhmään.
// Aloituskokoonpano kentällä numeroin (nimet valittaessa) ja vaihdot minuutteineen. Ei taitotietoja.

import type { FieldPosition } from '../../domain/types';
import { fit, heavyOf, PAD, rr, setup, spaced, W, wrap, type DrawOptions } from './drawResult';

export interface LineupImageToken {
  label: string;
  /** Nimi pillerissä; undefined, kun nimet on piilotettu. */
  name?: string;
  role?: FieldPosition;
  /** Sijainti prosentteina kentästä (0–100, sama kuin näkymässä). */
  x: number;
  y: number;
}

export interface LineupImage {
  kicker: string;
  title: string;
  sub?: string;
  formation: string;
  tokens: LineupImageToken[];
  /** Vaihdot: minuutti ja teksti. */
  changes: { minute: number; text: string }[];
  /** Suunnitelman muutosaika ("Päivitetty …") kuvan alareunaan (auditoinnin L9). */
  stamp?: string;
}

const TOKEN: Record<FieldPosition | 'bench', [string, string]> = {
  gk: ['#fbbf24', '#1c1917'],
  def: ['#2563eb', '#ffffff'],
  mid: ['#a3e635', '#14250a'],
  fwd: ['#e11d48', '#ffffff'],
  bench: ['#e2e8f0', '#1e293b'],
};

export function drawLineupImage(img: LineupImage, opts: Pick<DrawOptions, 'size' | 'style' | 'color'>): HTMLCanvasElement {
  const { canvas, ctx, p, H, story } = setup(opts);
  const heavy = heavyOf(opts.style);
  const maxW = W - PAD * 2;
  // Korkeusarvio, jotta sisältö keskitetään pystysuunnassa (lyhyt vaihtolista ei jätä tyhjää alaosaa).
  const titlePx0 = story ? 92 : 74;
  ctx.font = `${heavy} ${titlePx0}px ${p.display}`;
  const titleN = wrap(ctx, img.title, maxW, 2).length;
  const linePx0 = story ? 34 : 29;
  ctx.font = `500 ${linePx0}px ${p.sans}`;
  const changeLines = img.changes.reduce((a, c) => a + wrap(ctx, c.text, maxW - (story ? 96 : 84), 3).length, 0);
  const est =
    (story ? 26 : 20) + titleN * titlePx0 * 1.02 + (img.sub ? (story ? 58 : 46) : 0) + (story ? 76 : 54) + (maxW * 2) / 3 +
    (img.changes.length ? (story ? 92 : 68) + changeLines * linePx0 * 1.32 + img.changes.length * (story ? 16 : 10) : 0);
  let y = Math.max(story ? 150 : 92, (H - est) / 2);

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = `700 ${story ? 32 : 27}px ${p.sans}`;
  ctx.fillStyle = p.accent;
  ctx.fillText(fit(ctx, spaced(img.kicker), maxW, (s) => `700 ${s}px ${p.sans}`, story ? 32 : 27, 18), PAD, y);
  y += story ? 26 : 20;

  const titlePx = story ? 92 : 74;
  ctx.font = `${heavy} ${titlePx}px ${p.display}`;
  ctx.fillStyle = p.ink;
  for (const l of wrap(ctx, img.title, maxW, 2)) {
    y += titlePx * 1.02;
    ctx.fillText(fit(ctx, l, maxW, (s) => `${heavy} ${s}px ${p.display}`, titlePx, 44), PAD, y);
  }
  if (img.sub) {
    y += story ? 58 : 46;
    ctx.font = `500 ${story ? 38 : 32}px ${p.sans}`;
    ctx.fillStyle = p.soft;
    ctx.fillText(fit(ctx, img.sub, maxW, (s) => `500 ${s}px ${p.sans}`, story ? 38 : 32, 20), PAD, y);
  }

  // Kenttä (3:2) penkkikaistoineen.
  y += story ? 56 : 38;
  ctx.font = `700 ${story ? 26 : 22}px ${p.sans}`;
  ctx.fillStyle = p.soft;
  ctx.fillText(spaced(`Aloituskokoonpano · ${img.formation}`), PAD, y);
  ctx.textAlign = 'right';
  ctx.fillText(spaced('Hyökkäys →'), W - PAD, y);
  ctx.textAlign = 'left';
  y += story ? 20 : 16;
  const pw = maxW;
  const ph = (pw * 2) / 3;
  drawPitch(ctx, PAD, y, pw, ph);
  const sx = pw / 150;
  const r = pw * 0.042;
  ctx.font = `700 ${Math.round(pw * 0.016)}px ${p.sans}`;
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText(spaced('Vaihdossa'), PAD + 3 * sx, y + ph * 0.885 + pw * 0.006);
  for (const t of img.tokens) {
    const cx = PAD + (t.x / 100) * pw;
    const cy = y + (t.y / 100) * ph - (t.name ? r * 0.35 : 0);
    const [bg, ink] = TOKEN[t.role ?? 'bench'];
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = r * 0.4;
    ctx.shadowOffsetY = r * 0.12;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = r * 0.12;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(r * 1.05)}px ${p.sans}`;
    ctx.fillText(fit(ctx, t.label, r * 1.6, (s) => `700 ${s}px ${p.sans}`, Math.round(r * 1.05), 12), cx, cy + r * 0.05);
    if (t.name) {
      const px = Math.round(r * 0.6);
      ctx.font = `600 ${px}px ${p.sans}`;
      const name = fit(ctx, t.name, r * 3.6, (s) => `600 ${s}px ${p.sans}`, px, 12);
      const nw = ctx.measureText(name).width + px * 0.9;
      rr(ctx, cx - nw / 2, cy + r * 1.12, nw, px * 1.45, px * 0.72);
      ctx.fillStyle = 'rgba(6,20,13,0.78)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(name, cx, cy + r * 1.12 + px * 0.75);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
  y += ph;

  // Vaihdot: niin monta kuin mahtuu, loput "+ n vaihtoa".
  if (img.changes.length) {
    y += story ? 70 : 52;
    ctx.font = `${heavy} ${story ? 50 : 42}px ${p.display}`;
    ctx.fillStyle = p.ink;
    ctx.fillText('Vaihdot', PAD, y);
    const linePx = story ? 34 : 29;
    const lh = linePx * 1.32;
    const minW = story ? 96 : 84;
    const bottom = H - (story ? 120 : 70);
    y += story ? 22 : 16;
    let shown = 0;
    for (const c of img.changes) {
      ctx.font = `500 ${linePx}px ${p.sans}`;
      const lines = wrap(ctx, c.text, maxW - minW, 3);
      const need = lines.length * lh + (story ? 16 : 10);
      const remaining = img.changes.length - shown - 1;
      if (y + need > bottom - (remaining > 0 ? lh : 0)) break;
      y += lh;
      ctx.font = `${heavy} ${Math.round(linePx * 1.25)}px ${p.display}`;
      ctx.fillStyle = p.accent;
      ctx.fillText(`${c.minute}′`, PAD, y);
      ctx.font = `500 ${linePx}px ${p.sans}`;
      ctx.fillStyle = p.ink;
      lines.forEach((l, i) => ctx.fillText(l, PAD + minW, y + i * lh));
      y += (lines.length - 1) * lh + (story ? 16 : 10);
      shown++;
    }
    if (shown < img.changes.length) {
      y += lh;
      ctx.font = `600 ${linePx}px ${p.sans}`;
      ctx.fillStyle = p.soft;
      ctx.fillText(`+ ${img.changes.length - shown} vaihtoa lisää`, PAD + minW, y);
    }
  }
  if (img.stamp) {
    ctx.font = `500 ${story ? 26 : 22}px ${p.sans}`;
    ctx.fillStyle = p.soft;
    ctx.textAlign = 'left';
    ctx.fillText(img.stamp, PAD, H - (story ? 72 : 36));
  }
  return canvas;
}

function drawPitch(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const s = w / 150; // näkymän viewBox 150 × 100
  ctx.save();
  rr(ctx, x, y, w, h, w * 0.03);
  ctx.clip();
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#2a7146' : '#2e7a4d';
    ctx.fillRect(x + i * 15 * s, y, 15 * s + 1, 78 * s * (h / w) * 1.5);
  }
  ctx.fillStyle = '#0d2618';
  ctx.fillRect(x, y + 78 * (h / 100), w, 22 * (h / 100));
  const X = (v: number) => x + v * s;
  const Y = (v: number) => y + v * (h / 100);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = Math.max(2, 0.45 * s);
  ctx.strokeRect(X(3), Y(3), 144 * s, Y(75) - Y(3));
  ctx.beginPath();
  ctx.moveTo(X(75), Y(3));
  ctx.lineTo(X(75), Y(75));
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(X(75), Y(39), 9 * s, 9 * (h / 100), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeRect(X(3), Y(22), 16 * s, Y(56) - Y(22));
  ctx.strokeRect(X(131), Y(22), 16 * s, Y(56) - Y(22));
  ctx.strokeRect(X(3), Y(31), 6 * s, Y(47) - Y(31));
  ctx.strokeRect(X(141), Y(31), 6 * s, Y(47) - Y(31));
  ctx.restore();
}
