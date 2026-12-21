import { defineChain, fallback, http, type Address, type Chain } from 'viem';

/** Which BNB chain the app talks to: 'bsc' (mainnet, default) or 'bscTestnet'. */
export const NETWORK: 'bsc' | 'bscTestnet' = process.env.NEXT_PUBLIC_NETWORK === 'bscTestnet' ? 'bscTestnet' : 'bsc';
export const isMainnet = NETWORK === 'bsc';

const bscMainnet = defineChain({
  id: 56,
  name: 'BNB Smart Chain',
  nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
  // BNB Chain's own bsc-dataseed now refuses browser requests (CORS) and some servers (403), so use public
  // endpoints that allow both; NEXT_PUBLIC_BSC_RPC_URL, if set, is tried first.
  rpcUrls: { default: { http: [...(process.env.NEXT_PUBLIC_BSC_RPC_URL ? [process.env.NEXT_PUBLIC_BSC_RPC_URL] : []), 'https://bsc-rpc.publicnode.com', 'https://bsc.blockrazor.xyz', 'https://1rpc.io/bnb'] } },
  blockExplorers: { default: { name: 'BscScan', url: 'https://bscscan.com' } },
});

const bscTestnet = defineChain({
  id: 97,
  name: 'BNB Smart Chain Testnet',
  nativeCurrency: { name: 'tBNB', symbol: 'tBNB', decimals: 18 },
  rpcUrls: {
    default: { http: [process.env.NEXT_PUBLIC_BSC_RPC_URL || 'https://data-seed-prebsc-1-s1.bnbchain.org:8545'] },
  },
  blockExplorers: { default: { name: 'BscScan', url: 'https://testnet.bscscan.com' } },
  testnet: true,
});

export const chain = isMainnet ? bscMainnet : bscTestnet;

/** Read transport that moves to the next RPC endpoint when one fails. */
export const rpcTransport = (net: Chain = chain) => fallback(net.rpcUrls.default.http.map((u) => http(u)));
export const chainIdHex = `0x${chain.id.toString(16)}`;
export const NETWORK_LABEL = isMainnet ? 'BSC mainnet' : 'BSC testnet';
export const NETWORK_LABEL_ZH = isMainnet ? 'BSC 主网' : 'BSC 测试网';

const addr = (v: string | undefined) => (v && /^0x[0-9a-fA-F]{40}$/.test(v) ? (v as Address) : undefined);

/**
 * Encryptic deployments per network. Switching networks is one setting (NEXT_PUBLIC_NETWORK);
 * the NEXT_PUBLIC_*_ADDRESS env vars still override these if set.
 */
const DEPLOYMENTS: Record<'bsc' | 'bscTestnet', Partial<Record<'pool' | 'base' | 'quote', Address>>> = {
  bsc: {
    pool: '0x5E991019404466B3ec840a6cF7dB4516FFCACb9e',
    base: '0xeDF5f423F4EC9fA1AC2DD503da9E29B8aE3459e3',
    quote: '0x762Fad4A2Bc2AeE8b6C4d0F4f02FD347EB221Cf8',
  },
  bscTestnet: {},
};

const d = DEPLOYMENTS[NETWORK];
export const contracts = {
  pool: addr(process.env.NEXT_PUBLIC_POOL_ADDRESS) ?? d.pool,
  base: addr(process.env.NEXT_PUBLIC_BASE_ADDRESS) ?? d.base,
  quote: addr(process.env.NEXT_PUBLIC_QUOTE_ADDRESS) ?? d.quote,
};

export const isDeployed = Boolean(contracts.pool && contracts.base && contracts.quote);

// Demo tokens have 18 decimals. Prices use Chainlink's 8 decimals (USD per 1 BNB).
export const TOKEN_DECIMALS = 18;
export const PRICE_DECIMALS = 8;
