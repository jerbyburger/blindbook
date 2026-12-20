import Link from 'next/link';
import type { CSSProperties } from 'react';

import MempoolDemo from '@/components/MempoolDemo';
import QDay from '@/components/QDay';
import ScrollStory from '@/components/ScrollStory';
import SealPlayground from '@/components/SealPlayground';
import StepsRail from '@/components/StepsRail';
import { L, Odo, Roll, Words } from '@/components/Text';

/** Higgsfield fly-in, scrubbed by scroll (WebCodecs). Set to undefined to fall back to the still plate. */
const STORY_FRAMES: string | undefined = '/media/story.h264';

const ROW_A: [string, string, string][] = [
  ['ML-KEM-768', 'ML-KEM-768', 'amber'],
  ['抗量子', 'Post-quantum', ''],
  ['无单可抢', 'Nothing to front-run', 'ghost'],
  ['Chainlink 价格', 'Chainlink price', ''],
  ['机器人：看不见', 'Bots: blind', 'steel'],
  ['FIPS 203', 'FIPS 203', ''],
];
const ROW_B: [string, string, string][] = [
  ['密封订单', 'Sealed orders', ''],
  ['BNB Chain 主网', 'BNB Chain mainnet', 'ghost'],
  ['统一价格', 'One fair price', 'amber'],
  ['自行公开', 'Self-reveal', ''],
  ['随时可取', 'Withdraw any time', 'ghost'],
  ['120 秒一轮', '120 s rounds', ''],
];

const d = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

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

      <StepsRail />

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

      {/* ------------------------------------------------------------- pill marquee */}
      <section className="pills" aria-label="Built with">
        {[ROW_A, ROW_B].map((row, r) => (
          <div key={r} className={`pills-row${r ? ' rev' : ''}`}>
            {[0, 1].flatMap((k) =>
              row.map(([zh, en, tone], n) => (
                <span key={`${k}-${n}`} className={`pill-x ${tone}`} aria-hidden={k === 1}>
                  <L zh={zh} en={en} />
                </span>
              )),
            )}
          </div>
        ))}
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
