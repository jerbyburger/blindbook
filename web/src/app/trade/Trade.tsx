'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createPublicClient,
  createWalletClient,
  custom,
  formatUnits,
  hexToBytes,
  parseUnits,
  type Address,
  type Hex,
  type WalletClient,
} from 'viem';

import { PHASE, poolAbi, tokenAbi } from '@/lib/abi';
import { PRICE_DECIMALS, TOKEN_DECIMALS, chain, chainIdHex, contracts, isDeployed, rpcTransport } from '@/lib/config';
import { useT } from '@/lib/i18n';
import { orderCommitment, randomSalt, sealOrder, type PlainOrder } from '@/lib/seal';

type Eip1193 = { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> };
declare global {
  interface Window {
    ethereum?: Eip1193;
  }
}

type EpochView = {
  id: bigint;
  endTime: number;
  revealDeadline: number;
  price: bigint; // snapshot once closed, else live Chainlink price
  phase: number;
  orders: number;
  live: number;
  revealed: number;
  myIndex?: bigint;
  myRevealed?: boolean;
};

type Account = { poolBase: bigint; poolQuote: bigint; walletBase: bigint; walletQuote: bigint; lastFill?: string };

// The order and its salt stay in this browser, so the trader can reveal it themselves if the
// settlement service is down.
type SavedOrder = { epoch: string; isBuy: boolean; size: string; limitPrice: string; salt: Hex };
const saveKey = (a: Address) => `blindbook-orders-${chain.id}-${a.toLowerCase()}`;
const loadSaved = (a: Address): SavedOrder[] => {
  try {
    return JSON.parse(localStorage.getItem(saveKey(a)) || '[]');
  } catch {
    return [];
  }
};

const fmt = (v: bigint, d = TOKEN_DECIMALS, max = 4) => {
  const [i, f = ''] = formatUnits(v, d).split('.');
  return f ? `${i}.${f.slice(0, max).replace(/0+$/, '') || '0'}` : i;
};
const usd = (p: bigint) => Number(formatUnits(p, PRICE_DECIMALS)).toFixed(2);

export default function Trade() {
  const t = useT();
  const publicClient = useMemo(() => createPublicClient({ chain, transport: rpcTransport() }), []);
  const [wallet, setWallet] = useState<WalletClient>();
  const [account, setAccount] = useState<Address>();
  const [epoch, setEpoch] = useState<EpochView>();
  const [acct, setAcct] = useState<Account>();
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const sealKey = useRef<Uint8Array | null>(null);
  const lastPoke = useRef(0);

  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [size, setSize] = useState('0.05');
  const [limit, setLimit] = useState('');
  const [depAsset, setDepAsset] = useState<'base' | 'quote'>('quote');
  const [depAmt, setDepAmt] = useState('100');

  const say = (m: string) => setLog((l) => [`${new Date().toLocaleTimeString()}  ${m}`, ...l].slice(0, 60));

  useEffect(() => {
    const tick = () => setNow(Math.floor(Date.now() / 1000));
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  const refresh = useCallback(async () => {
    if (!isDeployed) return;
    const pool = contracts.pool!;
    const id = await publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'currentEpoch' });
    const [e, orders, live] = await Promise.all([
      publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'epochs', args: [id] }),
      publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'orderCount', args: [id] }),
      publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'currentPrice' }).catch(() => 0n),
    ]);
    const view: EpochView = {
      id,
      endTime: Number(e[0]),
      revealDeadline: Number(e[1]),
      price: e[2] || live,
      phase: e[3],
      orders: Number(orders),
      live: e[4],
      revealed: e[5],
    };
    if (account) {
      const plusOne = await publicClient.readContract({
        address: pool,
        abi: poolAbi,
        functionName: 'orderIndexPlusOne',
        args: [id, account],
      });
      if (plusOne > 0n) {
        view.myIndex = plusOne - 1n;
        const o = await publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'orderAt', args: [id, plusOne - 1n] });
        view.myRevealed = o.revealed;
      }
      const [poolBase, poolQuote, walletBase, walletQuote] = await Promise.all([
        publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'baseBalance', args: [account] }),
        publicClient.readContract({ address: pool, abi: poolAbi, functionName: 'quoteBalance', args: [account] }),
        publicClient.readContract({ address: contracts.base!, abi: tokenAbi, functionName: 'balanceOf', args: [account] }),
        publicClient.readContract({ address: contracts.quote!, abi: tokenAbi, functionName: 'balanceOf', args: [account] }),
      ]);
      let lastFill: string | undefined;
      const saved = loadSaved(account).filter((s) => BigInt(s.epoch) < id);
      const last = saved[saved.length - 1];
      if (last) {
        const p1 = await publicClient.readContract({
          address: pool,
          abi: poolAbi,
          functionName: 'orderIndexPlusOne',
          args: [BigInt(last.epoch), account],
        });
        if (p1 > 0n) {
          const o = await publicClient.readContract({
            address: pool,
            abi: poolAbi,
            functionName: 'orderAt',
            args: [BigInt(last.epoch), p1 - 1n],
          });
          lastFill = `#${last.epoch}: ${last.isBuy ? t('买入', 'bought') : t('卖出', 'sold')} ${fmt(o.filled)} / ${fmt(BigInt(last.size))} BNB`;
        }
      }
      setAcct({ poolBase, poolQuote, walletBase, walletQuote, lastFill });
    }
    setEpoch(view);
  }, [publicClient, account, t]);

  useEffect(() => {
    const first = setTimeout(() => refresh().catch((err) => say(`read failed: ${String(err).slice(0, 120)}`)), 0);
    const timer = setInterval(() => refresh().catch(() => {}), 5000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [refresh]);

  // Ask the settlement service to move the round along when it needs it (also runs every minute on its own).
  const poke = useCallback(
    async (manual = false) => {
      if (!manual && Date.now() - lastPoke.current < 15_000) return;
      lastPoke.current = Date.now();
      try {
        const res = await fetch('/api/keeper', { method: 'POST' });
        const j = (await res.json()) as { did?: string[]; note?: string; error?: string };
        if (j.did?.length) {
          say(t(`结算服务：${j.did.map((d) => d.split(' ')[0]).join('、')}`, `settlement: ${j.did.map((d) => d.split(' ')[0]).join(', ')}`));
        } else if (manual) {
          say(t(`结算服务：${j.note ?? j.error ?? '无事可做'}`, `settlement: ${j.note ?? j.error ?? 'nothing to do'}`));
        }
        await refresh();
      } catch (err) {
        if (manual) say(`settlement: ${String(err).slice(0, 120)}`);
      }
    },
    [refresh, t],
  );

  const needsKeeper =
    !!epoch && ((epoch.phase === PHASE.Open && epoch.live > 0 && now >= epoch.endTime) || epoch.phase === PHASE.Reveal);
  useEffect(() => {
    if (!needsKeeper) return;
    const first = setTimeout(() => void poke(), 0);
    return () => clearTimeout(first);
  }, [needsKeeper, now, poke]);

  async function connect() {
    if (!window.ethereum) return say(t('未找到浏览器钱包。请安装 MetaMask 或 Rabby。', 'No browser wallet found. Install MetaMask or Rabby.'));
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
    setWallet(createWalletClient({ account: addr, chain, transport: custom(window.ethereum) }));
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
      const msg = (err as Error).message.split('\n')[0];
      say(t(`${label} 失败：${msg}`, `${label} failed: ${msg}`));
    } finally {
      setBusy(false);
    }
  }

  const w = () => {
    if (!wallet || !account) throw new Error(t('请先连接钱包', 'connect a wallet first'));
    return { wallet, account };
  };

  const write = (args: Omit<Parameters<WalletClient['writeContract']>[0], 'account' | 'chain'>) => {
    const { wallet, account } = w();
    return wallet.writeContract({ ...args, account, chain } as Parameters<WalletClient['writeContract']>[0]);
  };

  const faucet = (which: 'base' | 'quote') =>
    run(`${t('领取', 'faucet')} ${which === 'base' ? 'eBNB' : 'eUSD'}`, () =>
      write({ address: contracts[which]!, abi: tokenAbi, functionName: 'faucet' }),
    );

  const moveFunds = (kind: 'deposit' | 'withdraw') =>
    run(`${kind === 'deposit' ? t('存入', 'deposit') : t('提取', 'withdraw')} ${depAmt} ${depAsset === 'base' ? 'eBNB' : 'eUSD'}`, async () => {
      const { account } = w();
      const isBase = depAsset === 'base';
      const amount = parseUnits(depAmt, TOKEN_DECIMALS);
      if (kind === 'deposit') {
        const token = contracts[depAsset]!;
        const allowance = await publicClient.readContract({
          address: token,
          abi: tokenAbi,
          functionName: 'allowance',
          args: [account, contracts.pool!],
        });
        if (allowance < amount) {
          say(t('先授权资金池使用该代币…', 'approving the pool to pull this token first…'));
          const h = await write({ address: token, abi: tokenAbi, functionName: 'approve', args: [contracts.pool!, amount] });
          await publicClient.waitForTransactionReceipt({ hash: h });
        }
      }
      return write({ address: contracts.pool!, abi: poolAbi, functionName: kind, args: [isBase, amount] });
    });

  const place = () =>
    run(t('提交密封订单', 'place sealed order'), async () => {
      const { account } = w();
      if (!sealKey.current) {
        const k = await publicClient.readContract({ address: contracts.pool!, abi: poolAbi, functionName: 'sealKey' });
        sealKey.current = hexToBytes(k);
      }
      const order: PlainOrder = {
        isBuy: side === 'buy',
        size: parseUnits(size, TOKEN_DECIMALS),
        limitPrice: parseUnits(limit || usd(epoch?.price ?? 0n), PRICE_DECIMALS),
        salt: randomSalt(),
      };
      const commitment = orderCommitment(account, order);
      const sealed = await sealOrder(sealKey.current, account, order);
      say(t(`已用 ML-KEM-768 密封（${(sealed.length - 2) / 2} 字节），指纹 ${commitment.slice(0, 12)}…`, `sealed with ML-KEM-768 (${(sealed.length - 2) / 2} bytes), fingerprint ${commitment.slice(0, 12)}…`));
      const hash = await write({ address: contracts.pool!, abi: poolAbi, functionName: 'placeOrder', args: [commitment, sealed] });
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status === 'success') {
        const id = await publicClient.readContract({ address: contracts.pool!, abi: poolAbi, functionName: 'currentEpoch' });
        const saved = loadSaved(account).slice(-20);
        saved.push({ epoch: id.toString(), isBuy: order.isBuy, size: order.size.toString(), limitPrice: order.limitPrice.toString(), salt: order.salt });
        localStorage.setItem(saveKey(account), JSON.stringify(saved));
      }
      return hash;
    });

  const cancel = () =>
    run(t('撤销订单', 'cancel order'), () => write({ address: contracts.pool!, abi: poolAbi, functionName: 'cancelOrder' }));

  const selfReveal = () =>
    run(t('自行公开我的订单', 'reveal my order myself'), async () => {
      const { account } = w();
      if (!epoch || epoch.myIndex === undefined) throw new Error('no order');
      const s = loadSaved(account).find((o) => o.epoch === epoch.id.toString());
      if (!s) throw new Error(t('此浏览器中没有该订单的记录', 'this browser has no record of that order'));
      return write({
        address: contracts.pool!,
        abi: poolAbi,
        functionName: 'reveal',
        args: [epoch.id, [epoch.myIndex], [s.isBuy], [BigInt(s.size)], [BigInt(s.limitPrice)], [s.salt]],
      });
    });

  if (!isDeployed) {
    return (
      <main>
        <div className="notice">
          {t('合约尚未部署。请在 contracts/ 目录运行 ', 'Contracts are not deployed yet. Run ')}
          <span className="mono">npm run deploy:bsc</span>
          {t('（见 README）。', ' in contracts/ (see README).')}
        </div>
      </main>
    );
  }

  const left = epoch ? Math.max(0, epoch.endTime - now) : 0;
  const idle = !!epoch && epoch.phase === PHASE.Open && left === 0 && epoch.live === 0;
  const phaseLabel = !epoch
    ? ''
    : epoch.phase === PHASE.Open
      ? left > 0 || idle
        ? t('开放中', 'Open')
        : t('已截止，等待结算', 'Closed, settling')
      : epoch.phase === PHASE.Reveal
        ? t('公开并撮合中', 'Revealing & matching')
        : t('已结算', 'Settled');
  const iHaveOrder = epoch?.myIndex !== undefined;

  return (
    <main>
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 20 }}>
        <h2 style={{ margin: 0 }}>eBNB / eUSD · {t('密封批次', 'sealed batch')}</h2>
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
          <h3>{t('当前轮次', 'Current round')}</h3>
          {epoch ? (
            <table>
              <tbody>
                <tr><td>{t('轮次', 'Round')}</td><td className="mono">#{epoch.id.toString()}</td></tr>
                <tr><td>{t('阶段', 'Phase')}</td><td>{phaseLabel}</td></tr>
                <tr>
                  <td>{t('剩余时间', 'Closes in')}</td>
                  <td>{epoch.phase !== PHASE.Open ? '—' : idle ? t('下一笔订单开启新一轮', 'next order starts a round') : `${left}s`}</td>
                </tr>
                <tr><td>{t('密封订单', 'Sealed orders')}</td><td>{epoch.live} {t('（内容不可见）', '(contents hidden)')}</td></tr>
                <tr>
                  <td>{epoch.phase === PHASE.Open ? t('Chainlink 实时价', 'Chainlink price') : t('本轮成交价', 'Round price')}</td>
                  <td>${usd(epoch.price)} / BNB</td>
                </tr>
                <tr>
                  <td>{t('你的订单', 'Your order')}</td>
                  <td>
                    {!iHaveOrder
                      ? t('无', 'none')
                      : epoch.myRevealed
                        ? t('已公开，等待撮合', 'revealed, matching')
                        : t('已密封', 'sealed')}
                  </td>
                </tr>
              </tbody>
            </table>
          ) : (
            <p>{t('加载中…', 'loading…')}</p>
          )}
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn ghost" disabled={busy || !needsKeeper} onClick={() => poke(true)}>
              {t('立即结算', 'Settle now')}
            </button>
            {iHaveOrder && epoch?.phase === PHASE.Open && left > 0 && (
              <button className="btn ghost" disabled={busy} onClick={cancel}>
                {t('撤销订单', 'Cancel order')}
              </button>
            )}
            {iHaveOrder && epoch?.phase === PHASE.Reveal && !epoch.myRevealed && (
              <button className="btn ghost" disabled={busy} onClick={selfReveal}>
                {t('自行公开', 'Reveal it myself')}
              </button>
            )}
          </div>
        </div>

        <div className="card">
          <h3>{t('1. 领取演示代币', '1. Get demo tokens')}</h3>
          <p className="hint">{t('免费，每小时可领一次。只需支付少量 BNB 作为 gas。', 'Free, once an hour. You only pay a little BNB for gas.')}</p>
          <div className="row">
            <button className="btn ghost" disabled={busy || !account} onClick={() => faucet('base')}>{t('领取 eBNB', 'Faucet eBNB')}</button>
            <button className="btn ghost" disabled={busy || !account} onClick={() => faucet('quote')}>{t('领取 eUSD', 'Faucet eUSD')}</button>
          </div>
          <h3 style={{ marginTop: 18 }}>{t('2. 存入 / 提取', '2. Deposit / withdraw')}</h3>
          <label>{t('资产', 'Asset')}</label>
          <select value={depAsset} onChange={(e) => setDepAsset(e.target.value as 'base' | 'quote')}>
            <option value="quote">eUSD</option>
            <option value="base">eBNB</option>
          </select>
          <label>{t('金额', 'Amount')}</label>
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
          <input value={limit} placeholder={epoch ? usd(epoch.price) : ''} onChange={(e) => setLimit(e.target.value)} />
          <button
            className="btn"
            style={{ marginTop: 14 }}
            disabled={busy || !account || !epoch || epoch.phase !== PHASE.Open || (!idle && left === 0) || iHaveOrder}
            onClick={place}
          >
            {t('密封并提交', 'Seal & submit')}
          </button>
          <p className="hint">
            {t(
              '订单在你的浏览器里用抗量子的 ML-KEM-768 加密，链上只留下指纹。本轮结束后才会公开并撮合。',
              'Your order is encrypted in your browser with post-quantum ML-KEM-768; the chain only gets a fingerprint. It is opened and matched after the round ends.',
            )}
          </p>
        </div>

        <div className="card">
          <h3>{t('4. 你的账户', '4. Your account')}</h3>
          {acct ? (
            <table>
              <tbody>
                <tr><td>{t('池内 eBNB', 'In pool, eBNB')}</td><td>{fmt(acct.poolBase)}</td></tr>
                <tr><td>{t('池内 eUSD', 'In pool, eUSD')}</td><td>{fmt(acct.poolQuote, TOKEN_DECIMALS, 2)}</td></tr>
                <tr><td>{t('钱包 eBNB', 'Wallet, eBNB')}</td><td>{fmt(acct.walletBase)}</td></tr>
                <tr><td>{t('钱包 eUSD', 'Wallet, eUSD')}</td><td>{fmt(acct.walletQuote, TOKEN_DECIMALS, 2)}</td></tr>
                {acct.lastFill && (
                  <tr><td>{t('最近成交', 'Last fill')}</td><td>{acct.lastFill}</td></tr>
                )}
              </tbody>
            </table>
          ) : (
            <p>{t('连接钱包后显示余额。', 'Connect a wallet to see balances.')}</p>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>{t('操作记录', 'Activity')}</h3>
        <div className="log">{log.join('\n') || t('暂无记录。', 'Nothing yet.')}</div>
      </div>
    </main>
  );
}
