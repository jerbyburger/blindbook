import { defineChain, type Address } from 'viem';

/** Which BNB chain the app talks to: 'bsc' (mainnet, default) or 'bscTestnet'. */
export const NETWORK: 'bsc' | 'bscTestnet' = process.env.NEXT_PUBLIC_NETWORK === 'bscTestnet' ? 'bscTestnet' : 'bsc';
export const isMainnet = NETWORK === 'bsc';

const bscMainnet = defineChain({
  id: 56,
  name: 'BNB Smart Chain',
  nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 },
  rpcUrls: { default: { http: [process.env.NEXT_PUBLIC_BSC_RPC_URL || 'https://bsc-dataseed.bnbchain.org'] } },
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
export const chainIdHex = `0x${chain.id.toString(16)}`;
export const NETWORK_LABEL = isMainnet ? 'BSC mainnet' : 'BSC testnet';
export const NETWORK_LABEL_ZH = isMainnet ? 'BSC 主网' : 'BSC 测试网';

const addr = (v: string | undefined) => (v && /^0x[0-9a-fA-F]{40}$/.test(v) ? (v as Address) : undefined);

/**
 * Deployed contracts per network. Switching networks is one setting (NEXT_PUBLIC_NETWORK);
 * the NEXT_PUBLIC_*_ADDRESS env vars still override these if set.
 */
const DEPLOYMENTS: Record<'bsc' | 'bscTestnet', Partial<Record<'pool' | 'base' | 'quote' | 'oracle', Address>>> = {
  bsc: {
    pool: '0xE2933f205580692BB945B275629470CCB7efd6C8',
    base: '0xF74779966cCEDbd703E9EBF87Ec91D475097E5B7',
    quote: '0x5990d35E71067DcAC76ED42447275c8f719ce82F',
    oracle: '0x9eDB0711f0412E98338639711c7B254a64152778',
  },
  // Same deployer and nonces on both chains, so the addresses match mainnet.
  bscTestnet: {
    pool: '0xE2933f205580692BB945B275629470CCB7efd6C8',
    base: '0xF74779966cCEDbd703E9EBF87Ec91D475097E5B7',
    quote: '0x5990d35E71067DcAC76ED42447275c8f719ce82F',
    oracle: '0x9eDB0711f0412E98338639711c7B254a64152778',
  },
};

const d = DEPLOYMENTS[NETWORK];
export const contracts = {
  pool: addr(process.env.NEXT_PUBLIC_POOL_ADDRESS) ?? d.pool,
  base: addr(process.env.NEXT_PUBLIC_BASE_ADDRESS) ?? d.base,
  quote: addr(process.env.NEXT_PUBLIC_QUOTE_ADDRESS) ?? d.quote,
  oracle: addr(process.env.NEXT_PUBLIC_ORACLE_ADDRESS) ?? d.oracle,
};

export const isDeployed = Boolean(contracts.pool && contracts.base && contracts.quote && contracts.oracle);

// Units: cBNB 3 decimals (1 unit = 0.001 BNB); cUSDT 6 decimals.
// Price = cUSDT units per 1 cBNB unit, so $700/BNB -> 700_000.
export const BASE_DECIMALS = 3;
export const QUOTE_DECIMALS = 6;

export const SETTLE_CHUNK = 4; // ~37% of the per-tx HCU cap in tests
