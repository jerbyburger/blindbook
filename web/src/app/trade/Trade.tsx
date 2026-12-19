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
import { useT } from '@/lib/i18n';
import { BASE_DECIMALS, QUOTE_DECIMALS, SETTLE_CHUNK, chain, chainIdHex, contracts, isDeployed } from '@/lib/config';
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

const PHASES_ZH = ['开放中', '撮合中（第 1 轮）', '成交中（第 2 轮）', '已结算'];

export default function Trade() {
  const t = useT();
  const publicClient = useMemo(() => createPublicClient({ chain: chain, transport: http() }), []);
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
      await window.ethereum.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: chainIdHex }] });
    } catch {
      await window.ethereum.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: chainIdHex,
            chainName: chain.name,
            nativeCurrency: chain.nativeCurrency,
            rpcUrls: chain.rpcUrls.default.http,
            blockExplorerUrls: [chain.blockExplorers.default.url],
          },
        ],
      });
    }
    setWallet(createWalletClient({ account: addr, chain: chain, transport: custom(window.ethereum) }));
    setAccount(addr);
    say(t(`已连接 ${addr}`, `connected ${addr}`));
  }

  async function run(label: string, fn: () => Promise<Hex | void>) {
    setBusy(true);
    say(`${label}…`);
    try {
      const hash = await fn();
      if (hash) {
        say(t(`${label}：已发送 ${hash.slice(0, 10)}…`, `${label}: sent ${hash.slice(0, 10)}…`));
        await publicClient.waitForTransactionReceipt({ hash });
      }
      say(t(`${label}：完成`, `${label}: done`));
      await refresh();
    } catch (err) {
      say(t(`${label} 失败：${(err as Error).message.split('\n')[0]}`, `${label} failed: ${(err as Error).message.split('\n')[0]}`));
    } finally {
      setBusy(false);
    }
  }

  const w = () => {
    if (!wallet || !account) throw new Error('connect a wallet first');
    return { wallet, account };
  };

  const faucet = (which: 'base' | 'quote') =>
    run(`${t('领取', 'faucet')} ${which === 'base' ? 'cBNB' : 'cUSDT'}`, async () => {
      const { wallet, account } = w();
      return wallet.writeContract({
        address: contracts[which]!,
        abi: tokenAbi,
        functionName: 'faucet',
        account,
        chain: chain,
      });
    });

  const enable = () =>
    run(t('授权资金池划转存款', 'allow pool to pull deposits'), async () => {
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
          chain: chain,
        });
        await publicClient.waitForTransactionReceipt({ hash: h });
      }
    });

  const moveFunds = (kind: 'deposit' | 'withdraw') =>
    run(`${kind === 'deposit' ? t('存入', 'deposit') : t('提取', 'withdraw')} ${depAmt} ${depAsset === 'base' ? 'BNB' : 'USDT'} ${t('（金额已加密）', '(amount encrypted)')}`, async () => {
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
        chain: chain,
      });
    });

  const place = () =>
    run(t('提交密封订单', 'place sealed order'), async () => {
      const { wallet, account } = w();
      const { handles, inputProof } = await encrypt(publicClient, contracts.pool!, account, [
        { type: 'ebool', value: side === 'buy' },
        { type: 'euint64', value: parseUnits(size, BASE_DECIMALS) },
        { type: 'euint64', value: usdPerBnbToUnits(limit) },
      ]);
      say(t('密文句柄：', 'ciphertext handles: ') + `${handles.map((h) => h.slice(0, 12) + '…').join(', ')}`);
      return wallet.writeContract({
        address: contracts.pool!,
        abi: poolAbi,
        functionName: 'placeOrder',
        args: [handles[0], handles[1], handles[2], inputProof],
        account,
        chain: chain,
      });
    });

  const settle = () =>
    run(t('结算周期', 'settle epoch'), async () => {
      const { wallet, account } = w();
      const pool = contracts.pool!;
      const id = await publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'currentEpoch' });
      let e = await publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'epochs', args: [id] });
      if (e[2] === 0) {
        const h = await wallet.writeContract({ address: pool, abi: poolAbi, functionName: 'close', account, chain: chain });
        await publicClient.waitForTransactionReceipt({ hash: h });
        say(t(`周期 ${id} 已关闭`, `epoch ${id} closed`));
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
          chain: chain,
        });
        await publicClient.waitForTransactionReceipt({ hash: h });
        say(t(`周期 ${id}：${PHASES_ZH[e[2]]} 分块完成`, `epoch ${id}: ${PHASES[e[2]]} chunk done`));
      }
    });

  const reveal = () =>
    run(t('解密我的余额（钱包签名）', 'decrypt my balances (wallet signature)'), async () => {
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
      <main>
        <div className="notice">
          {t('合约尚未部署。请在 ', 'Contracts are not deployed yet. Deploy with ')}
          <span className="mono">npm run deploy:bsc</span>
          {t(' （contracts/ 目录）完成部署，然后设置 ', ' in contracts/, then set the ')}
          <span className="mono">NEXT_PUBLIC_*_ADDRESS</span>
          {t(' 环境变量（见 README）。', ' variables (see README).')}
        </div>
        <SelfTest />
      </main>
    );
  }

  const left = epoch ? Math.max(0, epoch.endTime - now) : 0;
  const canClose = epoch && epoch.phase === 0 && left === 0;

  return (
    <main>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 20 }}>
        <h2 style={{ margin: 0 }}>cBNB / cUSDT · {t('密封批次', 'sealed batch')}</h2>
        {account ? (
          <span className="mono addr">{account}</span>
        ) : (
          <button className="btn" onClick={connect}>
            {t('连接钱包', 'Connect wallet')}
          </button>
        )}
      </div>

      <div className="grid">
        <div className="card">
          <h3>{t('当前周期', 'Current epoch')}</h3>
          {epoch ? (
            <table>
              <tbody>
                <tr><td>{t('周期', 'Epoch')}</td><td className="mono">#{epoch.id.toString()}</td></tr>
                <tr><td>{t('阶段', 'Phase')}</td><td>{t(PHASES_ZH[epoch.phase]!, PHASES[epoch.phase]!)}</td></tr>
                <tr><td>{t('剩余时间', 'Closes in')}</td><td>{epoch.phase === 0 ? `${left}s` : '—'}</td></tr>
                <tr><td>{t('密封订单', 'Sealed orders')}</td><td>{epoch.orders.toString()} {t('（内容已加密）', '(contents encrypted)')}</td></tr>
                <tr><td>{t('参考中间价', 'Reference mid')}</td><td>${unitsToUsdPerBnb(epoch.price)} / BNB</td></tr>
                <tr><td>{t('你是否已下单', 'You have an order')}</td><td>{epoch.mine ? t('是', 'yes') : t('否', 'no')}</td></tr>
              </tbody>
            </table>
          ) : (
            <p>{t('加载中…', 'loading…')}</p>
          )}
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn ghost" disabled={busy || !account || !(canClose || (epoch && epoch.phase > 0 && epoch.phase < 3))} onClick={settle}>
              {t('关闭并结算', 'Close & settle')}
            </button>
          </div>
        </div>

        <div className="card">
          <h3>{t('1. 领取演示代币', '1. Get demo tokens')}</h3>
          <div className="row">
            <button className="btn ghost" disabled={busy || !account} onClick={() => faucet('base')}>{t('领取 cBNB', 'Faucet cBNB')}</button>
            <button className="btn ghost" disabled={busy || !account} onClick={() => faucet('quote')}>{t('领取 cUSDT', 'Faucet cUSDT')}</button>
            <button className="btn ghost" disabled={busy || !account} onClick={enable}>{t('授权资金池', 'Allow pool')}</button>
          </div>
          <h3 style={{ marginTop: 18 }}>{t('2. 存入 / 提取', '2. Deposit / withdraw')}</h3>
          <label>{t('资产', 'Asset')}</label>
          <select value={depAsset} onChange={(e) => setDepAsset(e.target.value as 'base' | 'quote')}>
            <option value="quote">USDT</option>
            <option value="base">BNB</option>
          </select>
          <label>{t('金额（发送前加密）', 'Amount (encrypted before sending)')}</label>
          <input value={depAmt} onChange={(e) => setDepAmt(e.target.value)} />
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn" disabled={busy || !account} onClick={() => moveFunds('deposit')}>{t('存入', 'Deposit')}</button>
            <button className="btn ghost" disabled={busy || !account} onClick={() => moveFunds('withdraw')}>{t('提取', 'Withdraw')}</button>
          </div>
        </div>

        <div className="card">
          <h3>{t('3. 提交密封订单', '3. Place a sealed order')}</h3>
          <label>{t('方向', 'Side')}</label>
          <select value={side} onChange={(e) => setSide(e.target.value as 'buy' | 'sell')}>
            <option value="buy">{t('买入 BNB', 'Buy BNB')}</option>
            <option value="sell">{t('卖出 BNB', 'Sell BNB')}</option>
          </select>
          <label>{t('数量（BNB）', 'Size (BNB)')}</label>
          <input value={size} onChange={(e) => setSize(e.target.value)} />
          <label>{side === 'buy' ? t('最高价（美元 / BNB）', 'Max price ($ per BNB)') : t('最低价（美元 / BNB）', 'Min price ($ per BNB)')}</label>
          <input value={limit} onChange={(e) => setLimit(e.target.value)} />
          <button className="btn" style={{ marginTop: 14 }} disabled={busy || !account || epoch?.phase !== 0 || epoch?.mine} onClick={place}>
            {t('加密并提交', 'Encrypt & submit')}
          </button>
        </div>

        <div className="card">
          <h3>{t('4. 只有你能看到', '4. Only you can see this')}</h3>
          {bal ? (
            <table>
              <tbody>
                <tr><td>{t('池内 BNB', 'Pool BNB')}</td><td>{formatUnits(bal.base, BASE_DECIMALS)}</td></tr>
                <tr><td>{t('池内 USDT', 'Pool USDT')}</td><td>{formatUnits(bal.quote, QUOTE_DECIMALS)}</td></tr>
                {bal.fill !== undefined && (
                  <tr><td>{t('最近成交', 'Last fill')}</td><td>{formatUnits(bal.fill, BASE_DECIMALS)} BNB</td></tr>
                )}
              </tbody>
            </table>
          ) : (
            <p>{t('余额和成交在链上都是密文。签名一次即可解密你自己的数据。', 'Balances and fills are ciphertext on-chain. Sign once to decrypt yours.')}</p>
          )}
          <button className="btn ghost" style={{ marginTop: 14 }} disabled={busy || !account} onClick={reveal}>
            {t('解密我的数据', 'Decrypt mine')}
          </button>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>{t('操作记录', 'Activity')}</h3>
        <div className="log">{log.join('\n') || t('暂无记录。', 'Nothing yet.')}</div>
      </div>
      <SelfTest />
    </main>
  );
}
