import Link from 'next/link';
import type { CSSProperties } from 'react';

import { LogoMark } from '@/components/Logo';
import MempoolDemo from '@/components/MempoolDemo';
import QDay from '@/components/QDay';
import ScrollStory from '@/components/ScrollStory';
import SealPlayground from '@/components/SealPlayground';
import { L, Odo, Roll, Words } from '@/components/Text';

/** Higgsfield dive along the power lines into the lock, scrubbed by scroll (WebCodecs). Undefined = still plate only. */
const STORY_FRAMES: string | undefined = '/media/story.h264';

const d = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

/** Small label with the accent dot, above every section title. */
function Tag({ zh, en }: { zh: string; en: string }) {
  return (
    <span className="x-tag rv" suppressHydrationWarning>
      <L zh={zh} en={en} />
    </span>
  );
}

const BUILT_ON: { name: string; cls: string }[] = [
  { name: 'BNB Chain', cls: 'w-bold' },
  { name: 'Chainlink', cls: 'w-reg' },
  { name: 'ML-KEM-768', cls: 'w-mono' },
  { name: 'FIPS 203', cls: 'w-ital' },
  { name: 'Solidity', cls: 'w-reg' },
  { name: 'WebCodecs', cls: 'w-bold' },
];

const PROBLEMS = [
  {
    img: '/media/x-frontrun.webp',
    when: ['现在', 'Today'],
    title: ['抢跑', 'Front\u2011run'],
    sub: ['你的订单，别人先成交', 'Your order, filled by someone else first'],
    p: ['你的订单在公开内存池里一览无余。机器人抢先买入、再卖给你，差价由你以滑点买单。', 'Your order sits readable in a public mempool. Bots buy ahead and sell into you, and you pay the difference as slippage.'],
  },
  {
    img: '/media/x-watch.webp',
    when: ['现在', 'Today'],
    title: ['被盯上', 'Watched'],
    sub: ['每一笔成交都永久公开', 'Every fill is public forever'],
    p: ['任何人都能追踪你的钱包、估算你的仓位，并针对你的下一步操作。', 'Anyone can map your wallet, size your positions and trade against your next move.'],
  },
  {
    img: '/media/x-harvest.webp',
    when: ['将来', 'Tomorrow'],
    title: ['先存后解', 'Harvested'],
    sub: ['今天记录，明天解密', 'Recorded now, decrypted later'],
    p: ['基于椭圆曲线的隐私方案，今天可以被记录，一旦大型量子计算机出现就会被攻破。', 'Privacy built on elliptic curves can be recorded now and broken once a large quantum computer exists.'],
  },
];

const STEPS = [
  ['存入', 'Deposit', '把 bBNB 或 bUSD 存入资金池。下单不锁定资金，随时可取。', 'Move bBNB or bUSD into the pool. Orders never lock funds; withdraw any time.'],
  ['密封', 'Seal', '方向、数量、限价在你的浏览器里用 ML-KEM-768 加密。链上只有一个指纹。', 'Side, size and limit are encrypted in your browser with ML-KEM-768. The chain only sees a fingerprint.'],
  ['等待本轮结束', 'Wait out the round', '每轮 120 秒。期间没人能读出任何一笔订单，包括我们。', 'Each round lasts 120 seconds. During it nobody can read any order, us included.'],
  ['统一定价', 'One price', '本轮结束后，所有订单按同一个 Chainlink 价格成交。', 'When the round ends, every order crosses at the same Chainlink price.'],
  ['结算', 'Settle', '余额立即更新，一轮最多 32 笔订单在一笔交易里结算。', 'Balances update at once; up to 32 orders settle in a single transaction.'],
  ['自己公开', 'Reveal it yourself', '结算服务宕机？你可以自己公开订单，资金永远不会被卡住。', 'Settlement service down? Reveal your own order yourself; funds never get stuck.'],
];

const TIMELINE = [
  {
    year: '2024',
    title: ['NIST 发布 FIPS 203', 'NIST publishes FIPS 203'],
    p: ['ML-KEM 成为第一个后量子密钥封装标准，基于格密码，而不是椭圆曲线。', 'ML-KEM becomes the first post-quantum key-encapsulation standard. It rests on lattices, not elliptic curves.'],
    meta: ['标准', 'Standard'],
  },
  {
    year: '2026',
    title: ['盲簿用 ML-KEM-768 密封订单', 'BlindBook seals orders with ML-KEM-768'],
    p: ['在你的浏览器里加密，在 BNB Chain 上结算。今天被记录下来的密文，明天也读不出来。', 'Encrypted in your browser, settled on BNB Chain. Ciphertext recorded today stays unreadable tomorrow.'],
    meta: ['盲簿', 'BlindBook'],
  },
  {
    year: '2035',
    title: ['美国联邦系统迁移目标', 'US federal migration target'],
    p: ['美国国家安全备忘录 NSM-10 要求在 2035 年前尽可能降低量子计算带来的风险。', 'US National Security Memorandum 10 sets 2035 as the goal for mitigating quantum risk.'],
    meta: ['政策', 'Policy'],
  },
  {
    year: '20??',
    title: ['Q-Day', 'Q-Day'],
    p: ['足以破解椭圆曲线的量子计算机出现的那一天。没人知道是哪一年，所以要现在就准备好。', 'The day a quantum computer can break elliptic curves. Nobody knows the year, which is why it has to be ready now.'],
    meta: ['未知', 'Unknown'],
  },
];

export default function Home() {
  return (
    <main className="x">
      <ScrollStory frames={STORY_FRAMES} native />

      {/* -------------------------------------------------------------------- about */}
      <section className="x-sec light" id="problem" data-tone="light">
        <div className="wrap">
          <Tag zh="关于盲簿" en="About" />
          <div className="x-about">
            <h2 className="x-h1 rv" suppressHydrationWarning>
              <L zh={<>我们是<br /><span className="x-hot">盲簿</span></>} en={<>This is<br /><span className="x-hot">BlindBook</span></>} />
            </h2>
            <p className="x-say rv" suppressHydrationWarning style={d(120)}>
              <L
                zh={<>公链会把你的交易泄露两次：现在泄露给盯着内存池的机器人，将来泄露给量子计算机。盲簿是一个<b>密封批量订单簿</b>，两个问题一起解决。</>}
                en={<>Public chains leak your trade twice: today to the bots watching the mempool, later to quantum computers. BlindBook is a <b>sealed-batch order book</b> that answers both.</>}
              />
            </p>
          </div>
          <div className="x-stats">
            {[
              ['10', '/10', '项合约测试全部通过', 'contract tests passing'],
              ['120', 's', '每轮时长，然后统一结算', 'per round, then one settlement'],
              ['32', '', '笔订单一笔交易结算', 'orders settled in one transaction'],
              ['1088', 'B', 'ML-KEM-768 密文，在你的浏览器中生成', 'ML-KEM-768 ciphertext, made in your browser'],
            ].map(([n, u, zh, en], i) => (
              <div key={en} className="rv" suppressHydrationWarning style={d(i * 90)}>
                <div className="x-num">
                  <Odo value={n!} />
                  {u && <small>{u}</small>}
                </div>
                <p><L zh={zh!} en={en!} /></p>
              </div>
            ))}
          </div>
          <div className="x-quote rv" suppressHydrationWarning>
            <div>
              <p>
                <L zh={<>“在订单最要紧的时候，<b>没人看得见它</b>。”</>} en={<>“Nobody can see an order <b>while it matters</b>.”</>} />
              </p>
              <div className="x-by">
                <span className="x-ava"><LogoMark size={22} simple /></span>
                <span>
                  <b><L zh="盲簿" en="BlindBook" /></b>
                  <small><L zh="设计原则" en="Design principle" /></small>
                </span>
              </div>
            </div>
            <Link href="#how" className="x-btn line">
              <Roll zh="工作原理" en="How it works" />
            </Link>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------------- built on */}
      <section className="x-sec light tight" data-tone="light">
        <div className="wrap">
          <div className="x-split">
            <h2 className="x-h2 rv" suppressHydrationWarning>
              <L zh={<><span className="x-fade">技术</span><br />底座</>} en={<><span className="x-fade">Built</span><br />on</>} />
            </h2>
            <p className="x-side rv" suppressHydrationWarning>
              <L zh={<><b>经过检验的基础</b>：公开标准、公开价格、公开链。</>} en={<><b>Proven foundations</b>: open standards, open prices, an open chain.</>} />
            </p>
          </div>
          <div className="x-tiles">
            {BUILT_ON.map((t, i) => (
              <div key={t.name} className={`x-tile rv ${t.cls}`} suppressHydrationWarning style={d(i * 60)}>
                {t.name}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------------- problems */}
      <section className="x-sec light x-probs" data-tone="light">
        <div className="x-giant" aria-hidden>
          <L zh="问题所在" en="PROBLEMS" />
        </div>
        <div className="wrap x-stack">
          {PROBLEMS.map((c, i) => (
            <article key={c.img} className="x-card" style={{ '--k': i } as CSSProperties}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.img} alt="" loading="lazy" />
              <div className="x-card-in">
                <h3><L zh={c.title[0]} en={c.title[1]} /></h3>
                <p className="x-card-sub"><L zh={c.sub[0]} en={c.sub[1]} /></p>
                <p className="x-card-p"><L zh={c.p[0]} en={c.p[1]} /></p>
                <div className="x-card-meta">
                  <span>0{i + 1}</span>
                  <span><L zh={c.when[0]} en={c.when[1]} /></span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ---------------------------------------------------------------------- lab */}
      <section className="x-sec light x-lab" id="demo" data-tone="light">
        <div className="x-giant soft" aria-hidden>
          <L zh="盲簿 实验室" en="BLINDBOOK LAB" />
        </div>
        <div className="wrap">
          <div className="x-split">
            <div>
              <Tag zh="互动演示" en="Interactive" />
              <Words className="x-h2" zh="同一笔买单，|两个交易场所。" en="The same buy, two venues." />
            </div>
            <p className="x-side rv" suppressHydrationWarning>
              <L
                zh={<>在公开内存池和密封批次之间切换。同一个交易者，同样买入 5 BNB：<b>一个被三明治夹击，一个按中间价成交。</b></>}
                en={<>Flip between a public mempool and a sealed batch. Same trader, same 5 BNB buy: <b>one gets sandwiched, one settles at the midpoint.</b></>}
              />
            </p>
          </div>
          <div className="x-panel rv" suppressHydrationWarning>
            <MempoolDemo />
          </div>
          <div className="x-split" style={{ marginTop: 120 }}>
            <div>
              <Tag zh="动手试试" en="Try it" />
              <Words className="x-h2" zh="密封|一笔订单。" en="Seal an order." />
            </div>
            <p className="x-side rv" suppressHydrationWarning>
              <L zh={<>拖动滑块。左边是你的真实意图，<b>右边是外界能看到的全部内容。</b></>} en={<>Move the sliders. On the left is what you mean; <b>on the right is everything the world gets.</b></>} />
            </p>
          </div>
          <div className="x-panel rv" suppressHydrationWarning>
            <SealPlayground />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------- how */}
      <section className="x-sec light" id="how" data-tone="light">
        <div className="wrap">
          <Tag zh="工作原理" en="How it works" />
          <div className="x-split">
            <h2 className="x-h1 rv" suppressHydrationWarning>
              <L zh={<>六步，<br /><span className="x-hot">零泄露</span></>} en={<>Six steps,<br /><span className="x-hot">zero leaks</span></>} />
            </h2>
            <p className="x-side rv" suppressHydrationWarning>
              <L zh={<>从存入到结算，<b>你的方向、数量和限价</b>在本轮结束前都不会公开。</>} en={<>From deposit to settlement, <b>your side, size and limit</b> stay hidden until the round closes.</>} />
            </p>
          </div>
          <div className="x-list">
            {STEPS.map(([zh, en, pz, pe], i) => (
              <details key={en} className="x-row" open={i === 1}>
                <summary>
                  <span className="x-idx">[0{i + 1}]</span>
                  <span className="x-row-t"><L zh={zh!} en={en!} /></span>
                  <span className="x-plus" aria-hidden />
                </summary>
                <p><L zh={pz!} en={pe!} /></p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ quantum */}
      <section className="x-sec dark" id="quantum" data-tone="dark">
        <div className="wrap">
          <Tag zh="抗量子安全" en="Quantum safety" />
          <div className="x-split">
            <h2 className="x-h1 rv" suppressHydrationWarning>
              <L zh={<>为曲线被攻破<br /><span className="x-hot">的那一天</span></>} en={<>For the day<br /><span className="x-hot">the curves break</span></>} />
            </h2>
            <p className="x-side rv" suppressHydrationWarning>
              <L
                zh={<>订单用 <b>ML-KEM-768</b> 密封，这是 NIST 于 2024 年发布的后量子标准（FIPS 203）。</>}
                en={<>Orders are sealed with <b>ML-KEM-768</b>, the post-quantum standard NIST published in 2024 (FIPS 203).</>}
              />
            </p>
          </div>
          <div className="x-years">
            {TIMELINE.map((t) => (
              <div key={t.year} className="x-year rv" suppressHydrationWarning>
                <span className="x-yr">[{t.year}]</span>
                <div>
                  <h3><L zh={t.title[0]} en={t.title[1]} /></h3>
                  <p><L zh={t.p[0]} en={t.p[1]} /></p>
                </div>
                <span className="x-meta"><L zh={t.meta[0]} en={t.meta[1]} /></span>
              </div>
            ))}
          </div>
          <div className="x-panel dark rv" suppressHydrationWarning>
            <QDay />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------- cta */}
      <section className="x-sec light x-cta" data-tone="light">
        <div className="wrap">
          <Tag zh="开始交易" en="Start" />
          <h2 className="x-h1 rv" suppressHydrationWarning>
            <L zh={<>下一笔订单，<br /><span className="x-hot">没人能看懂</span></>} en={<>Place an order<br /><span className="x-hot">nobody can read</span></>} />
          </h2>
          <p className="x-side rv" suppressHydrationWarning style={{ marginTop: 24 }}>
            <L zh={<>BNB Chain 测试网上实时运行。<b>存入、密封、等待一轮，就这么简单。</b></>} en={<>Live on BNB Chain testnet. <b>Deposit, seal, wait one round. That&apos;s it.</b></>} />
          </p>
          <div className="row" style={{ marginTop: 36, gap: 12 }}>
            <Link href="/trade" className="x-btn hot">
              <Roll zh="启动应用" en="Launch app" />
            </Link>
            <Link href="#demo" className="x-btn line">
              <Roll zh="先看演示" en="See the demo" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
