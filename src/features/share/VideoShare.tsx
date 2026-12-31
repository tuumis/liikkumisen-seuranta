// Ennakkovideo jakoikkunassa (19.11.2026): animaation esikatselu kankaalla, videon teko, jako ja tallennus.
// Esikatselu on kangas eikä <video>, koska sovelluksen sisältöturvakäytäntö ei salli blob-osoitteita mediassa.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Button } from '../../ui/components';
import { useToast } from '../../ui/Toast';
import { HEIGHT, loadStyleFonts, W } from './drawResult';
import { canEncodeFrames, encodeClip, layerCollector, pickVideoFormat, recordClip, sceneClip, type Clip } from './previewVideo';
import { DEFAULT_TIMING, videoTimeline, type VideoLength, type VideoTempo, type VideoTiming } from './videoTimeline';
import { Segmented } from '../../ui/controls';
import type { RenderOptions } from './ShareSheet';
import { IconPlay } from '../../ui/icons';
import { PREVIEW_MAX_H } from './previewSize';

type VideoState = { k: 'idle' } | { k: 'recording'; p: number } | { k: 'ready'; file: File; seconds: number } | { k: 'error'; msg: string };

const TIMING_KEY = 'videoTiming';
function loadTiming(): VideoTiming {
  try {
    const v = JSON.parse(localStorage.getItem(TIMING_KEY) ?? 'null') as Partial<VideoTiming> | null;
    return {
      tempo: v?.tempo === 'slow' || v?.tempo === 'fast' ? v.tempo : 'normal',
      length: v?.length === 'short' || v?.length === 'long' ? v.length : 'normal',
    };
  } catch {
    return DEFAULT_TIMING;
  }
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Video ajoituksen mukaan: piirto tehdään kerran, ja tempo tai pituus vaihtuu ilman uutta piirtoa. */
export type ClipMaker = (timing: VideoTiming) => Clip;

export function useVideoShare({
  active,
  render,
  clip: makeClip,
  options,
  deps,
  fileName,
  alt,
}: {
  active: boolean;
  render?: (o: RenderOptions) => Promise<HTMLCanvasElement | undefined>;
  /** Oma video kuvan osista tehdyn sijaan (taktiikkakuvio): pituus tulee sisällöstä, joten sitä ei säädetä. */
  clip?: (o: RenderOptions) => Promise<ClipMaker>;
  options: RenderOptions;
  /** Piirron riippuvuudet: muutos tekee uuden animaation ja hylkää valmiin videon. */
  deps: string;
  /** Kuvan tiedostonimi; pääte vaihdetaan videon muotoon. */
  fileName: string;
  alt: string;
}): { preview: ReactNode; settings: ReactNode; actions: ReactNode; replay: () => void } {
  const toast = useToast();
  const format = useMemo(pickVideoFormat, []);
  // Kuva kerrallaan (paras laatu), jos selain osaa; undefined = tarkistus kesken.
  const [frames, setFrames] = useState<boolean>();
  const [allowWebm, setAllowWebm] = useState(false);
  const [maker, setMaker] = useState<ClipMaker>();
  // Tempo ja pituus (24.11.2026): muistetaan laitteella; muutos laskee ajoituksen uudelleen ilman uutta piirtoa.
  const [timing, setTimingState] = useState<VideoTiming>(loadTiming);
  const setTiming = (change: Partial<VideoTiming>) => {
    setTimingState((cur) => {
      const next = { ...cur, ...change };
      try {
        localStorage.setItem(TIMING_KEY, JSON.stringify(next));
      } catch {
        /* ei muistia */
      }
      return next;
    });
    setState({ k: 'idle' });
  };
  const clip = useMemo(() => maker?.(timing), [maker, timing]);
  const [state, setState] = useState<VideoState>({ k: 'idle' });
  const [playing, setPlaying] = useState(false);
  const [replay, setReplay] = useState(0);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const raf = useRef(0);
  const abort = useRef<AbortController | null>(null);

  // Osat ja ajoitus uudelleen, kun tiedot tai valinnat muuttuvat.
  useEffect(() => {
    if (!active || !render) return;
    let cancelled = false;
    setMaker(undefined);
    setState({ k: 'idle' });
    void (async () => {
      await document.fonts?.ready;
      await loadStyleFonts(options.style);
      if (makeClip) {
        const next = await makeClip(options);
        if (!cancelled) setMaker(() => next);
        return;
      }
      const c = layerCollector();
      await render({ ...options, mark: c.mark });
      const layers = c.finish();
      if (cancelled || !layers) return;
      const names = ['bg', ...layers.segments.map((s) => s.name)];
      setMaker(() => (t: VideoTiming) => sceneClip({ ...layers, timeline: videoTimeline(names, t) }));
    })();
    return () => {
      cancelled = true;
      abort.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, deps, !!render]);

  // Esikatselu: animaatio kerran (vähennetty liike: valmis kuva), sen jälkeen "Toista".
  useEffect(() => {
    const el = canvas.current;
    if (!active || !clip || !el) return;
    const ctx = el.getContext('2d')!;
    if (reducedMotion() && replay === 0) {
      clip.paint(ctx, clip.total);
      return;
    }
    const t0 = performance.now();
    setPlaying(true);
    const tick = () => {
      const t = (performance.now() - t0) / 1000;
      clip.paint(ctx, t);
      if (t < clip.total) raf.current = requestAnimationFrame(tick);
      else setPlaying(false);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf.current);
      setPlaying(false);
    };
  }, [active, clip, replay]);

  useEffect(() => () => abort.current?.abort(), []);

  useEffect(() => {
    if (!active || frames !== undefined) return;
    let cancelled = false;
    void canEncodeFrames(W, HEIGHT.story).then((ok) => !cancelled && setFrames(ok));
    return () => {
      cancelled = true;
    };
  }, [active, frames]);

  const videoName = (ext: string) => fileName.replace(/\.[a-z0-9]+$/i, '') + '.' + ext;

  async function make() {
    const el = canvas.current;
    if (!clip || !el || frames === undefined || (!frames && !format)) return;
    cancelAnimationFrame(raf.current);
    setPlaying(false);
    const ctrl = new AbortController();
    abort.current = ctrl;
    setState({ k: 'recording', p: 0 });
    let shown = 0;
    // Edistyminen 2 %:n välein, ettei paneeli piirry joka kuvalla.
    const progress = (p: number) => {
      if (p - shown >= 0.02 || p === 1) {
        shown = p;
        setState({ k: 'recording', p });
      }
    };
    try {
      const blob = frames ? await encodeClip(clip, progress, ctrl.signal) : await recordClip(el, clip, format!, progress, ctrl.signal);
      const ext = frames ? 'mp4' : format!.ext;
      setState({ k: 'ready', file: new File([blob], videoName(ext), { type: blob.type }), seconds: Math.round(clip.total) });
    } catch (e) {
      if (ctrl.signal.aborted) {
        setState({ k: 'idle' });
        clip.paint(el.getContext('2d')!, clip.total);
        return;
      }
      setState({ k: 'error', msg: e instanceof Error ? e.message : String(e) });
    } finally {
      if (abort.current === ctrl) abort.current = null;
    }
  }

  function save(file: File) {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Video tallennettu', undefined, 'success');
  }
  async function share(file: File) {
    if (!navigator.canShare?.({ files: [file] })) return save(file);
    try {
      await navigator.share({ files: [file] });
    } catch {
      /* peruttu */
    }
  }
  const canShare = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function';

  const story = options.size === 'story';
  const recording = state.k === 'recording';
  const preview = (
    <div className="relative">
      <canvas
        ref={canvas}
        width={clip?.width ?? W}
        height={clip?.height ?? HEIGHT[options.size]}
        role="img"
        aria-label={`${alt} (video)`}
        className={`block h-auto w-auto max-w-full rounded-xl shadow-lg ${story ? PREVIEW_MAX_H.story : PREVIEW_MAX_H.post} ${clip ? '' : 'invisible'}`}
      />
      {!clip && <div className="absolute inset-0 animate-pulse rounded-xl bg-slate-200" />}
      {clip && !playing && !recording && (
        <button
          type="button"
          onClick={() => setReplay((n) => n + 1)}
          className="press absolute bottom-3 left-1/2 inline-flex min-h-10 -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/65 px-4 text-sm font-semibold text-white shadow"
        >
          <IconPlay size="0.9rem" />
          Toista
        </button>
      )}
    </div>
  );

  const timingControls = (
    <div className="space-y-2">
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <div className="mb-1 text-xs font-medium text-slate-600">Tempo</div>
            <Segmented<VideoTempo>
              label="Videon tempo"
              value={timing.tempo}
              onChange={(tempo) => setTiming({ tempo })}
              options={[
                { value: 'slow', label: 'Hidas' },
                { value: 'normal', label: 'Normaali' },
                { value: 'fast', label: 'Nopea' },
              ]}
            />
          </div>
          {!makeClip && <div>
            <div className="mb-1 text-xs font-medium text-slate-600">Pituus</div>
            <Segmented<VideoLength>
              label="Videon pituus"
              value={timing.length}
              onChange={(length) => setTiming({ length })}
              options={[
                { value: 'short', label: 'Lyhyt' },
                { value: 'normal', label: 'Normaali' },
                { value: 'long', label: 'Pitkä' },
              ]}
            />
          </div>}
        </div>
        <p className="text-xs text-slate-500">Video on noin {clip ? Math.round(clip.total) : makeClip ? 25 : 7} sekuntia ja ilman ääntä{makeClip ? '.' : '; pituus kertoo, kuinka kauan valmis kuva pysyy lopussa.'} {frames === false ? 'Teko kestää yhtä kauan kuin video.' : 'Teko kestää yleensä muutaman sekunnin.'}</p>
    </div>
  );

  // Puhelimella alareunaan kiinnitetään vain pääpainikkeet (1.12.2026); tempo, pituus ja tiedot
  // esikatselun alla, jotta koko video mahtuu näkyviin ilman vieritystä.
  let actions: ReactNode;
  let settings: ReactNode = null;
  if (frames === false && !format) {
    actions = <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">Tämä selain ei osaa tehdä videota. Jaa kuva tai kokeile toisella selaimella (esim. Chrome tai Safari).</p>;
  } else if (frames === false && format?.ext === 'webm' && !allowWebm) {
    actions = (
      <div className="space-y-2">
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
          Tämä selain tekee videon vain WebM-muodossa. iPhone ja WhatsApp eivät välttämättä näytä sitä; kuva toimii kaikkialla.
        </p>
        <Button variant="secondary" className="w-full" onClick={() => setAllowWebm(true)}>
          Tee silti WebM-video
        </Button>
      </div>
    );
  } else if (state.k === 'recording') {
    actions = (
      <div className="space-y-2" aria-live="polite">
        <div className="flex items-center justify-between text-sm text-slate-700">
          <span>Tehdään videota{frames ? '…' : '… pidä sovellus auki.'}</span>
          <span className="tabular-nums">{Math.round(state.p * 100)} %</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-sunk)]">
          <div className="h-full rounded-full bg-[var(--accent)] transition-[width]" style={{ width: `${Math.round(state.p * 100)}%` }} />
        </div>
        <Button variant="secondary" className="w-full" onClick={() => abort.current?.abort()}>
          Peru
        </Button>
      </div>
    );
  } else if (state.k === 'ready') {
    const f = state.file;
    settings = (
      <div className="space-y-3">
        <p className="text-sm font-medium text-slate-700" aria-live="polite">
          Video valmis: {state.seconds} s, {(f.size / 1_000_000).toLocaleString('fi-FI', { maximumFractionDigits: 1 })} Mt ({f.name.split('.').pop()?.toUpperCase()}, ei ääntä).
        </p>
        {timingControls}
      </div>
    );
    actions = (
      <div className="flex gap-2">
        {canShare && (
          <Button className="flex-1" onClick={() => void share(f)}>
            Jaa video
          </Button>
        )}
        <Button variant="secondary" className={canShare ? '' : 'flex-1'} onClick={() => save(f)}>
          Tallenna video
        </Button>
      </div>
    );
  } else {
    settings = (
      <div className="space-y-3">
        {state.k === 'error' && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-900 ring-1 ring-red-200" role="alert">
            Videon teko ei onnistunut ({state.msg}). Kokeile uudelleen tai jaa kuva.
          </p>
        )}
        {timingControls}
      </div>
    );
    actions = (
      <Button className="w-full" disabled={!clip || frames === undefined} onClick={() => void make()}>
        Tee video
      </Button>
    );
  }
  return { preview, settings, actions, replay: () => setReplay((n) => n + 1) };
}

