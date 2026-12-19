'use client';

import { useEffect, useRef, useState } from 'react';

import { useT } from '@/lib/i18n';

const HEX = '0123456789abcdef';
const rand = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => HEX[b & 15]).join('');

/**
 * Shows what leaves your browser: every change makes fresh ciphertext (FHE encryption is randomized, so the same
 * order never looks the same twice). The handles here are random stand-ins; the real encryption runs in /trade.
 */
export default function SealPlayground() {
  const t = useT();
  const [buy, setBuy] = useState(true);
  const [size, setSize] = useState(5);
  const [limit, setLimit] = useState(712);
  const out = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = out.current;
    if (!el) return;
    const final = [`side   0x${rand(64)}`, `size   0x${rand(64)}`, `limit  0x${rand(64)}`, `proof  ${rand(16)}… (262 B)`];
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
        <div className="mono muted" style={{ marginBottom: 18 }}>{t('你输入的内容', 'What you type')}</div>
        <div className="side-toggle" style={{ marginBottom: 22 }}>
          <button className={`buy${buy ? ' on' : ''}`} onClick={() => setBuy(true)}>{t('买入', 'Buy')}</button>
          <button className={`sell${!buy ? ' on' : ''}`} onClick={() => setBuy(false)}>{t('卖出', 'Sell')}</button>
        </div>
        <div className="field">
          <label htmlFor="pg-size">{t('数量', 'Size')}</label>
          <span className="val">{size.toFixed(2)} BNB</span>
          <input id="pg-size" type="range" min={0.1} max={50} step={0.1} value={size} onChange={(e) => setSize(Number(e.target.value))} />
        </div>
        <div className="field">
          <label htmlFor="pg-limit">{t('限价', 'Limit price')}</label>
          <span className="val">${limit.toFixed(0)} / BNB</span>
          <input id="pg-limit" type="range" min={600} max={800} step={1} value={limit} onChange={(e) => setLimit(Number(e.target.value))} />
        </div>
      </div>
      <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="mono muted" style={{ marginBottom: 18 }}>{t('验证者、机器人和区块浏览器看到的内容', 'What validators, bots and explorers see')}</div>
        <div className="cbox" ref={out} style={{ whiteSpace: 'pre-wrap', flex: 1 }} aria-label="Encrypted order handles" />
        <p className="muted" style={{ fontSize: 14, marginBottom: 0 }}>
          {t(
            '改动任何一项，整笔订单都会重新加密。连买还是卖都被隐藏：合约会为每笔订单同时计算两条分支。这里显示的是示意值；',
            'Change anything and the whole order re-encrypts. Even buy vs. sell is hidden: the contract computes both branches for every order. Stand-in values here; the ',
          )}
          <a href="/trade" style={{ textDecoration: 'underline' }}>{t('应用里的加密自检', 'app’s self-test')}</a>
          {t('会通过 Zama 中继器进行真实加密。', ' encrypts for real through Zama’s relayer.')}
        </p>
      </div>
    </div>
  );
}
