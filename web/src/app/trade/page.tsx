import type { Metadata } from 'next';

import Trade from './Trade';

export const metadata: Metadata = { title: 'Trade (BSC testnet)' };

export default function TradePage() {
  return <Trade />;
}
