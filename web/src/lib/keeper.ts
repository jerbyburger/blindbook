// Server-only: advances an Encryptic round. Closes it when time is up, opens the sealed orders
// with the settlement key, reveals them on-chain and settles. Every step is idempotent, so
// several callers (the cron job, the trade page) can run it at once.
import { createPublicClient, createWalletClient, http, type Address, type Chain, type Hex } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

import { poolAbi, PHASE } from './abi';
import { chain, contracts } from './config';
import { openOrder, orderCommitment, sealKeysFromSeed } from './seal';

export type KeeperResult = { epoch: string; did: string[]; note?: string };

export type KeeperOptions = { pool?: Address; chain?: Chain; keeperKey?: Hex; seed?: string };

/** Defaults come from the site config and the server env (KEEPER_PRIVATE_KEY, SEAL_SEED). */
export async function runKeeper(opts: KeeperOptions = {}): Promise<KeeperResult> {
  const keeperKey = opts.keeperKey ?? (process.env.KEEPER_PRIVATE_KEY as Hex | undefined);
  const seed = opts.seed ?? process.env.SEAL_SEED;
  const pool = opts.pool ?? contracts.pool;
  const net = opts.chain ?? chain;
  if (!pool) return { epoch: '-', did: [], note: 'pool not deployed' };
  if (!keeperKey || !seed) return { epoch: '-', did: [], note: 'KEEPER_PRIVATE_KEY / SEAL_SEED not set' };

  const account = privateKeyToAccount(keeperKey);
  const transport = http(net.rpcUrls.default.http[0]);
  const pub = createPublicClient({ chain: net, transport });
  const wallet = createWalletClient({ chain: net, transport, account });
  const did: string[] = [];

  const send = async (functionName: 'close' | 'settle' | 'reveal', args: readonly unknown[]) => {
    // Simulate first: if another caller already did this step, skip instead of wasting gas.
    const { request } = await pub.simulateContract({
      address: pool,
      abi: poolAbi,
      functionName,
      args,
      account,
    } as Parameters<typeof pub.simulateContract>[0]);
    const hash = await wallet.writeContract(request as Parameters<typeof wallet.writeContract>[0]);
    await pub.waitForTransactionReceipt({ hash, timeout: 20_000 });
    did.push(`${functionName} ${hash}`);
  };

  let id = await pub.readContract({ address: pool, abi: poolAbi, functionName: 'currentEpoch' });
  let [endTime, revealDeadline, , phase, liveOrders, revealed] = await pub.readContract({
    address: pool,
    abi: poolAbi,
    functionName: 'epochs',
    args: [id],
  });
  const now = (await pub.getBlock()).timestamp; // chain time, not the server clock

  if (phase === PHASE.Open) {
    // Empty rounds roll over by themselves on the next order; only close rounds with orders.
    if (liveOrders === 0 || now < endTime) return { epoch: id.toString(), did, note: 'round open' };
    try {
      await send('close', []);
    } catch (e) {
      return { epoch: id.toString(), did, note: `close skipped: ${(e as Error).message.split('\n')[0]}` };
    }
    [endTime, revealDeadline, , phase, liveOrders, revealed] = await pub.readContract({
      address: pool,
      abi: poolAbi,
      functionName: 'epochs',
      args: [id],
    });
  }
  if (phase !== PHASE.Reveal) {
    id = await pub.readContract({ address: pool, abi: poolAbi, functionName: 'currentEpoch' });
    return { epoch: id.toString(), did, note: 'nothing to settle' };
  }

  // Open every sealed order that is not revealed yet.
  const { secretKey } = sealKeysFromSeed(seed);
  const count = await pub.readContract({ address: pool, abi: poolAbi, functionName: 'orderCount', args: [id] });
  const batch = { idx: [] as bigint[], isBuy: [] as boolean[], size: [] as bigint[], limit: [] as bigint[], salt: [] as Hex[] };
  for (let i = 0n; i < count; i++) {
    const o = await pub.readContract({ address: pool, abi: poolAbi, functionName: 'orderAt', args: [id, i] });
    if (o.revealed || /^0x0+$/.test(o.commitment)) continue;
    const sealed = await pub.readContract({ address: pool, abi: poolAbi, functionName: 'sealedOrderAt', args: [id, i] });
    const plain = await openOrder(secretKey, sealed);
    if (!plain || orderCommitment(o.trader, plain) !== o.commitment) continue; // garbage or mismatched: skip
    batch.idx.push(i);
    batch.isBuy.push(plain.isBuy);
    batch.size.push(plain.size);
    batch.limit.push(plain.limitPrice);
    batch.salt.push(plain.salt);
  }
  if (batch.idx.length > 0) {
    await send('reveal', [id, batch.idx, batch.isBuy, batch.size, batch.limit, batch.salt]);
    revealed += batch.idx.length;
  }

  if (revealed >= liveOrders || now >= revealDeadline) {
    try {
      await send('settle', [id]);
    } catch (e) {
      return { epoch: id.toString(), did, note: `settle skipped: ${(e as Error).message.split('\n')[0]}` };
    }
  } else {
    return { epoch: id.toString(), did, note: 'waiting for reveals' };
  }
  return { epoch: id.toString(), did };
}
