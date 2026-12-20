// End-to-end check of the BlindBook flow on a local Hardhat node (npx hardhat node in /contracts):
// seal orders in "the browser", place them, let the keeper close + open + reveal + settle, check balances.
// Run: npx tsx scripts/e2e-local.ts   (after `npx hardhat compile` in /contracts)
import { readFileSync } from 'node:fs';

import { createPublicClient, createWalletClient, defineChain, http, parseEther, parseUnits, toHex, type Abi, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

import { runKeeper } from '../src/lib/keeper';
import { orderCommitment, randomSalt, sealKeysFromSeed, sealOrder } from '../src/lib/seal';

const local = defineChain({
  id: 31337,
  name: 'local',
  nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
  rpcUrls: { default: { http: ['http://127.0.0.1:8545'] } },
});
// Hardhat's well-known public test accounts.
const KEYS: Hex[] = [
  '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80',
  '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d',
  '0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a',
  '0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6',
];
const art = (p: string) => JSON.parse(readFileSync(new URL(`../../contracts/artifacts/contracts/${p}`, import.meta.url), 'utf8'));
const A = {
  token: art('DemoToken.sol/DemoToken.json'),
  feed: art('oracle/MockAggregator.sol/MockAggregator.json'),
  pool: art('BlindBook.sol/BlindBook.json'),
};

const pub = createPublicClient({ chain: local, transport: http() });
const wal = (k: Hex) => createWalletClient({ chain: local, transport: http(), account: privateKeyToAccount(k) });
const [deployer, alice, bob, keeper] = KEYS.map(wal);

async function deploy(a: { abi: Abi; bytecode: Hex }, args: unknown[]) {
  const hash = await deployer.deployContract({ abi: a.abi, bytecode: a.bytecode, args });
  return (await pub.waitForTransactionReceipt({ hash })).contractAddress!;
}
async function tx(w: ReturnType<typeof wal>, address: Hex, abi: Abi, functionName: string, args: unknown[] = []) {
  const hash = await w.writeContract({ address, abi, functionName, args });
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== 'success') throw new Error(`${functionName} reverted`);
}
const read = (address: Hex, abi: Abi, functionName: string, args: unknown[] = []) =>
  pub.readContract({ address, abi, functionName, args }) as Promise<bigint>;

const seed = toHex(crypto.getRandomValues(new Uint8Array(64)));
const { publicKey } = sealKeysFromSeed(seed);

const base = await deploy(A.token, ['BlindBook BNB', 'bBNB', parseEther('10')]);
const quote = await deploy(A.token, ['BlindBook USD', 'bUSD', parseEther('5000')]);
const feed = await deploy(A.feed, [450_00000000n]);
const pool = await deploy(A.pool, [base, quote, feed, 120n, 300n, toHex(publicKey)]);
console.log('deployed pool', pool);

for (const [w, token, isBase, amt] of [
  [alice, quote, false, parseEther('1000')],
  [bob, base, true, parseEther('2')],
] as const) {
  await tx(w, token, A.token.abi, 'faucet');
  await tx(w, token, A.token.abi, 'approve', [pool, amt]);
  await tx(w, pool, A.pool.abi, 'deposit', [isBase, amt]);
}

const sealKey = (await pub.readContract({ address: pool, abi: A.pool.abi, functionName: 'sealKey' })) as Hex;
for (const [w, isBuy, limit] of [
  [alice, true, '460'],
  [bob, false, '440'],
] as const) {
  const o = { isBuy, size: parseEther('1.5'), limitPrice: parseUnits(limit, 8), salt: randomSalt() };
  const sealed = await sealOrder(Buffer.from(sealKey.slice(2), 'hex'), w.account.address, o);
  await tx(w, pool, A.pool.abi, 'placeOrder', [orderCommitment(w.account.address, o), sealed]);
  console.log(`${isBuy ? 'buy' : 'sell'} sealed, ${(sealed.length - 2) / 2} bytes on-chain`);
}

console.log('keeper before close:', await runKeeper({ pool, chain: local, keeperKey: KEYS[3], seed }));
await pub.request({ method: 'evm_increaseTime' as never, params: [121] as never });
await pub.request({ method: 'evm_mine' as never, params: [] as never });
await tx(deployer, feed, A.feed.abi, 'setAnswer', [450_00000000n]); // keep the mock price fresh
const r = await runKeeper({ pool, chain: local, keeperKey: KEYS[3], seed });
console.log('keeper after close:', r.note ?? 'ok', r.did.map((d) => d.split(' ')[0]));

const aBase = await read(pool, A.pool.abi, 'baseBalance', [alice.account.address]);
const aQuote = await read(pool, A.pool.abi, 'quoteBalance', [alice.account.address]);
const bBase = await read(pool, A.pool.abi, 'baseBalance', [bob.account.address]);
const bQuote = await read(pool, A.pool.abi, 'quoteBalance', [bob.account.address]);
const ok = aBase === parseEther('1.5') && aQuote === parseEther('325') && bBase === parseEther('0.5') && bQuote === parseEther('675');
console.log({ aliceBNB: aBase, aliceUSD: aQuote, bobBNB: bBase, bobUSD: bQuote, epoch: await read(pool, A.pool.abi, 'currentEpoch') });
console.log(ok ? 'E2E PASS' : 'E2E FAIL');
void keeper;
process.exit(ok ? 0 : 1);
