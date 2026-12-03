'use client';
// Looping project clip (tools/cards.mjs + tools/cards-build.py, public/cards/): a responsive poster image under a muted
// video that has no source until it is chosen to play. One shared player decides what plays, site-wide:
// - at most MAX clips play at once: the most visible ones that their section allows (`active`);
// - the codec is picked once per device: AV1 only where it decodes smoothly and power-efficiently (hardware), else H.264;
// - low-power devices (lowPower(): reduced motion, <= 4 cores, <= 4 GB or software WebGL) never play video: posters only.
import Image from 'next/image';
import { useEffect, useRef, type RefObject } from 'react';
import { lowPower } from '@/lib/motion';

// land / port: hero cards and the service-list preview; lg / tall: the Selected work carousel (laptop / phone screen).
export type ClipKind = 'land' | 'port' | 'lg' | 'tall';
const DIM: Record<ClipKind, [number, number]> = { land: [600, 380], port: [340, 600], lg: [1056, 660], tall: [400, 866] };

/** `sizes`: the width the clip renders at (measured per section), so the poster is fetched at that width. */
export function Clip({ kind, slug, sizes, eager }: { kind: ClipKind; slug: string; sizes: string; eager?: boolean }) {
  const f = `/cards/${kind}-${slug}`;
  const [w, h] = DIM[kind];
  return (
    <>
      <Image className="clip-poster" src={`${f}.webp`} alt="" width={w} height={h} sizes={sizes} draggable={false}
        loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} />
      <video className="clip-video" data-clip={f} muted loop playsInline preload="none" aria-hidden tabIndex={-1} />
    </>
  );
}

// ---------- shared player ----------
const MAX = 2;
type Entry = { ratio: number; area: number; ok: () => boolean; i: number };
const clips = new Map<HTMLVideoElement, Entry>();
let io: IntersectionObserver | null = null;
let codec: Promise<'av1' | 'h264'> | null = null;
let ready = false, queued = 0, seq = 0;

function pickCodec() {
  const mc = navigator.mediaCapabilities;
  const info = (c: string) => mc.decodingInfo({ type: 'file', video: { contentType: `video/mp4; codecs="${c}"`, width: 1056, height: 660, bitrate: 1_200_000, framerate: 30 } });
  if (!mc?.decodingInfo) return Promise.resolve('h264' as const);
  return Promise.all([info('av01.0.05M.08'), info('avc1.64001f')])
    .then(([av1, avc]) => (av1.smooth && av1.powerEfficient) || !avc.supported ? 'av1' as const : 'h264' as const)
    .catch(() => 'h264' as const);
}

function decide() {
  queued = 0;
  if (!ready) return;
  const pick = new Set(document.hidden ? [] : [...clips].filter(([, e]) => e.ratio > 0 && e.ok())
    .sort(([, a], [, b]) => b.ratio - a.ratio || b.area - a.area).slice(0, MAX).map(([v]) => v));
  clips.forEach((e, v) => {
    if (!pick.has(v)) { if (!v.paused) v.pause(); return; }
    if (v.getAttribute('src')) { if (v.paused) v.play().catch(() => {}); return; }
    codec!.then(c => {
      if (!pick.has(v) || v.getAttribute('src')) return;
      v.src = `${v.dataset.clip}-${c}.mp4`;
      v.play().catch(() => {});
    });
  });
}
const schedule = () => { if (!queued) queued = requestAnimationFrame(decide); };

function start() {
  if (io) return;
  codec = pickCodec();
  io = new IntersectionObserver(es => es.forEach(e => {
    const c = clips.get(e.target as HTMLVideoElement);
    if (c) { c.ratio = e.isIntersecting ? e.intersectionRatio : 0; c.area = e.intersectionRect.width * e.intersectionRect.height; }
    schedule();
  }), { threshold: [0, 0.25, 0.5, 0.75, 1] });
  const go = () => setTimeout(() => { ready = true; schedule(); }, 400); // after load: video never competes with first paint
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
  document.addEventListener('visibilitychange', schedule);
}

/**
 * Registers every clip under `root` with the shared player. `active` can veto a clip (the carousel allows only its
 * centred project); it is re-checked on every render and whenever the returned ref's `.current()` is called.
 * `rescan`: change it when clips are added or removed (e.g. markup that only renders on phones).
 */
export function useClips(root: RefObject<HTMLElement | null>, active?: (v: HTMLVideoElement) => boolean, rescan?: unknown) {
  const ok = useRef(active);
  const sync = useRef(schedule);
  useEffect(() => {
    if (lowPower()) return; // posters only
    start();
    const vids = [...root.current!.querySelectorAll<HTMLVideoElement>('video.clip-video')];
    vids.forEach(v => {
      const i = seq++;
      clips.set(v, { ratio: 0, area: 0, ok: () => ok.current?.(v) ?? true, i });
      // Clips start at staggered points of their loop, and show once the first frame is up.
      v.addEventListener('loadedmetadata', () => { v.currentTime = (i * 0.83) % (v.duration || 5); }, { once: true });
      v.addEventListener('playing', () => v.classList.add('is-on'), { once: true });
      io!.observe(v);
    });
    return () => vids.forEach(v => { io?.unobserve(v); v.pause(); clips.delete(v); });
  }, [root, rescan]);
  useEffect(() => { ok.current = active; schedule(); });
  return sync;
}
