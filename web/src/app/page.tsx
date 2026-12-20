import Link from 'next/link';
import type { CSSProperties, ReactNode } from 'react';

import Hero from '@/components/Hero';
import MempoolDemo from '@/components/MempoolDemo';
import SealPlayground from '@/components/SealPlayground';
import { L, Odo, Roll } from '@/components/Text';


type T2 = [ReactNode, ReactNode];
const v = (n: number) => ({ '--i': n }) as CSSProperties;

/* ------------------------------------------------------------------------------------------------ shared pieces */

/** Small label with the orange dot that opens every section. */
function Label({ t, at = 1 }: { t: [string, string]; at?: 1 | 2 }) {
  return (
    <p className={`t-label rv${at === 2 ? ' at2' : ''}`} suppressHydrationWarning>
      <L zh={t[0]} en={t[1]} />
    </p>
  );
}

/** Two-line uppercase heading; `hot` says which line is orange. */
function H2({ a, b, hot = 2 }: { a: T2; b: T2; hot?: 1 | 2 }) {
  return (
    <h2 className="t-h2 rv" suppressHydrationWarning>
      <span className={hot === 1 ? 'hot' : undefined}><L zh={a[0]} en={a[1]} /></span>
      <br />
      <span className={hot === 2 ? 'hot' : undefined}><L zh={b[0]} en={b[1]} /></span>
    </h2>
  );
}

/** The thin rule with corner ticks the template puts between sections. */
function Divider() {
  return <div className="xd" aria-hidden />;
}

/** Bottom row of a section: a short two-tone line on the left, an outlined pill on the right. */
function Foot({ text, btn, href, ext }: { text: T2; btn: [string, string]; href: string; ext?: boolean }) {
  return (
    <div className="t-foot rv" suppressHydrationWarning>
      <p className="t-small"><L zh={text[0]} en={text[1]} /></p>
      {ext ? (
        <a className="x-btn line" href={href} target="_blank" rel="noreferrer"><Roll zh={btn[0]} en={btn[1]} /></a>
      ) : (
        <Link className="x-btn line" href={href}><Roll zh={btn[0]} en={btn[1]} /></Link>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------------------------------------ content */

const STATS: [string, string, string, string][] = [
  ['10/10', '', '合约测试全部通过', 'Contract tests passing'],
  ['120', 's', '每轮时长', 'Per sealed round'],
  ['32', '', '笔订单一笔交易结算', 'Orders settled in one transaction'],
  ['1088', 'B', 'ML-KEM-768 密文大小', 'ML-KEM-768 ciphertext'],
];



const LAB_CAPTIONS: [number, string, string][] = [
  [0, '订单在这里密封。', 'Orders get sealed here.'],
  [1, '机器人什么也读不到。', 'Bots read nothing.'],
  [4, '没有内存池，就没有抢跑。', 'No mempool, no front-run.'],
  [5, '由数学保护，而不是信任。', 'Guarded by maths, not trust.'],
];

const STEPS: { t: [string, string]; p: [string, string]; tools: string[] }[] = [
  { t: ['存入资金', 'Deposit'], p: ['把 bBNB 或 bUSD 存入资金池。下单不锁定资金，随时可取。', 'Move bBNB or bUSD into the pool. Orders never lock funds; withdraw any time.'], tools: ['BNB Chain', 'ERC-20', 'Hardhat', 'Ethers'] },
  { t: ['浏览器内密封', 'Seal in the browser'], p: ['方向、数量、限价在你的浏览器里用 ML-KEM-768 加密。链上只有一个指纹。', 'Side, size and limit are encrypted in your browser with ML-KEM-768. The chain only sees a fingerprint.'], tools: ['ML-KEM-768', 'AES-GCM', 'WebCrypto', 'FIPS 203'] },
  { t: ['等待本轮结束', 'Wait out the round'], p: ['每轮 120 秒。期间没人能读出任何一笔订单，包括我们。', 'Each round lasts 120 seconds. During it nobody can read any order, us included.'], tools: ['120 s rounds', 'Commit hash', 'Keeper', 'Solidity'] },
  { t: ['统一价格成交', 'One price for all'], p: ['本轮结束后，所有订单按同一个 Chainlink 价格成交，排队顺序毫无意义。', 'When the round ends every order crosses at the same Chainlink price, so queue position is worthless.'], tools: ['Chainlink', 'Batch auction', 'Uniform price', 'Limits'] },
  { t: ['一笔交易结算', 'Settle in one tx'], p: ['余额立即更新，一轮最多 32 笔订单在一笔交易里结算。', 'Balances update at once; up to 32 orders settle in a single transaction.'], tools: ['32 orders', 'One tx', 'Tamper checks', 'Events'] },
  { t: ['自己公开订单', 'Reveal it yourself'], p: ['结算服务宕机？你可以自己公开订单，资金永远不会被卡住。', 'Settlement service down? Reveal your own order; funds never get stuck.'], tools: ['Self-reveal', 'Fallback', 'Withdraw', 'No custody'] },
];



/* ------------------------------------------------------------------------------------------------------- page */

export default function Home() {
  return (
    <main className="x">
      {/* intro: a line draws, an orange glow runs along it, then the page opens */}
      <div className="xi" aria-hidden>
        <i className="xi-a" />
        <i className="xi-b" />
        <span className="xi-line"><b /></span>
      </div>

      <Hero />

      {/* ----------------------------------------------------------------------------------------------------- lab */}
      <section className="x-lab" id="lab">
        <div className="x-lab-pin">
          <div className="x-giant lab" aria-hidden><L zh="密封订单" en="SEALED" /></div>
          <div className="x-lab-grid">
            {[0, 1, 2, 3, 4, 5].map((n) => {
              const cap = LAB_CAPTIONS.find((c) => c[0] === n);
              return (
                <div key={n} className={`x-lab-tile${n > 2 ? ' low' : ''}`} style={v(n)}>
                  <div className="x-lab-img" />
                  {cap && <p><L zh={cap[1]} en={cap[2]} /></p>}
                </div>
              );
            })}
          </div>
        </div>
      </section>


      {/* ------------------------------------------------------------------------------------------------ about */}
      <section className="xs" id="problem">
        <div className="xw">
          <Label t={['关于密易', 'About Us']} />
          <div className="g2">
            <H2 a={['我们是', 'We are']} b={['密易', 'Encryptic']} />
            <p className="t-say rv" suppressHydrationWarning>
              <L
                zh={<><b>密易</b>是 BNB Chain 上的密封批量订单簿。公链会把你的交易泄露两次——现在给机器人，将来给量子计算机。我们让订单<b>在最要紧的时候没人看得见</b>。</>}
                en={<><b>Encryptic</b> is a sealed-batch order book on BNB Chain. Public chains leak your trade twice, to bots today and quantum computers tomorrow. We keep orders <b>unseen while they matter</b>.</>}
              />
            </p>
          </div>
          <div className="x-stats">
            {STATS.map(([n, u, zh, en]) => (
              <div key={en} className="rv" suppressHydrationWarning>
                <div className="x-num"><Odo value={n} />{u && <small>{u}</small>}</div>
                <p><L zh={zh} en={en} /></p>
              </div>
            ))}
          </div>
        </div>
        <Divider />
      </section>

      {/* ------------------------------------------------------------------------------------------- live demos */}
      <section className="xs" id="demo">
        <div className="xw">
          <Label t={['互动演示', 'Interactive']} />
          <div className="g2">
            <H2 a={['同一笔买单', 'Same buy']} b={['两个交易场所', 'Two venues']} />
            <p className="t-say rv" suppressHydrationWarning>
              <L
                zh={<>在公开内存池和密封批次之间切换。同一个交易者，同样买入 5 BNB：<b>一个被三明治夹击，一个按中间价成交</b>。</>}
                en={<>Flip between a public mempool and a sealed batch. Same trader, same 5 BNB buy: <b>one gets sandwiched, one settles at the midpoint</b>.</>}
              />
            </p>
          </div>
          <div className="x-panel rv" suppressHydrationWarning><MempoolDemo /></div>
          <div className="g2" style={{ marginTop: 120 }}>
            <H2 a={['密封', 'Seal']} b={['一笔订单', 'An order']} />
            <p className="t-say rv" suppressHydrationWarning>
              <L zh={<>拖动滑块。左边是你的真实意图，<b>右边是外界能看到的全部内容</b>。</>} en={<>Move the sliders. On the left is what you mean; <b>on the right is everything the world gets</b>.</>} />
            </p>
          </div>
          <div className="x-panel rv" suppressHydrationWarning><SealPlayground /></div>
        </div>
        <Divider />
      </section>

      {/* ------------------------------------------------------------------------------------------------------ how */}
      <section className="xs" id="how">
        <div className="xw">
          <Label t={['工作原理', 'How It Works']} />
          <div className="g2">
            <H2 a={['它如何', 'How does']} b={['运作', 'it work']} />
            <p className="t-say rv" suppressHydrationWarning>
              <L
                zh={<>在<b>密易</b>，从存入到结算的每一步都经过设计，<b>让你的方向、数量和限价</b>在本轮结束前不被任何人看见。</>}
                en={<>At <b>Encryptic</b>, every step from deposit to settlement is built so that <b>your side, size and limit</b> stay unseen until the round closes.</>}
              />
            </p>
          </div>
          <div className="x-acc">
            {STEPS.map((s, i) => (
              <details key={s.t[1]} className="x-row" open={i === 1}>
                <summary>
                  <span className="x-idx"><i>[</i>0{i + 1}<i>]</i></span>
                  <span className="x-row-t"><L zh={s.t[0]} en={s.t[1]} /></span>
                  <span className="x-plus" aria-hidden />
                </summary>
                <div className="x-row-body">
                  <p className="t-small"><L zh={s.p[0]} en={s.p[1]} /></p>
                  <div className="x-tools">
                    <span className="t-cap"><L zh={<>这一步用到：</>} en={<>Used for {s.t[1]}:</>} /></span>
                    <ul>{s.tools.map((x) => <li key={x}>{x}</li>)}</ul>
                  </div>
                </div>
              </details>
            ))}
          </div>
          <Foot text={[<>想现在就<b>下一笔</b><br />没人能看懂的订单？</>, <>Want to place <b>an order</b><br />nobody can read?</>]} btn={['启动应用', 'Launch The App']} href="/trade" />
        </div>
        <Divider />
      </section>

      {/* ------------------------------------------------------------------------------------------- orange cta */}
      <header className="x-cta">
        <div className="x-cta-in">
          <h2>
            <span><L zh="你带来订单" en="You bring" /></span>
            <br />
            <L zh="我们把它藏好" en="the order" />
          </h2>
          <p>
            <L zh={<>我们不只是把订单藏起来。我们让它<b>按一个公平价格成交，没人能抢在你前面</b>。</>} en={<>We don’t just hide orders. We help them <b>settle at one fair price, with nobody trading ahead of you</b>.</>} />
          </p>
          <div className="x-cta-foot">
            <p className="t-small"><L zh={<>迈出第一步——<br /><b>剩下的交给这一轮</b></>} en={<>Make the first move —<br /><b>the round takes it from there</b></>} /></p>
            <Link className="x-btn hot" href="/trade"><Roll zh="启动应用" en="Launch The App" /></Link>
          </div>
        </div>
      </header>
    </main>
  );
}
