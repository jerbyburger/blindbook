import Link from 'next/link';
import type { CSSProperties } from 'react';

import MempoolDemo from '@/components/MempoolDemo';
import QDay from '@/components/QDay';
import ScrollStory from '@/components/ScrollStory';
import SealPlayground from '@/components/SealPlayground';
import { L, Odo, Roll, Words } from '@/components/Text';

/** Higgsfield fly-in, scrubbed by scroll (WebCodecs). Set to undefined to fall back to the still plate. */
const STORY_FRAMES: string | undefined = '/media/story.h264';

const d = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

const STEPS = [
  {
    t: ['存入资产，随时可取', 'Deposit, withdraw any time'],
    p: [
      '把 bBNB 或 bUSD 存入资金池。下单不会锁定资金，所以你随时都能取回。',
      'Move bBNB or bUSD into the pool. Orders never lock your funds, so you can always take them back out.',
    ],
    o: ['结果：资金就位，但没有透露你打算做什么。', 'Outcome: funds in place, and nothing about what you plan to do with them.'],
    vis: 'tiles',
  },
  {
    t: ['在浏览器里密封你的订单', 'Seal your order in the browser'],
    p: [
      '买卖方向、数量和限价在你的设备上用 ML-KEM-768（NIST 后量子标准 FIPS 203）加 AES-256-GCM 加密。链上只留下一个指纹和一段密文。',
      'Side, size and limit are encrypted on your device with ML-KEM-768 (NIST’s post-quantum standard, FIPS 203) and AES-256-GCM. The chain only gets a fingerprint and a sealed blob.',
    ],
    o: ['结果：本轮进行中，没人能读出你的订单，连买还是卖都看不到。', 'Outcome: while the round runs, nobody can read your order, not even whether you buy or sell.'],
    vis: 'cipher',
  },
  {
    t: ['本轮截止，按同一个公平价格成交', 'The round closes at one fair price'],
    p: [
      '两分钟后，合约记录 Chainlink 的 BNB/USD 价格。结算服务打开密封订单并公开到链上，合约逐一核对指纹，任何被篡改的订单都会被拒绝。',
      'After two minutes the contract snapshots Chainlink’s BNB/USD price. The settlement service opens the sealed orders and posts them; the contract checks each against its fingerprint and rejects anything tampered with.',
    ],
    o: ['结果：订单一旦提交，任何人（包括结算服务）都无法改动。', 'Outcome: once submitted, nobody can change an order, not even the settlement service.'],
    vis: 'bars',
  },
  {
    t: ['统一价格结算', 'Everyone settles at one price'],
    p: [
      '所有订单按同一个 Chainlink 价格先到先得地撮合，余额随即更新。即使结算服务宕机，你也能自己公开订单，资金随时可取。',
      'Every order crosses at the same Chainlink price, first come first served, and balances update. If the settlement service is ever down, you can reveal your own order, and your funds are always withdrawable.',
    ],
    o: ['结果：在订单最要紧的时候，没人能抢在你前面。', 'Outcome: nobody could trade ahead of you, because nobody could read your order while it mattered.'],
    vis: 'reveal',
  },
];

function StepVis({ kind }: { kind: string }) {
  if (kind === 'tiles')
    return (
      <div className="tiles">
        {Array.from({ length: 24 }, (_, k) => (
          <i key={k} style={{ '--k': k } as CSSProperties} />
        ))}
      </div>
    );
  if (kind === 'cipher')
    return (
      <div style={{ position: 'absolute', inset: 24, display: 'grid', gap: 10, alignContent: 'center' }}>
        {[['方向', 'side'], ['数量', 'size'], ['限价', 'limit']].map(([zh, en], i) => (
          <div key={en} className="cbox" style={{ minHeight: 0, padding: '12px 14px' }}>
            <span className="muted"><L zh={zh} en={en} /> · </span>0x{['9f3a1c7e0b', '41d0e8a2c6', 'c2b7f09d13'][i]}…{['e2', '7a', '5f'][i]}
          </div>
        ))}
        <div className="mono muted" style={{ textAlign: 'center' }}>
          <L zh="+ 输入证明 · 262 字节" en="+ input proof · 262 bytes" />
        </div>
      </div>
    );
  if (kind === 'bars')
    return (
      <div className="bars">
        {[0.7, 0.45, 0.9, 0.6, 0.8, 0.5].map((h, i) => (
          <div key={i} style={{ height: `${h * 100}%`, background: i % 2 ? 'var(--ink-2)' : 'var(--cobalt)', animationDelay: `${i * -0.4}s` }} />
        ))}
      </div>
    );
  return (
    <div className="roll-host" style={{ position: 'absolute', inset: 24, display: 'grid', placeContent: 'center', textAlign: 'center', gap: 8 }}>
      <span className="mono muted"><L zh="你的成交 · 悬停解密" en="Your fill · hover to decrypt" /></span>
      <span className="reveal-num">+5.000 cBNB @ $700.00</span>
    </div>
  );
}

function Head({ eyebrow, title, lead, light }: { eyebrow: [string, string]; title: [string, string]; lead: [string, string]; light?: boolean }) {
  return (
    <div className="sec-head">
      <div>
        <span className="eyebrow rv" suppressHydrationWarning style={light ? { color: 'rgba(244,242,236,.6)' } : undefined}>
          <L zh={eyebrow[0]} en={eyebrow[1]} />
        </span>
        <Words className="h-lg" zh={title[0]} en={title[1]} />
      </div>
      <p className="lead rv" suppressHydrationWarning style={d(120)}>
        <L zh={lead[0]} en={lead[1]} />
      </p>
    </div>
  );
}

export default function Home() {
  return (
    <main>
      <ScrollStory frames={STORY_FRAMES} />

      {/* ------------------------------------------------------------------ problem */}
      <section className="section" id="problem">
        <div className="wrap">
          <Head
            eyebrow={['问题所在', 'The problem']}
            title={['公链|会把你的交易|泄露两次。', 'Public chains leak your trade twice.']}
            lead={[
              '第一次是现在，泄露给盯着内存池的机器人；第二次是将来，今天被记录下来的加密数据，终将遇上明天的量子计算机。我们打造的交易场所，同时解决这两个问题。',
              'Once today, to the bots watching the mempool. And once again later, when today’s recorded encrypted data meets tomorrow’s quantum computers. We built a venue that answers both.',
            ]}
          />
          <div className="grid-3">
            {[
              ['现在 · 抢跑交易', 'Today · front-running', '你的订单在公开内存池里一览无余。机器人抢先买入、再卖给你，差价由你以滑点买单。', 'Your order sits readable in a public mempool. Bots buy ahead and sell into you, and you pay the difference as slippage.'],
              ['现在 · 策略泄露', 'Today · strategy leakage', '每一笔成交都永久公开。任何人都能追踪你的钱包、估算你的仓位，并针对你的下一步操作。', 'Every fill is public forever. Anyone can map your wallet, size your positions and trade against your next move.'],
              ['将来 · 先存储，后解密', 'Tomorrow · harvest now, decrypt later', '基于椭圆曲线的隐私方案，今天可以被记录，一旦大型量子计算机出现就会被攻破。', 'Privacy built on elliptic curves can be recorded now and broken once a large quantum computer exists.'],
            ].map(([hz, he, pz, pe], i) => (
              <div key={he} className="card rv" suppressHydrationWarning style={d(i * 100)}>
                <div className="mono accent" style={{ marginBottom: 40 }}>0{i + 1}</div>
                <h3 className="h-md" style={{ fontSize: 24 }}><L zh={hz} en={he} /></h3>
                <p className="muted" style={{ marginBottom: 0 }}><L zh={pz} en={pe} /></p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------------- demo */}
      <section className="section alt" id="demo">
        <div className="wrap">
          <Head
            eyebrow={['互动演示', 'Interactive']}
            title={['同一笔买单，|两个交易场所。', 'Watch the same buy in two venues.']}
            lead={[
              '在公开内存池和密封批次之间切换。同一个交易者，同样买入 5 BNB：一个被三明治夹击，一个按中间价成交。',
              'Flip between a public mempool and a sealed batch. Same trader, same 5 BNB buy. One gets sandwiched; one settles at the midpoint.',
            ]}
          />
          <MempoolDemo />
        </div>
      </section>

      {/* ---------------------------------------------------------------------- how */}
      <section className="section" id="how">
        <div className="wrap">
          <Head
            eyebrow={['工作原理', 'How it works']}
            title={['四个步骤，|无单可抢。', 'Four steps. Nothing to front-run.']}
            lead={[
              'BNB Chain 上的密封批量拍卖。每一轮进行时，所有订单都用抗量子加密锁住，内存池里没有任何可以复制、抢跑或夹击的东西。',
              'A sealed batch auction on BNB Chain. While a round is open every order is locked with post-quantum encryption, so there is nothing in the mempool to copy, front-run or sandwich.',
            ]}
          />
          <div className="stack">
            {STEPS.map((s, i) => (
              <article key={s.t[1]} className="step" style={{ '--n': i } as CSSProperties}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <span className="num"><L zh={`第 0${i + 1} 步`} en={`STEP 0${i + 1}`} /></span>
                  <h3 className="h-md"><L zh={s.t[0]} en={s.t[1]} /></h3>
                  <p className="muted" style={{ margin: 0, fontSize: 17 }}><L zh={s.p[0]} en={s.p[1]} /></p>
                  <p className="mono" style={{ marginTop: 'auto', marginBottom: 0, textTransform: 'none', letterSpacing: 0, fontSize: 13 }}>
                    <L zh={s.o[0]} en={s.o[1]} />
                  </p>
                </div>
                <div className="step-vis">
                  <StepVis kind={s.vis} />
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------- playground */}
      <section className="section alt">
        <div className="wrap">
          <Head
            eyebrow={['动手试试', 'Try it']}
            title={['密封|一笔订单。', 'Seal an order.']}
            lead={['拖动滑块。左边是你的真实意图，右边是外界能看到的全部内容。', 'Move the sliders. On the left is what you mean; on the right is everything the rest of the world gets.']}
          />
          <SealPlayground />
        </div>
      </section>

      {/* ------------------------------------------------------------------ quantum */}
      <section className="section ink" id="quantum">
        <div className="wrap">
          <Head
            light
            eyebrow={['抗量子安全', 'Quantum safety']}
            title={['为椭圆曲线|被攻破的那一天|而设计。', 'Built for the day the curves break.']}
            lead={[
              '订单用 ML-KEM-768 密封，这是 NIST 于 2024 年发布的后量子标准（FIPS 203），基于格密码，而不是椭圆曲线。',
              'Orders are sealed with ML-KEM-768, the post-quantum standard NIST published in 2024 (FIPS 203). It rests on lattice problems, not elliptic curves.',
            ]}
          />
          <QDay />
        </div>
      </section>

      {/* -------------------------------------------------------------------- stats */}
      <section className="section">
        <div className="wrap">
          <Head
            eyebrow={['实测数据', 'Measured, not promised']}
            title={['来自我们|自己测试的数字。', 'Numbers from our own test runs.']}
            lead={['来自合约测试套件和线上应用的实测。', 'From the contract test suite and the live app.']}
          />
          <div className="stats">
            <div className="rv" suppressHydrationWarning>
              <div className="big"><Odo value="10" /><small>/10</small></div>
              <p className="muted"><L zh="项合约测试全部通过：撮合、限价、资金、篡改检测、结算兜底" en="contract tests passing: matching, limits, funding, tamper checks, fallbacks" /></p>
            </div>
            <div className="rv" suppressHydrationWarning style={d(100)}>
              <div className="big"><Odo value="120" /><small>s</small></div>
              <p className="muted"><L zh="每轮时长：两分钟收单，然后统一结算" en="per round: two minutes of sealed orders, then one settlement" /></p>
            </div>
            <div className="rv" suppressHydrationWarning style={d(200)}>
              <div className="big"><Odo value="32" /></div>
              <p className="muted"><L zh="笔密封订单可进入同一轮，一笔交易完成结算" en="sealed orders per round, settled in one transaction" /></p>
            </div>
            <div className="rv" suppressHydrationWarning style={d(300)}>
              <div className="big"><Odo value="1088" /><small>B</small></div>
              <p className="muted"><L zh="ML-KEM-768 密文大小，在你的浏览器中生成" en="ML-KEM-768 ciphertext, made in your browser" /></p>
            </div>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------- tech marquee */}
      <section style={{ paddingBottom: 'clamp(90px,12vw,170px)' }}>
        <div className="marquee">
          <div className="marquee-track">
            {[0, 1].flatMap((k) =>
              [
                ['ML-KEM-768', 'ML-KEM-768', 'NIST 后量子标准 FIPS 203，在你的浏览器里运行。', 'NIST’s post-quantum standard, FIPS 203, running in your browser.'],
                ['AES-256-GCM', 'AES-256-GCM', '用一次性密钥加密订单内容。', 'Encrypts the order body with a one-time key.'],
                ['Chainlink BNB/USD', 'Chainlink BNB/USD', '每轮一个公允价格，没有可被操纵的盘口。', 'One fair price per round, no book to game.'],
                ['承诺-揭示', 'Commit–reveal', '链上指纹确保订单无法被篡改。', 'On-chain fingerprints make orders tamper-proof.'],
                ['BNB Smart Chain', 'BNB Smart Chain', '出块快、费用低，主网直接运行。', 'Fast, cheap blocks, live on mainnet.'],
                ['无需许可的结算', 'Permissionless settlement', '任何人都能触发结算，交易者也能自行公开订单。', 'Anyone can settle; traders can reveal their own orders.'],
              ].map(([bz, be, sz, se]) => (
                <div key={`${k}${be}`} className="tech" aria-hidden={k === 1}>
                  <b><L zh={bz} en={be} /></b>
                  <span><L zh={sz} en={se} /></span>
                </div>
              )),
            )}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------- comparison */}
      <section className="section alt" id="compare">
        <div className="wrap">
          <Head
            eyebrow={['方案对比', 'Compared']}
            title={['我们的|定位。', 'Where this sits.']}
            lead={['直观对比：不同类型的交易场所，分别向外界暴露了什么。', 'A plain look at what each kind of venue shows the world.']}
          />
          <div className="card rv" suppressHydrationWarning style={{ padding: 8, overflowX: 'auto' }}>
            <table className="cmp">
              <thead>
                <tr>
                  <th></th>
                  <th><L zh="公开 DEX" en="Public DEX" /></th>
                  <th><L zh="提交-揭示拍卖" en="Commit–reveal auction" /></th>
                  <th><L zh="盲簿" en="BlindBook" /></th>
                </tr>
              </thead>
              <tbody>
                {[
                  [['本轮进行中的订单', 'Order while the round is open'], ['完全公开', 'Fully public', 'bad'], ['揭示前隐藏', 'Hidden until reveal', ''], ['抗量子密封', 'Sealed, post-quantum']],
                  [['揭示', 'Reveal step'], ['无', 'None', ''], ['交易者必须回来揭示', 'Traders must come back', 'bad'], ['自动完成，也可自行揭示', 'Automatic, or do it yourself']],
                  [['抢跑 / 三明治攻击', 'Front-running / sandwich'], ['常见', 'Common', 'bad'], ['较难', 'Harder', ''], ['本轮内无从读取', 'Nothing to read in time']],
                  [['成交价格', 'Execution price'], ['随你的单量变动', 'Moves with your size', ''], ['清算价', 'Clearing price', ''], ['Chainlink 价格', 'Chainlink price']],
                  [['抗量子方案', 'Quantum story'], ['无', 'None', ''], ['取决于方案', 'Depends on scheme', ''], ['ML-KEM-768（FIPS 203）', 'ML-KEM-768 (FIPS 203)']],
                ].map(([row, a, b, us]) => (
                  <tr key={row[1]}>
                    <td><L zh={row[0]} en={row[1]} /></td>
                    <td className={a[2]}><L zh={a[0]} en={a[1]} /></td>
                    <td className={b[2]}><L zh={b[0]} en={b[1]} /></td>
                    <td className="us"><L zh={us[0]} en={us[1]} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------- cta */}
      <section className="cta">
        <div className="cta-bg" aria-hidden />
        <div className="wrap" style={{ position: 'relative' }}>
          <span className="eyebrow rv" suppressHydrationWarning><L zh="BNB Chain · 实时加密" en="BNB Chain · live encryption" /></span>
          <Words as="h2" className="h-xl" zh="下一笔|没人能看懂的|订单。" en="Place an order nobody can read." />
          <div className="row rv" suppressHydrationWarning style={{ justifyContent: 'center', marginTop: 36, gap: 12, ...d(200) }}>
            <Link href="/trade" className="btn">
              <span className="dot" />
              <Roll zh="启动应用" en="Launch app" />
            </Link>
            <Link href="#how" className="btn light">
              <Roll zh="工作原理" en="How it works" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
