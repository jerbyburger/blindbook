'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

import { loadFrameScrubber, type FrameScrubber } from '@/components/fx/frame-scrubber';

import Countdown from './Countdown';
import { Roll } from './Text';

/** [fade in from, fully in at, fade out from, gone at], in scroll progress 0..1. */
type Beat = [number, number, number, number];
const B = {
  hero: [-1, 0, 0.16, 0.23],
  signal: [0.25, 0.32, 0.45, 0.51],
  sealed: [0.53, 0.6, 0.72, 0.78],
  batch: [0.8, 0.87, 2, 3],
} satisfies Record<string, Beat>;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};
const beat = (b: Beat) => b.join(' ');

/**
 * Pinned hero: the Higgsfield plate (and, once encoded, the fly-in clip scrubbed frame by frame with WebCodecs) moves
 * with scroll while four copy beats fade in and out. Everything per frame is transform/opacity on a few nodes, driven
 * by one rAF loop that only runs while the eased position is still catching up with the scroll.
 */
export default function ScrollStory({ frames }: { frames?: string }) {
  const root = useRef<HTMLElement>(null);
  const media = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = root.current!;
    const cam = media.current!;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') ?? null;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const layers = Array.from(el.querySelectorAll<HTMLElement>('[data-beat]')).map((n) => ({
      n,
      b: n.dataset.beat!.split(' ').map(Number) as Beat,
    }));
    const words = Array.from(el.querySelectorAll<HTMLElement>('[data-words]')).map((n) => {
      const [from, to] = n.dataset.words!.split(' ').map(Number);
      return { from: from!, to: to!, ws: Array.from(n.querySelectorAll<HTMLElement>('.story-word')) };
    });

    let scrub: FrameScrubber | null = null;
    let painted = -1;
    let shownP = 0;
    const paint = () => {
      if (!scrub || !ctx || !canvas) return;
      if (canvas.width !== scrub.width && scrub.width) {
        canvas.width = scrub.width;
        canvas.height = scrub.height;
        painted = -1;
      }
      const i = Math.round(shownP * (scrub.count - 1));
      if (i === painted) return;
      const at = scrub.draw(ctx, i);
      if (at >= 0) {
        painted = at;
        canvas.classList.add('is-ready');
      }
    };
    const abort = new AbortController();
    if (frames && canvas) {
      loadFrameScrubber(frames, () => paint(), abort.signal)
        .then((s) => {
          if (abort.signal.aborted) return s?.dispose();
          if (!s) return; // no WebCodecs for this stream: the still plate stays
          scrub = s;
          if (process.env.NODE_ENV !== 'production') Object.assign(window, { __scrub: s });
          scrub.want(shownP * (s.count - 1));
          paint();
        })
        .catch(() => {});
    }

    let target = 0;
    let shown = -1;
    let raf = 0;
    let last = 0;
    const measure = () => {
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      target = span > 0 ? clamp01(-r.top / span) : 0;
    };
    const draw = (p: number) => {
      el.style.setProperty('--story-p', p.toFixed(4));
      // With the clip the camera move is in the footage; without it, a slow push into the still does the job.
      const zoom = scrub ? 1.02 + p * 0.06 : 1.02 + p * 0.42;
      cam.style.transform = `translate3d(0, ${(p * -3).toFixed(2)}vh, 0) scale(${zoom.toFixed(4)})`;
      for (const { n, b } of layers) {
        const v = Math.min(smooth((p - b[0]) / (b[1] - b[0])), 1 - smooth((p - b[2]) / (b[3] - b[2])));
        n.style.opacity = v.toFixed(3);
        n.style.transform = `translate3d(0, ${((1 - v) * (p < b[1] ? 4 : -4)).toFixed(2)}vh, 0)`;
        n.style.visibility = v < 0.01 ? 'hidden' : 'visible';
      }
      for (const { from, to, ws } of words) {
        const step = (to - from) / Math.max(ws.length, 1);
        ws.forEach((w, i) => (w.style.opacity = (0.16 + 0.84 * smooth((p - from - i * step) / (step * 3))).toFixed(3)));
      }
      shownP = p;
      if (scrub) {
        scrub.want(p * (scrub.count - 1));
        paint();
      }
    };
    const tick = (now: number) => {
      const dt = last ? Math.min(now - last, 64) : 16;
      last = now;
      shown = shown < 0 ? target : shown + (target - shown) * (1 - Math.exp(-dt / 120));
      if (Math.abs(target - shown) < 0.0002) shown = target;
      draw(shown);
      if (shown === target) {
        raf = 0;
        last = 0;
      } else raf = requestAnimationFrame(tick);
    };
    const kick = () => {
      measure();
      if (!raf) raf = requestAnimationFrame(tick);
    };
    kick();
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', kick);
    return () => {
      abort.abort();
      scrub?.dispose();
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', kick);
      window.removeEventListener('resize', kick);
    };
  }, [frames]);

  const signal = 'On a public chain, every order is a signal. Bots read it before it lands and trade against you.';

  return (
    <section className="story" ref={root} aria-label="Introduction">
      <div className="story-stage">
        <div className="story-media" ref={media}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/media/plate.webp" alt="" fetchPriority="high" />
          <canvas ref={canvasRef} aria-hidden />
        </div>
        <div className="story-veil" />

        <div className="story-layer top" data-beat={beat(B.hero)}>
          <div className="wrap">
            <span className="eyebrow">Sealed-batch dark pool · BNB Chain · Zama FHE</span>
            <h1 className="h-xl" style={{ marginTop: 22, maxWidth: 1050 }}>
              Trade in the dark.
              <br />
              <span className="accent">Even from tomorrow&apos;s computers.</span>
            </h1>
            <p className="lead" style={{ marginTop: 22 }}>
              Your side, size and limit price are encrypted in your browser and stay encrypted on-chain, while the
              contract matches them. Nobody can front-run an order they cannot read.
            </p>
            <div className="row" style={{ marginTop: 28, gap: 12 }}>
              <Link href="/trade" className="btn">
                <span className="dot" />
                <Roll text="Launch testnet app" />
              </Link>
              <Link href="#demo" className="btn light">
                <Roll text="See the difference" />
              </Link>
            </div>
          </div>
        </div>
        <div className="story-layer bottom" data-beat={beat(B.hero)}>
          <div className="wrap row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <div>
              <div className="mono muted" style={{ marginBottom: 8 }}>
                BNB Privacy Hackathon · submissions close
              </div>
              <Countdown />
            </div>
            <span className="mono muted">Scroll ↓</span>
          </div>
        </div>

        <div className="story-layer top" data-beat={beat(B.signal)}>
          <div className="wrap">
            <span className="eyebrow">01 · The problem</span>
            <p className="h-lg" style={{ marginTop: 22, maxWidth: 980 }} data-words={`${B.signal[0]} ${B.signal[2] - 0.02}`}>
              {signal.split(' ').map((w, i) => (
                <span key={i}>
                  <span className="story-word">{w}</span>{' '}
                </span>
              ))}
            </p>
          </div>
        </div>

        <div className="story-layer top" data-beat={beat(B.sealed)}>
          <div className="wrap">
            <span className="eyebrow">02 · The fix</span>
            <p className="h-lg" style={{ marginTop: 22, maxWidth: 980 }}>
              Here, every order arrives <span className="accent">sealed</span>.
            </p>
            <div className="row" style={{ marginTop: 26, gap: 10 }}>
              <span className="chip">side <b>ebool · sealed</b></span>
              <span className="chip">size <b>euint64 · sealed</b></span>
              <span className="chip">limit <b>euint64 · sealed</b></span>
              <span className="chip">balance <b>euint64 · sealed</b></span>
            </div>
          </div>
        </div>

        <div className="story-layer top" data-beat={beat(B.batch)}>
          <div className="wrap">
            <span className="eyebrow">03 · The result</span>
            <p className="h-lg" style={{ marginTop: 22, maxWidth: 980 }}>
              One batch. One fair price. <span className="accent">Nothing to front-run.</span>
            </p>
            <p className="lead" style={{ marginTop: 18 }}>
              Orders cross at the oracle midpoint, computed on ciphertext. Only you can decrypt your own fill.
            </p>
          </div>
        </div>

        <div className="story-progress" aria-hidden>
          <i />
        </div>
      </div>
    </section>
  );
}
