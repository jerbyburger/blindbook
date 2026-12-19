import { defineChain, type Address } from 'viem';

export const bscTestnet = defineChain({
  id: 97,
  name: 'BNB Smart Chain Testnet',
  nativeCurrency: { name: 'tBNB', symbol: 'tBNB', decimals: 18 },
  rpcUrls: {
    default: { http: [process.env.NEXT_PUBLIC_BSC_RPC_URL || 'https://data-seed-prebsc-1-s1.bnbchain.org:8545'] },
  },
  blockExplorers: { default: { name: 'BscScan', url: 'https://testnet.bscscan.com' } },
  testnet: true,
});

const addr = (v: string | undefined) => (v && /^0x[0-9a-fA-F]{40}$/.test(v) ? (v as Address) : undefined);

/** Filled in after `npm run deploy:bscTestnet` in /contracts (see README). */
export const contracts = {
  pool: addr(process.env.NEXT_PUBLIC_POOL_ADDRESS),
  base: addr(process.env.NEXT_PUBLIC_BASE_ADDRESS),
  quote: addr(process.env.NEXT_PUBLIC_QUOTE_ADDRESS),
  oracle: addr(process.env.NEXT_PUBLIC_ORACLE_ADDRESS),
};

export const isDeployed = Boolean(contracts.pool && contracts.base && contracts.quote && contracts.oracle);

// Units: cBNB 3 decimals (1 unit = 0.001 BNB); cUSDT 6 decimals.
// Price = cUSDT units per 1 cBNB unit, so $700/BNB -> 700_000.
export const BASE_DECIMALS = 3;
export const QUOTE_DECIMALS = 6;

export const SETTLE_CHUNK = 4; // ~37% of the per-tx HCU cap in tests
