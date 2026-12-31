// Kuviovideon ajoitus (1.1.272): alkuasetelma, vaiheet ja loppukuva. Vaihe kestää niin kauan, että teksti ehditään lukea.

import type { VideoTempo } from './videoTimeline';

/** Liikkeen kesto sekunteina normaalilla tempolla (sama kuin sovelluksessa). */
const MOVE = 1.7;
const MIN_STEP = 2.9;
const END_HOLD = 1.5;
const PACE: Record<VideoTempo, number> = { slow: 1.35, normal: 1, fast: 0.75 };
const readTime = (text: string) => 1 + text.length * 0.042;

export interface PlayMoment {
  /** Näytettävä vaihe (0 = alkuasetelma) ja sen liikkeen osuus 0–1. */
  step: number;
  t: number;
  /** Sekunteja vaiheen alusta. */
  since: number;
}

/** `texts[0]` on alkuasetelman teksti ja muut vaiheiden tekstit. */
export function playTimeline(texts: readonly string[], tempo: VideoTempo): { total: number; at: (time: number) => PlayMoment } {
  const pace = PACE[tempo] ?? 1;
  const starts: number[] = [];
  let end = 0;
  texts.forEach((text, i) => {
    starts.push(end);
    end += Math.max(i ? MIN_STEP : 1.5, readTime(text)) * pace;
  });
  const total = Math.round((end + END_HOLD) * 100) / 100;
  return {
    total,
    at: (time) => {
      let step = 0;
      while (step + 1 < starts.length && time >= starts[step + 1]) step++;
      const since = Math.max(0, time - starts[step]);
      return { step, since, t: step ? Math.min(1, since / (MOVE * pace)) : 1 };
    },
  };
}
