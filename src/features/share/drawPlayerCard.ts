// Pelaajakortin jakokuva (1.12.2026): samat muodot ja tyylit kuin tuloskuvassa. Lapsen kuva ja nimi
// piirretään vain, kun ne on valittu (oletuksena pois); muuten kuvassa on seuran logo ja joukkue.

import { drawLogo, fit, heavyOf, infoBoxes, PAD, rr, setup, spaced, W, wrap, wrapName, type DrawOptions } from './drawResult';

export interface PlayerCardImage {
  season: string;
  /** Lapsen nimi vain, kun se on valittu kuvaan. */
  name?: string;
  number?: number;
  team?: string;
  positions: [string, string][];
  tiles: [string, string][];
  career?: string;
}

export interface PlayerCardDrawOptions extends Pick<DrawOptions, 'size' | 'style' | 'color'> {
  logo?: HTMLImageElement;
  /** Lapsen kuva vain, kun se on valittu kuvaan. */
  photo?: HTMLImageElement;
}

export function drawPlayerCardImage(card: PlayerCardImage, opts: PlayerCardDrawOptions): HTMLCanvasElement {
  const { canvas, ctx, p, H, story } = setup(opts);
  const heavy = heavyOf(opts.style);
  const scale = p.displayScale ?? 1;
  const display = (px: number) => `${heavy} ${Math.round(px * scale)}px ${p.display}`;
  const maxW = W - PAD * 2;

  // Mitat ensin, jotta sisältö voidaan keskittää pystysuunnassa.
  const kickerPx = story ? 32 : 27;
  const visual = story ? 360 : 236;
  const subPx = story ? 42 : 35;
  const chipH = story ? 66 : 56;
  const boxH = story ? 224 : 152;
  const footPx = story ? 30 : 25;
  const gap = story ? 72 : 40;

  // Otsikko: nimi (valittuna) isolla, muuten joukkue hieman pienempänä osien kohdalta riveiksi.
  const title = card.name ?? card.team ?? 'Pelaajakortti';
  const isTeam = !card.name && !!card.team;
  const titlePx = isTeam ? (story ? 84 : 68) : story ? 108 : 86;
  ctx.font = display(titlePx);
  const titleFont = (px: number) => display(px);
  const titleLines = (isTeam ? wrapName(ctx, title, maxW, 3) : wrap(ctx, title, maxW, 2)).map((l) => fit(ctx, l, maxW, titleFont, titlePx, Math.round(titlePx * 0.6)));
  const sub = card.name && card.team ? card.team : undefined;
  ctx.font = `600 ${subPx}px ${p.sans}`;
  const subLogo = sub && opts.photo ? Math.round(subPx * 1.5) : 0;
  const subLines = sub ? wrapName(ctx, sub, maxW - (subLogo ? subLogo + 18 : 0), 2) : [];
  const hasChips = card.positions.length > 0;
  const footer = card.career ?? '';

  const total =
    kickerPx + gap * 0.8 + visual + gap + titleLines.length * titlePx * 1.04 + (subLines.length ? 14 + subLines.length * subPx * 1.3 : 0) + (hasChips ? gap * 0.7 + chipH : 0) + gap + boxH * 2 + 20 + (footer ? gap * 0.8 + footPx : 0);
  let y = Math.max(story ? 130 : 84, (H - total) / 2);

  // Yläotsikko: PELAAJAKORTTI · KAUSI
  ctx.font = `700 ${kickerPx}px ${p.sans}`;
  ctx.fillStyle = p.accent;
  ctx.textAlign = 'left';
  ctx.fillText(fit(ctx, spaced(`Pelaajakortti · ${card.season}`), maxW, (s) => `700 ${s}px ${p.sans}`, kickerPx, 20), PAD, y + kickerPx * 0.8);
  y += kickerPx + gap * 0.8;

  // Kuva tai seuran logo; pelinumero oikealla (ilman numeroa kuva keskelle).
  const hasNumber = card.number !== undefined;
  const vx = hasNumber ? PAD : (W - visual) / 2;
  if (opts.photo) drawPhoto(ctx, opts.photo, vx, y, visual, p.light ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.35)');
  else drawLogo(ctx, opts.logo, card.team, vx, y, visual, p.sans);
  if (hasNumber) {
    const n = String(card.number);
    const room = maxW - visual - 40;
    const numFont = (px: number) => display(px);
    const px = Math.round(visual * 0.95);
    ctx.font = numFont(px);
    fit(ctx, n, room, numFont, px, 80); // asettaa fontin mahtuvaksi
    ctx.fillStyle = p.accent;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    const m = ctx.measureText(n);
    const asc = m.actualBoundingBoxAscent || px * 0.72;
    ctx.fillText(n, W - PAD, y + visual / 2 + asc / 2);
    ctx.font = `700 ${Math.round(kickerPx * 0.9)}px ${p.sans}`;
    ctx.fillStyle = p.soft;
    ctx.fillText(spaced('Numero'), W - PAD, y + visual / 2 - asc / 2 - kickerPx * 0.7);
    ctx.textAlign = 'left';
  }
  y += visual + gap;

  // Nimi (valittuna) tai joukkue.
  ctx.fillStyle = p.ink;
  titleLines.forEach((l) => {
    ctx.font = display(titlePx);
    const t = fit(ctx, l, maxW, titleFont, titlePx, Math.round(titlePx * 0.6));
    ctx.fillText(t, PAD, y + titlePx * 0.86);
    y += titlePx * 1.04;
  });
  if (subLines.length) {
    y += 14;
    if (subLogo) drawLogo(ctx, opts.logo, card.team, PAD, y + (subLines.length * subPx * 1.3 - subLogo) / 2, subLogo, p.sans);
    ctx.font = `600 ${subPx}px ${p.sans}`;
    ctx.fillStyle = p.soft;
    subLines.forEach((l, i) => ctx.fillText(l, PAD + (subLogo ? subLogo + 18 : 0), y + subPx * 0.98 + i * subPx * 1.3));
    y += subLines.length * subPx * 1.3;
  }

  // Pelipaikat: suurin täytettynä, muut ääriviivoin; mahtuvat yhdelle riville.
  if (hasChips) {
    y += gap * 0.7;
    const px = Math.round(chipH * 0.44);
    let cx = PAD;
    card.positions.forEach(([label, share], i) => {
      const text = `${label} ${share}`;
      ctx.font = `800 ${px}px ${p.sans}`;
      const w = ctx.measureText(text).width + chipH * 0.9;
      if (cx + w > W - PAD) return;
      const fill = i === 0;
      rr(ctx, cx + (fill ? 0 : 1.5), y + (fill ? 0 : 1.5), w - (fill ? 0 : 3), chipH - (fill ? 0 : 3), chipH / 2);
      if (fill) {
        ctx.fillStyle = p.accent;
        ctx.fill();
      } else {
        ctx.lineWidth = 3;
        ctx.strokeStyle = p.ink;
        ctx.stroke();
      }
      ctx.fillStyle = fill ? (p.light ? '#ffffff' : '#0f172a') : p.ink;
      ctx.textBaseline = 'middle';
      ctx.fillText(text, cx + chipH * 0.45, y + chipH / 2 + 1);
      ctx.textBaseline = 'alphabetic';
      cx += w + (story ? 16 : 12);
    });
    y += chipH;
  }

  // Kuusi lukua kahdessa rivissä.
  y += gap;
  infoBoxes(ctx, card.tiles.slice(0, 3), y, boxH, story, p, display);
  y += boxH + 20;
  infoBoxes(ctx, card.tiles.slice(3, 6), y, boxH, story, p, display);
  y += boxH;

  if (footer) {
    y += gap * 0.8;
    ctx.font = `600 ${footPx}px ${p.sans}`;
    ctx.fillStyle = p.soft;
    ctx.fillText(fit(ctx, footer, maxW, (s) => `600 ${s}px ${p.sans}`, footPx, 18), PAD, y + footPx * 0.8);
  }
  return canvas;
}

/** Profiilikuva pyöristettyyn neliöön rajattuna (täyttää neliön). */
function drawPhoto(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, size: number, ring: string) {
  const s = Math.max(size / img.width, size / img.height);
  const w = img.width * s;
  const h = img.height * s;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.25)';
  ctx.shadowBlur = size * 0.12;
  ctx.shadowOffsetY = size * 0.04;
  ctx.fillStyle = '#ffffff';
  rr(ctx, x, y, size, size, size * 0.24);
  ctx.fill();
  ctx.restore();
  ctx.save();
  rr(ctx, x, y, size, size, size * 0.24);
  ctx.clip();
  ctx.drawImage(img, x + (size - w) / 2, y + (size - h) / 2, w, h);
  ctx.restore();
  ctx.lineWidth = 6;
  ctx.strokeStyle = ring;
  rr(ctx, x, y, size, size, size * 0.24);
  ctx.stroke();
}
