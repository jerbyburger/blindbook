'use client';

import { useEffect, useRef, type CSSProperties } from 'react';

import { L } from './Text';

/** One sentence, four steps. Each phrase has one colour from the colour script; only the one in view is lit. */
const PHRASES = [
  { zh: '存进去，', en: <>Deposit it,</>, c: 'var(--ink)', tag: ['01 存入', '01 Deposit'],
    p: ['把 bBNB 或 bUSD 存入资金池。下单不锁定资金，随时可取。', 'Move bBNB or bUSD into the pool. Orders never lock funds; withdraw any time.'] },
  { zh: '密封它，', en: <><em>seal</em> it,</>, c: 'var(--seal)', tag: ['02 密封', '02 Seal'],
    p: ['方向、数量、限价在你的浏览器里用 ML-KEM-768 加密。链上只有一个指纹。', 'Side, size and limit are encrypted in your browser with ML-KEM-768. The chain only sees a fingerprint.'] },
  { zh: '统一定价，', en: <>price it <em>once</em>,</>, c: 'var(--pay)', pay: true, tag: ['03 统一价格', '03 One price'],
    p: ['每两分钟一轮，所有订单按同一个 Chainlink 价格成交。', 'Every two minutes, every order crosses at the same Chainlink price.'] },
  { zh: '结算。', en: <>settle it.</>, c: 'var(--ink)', tag: ['04 结算', '04 Settle'],
    p: ['余额立即更新。结算服务宕机？你可以自己公开订单。', 'Balances update at once. Service down? Reveal your own order yourself.'] },
];

export default function StepsRail() {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current!;
    const tr = track.current!;
    const phrases = Array.from(tr.querySelectorAll<HTMLElement>('.ph'));
    const bars = Array.from(el.querySelectorAll<HTMLElement>('.rail-bar b'));
    let maxX = 0;
    let centers: number[] = [];
    let active = -1;
    let raf = 0;

    const layout = () => {
      maxX = Math.max(0, tr.scrollWidth - window.innerWidth);
      centers = phrases.map((p) => p.offsetLeft + Math.min(p.offsetWidth, window.innerWidth * 0.6) / 2);
      frame();
    };
    const frame = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const span = r.height - window.innerHeight;
      const p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 0;
      const x = p * maxX;
      tr.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0)`;
      // the phrase nearest the reading line (40% across) is the lit one
      const line = x + window.innerWidth * 0.4;
      let best = 0;
      centers.forEach((c, i) => {
        if (Math.abs(c - line) < Math.abs(centers[best]! - line)) best = i;
      });
      if (best !== active) {
        phrases.forEach((ph, i) => ph.classList.toggle('on', i === best));
        active = best;
      }
      const seg = 1 / bars.length;
      bars.forEach((b, i) => (b.style.transform = `scaleX(${Math.min(1, Math.max(0, (p - i * seg) / seg)).toFixed(3)})`));
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    layout();
    window.addEventListener('scroll', kick, { passive: true });
    window.addEventListener('resize', layout);
    document.fonts?.ready.then(layout);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', kick);
      window.removeEventListener('resize', layout);
    };
  }, []);

  return (
    <section className="rail" id="how" ref={root} aria-label="How it works">
      <div className="rail-stage">
        <div className="rail-head">
          <div className="wrap">
            <span className="eyebrow"><L zh="工作原理 · 四步" en="How it works · four steps" /></span>
          </div>
        </div>

        <div className="rail-track" ref={track}>
          {PHRASES.map((ph, i) => (
            <div key={i} className={`ph${ph.pay ? ' pay' : ''}`} style={{ '--c': ph.c } as CSSProperties}>
              <span className="ph-word">
                <L zh={ph.zh} en={ph.en} />
              </span>
              <div className="ph-meta">
                <span className="ph-tag"><L zh={ph.tag[0]!} en={ph.tag[1]!} /></span>
                <p><L zh={ph.p[0]!} en={ph.p[1]!} /></p>
              </div>
              {i === 0 && (
                <>
                  <span className="sticker steel" style={{ top: -70, right: '8%', '--r': '-8deg' } as CSSProperties}>bBNB · bUSD</span>
                  <svg className="rail-arrow" viewBox="0 0 160 90" style={{ right: -150, top: 10 }} aria-hidden>
                    <path d="M6 70 C 40 10, 100 4, 140 40" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    <path d="M126 26 L142 42 L120 48" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </>
              )}
              {i === 1 && (
                <>
                  <span className="sticker amber" style={{ top: -84, left: '18%', '--r': '5deg', animationDelay: '-1.2s' } as CSSProperties}>ML-KEM-768</span>
                  <span className="sticker" style={{ top: -30, right: '-4%', '--r': '-7deg', animationDelay: '-2.6s' } as CSSProperties}>FIPS 203</span>
                </>
              )}
              {i === 2 && (
                <>
                  <span className="sticker" style={{ top: -80, left: '6%', '--r': '-5deg', animationDelay: '-.6s' } as CSSProperties}>Chainlink BNB/USD</span>
                  <span className="sticker" style={{ top: -36, right: '2%', '--r': '8deg', animationDelay: '-3s' } as CSSProperties}>120 s</span>
                </>
              )}
              {i === 3 && (
                <span className="sticker" style={{ top: -76, right: '-10%', '--r': '6deg', animationDelay: '-1.8s' } as CSSProperties}><L zh="可自行公开" en="self-reveal" /></span>
              )}
            </div>
          ))}
        </div>

        <div className="rail-bar" aria-hidden>
          <div className="wrap">
            {PHRASES.map((_, i) => (
              <i key={i}><b /></i>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
