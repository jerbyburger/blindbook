import type { Metadata } from 'next';

import { NETWORK_LABEL } from '@/lib/config';

import Trade from './Trade';

export const metadata: Metadata = { title: 'Trade' };

export default function TradePage() {
  return (
    <div className="app">
      <div className="wrap">
        <span className="eyebrow">{NETWORK_LABEL} · sealed batch · demo tokens</span>
        <h1 className="h-lg" style={{ margin: '18px 0 32px' }}>
          Trade <span className="accent">sealed.</span>
        </h1>
        <Trade />
      </div>
    </div>
  );
}
