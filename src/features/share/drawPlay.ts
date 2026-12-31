// Taktiikkakuvion jakovideo ja -kuva (1.1.272): kenttä, merkit, nuolet ja vaiheen teksti. Nimet vain valittaessa;
// ilman nimiä merkissä on pelinumero ja sen alla tehtävä, jotta teksti ("Laituri syöttää…") löytää pelaajansa.

import { arrowsFor, between, frameAt, lineOf, oppsOf, playFormat, roleLabel, roleShort, rolesOf, stepText, type RoleMap, type TacticPlay } from '../../domain/tacticPlays';
import type { UUID } from '../../domain/types';
import { boardStage, drawStroke, drawTokens, type BoardImageToken, type BoardStage } from './drawBoard';
import { W, wrap, type DrawOptions } from './drawResult';
import { playTimeline, type PlayMoment } from './playTimeline';
import type { Clip } from './previewVideo';
import type { VideoTempo } from './videoTimeline';

export interface PlayImage {
  play: TacticPlay;
  mirror: boolean;
  roles: RoleMap;
  players: ReadonlyMap<UUID, { name: string; number?: number }>;
  names: boolean;
}
type Options = Pick<DrawOptions, 'size' | 'style' | 'color'>;

const captionPx = (story: boolean) => (story ? 46 : 38);
// Kentän alle varattu tila; pitkä teksti jatkuu kuvan alareunan marginaaliin.
const CAPTION_H = 170;

const stageFor = (img: PlayImage, opts: Options): BoardStage =>
  boardStage({ kicker: `Taktiikka ${playFormat(img.play)}`, title: img.play.name }, 'full', opts, CAPTION_H);

const textAt = ({ play, mirror }: PlayImage, step: number) => (step ? stepText(play, step, mirror) : (play.intro ?? 'Alkuasetelma'));

function tokens({ play, mirror, roles, players, names }: PlayImage, { step, t }: PlayMoment): BoardImageToken[] {
  const f = between(frameAt(play, Math.max(0, step - 1), mirror), frameAt(play, step, mirror), t);
  const own = rolesOf(play).map((r): BoardImageToken => {
    const p = roles[r] ? players.get(roles[r]!) : undefined;
    return {
      kind: 'own',
      x: f[r][0],
      y: f[r][1],
      label: p ? String(p.number ?? p.name.slice(0, 1)) : roleShort(play, r, mirror),
      name: p && names ? p.name : roleLabel(play, r, mirror),
      role: lineOf(play, r, mirror),
    };
  });
  const opp = play.noOpp ? [] : oppsOf(play).map((o): BoardImageToken => ({ kind: 'opp', x: f[o][0], y: f[o][1] }));
  // Pallo viimeisenä: se on pallollisen vieressä ja saa näkyä merkkien päällä.
  return [...opp, ...own, { kind: 'ball', x: f.ball[0], y: f.ball[1] }];
}

/** Yksi hetki kuviosta kentän päälle; tausta ja otsikko ovat valmiina kankaalla. */
function paint(ctx: CanvasRenderingContext2D, g: BoardStage, img: PlayImage, now: PlayMoment) {
  const { play, mirror } = img;
  const fade = now.step ? Math.min(1, now.since / 0.25) : 1;
  ctx.save();
  g.clip(ctx);
  ctx.save();
  g.units(ctx);
  for (const a of arrowsFor(play, now.step, mirror)) {
    ctx.globalAlpha = (a.kind === 'pass' || a.opp ? 1 : 0.75) * fade;
    drawStroke(ctx, { kind: a.kind, color: a.opp ? 'red' : a.kind === 'pass' ? 'yellow' : 'white', pts: [...a.pts] });
  }
  ctx.restore();
  ctx.restore();
  drawTokens(ctx, g, tokens(img, now));

  // Vaiheiden eteneminen ja teksti kentän alla.
  const { p, story } = g;
  const n = play.steps.length;
  const bar = story ? 64 : 54;
  const gap = 14;
  let y = g.oy + g.ph + (story ? 48 : 34);
  let x = (W - (n * bar + (n - 1) * gap)) / 2;
  for (let i = 0; i < n; i++, x += bar + gap) {
    ctx.beginPath();
    ctx.roundRect(x, y, bar, 10, 5);
    ctx.globalAlpha = i < now.step ? 1 : 0.35;
    ctx.fillStyle = i < now.step ? p.accent : p.soft;
    ctx.fill();
  }
  ctx.globalAlpha = fade;
  const px = captionPx(story);
  ctx.font = `600 ${px}px ${p.sans}`;
  ctx.fillStyle = p.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  y += 10 + px * 0.55;
  for (const l of wrap(ctx, textAt(img, now.step), W - 120, 3)) {
    y += px * 1.24;
    ctx.fillText(l, W / 2, y);
  }
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

/** Kuva yhdestä vaiheesta nuolineen. */
export function drawPlayImage(img: PlayImage, step: number, opts: Options): HTMLCanvasElement {
  const g = stageFor(img, opts);
  paint(g.canvas.getContext('2d')!, g, img, { step, t: 1, since: 9 });
  return g.canvas;
}

/** Koko kuvio videona; tausta piirretään kerran ja liikkuvat osat joka kuvaan. */
export function playClip(img: PlayImage, opts: Options): (tempo: VideoTempo) => Clip {
  const g = stageFor(img, opts);
  const texts = Array.from({ length: img.play.steps.length + 1 }, (_, i) => textAt(img, i));
  return (tempo) => {
    const line = playTimeline(texts, tempo);
    return {
      width: g.canvas.width,
      height: g.canvas.height,
      total: line.total,
      // Kentällä liikkuu vain merkkejä: pienempi tiedosto menee viestisovelluksista läpi pakkaamatta.
      bitrate: 5_000_000,
      paint: (ctx, time) => {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.drawImage(g.canvas, 0, 0);
        paint(ctx, g, img, line.at(time));
      },
    };
  };
}
