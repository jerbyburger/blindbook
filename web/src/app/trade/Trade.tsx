'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  parseUnits,
  formatUnits,
  type Address,
  type Hex,
  type WalletClient,
} from 'viem';

import { PHASES, oracleAbi, poolAbi, tokenAbi } from '@/lib/abi';
import { BASE_DECIMALS, QUOTE_DECIMALS, SETTLE_CHUNK, bscTestnet, contracts, isDeployed } from '@/lib/config';
import { decryptMine, encrypt } from '@/lib/fhe';

import SelfTest from './SelfTest';

type Eip1193 = { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> };
declare global {
  interface Window {
    ethereum?: Eip1193;
  }
}

type EpochView = { id: bigint; endTime: number; price: bigint; phase: number; orders: bigint; mine: boolean };

// $ per BNB -> cUSDT units per cBNB unit: (usd * 1e6) / 1e3
const usdPerBnbToUnits = (usd: string) => parseUnits(usd || '0', QUOTE_DECIMALS - BASE_DECIMALS);
const unitsToUsdPerBnb = (u: bigint) => formatUnits(u, QUOTE_DECIMALS - BASE_DECIMALS);

export default function Trade() {
  const publicClient = useMemo(() => createPublicClient({ chain: bscTestnet, transport: http() }), []);
  const [wallet, setWallet] = useState<WalletClient>();
  const [account, setAccount] = useState<Address>();
  const [epoch, setEpoch] = useState<EpochView>();
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [bal, setBal] = useState<{ base: bigint; quote: bigint; fill?: bigint }>();

  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [size, setSize] = useState('0.05');
  const [limit, setLimit] = useState('720');
  const [depAsset, setDepAsset] = useState<'base' | 'quote'>('quote');
  const [depAmt, setDepAmt] = useState('50');

  const say = (m: string) => setLog((l) => [`${new Date().toLocaleTimeString()}  ${m}`, ...l].slice(0, 60));

  useEffect(() => {
    const tick = () => setNow(Math.floor(Date.now() / 1000));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  const refresh = useCallback(async () => {
    if (!isDeployed) return;
    const pool = contracts.pool!;
    const id = await publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'currentEpoch' });
    const [e, orders, mid] = await Promise.all([
      publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'epochs', args: [id] }),
      publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'orderCount', args: [id] }),
      publicClient.readContract({ address: contracts.oracle!, abi: oracleAbi, functionName: 'midPrice' }),
    ]);
    const mine = account
      ? await publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'hasOrder', args: [id, account] })
      : false;
    setEpoch({ id, endTime: Number(e[0]), price: e[1] || mid, phase: e[2], orders, mine });
  }, [publicClient, account]);

  useEffect(() => {
    refresh().catch((err) => say(`read failed: ${String(err).slice(0, 120)}`));
    const t = setInterval(() => refresh().catch(() => {}), 8000);
    return () => clearInterval(t);
  }, [refresh]);

  async function connect() {
    if (!window.ethereum) return say('No browser wallet found. Install MetaMask or Rabby.');
    const [addr] = (await window.ethereum.request({ method: 'eth_requestAccounts' })) as Address[];
    try {
      await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: '0x61' }] });
    } catch {
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: '0x61',
            chainName: bscTestnet.name,
            nativeCurrency: bscTestnet.nativeCurrency,
            rpcUrls: bscTestnet.rpcUrls.default.http,
            blockExplorerUrls: [bscTestnet.blockExplorers.default.url],
          },
        ],
      });
    }
    setWallet(createWalletClient({ account: addr, chain: bscTestnet, transport: custom(window.ethereum) }));
    setAccount(addr);
    say(`connected ${addr}`);
  }

  async function run(label: string, fn: () => Promise<Hex | void>) {
    setBusy(true);
    say(`${label}…`);
    try {
      const hash = await fn();
      if (hash) {
        say(`${label}: sent ${hash.slice(0, 10)}…`);
        await publicClient.waitForTransactionReceipt({ hash });
      }
      say(`${label}: done`);
      await refresh();
    } catch (err) {
      say(`${label} failed: ${(err as Error).message.split('\n')[0]}`);
    } finally {
      setBusy(false);
    }
  }

  const w = () => {
    if (!wallet || !account) throw new Error('connect a wallet first');
    return { wallet, account };
  };

  const faucet = (which: 'base' | 'quote') =>
    run(`faucet ${which === 'base' ? 'cBNB' : 'cUSDT'}`, async () => {
      const { wallet, account } = w();
      return wallet.writeContract({
        address: contracts[which]!,
        abi: tokenAbi,
        functionName: 'faucet',
        account,
        chain: bscTestnet,
      });
    });

  const enable = () =>
    run('allow pool to pull deposits', async () => {
      const { wallet, account } = w();
      for (const which of ['base', 'quote'] as const) {
        const ok = await publicClient.readContract({
          address: contracts[which]!,
          abi: tokenAbi,
          functionName: 'isOperator',
          args: [account, contracts.pool!],
        });
        if (ok) continue;
        const h = await wallet.writeContract({
          address: contracts[which]!,
          abi: tokenAbi,
          functionName: 'setOperator',
          args: [contracts.pool!, true],
          account,
          chain: bscTestnet,
        });
        await publicClient.waitForTransactionReceipt({ hash: h });
      }
    });

  const moveFunds = (kind: 'deposit' | 'withdraw') =>
    run(`${kind} ${depAmt} ${depAsset === 'base' ? 'BNB' : 'USDT'} (amount encrypted)`, async () => {
      const { wallet, account } = w();
      const isBase = depAsset === 'base';
      const amount = parseUnits(depAmt, isBase ? BASE_DECIMALS : QUOTE_DECIMALS);
      const { handles, inputProof } = await encrypt(publicClient, contracts.pool!, account, [
        { type: 'euint64', value: amount },
      ]);
      return wallet.writeContract({
        address: contracts.pool!,
        abi: poolAbi,
        functionName: kind,
        args: [isBase, handles[0], inputProof],
        account,
        chain: bscTestnet,
      });
    });

  const place = () =>
    run('place sealed order', async () => {
      const { wallet, account } = w();
      const { handles, inputProof } = await encrypt(publicClient, contracts.pool!, account, [
        { type: 'ebool', value: side === 'buy' },
        { type: 'euint64', value: parseUnits(size, BASE_DECIMALS) },
        { type: 'euint64', value: usdPerBnbToUnits(limit) },
      ]);
      say(`ciphertext handles: ${handles.map((h) => h.slice(0, 12) + '…').join(', ')}`);
      return wallet.writeContract({
        address: contracts.pool!,
        abi: poolAbi,
        functionName: 'placeOrder',
        args: [handles[0], handles[1], handles[2], inputProof],
        account,
        chain: bscTestnet,
      });
    });

  const settle = () =>
    run('settle epoch', async () => {
      const { wallet, account } = w();
      const pool = contracts.pool!;
      const id = await publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'currentEpoch' });
      let e = await publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'epochs', args: [id] });
      if (e[2] === 0) {
        const h = await wallet.writeContract({ address: pool, abi: poolAbi, functionName: 'close', account, chain: bscTestnet });
        await publicClient.waitForTransactionReceipt({ hash: h });
        say(`epoch ${id} closed`);
      }
      for (let i = 0; i < 40; i++) {
        e = await publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'epochs', args: [id] });
        if (e[2] === 3) break;
        const h = await wallet.writeContract({
          address: pool,
          abi: poolAbi,
          functionName: 'settleStep',
          args: [id, SETTLE_CHUNK],
          account,
          chain: bscTestnet,
        });
        await publicClient.waitForTransactionReceipt({ hash: h });
        say(`epoch ${id}: ${PHASES[e[2]]} chunk done`);
      }
    });

  const reveal = () =>
    run('decrypt my balances (wallet signature)', async () => {
      const { wallet, account } = w();
      const pool = contracts.pool!;
      const [b, q] = await publicClient.readContract({
        address: pool,
        abi: poolAbi,
        functionName: 'confidentialBalances',
        args: [account],
      });
      const handles: Hex[] = [b, q];
      const last = await publicClient.readContract({
        address: pool,
        abi: poolAbi,
        functionName: 'lastOrderEpochPlusOne',
        args: [account],
      });
      let fillHandle: Hex | undefined;
      if (last > 0n) {
        const id = last - 1n;
        const n = await publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'orderCount', args: [id] });
        for (let i = 0n; i < n; i++) {
          const o = await publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'orderAt', args: [id, i] });
          if (o[0].toLowerCase() === account.toLowerCase()) fillHandle = o[4];
        }
      }
      if (fillHandle) handles.push(fillHandle);
      const [base, quote, fill] = await decryptMine(publicClient, wallet, pool, handles);
      setBal({ base, quote, fill: fillHandle ? fill : undefined });
    });

  if (!isDeployed) {
    return (
      <main style={{ padding: '48px 0' }}>
        <div className="notice">
          Contracts are not deployed yet. Deploy with <span className="mono">npm run deploy:bscTestnet</span> in{' '}
          <span className="mono">contracts/</span>, then set the <span className="mono">NEXT_PUBLIC_*_ADDRESS</span>{' '}
          variables (see README).
        </div>
        <SelfTest />
      </main>
    );
  }

  const left = epoch ? Math.max(0, epoch.endTime - now) : 0;
  const canClose = epoch && epoch.phase === 0 && left === 0;

  return (
    <main style={{ padding: '32px 0' }}>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 20 }}>
        <h2 style={{ margin: 0 }}>cBNB / cUSDT · sealed batch</h2>
        {account ? (
          <span className="mono">{account}</span>
        ) : (
          <button className="btn" onClick={connect}>
            Connect wallet
          </button>
        )}
      </div>

      <div className="grid">
        <div className="card">
          <h3>Current epoch</h3>
          {epoch ? (
            <table>
              <tbody>
                <tr><td>Epoch</td><td className="mono">#{epoch.id.toString()}</td></tr>
                <tr><td>Phase</td><td>{PHASES[epoch.phase]}</td></tr>
                <tr><td>Closes in</td><td>{epoch.phase === 0 ? `${left}s` : '—'}</td></tr>
                <tr><td>Sealed orders</td><td>{epoch.orders.toString()} (contents encrypted)</td></tr>
                <tr><td>Reference mid</td><td>${unitsToUsdPerBnb(epoch.price)} / BNB</td></tr>
                <tr><td>You have an order</td><td>{epoch.mine ? 'yes' : 'no'}</td></tr>
              </tbody>
            </table>
          ) : (
            <p>loading…</p>
          )}
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn ghost" disabled={busy || !account || !(canClose || (epoch && epoch.phase > 0 && epoch.phase < 3))} onClick={settle}>
              Close &amp; settle
            </button>
          </div>
        </div>

        <div className="card">
          <h3>1. Get test tokens</h3>
          <div className="row">
            <button className="btn ghost" disabled={busy || !account} onClick={() => faucet('base')}>Faucet cBNB</button>
            <button className="btn ghost" disabled={busy || !account} onClick={() => faucet('quote')}>Faucet cUSDT</button>
            <button className="btn ghost" disabled={busy || !account} onClick={enable}>Allow pool</button>
          </div>
          <h3 style={{ marginTop: 18 }}>2. Deposit / withdraw</h3>
          <label>Asset</label>
          <select value={depAsset} onChange={(e) => setDepAsset(e.target.value as 'base' | 'quote')}>
            <option value="quote">USDT</option>
            <option value="base">BNB</option>
          </select>
          <label>Amount (encrypted before sending)</label>
          <input value={depAmt} onChange={(e) => setDepAmt(e.target.value)} />
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" disabled={busy || !account} onClick={() => moveFunds('deposit')}>Deposit</button>
            <button className="btn ghost" disabled={busy || !account} onClick={() => moveFunds('withdraw')}>Withdraw</button>
          </div>
        </div>

        <div className="card">
          <h3>3. Place a sealed order</h3>
          <label>Side</label>
          <select value={side} onChange={(e) => setSide(e.target.value as 'buy' | 'sell')}>
            <option value="buy">Buy BNB</option>
            <option value="sell">Sell BNB</option>
          </select>
          <label>Size (BNB)</label>
          <input value={size} onChange={(e) => setSize(e.target.value)} />
          <label>{side === 'buy' ? 'Max' : 'Min'} price ($ per BNB)</label>
          <input value={limit} onChange={(e) => setLimit(e.target.value)} />
          <button className="btn" style={{ marginTop: 14 }} disabled={busy || !account || epoch?.phase !== 0 || epoch?.mine} onClick={place}>
            Encrypt &amp; submit
          </button>
        </div>

        <div className="card">
          <h3>4. Only you can see this</h3>
          {bal ? (
            <table>
              <tbody>
                <tr><td>Pool BNB</td><td>{formatUnits(bal.base, BASE_DECIMALS)}</td></tr>
                <tr><td>Pool USDT</td><td>{formatUnits(bal.quote, QUOTE_DECIMALS)}</td></tr>
                {bal.fill !== undefined && (
                  <tr><td>Last fill</td><td>{formatUnits(bal.fill, BASE_DECIMALS)} BNB</td></tr>
                )}
              </tbody>
            </table>
          ) : (
            <p>Balances and fills are ciphertext on-chain. Sign once to decrypt yours.</p>
          )}
          <button className="btn ghost" style={{ marginTop: 14 }} disabled={busy || !account} onClick={reveal}>
            Decrypt mine
          </button>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Activity</h3>
        <div className="log">{log.join('\n') || 'Nothing yet.'}</div>
      </div>
      <SelfTest />
    </main>
  );
}
