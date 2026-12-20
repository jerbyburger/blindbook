'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';

import { loadFrameScrubber, type FrameScrubber } from '@/components/fx/frame-scrubber';

import Clock from './Clock';
import { L, Roll } from './Text';

/** [fade in from, fully in at, fade out from, gone at], in scroll progress 0..1. */
type Beat = [number, number, number, number];
const B = {
  hero: [-1, 0, 0.16, 0.23],
  signal: [0.25, 0.32, 0.45, 0.51],
  sealed: [0.53, 0.6, 0.72, 0.78],
  batch: [0.8, 0.87, 2, 3],
} satisfies Record<string, Beat>;
/** Portal mode: the copy is done by the time the camera reaches the lock, which then opens into the next section. */
const BN = {
  hero: [-1, 0, 0.11, 0.16],
  signal: [0.17, 0.21, 0.31, 0.35],
  sealed: [0.38, 0.42, 0.51, 0.55],
  batch: [0.58, 0.62, 0.69, 0.73],
} satisfies Record<string, Beat>;
/** Portal mode: the clip plays over 0..DIVE; DIVE..1 the keyhole opens into the page. */
const DIVE = 0.84;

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
export default function ScrollStory({
  frames,
  plate = '/media/plate.webp',
  native = false,
}: {
  frames?: string;
  plate?: string;
  /** The clip is already in the site palette and ends on the keyhole: centre the copy and open the page from it. */
  native?: boolean;
}) {
  const root = useRef<HTMLElement>(null);
  const media = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = root.current!;
    const cam = media.current!;
    // Portal mode: through the keyhole the screen fills with light and the next section dissolves in out of it.
    const next = native ? (el.nextElementSibling as HTMLElement | null) : null;
    const inner = next?.querySelector<HTMLElement>(':scope > .wrap') ?? null;
    const flash = el.querySelector<HTMLElement>('.story-flash');
    next?.classList.add('portal-next');
    let rb = 0;
    const stage = el.querySelector<HTMLElement>('.story-stage')!;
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
      rb = r.bottom;
    };
    const draw = (p: number) => {
      el.style.setProperty('--story-p', p.toFixed(4));
      if (next) {
        // Hold the section at the top of the screen while the story is still pinned (it sits 100vh up from its end),
        // fade it in over the light, and let it grow slightly out of the keyhole. Opacity and transform only.
        const lift = Math.max(0, rb - window.innerHeight);
        const t = clamp01((p - DIVE) / (1 - DIVE));
        const e = smooth(t);
        if (t >= 1) {
          next.style.transform = '';
          next.style.opacity = '';
          if (inner) inner.style.transform = '';
        } else {
          next.style.transform = lift > 0 ? `translate3d(0, ${(-lift).toFixed(1)}px, 0)` : '';
          next.style.opacity = smooth((t - 0.12) / 0.88).toFixed(3);
          if (inner) inner.style.transform = `scale(${(0.9 + 0.1 * e).toFixed(4)})`;
        }
        if (flash) flash.style.opacity = smooth((p - DIVE + 0.07) / 0.09).toFixed(3);
      } else {
        // Last stretch: the whole stage shrinks into a rounded card as the next section rises over it.
        const out = smooth((p - 0.9) / 0.1);
        stage.style.transform = out ? `scale(${(1 - out * 0.08).toFixed(4)})` : '';
        stage.style.borderRadius = out ? `${(out * 44).toFixed(1)}px` : '';
      }
      // With the clip the camera move is in the footage; without it, a slow push into the still does the job.
      // Portal mode: the clip plays over 0..DIVE. The lock must stay on the keyhole point, so the camera only zooms (no
      // drift), and past the end of the clip it keeps pushing into the light.
      const v = native ? clamp01(p / DIVE) : p;
      const push = native ? 1 + Math.max(0, p - DIVE) * 1.2 + (scrub ? 0 : v * 0.4) : 0;
      const zoom = scrub ? 1.02 + p * 0.06 : 1.02 + p * 0.42;
      cam.style.transform = native
        ? `scale(${push.toFixed(4)})`
        : `translate3d(0, ${(p * -3).toFixed(2)}vh, 0) scale(${zoom.toFixed(4)})`;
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
      shownP = v;
      if (scrub) {
        scrub.want(v * (scrub.count - 1));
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
      next?.classList.remove('portal-next');
      next?.style.removeProperty('transform');
      next?.style.removeProperty('opacity');
      inner?.style.removeProperty('transform');
      scrub?.dispose();
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', kick);
      window.removeEventListener('resize', kick);
    };
  }, [frames, native]);

  const signal = {
    zh: '在公链上，|每一笔订单|都是|一个信号。|机器人|抢先读到它，|再反手|与你交易。'.split('|'),
    en: 'On a public chain, every order is a signal. Bots read it before it lands and trade against you.'.split(' '),
  };

  const T = native ? BN : B;
  return (
    <section className={native ? 'story story--native' : 'story'} ref={root} aria-label="Introduction">
      <div className="story-stage">
        <div className="story-media" ref={media}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={plate} alt="" fetchPriority="high" />
          <canvas ref={canvasRef} aria-hidden />
        </div>
        <div className="story-veil" />
        {native && <div className="story-flash" aria-hidden />}

        <div className="story-layer xh" data-beat={beat(T.hero)}>
          <p className="xh-tag">
            <L zh="密封批量订单簿 — 运行于 BNB Chain" en="Sealed-batch order book — live on BNB Chain" />
            <svg className="xh-pin" viewBox="0 0 24 24" aria-hidden>
              <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" fill="currentColor" />
            </svg>
          </p>
          <div className="xh-mid">
            <h1 className="xh-say">
              <L
                zh={<>在一个人人都能偷看的链上，<br />我们让订单<span className="x-hot">彻底隐身</span><br />——密封、批量、抗量子，<br />直到本轮结束才公开。</>}
                en={<>On a chain where everyone peeks,<br />we keep your order <span className="x-hot">out of sight</span><br />— sealed, batched, post-quantum,<br />opened only when the round ends.</>}
              />
            </h1>
            <Link href="/trade" className="x-btn hot">
              <Roll zh="启动应用" en="Launch App" />
            </Link>
          </div>
          <Clock className="xh-clock" />
          <span className="xh-copy">© 2026</span>
          <div className="xh-word" aria-hidden>
            {'BLINDBOOK'.split('').map((c, i) => (
              <span key={i} style={{ '--i': i } as React.CSSProperties}>{c}</span>
            ))}
          </div>
        </div>

        {!native && (
          <>
        <div className="story-layer top" data-beat={beat(T.signal)}>
          <div className="wrap">
            <span className="eyebrow"><L zh="01 · 问题" en="01 · The problem" /></span>
            {(['zh', 'en'] as const).map((lang) => (
              <p key={lang} className={`h-lg l-${lang}`} style={{ marginTop: 22, maxWidth: 980 }} data-words={`${T.signal[0]} ${T.signal[2] - 0.02}`}>
                {signal[lang].map((w, i) => (
                  <span key={i}>
                    <span className="story-word">{w}</span>
                    {lang === 'en' ? ' ' : ''}
                  </span>
                ))}
              </p>
            ))}
          </div>
        </div>

        <div className="story-layer top" data-beat={beat(T.sealed)}>
          <div className="wrap">
            <span className="eyebrow"><L zh="02 · 解决方案" en="02 · The fix" /></span>
            <p className="h-lg" style={{ marginTop: 22, maxWidth: 980 }}>
              <L
                zh={<>在这里，每一笔订单都是<span className="accent">密封</span>的。</>}
                en={<>Here, every order arrives <span className="accent">sealed</span>.</>}
              />
            </p>
            <div className="row" style={{ marginTop: 26, gap: 10 }}>
              <span className="chip"><L zh="方向" en="side" /> <b><L zh="已密封" en="sealed" /></b></span>
              <span className="chip"><L zh="数量" en="size" /> <b><L zh="已密封" en="sealed" /></b></span>
              <span className="chip"><L zh="限价" en="limit" /> <b><L zh="已密封" en="sealed" /></b></span>
              <span className="chip"><L zh="密封" en="seal" /> <b><L zh="ML-KEM-768" en="ML-KEM-768" /></b></span>
            </div>
          </div>
        </div>

        <div className="story-layer top" data-beat={beat(T.batch)}>
          <div className="wrap">
            <span className="eyebrow"><L zh="03 · 结果" en="03 · The result" /></span>
            <p className="h-lg" style={{ marginTop: 22, maxWidth: 980 }}>
              <L
                zh={<>一个批次，一个公平价格。<span className="accent">无单可抢。</span></>}
                en={<>One batch. One fair price. <span className="accent">Nothing to front-run.</span></>}
              />
            </p>
            <p className="lead" style={{ marginTop: 18 }}>
              <L
                zh="本轮结束后，所有订单按同一个 Chainlink 价格统一成交。在订单最要紧的时候，没人看得见它。"
                en="When the round ends, every order crosses at one Chainlink price. Nobody could see it while it mattered."
              />
            </p>
          </div>
        </div>

          </>
        )}

        <div className="story-progress" aria-hidden>
          <i />
        </div>
      </div>
    </section>
  );
}
