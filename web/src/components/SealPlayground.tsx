'use client';

import { useEffect, useRef, useState } from 'react';
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js';
import { parseUnits, type Address } from 'viem';

import { useT } from '@/lib/i18n';
import { orderCommitment, randomSalt, sealOrder } from '@/lib/seal';

const DEMO_TRADER: Address = '0x000000000000000000000000000000000000bEEF';

/**
 * Real sealing, in your browser: every change seals the order again with ML-KEM-768 + AES-256-GCM to a key made on
 * this page (the app uses Encryptic's settlement key instead). The output is random each time, so the same order never
 * looks the same twice.
 */
export default function SealPlayground() {
  const t = useT();
  const [buy, setBuy] = useState(true);
  const [size, setSize] = useState(5);
  const [limit, setLimit] = useState(452);
  const out = useRef<HTMLDivElement>(null);
  const key = useRef<Uint8Array | null>(null);

  useEffect(() => {
    const el = out.current;
    if (!el) return;
    let raf = 0;
    let cancelled = false;
    (async () => {
      key.current ??= ml_kem768.keygen().publicKey;
      const order = {
        isBuy: buy,
        size: parseUnits(size.toFixed(2), 18),
        limitPrice: parseUnits(limit.toFixed(0), 8),
        salt: randomSalt(),
      };
      const sealed = await sealOrder(key.current, DEMO_TRADER, order);
      if (cancelled) return;
      const bytes = (sealed.length - 2) / 2;
      const final = [
        `fingerprint  ${orderCommitment(DEMO_TRADER, order)}`,
        `sealed       ${sealed.slice(0, 66)}…`,
        `             ${sealed.slice(66, 130)}…`,
        `size         ${bytes} B (ML-KEM-768 1088 B + AES-GCM)`,
      ];
      const start = performance.now();
      const frame = (now: number) => {
        const k = Math.min(1, (now - start) / 420);
        el.textContent = final
          .map((line) => line.split('').map((c, i) => (i > 12 && i / line.length > k && c !== ' ' ? '0123456789abcdef'[(Math.random() * 16) | 0] : c)).join(''))
          .join('\n');
        if (k < 1) raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    })();
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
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
          <input id="pg-limit" type="range" min={350} max={550} step={1} value={limit} onChange={(e) => setLimit(Number(e.target.value))} />
        </div>
      </div>
      <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="mono muted" style={{ marginBottom: 18 }}>{t('验证者、机器人和区块浏览器看到的内容', 'What validators, bots and explorers see')}</div>
        <div className="cbox" ref={out} style={{ whiteSpace: 'pre-wrap', flex: 1 }} aria-label="Sealed order" />
        <p className="muted" style={{ fontSize: 14, marginBottom: 0 }}>
          {t(
            '这是真实的加密，就在你的浏览器里运行。改动任何一项，整笔订单都会重新密封，连买还是卖都看不出来。',
            'This is real encryption, running in your browser. Change anything and the whole order is sealed again; you cannot even tell buy from sell.',
          )}
        </p>
      </div>
    </div>
  );
}
