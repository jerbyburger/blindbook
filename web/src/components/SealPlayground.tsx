'use client';

import { useEffect, useRef, useState } from 'react';

const HEX = '0123456789abcdef';
const rand = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => HEX[b & 15]).join('');

/**
 * Shows what leaves your browser: every change makes fresh ciphertext (FHE encryption is randomized, so the same
 * order never looks the same twice). The handles here are random stand-ins; the real encryption runs in /trade.
 */
export default function SealPlayground() {
  const [buy, setBuy] = useState(true);
  const [size, setSize] = useState(5);
  const [limit, setLimit] = useState(712);
  const out = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = out.current;
    if (!el) return;
    const final = [`side   0x${rand(64)}`, `size   0x${rand(64)}`, `limit  0x${rand(64)}`, `proof  ${rand(16)}… (262 bytes)`];
    let raf = 0;
    const start = performance.now();
    const frame = (t: number) => {
      const k = Math.min(1, (t - start) / 420);
      el.textContent = final
        .map((line) => line.split('').map((c, i) => (i > 6 && i / line.length > k && c !== ' ' ? HEX[(Math.random() * 16) | 0] : c)).join(''))
        .join('\n');
      if (k < 1) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [buy, size, limit]);

  return (
    <div className="grid-2">
      <div className="card">
        <div className="mono muted" style={{ marginBottom: 18 }}>What you type</div>
        <div className="side-toggle" style={{ marginBottom: 22 }}>
          <button className={`buy${buy ? ' on' : ''}`} onClick={() => setBuy(true)}>Buy</button>
          <button className={`sell${!buy ? ' on' : ''}`} onClick={() => setBuy(false)}>Sell</button>
        </div>
        <div className="field">
          <label htmlFor="pg-size">Size</label>
          <span className="val">{size.toFixed(2)} BNB</span>
          <input id="pg-size" type="range" min={0.1} max={50} step={0.1} value={size} onChange={(e) => setSize(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="pg-limit">Limit price</label>
          <span className="val">${limit.toFixed(0)} / BNB</span>
          <input id="pg-limit" type="range" min={600} max={800} step={1} value={limit} onChange={(e) => setLimit(Number(e.target.value))} />
        </div>
      </div>
      <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="mono muted" style={{ marginBottom: 18 }}>What validators, bots and explorers see</div>
        <div className="cbox" ref={out} style={{ whiteSpace: 'pre-wrap', flex: 1 }} aria-label="Encrypted order handles" />
        <p className="muted" style={{ fontSize: 14, marginBottom: 0 }}>
          Change anything and the whole order re-encrypts. Even buy vs. sell is hidden: the contract computes both
          branches for every order. Stand-in values here; the{' '}
          <a href="/trade" style={{ textDecoration: 'underline' }}>app&apos;s self-test</a> encrypts for real through Zama&apos;s relayer.
        </p>
      </div>
    </div>
  );
}
