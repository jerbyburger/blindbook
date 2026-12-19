import type { Metadata } from 'next';

import { L } from '@/components/Text';
import { NETWORK_LABEL, NETWORK_LABEL_ZH } from '@/lib/config';

import Trade from './Trade';

export const metadata: Metadata = { title: '交易 · Trade' };

export default function TradePage() {
  return (
    <div className="app">
      <div className="wrap">
        <span className="eyebrow">
          <L zh={`${NETWORK_LABEL_ZH} · 密封批次 · 演示代币`} en={`${NETWORK_LABEL} · sealed batch · demo tokens`} />
        </span>
        <h1 className="h-lg" style={{ margin: '18px 0 32px' }}>
          <L zh={<>密封<span className="accent">交易。</span></>} en={<>Trade <span className="accent">sealed.</span></>} />
        </h1>
        <Trade />
      </div>
    </div>
  );
}
