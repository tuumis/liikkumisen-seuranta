// Taktiikkataulun jakokuva (2.12.2026, vaihe 2): taulun näkymä (koko kenttä tai puolikas) merkkeineen ja
// piirroksineen joukkueen viestiryhmään. Pystykuvassa kenttä käännetään pystyyn (hyökkäys ylös), kun se on isompi.
// Nimet vain valittaessa (oletus numerot). Ei taitotietoja.

import { arrowHead, STROKE_COLOR, VIEW_BOX, type BoardStroke, type BoardView } from '../../domain/tacticsBoard';
import type { FieldPosition } from '../../domain/types';
import { fit, heavyOf, PAD, rr, setup, spaced, W, wrap, type DrawOptions, type Palette } from './drawResult';

export interface BoardImageToken {
  kind: 'own' | 'opp' | 'ball';
  x: number;
  y: number;
  /** Oma pelaaja: numero tai alkukirjain. */
  label?: string;
  /** Nimi merkin alle; undefined, kun nimet on piilotettu. */
  name?: string;
  role?: FieldPosition;
}

export interface BoardImage {
  kicker: string;
  title: string;
  sub?: string;
  view: BoardView;
  tokens: BoardImageToken[];
  strokes: BoardStroke[];
}

const TOKEN: Record<FieldPosition | 'bench', [string, string]> = {
  gk: ['#fbbf24', '#1c1917'],
  def: ['#2563eb', '#ffffff'],
  mid: ['#a3e635', '#14250a'],
  fwd: ['#e11d48', '#ffffff'],
  bench: ['#e2e8f0', '#1e293b'],
};

// Kenttäviivat samoina kuin taulussa (LineupSimulation: PitchMarkings), kentän yksiköissä.
const LINES = [
  'M3.6 3 H146.4 A0.6 0.6 0 0 1 147 3.6 V74.4 A0.6 0.6 0 0 1 146.4 75 H3.6 A0.6 0.6 0 0 1 3 74.4 V3.6 A0.6 0.6 0 0 1 3.6 3 Z',
  'M75 3 V75',
  'M84 39 A9 9 0 1 1 66 39 A9 9 0 1 1 84 39 Z',
  'M3 22 H19 V56 H3',
  'M147 22 H131 V56 H147',
  'M3 31 H9 V47 H3',
  'M147 31 H141 V47 H147',
  'M19 31.52 A9 9 0 0 1 19 46.48',
  'M131 31.52 A9 9 0 0 0 131 46.48',
  'M3 4.6 A1.6 1.6 0 0 0 4.6 3 M145.4 3 A1.6 1.6 0 0 0 147 4.6 M3 73.4 A1.6 1.6 0 0 1 4.6 75 M145.4 75 A1.6 1.6 0 0 1 147 73.4',
];

type Head = Pick<BoardImage, 'kicker' | 'title' | 'sub'>;

/** Tausta, otsikko ja kenttä valmiina kankaalla sekä kentän koordinaatit (taulukuva ja kuviovideo, 1.1.272). */
export interface BoardStage {
  canvas: HTMLCanvasElement;
  p: Palette;
  story: boolean;
  /** Kentän yksikkö kuvapisteinä. */
  s: number;
  oy: number;
  ph: number;
  at: (x: number, y: number) => [number, number];
  /** Piirto rajataan kenttään. */
  clip: (ctx: CanvasRenderingContext2D) => void;
  /** Piirto samoilla koordinaateilla kuin taulussa. */
  units: (ctx: CanvasRenderingContext2D) => void;
}

/** `below` = tila kentän alla (kuvion teksti). */
export function boardStage(img: Head, view: BoardView, opts: Pick<DrawOptions, 'size' | 'style' | 'color'>, below = 0): BoardStage {
  const { canvas, ctx, p, H, story } = setup(opts);
  const heavy = heavyOf(opts.style);
  const maxW = W - PAD * 2;
  let y = story ? 150 : 92;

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

  // Kenttä: vaaka tai pysty sen mukaan, kumpi on isompi; keskitetään jäljelle jäävään tilaan.
  y += story ? 64 : 44;
  const labelH = story ? 44 : 36;
  const bottom = H - (story ? 140 : 64);
  const availH = bottom - y - labelH - below;
  const [vx, vy, vw, vh] = VIEW_BOX[view];
  const sLand = Math.min(maxW / vw, availH / vh);
  const sPort = Math.min(maxW / vh, availH / vw);
  const rot = sPort > sLand * 1.05;
  const s = rot ? sPort : sLand;
  const pw = (rot ? vh : vw) * s;
  const ph = (rot ? vw : vh) * s;
  const ox = PAD + (maxW - pw) / 2;
  const oy = y + labelH + Math.max(0, (availH - ph) / 2);
  const at = (x: number, yy: number): [number, number] => (rot ? [ox + (yy - vy) * s, oy + (vx + vw - x) * s] : [ox + (x - vx) * s, oy + (yy - vy) * s]);

  ctx.font = `700 ${story ? 26 : 22}px ${p.sans}`;
  ctx.fillStyle = p.soft;
  ctx.textAlign = 'right';
  ctx.fillText(spaced(rot ? 'Hyökkäys ↑' : 'Hyökkäys →'), ox + pw, oy - (story ? 18 : 14));
  ctx.textAlign = 'left';

  const clip = (c: CanvasRenderingContext2D) => {
    rr(c, ox, oy, pw, ph, s * 1.8);
    c.clip();
  };
  const units = (c: CanvasRenderingContext2D) => {
    if (rot) c.setTransform(0, -s, s, 0, ox - vy * s, oy + (vx + vw) * s);
    else c.setTransform(s, 0, 0, s, ox - vx * s, oy - vy * s);
    c.lineCap = 'round';
    c.lineJoin = 'round';
  };
  ctx.save();
  clip(ctx);
  units(ctx);
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#2a7146' : '#2e7a4d';
    ctx.fillRect(i * 15, 0, 15.05, 78);
  }
  const vg = ctx.createRadialGradient(75, 31, 0, 75, 31, 95);
  vg.addColorStop(0.55, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, 150, 78);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 0.45;
  for (const d of LINES) ctx.stroke(new Path2D(d));
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (const gx of [0.6, 147]) {
    ctx.fillRect(gx, 34, 2.4, 10);
    ctx.strokeRect(gx, 34, 2.4, 10);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (const [cx, cy, r] of [[75, 39, 0.7], [14, 39, 0.55], [136, 39, 0.55]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  return { canvas, p, story, s, oy, ph, at, clip, units };
}

/** Viiva tai nuoli kentän yksiköissä (`units`). */
export function drawStroke(ctx: CanvasRenderingContext2D, st: BoardStroke) {
  const c = STROKE_COLOR[st.color];
  ctx.strokeStyle = c;
  ctx.lineWidth = 0.85;
  ctx.setLineDash(st.kind === 'run' ? [2.2, 1.7] : []);
  ctx.beginPath();
  for (let i = 0; i < st.pts.length; i += 2) (i ? ctx.lineTo : ctx.moveTo).call(ctx, st.pts[i], st.pts[i + 1]);
  ctx.stroke();
  ctx.setLineDash([]);
  const head = st.kind === 'pen' ? undefined : arrowHead(st.pts);
  if (!head) return;
  ctx.fillStyle = c;
  ctx.beginPath();
  head.split(' ').forEach((pt, i) => {
    const [hx, hy] = pt.split(',').map(Number);
    if (i) ctx.lineTo(hx, hy);
    else ctx.moveTo(hx, hy);
  });
  ctx.closePath();
  ctx.fill();
}

export function drawBoardImage(img: BoardImage, opts: Pick<DrawOptions, 'size' | 'style' | 'color'>): HTMLCanvasElement {
  const g = boardStage(img, img.view, opts);
  const ctx = g.canvas.getContext('2d')!;
  ctx.save();
  g.clip(ctx);
  ctx.save();
  g.units(ctx);
  for (const st of img.strokes) drawStroke(ctx, st);
  ctx.restore();
  const order = { ball: 0, opp: 1, own: 2 } as const;
  drawTokens(ctx, g, [...img.tokens].sort((a, b) => order[a.kind] - order[b.kind]));
  ctx.restore();
  return g.canvas;
}

/** Merkit annetussa järjestyksessä kuvan koordinaateissa, jotta tekstit pysyvät pystyssä. */
export function drawTokens(ctx: CanvasRenderingContext2D, { p, s, at }: Pick<BoardStage, 'p' | 's' | 'at'>, tokens: readonly BoardImageToken[]) {
  for (const t of tokens) {
    const [cx, cy] = at(t.x, t.y);
    if (t.kind === 'ball') {
      const r = 1.7 * s;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 0.35 * s;
      ctx.strokeStyle = '#0b1712';
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, 0.6 * s, 0, Math.PI * 2);
      ctx.fillStyle = '#0b1712';
      ctx.fill();
      continue;
    }
    if (t.kind === 'opp') {
      ctx.beginPath();
      ctx.arc(cx, cy, 3.1 * s, 0, Math.PI * 2);
      ctx.fillStyle = '#1e293b';
      ctx.fill();
      ctx.lineWidth = 0.5 * s;
      ctx.strokeStyle = '#f8fafc';
      ctx.stroke();
      continue;
    }
    const r = 3.4 * s;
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
    ctx.lineWidth = r * 0.14;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const px = Math.round(r * 1.05);
    ctx.font = `700 ${px}px ${p.sans}`;
    ctx.fillText(fit(ctx, t.label ?? '', r * 1.6, (z) => `700 ${z}px ${p.sans}`, px, 10), cx, cy + r * 0.05);
    if (t.name) {
      const npx = Math.max(14, Math.round(r * 0.62));
      ctx.font = `600 ${npx}px ${p.sans}`;
      const name = fit(ctx, t.name, r * 3.6, (z) => `600 ${z}px ${p.sans}`, npx, 12);
      const nw = ctx.measureText(name).width + npx * 0.9;
      rr(ctx, cx - nw / 2, cy + r * 1.12, nw, npx * 1.45, npx * 0.72);
      ctx.fillStyle = 'rgba(6,20,13,0.78)';
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillText(name, cx, cy + r * 1.12 + npx * 0.75);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
}
