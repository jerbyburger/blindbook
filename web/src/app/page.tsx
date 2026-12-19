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
    t: ['存入资产，余额即刻变成密文', 'Deposit, and your balance turns to ciphertext'],
    p: [
      '把 cBNB 或 cUSDT 存入资金池。从这一刻起，你的余额在链上是一个加密的 euint64：合约可以对它做加减，但谁也读不出数字。',
      'Move cBNB or cUSDT into the pool. From that moment your balance is an encrypted euint64 on-chain. The contract can add to it and subtract from it; nobody can read it.',
    ],
    o: ['结果：链上有余额，却看不到任何数字。', 'Outcome: an on-chain balance with no visible number.'],
    vis: 'tiles',
  },
  {
    t: ['在浏览器里密封你的订单', 'Seal your order in the browser'],
    p: [
      '买卖方向、数量和限价都在你的设备上用 Zama 公钥加密，并附带一个零知识证明，证明这些值格式正确。连你是买还是卖都不会暴露。',
      'Side, size and limit are encrypted on your device with Zama’s public key and sent with one zero-knowledge proof that they are well formed. Even whether you buy or sell is hidden.',
    ],
    o: ['结果：每位交易者每个周期一笔订单，3 个加密值，1 个证明。', 'Outcome: one order per trader per epoch, 3 encrypted values, 1 proof.'],
    vis: 'cipher',
  },
  {
    t: ['批次截止，按同一个公平价格成交', 'The batch closes at one fair price'],
    p: [
      '周期结束时记录预言机中间价。合约在密文上逐一检查每笔订单的限价和资金，并为每笔订单同时计算买入和卖出两条分支，方向因此永不泄露。',
      'When the epoch ends the oracle midpoint is snapshotted. The contract checks every order’s limit and funds against that price on ciphertext, computing the buy and the sell branch for each so the side never leaks.',
    ],
    o: ['结果：不解密任何一笔订单，就算出总买量和总卖量。', 'Outcome: total buy and sell volume worked out without decrypting a single order.'],
    vis: 'bars',
  },
  {
    t: ['结算完成，只有你能看到成交', 'Settle, and only you can read your fill'],
    p: [
      '撮合量按先到先得分配，余额在加密状态下完成划转。你签一次授权，就能解密自己的成交，别人都看不到。',
      'Matched volume is filled first come, first served, and balances move while still encrypted. You sign a permit and decrypt your own fill. Nobody else can.',
    ],
    o: ['结果：交易在公链上完成，条款却只有你自己知道。', 'Outcome: a trade that happened in public, with terms only you can see.'],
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
            title={['四个步骤，|零明文。', 'Four steps. Zero plaintext.']}
            lead={[
              'BNB Chain 上的密封批量拍卖。所有可能对你不利的数据都用全同态加密保护，合约无需看到它们就能直接计算。',
              'A sealed batch auction on BNB Chain. Every value that could hurt you is encrypted with fully homomorphic encryption, so the contract computes on it without ever seeing it.',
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
              'Zama 的全同态加密建立在格密码难题上，而不是椭圆曲线。对于仍使用 ECDSA 的提现环节，你可以开启基于哈希的一次性签名。',
              'Zama’s FHE rests on lattice problems, not elliptic curves. And for the part that still uses ECDSA, withdrawals, you can switch on a hash-based one-time signature.',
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
            lead={['来自 FHEVM 模拟环境中的合约测试套件，以及 Zama 线上中继器的实测。', 'From the contract test suite on the FHEVM mock and Zama’s live relayer.']}
          />
          <div className="stats">
            <div className="rv" suppressHydrationWarning>
              <div className="big"><Odo value="10" /><small>/10</small></div>
              <p className="muted"><L zh="项合约测试全部通过：撮合、限价、资金、周期、抗量子提现" en="contract tests passing: matching, limits, funding, epochs, PQ withdraw" /></p>
            </div>
            <div className="rv" suppressHydrationWarning style={d(100)}>
              <div className="big"><Odo value="37" /><small>%</small></div>
              <p className="muted"><L zh="一次 4 笔订单的结算仅占用单笔交易 FHE 额度的比例" en="of the per-transaction FHE budget used by a 4-order settle chunk" /></p>
            </div>
            <div className="rv" suppressHydrationWarning style={d(200)}>
              <div className="big"><Odo value="32" /></div>
              <p className="muted"><L zh="笔密封订单可进入同一批次，分块结算" en="sealed orders per batch, settled in chunks" /></p>
            </div>
            <div className="rv" suppressHydrationWarning style={d(300)}>
              <div className="big"><Odo value="262" /><small>B</small></div>
              <p className="muted"><L zh="一笔加密订单的输入证明大小，在你的浏览器中生成" en="input proof for an encrypted order, made in your browser" /></p>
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
                ['Zama FHEVM', 'Zama FHEVM', '在链上直接计算加密的整数和布尔值。', 'Encrypted integers and booleans computed on-chain.'],
                ['TFHE · 格密码', 'TFHE · lattices', '安全性基于带误差学习（LWE）问题，被认为可抵御量子攻击。', 'Security from Learning With Errors, believed quantum-resistant.'],
                ['BNB Smart Chain', 'BNB Smart Chain', '出块快、费用低，Zama 已在 BSC 主网运行全同态加密。', 'Fast, cheap blocks; Zama runs FHE on BSC mainnet.'],
                ['Lamport 签名', 'Lamport signatures', '基于哈希的一次性密钥，守护抗量子模式下的提现。', 'Hash-based one-time keys guard PQ-mode withdrawals.'],
                ['预言机中间价', 'Oracle midpoint', '每个批次一个参考价格，没有可被操纵的订单簿。', 'One reference price per batch, no order book to game.'],
                ['门限密钥管理', 'Threshold KMS', '解密密钥分散在多个节点，任何单一方都无法独自掌握。', 'Decryption keys split across a network, never held by one party.'],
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
                  <th><L zh="本暗池" en="This dark pool" /></th>
                </tr>
              </thead>
              <tbody>
                {[
                  [['成交前的订单', 'Order before it fills'], ['完全公开', 'Fully public', 'bad'], ['揭示前隐藏', 'Hidden until reveal', ''], ['永不公开', 'Never revealed']],
                  [['成交后的订单', 'Order after it fills'], ['永久公开', 'Public forever', 'bad'], ['揭示后公开', 'Public after reveal', 'bad'], ['仅你可解密', 'Only you can decrypt']],
                  [['抢跑 / 三明治攻击', 'Front-running / sandwich'], ['常见', 'Common', 'bad'], ['较难', 'Harder', ''], ['无从读取', 'Nothing to read']],
                  [['成交价格', 'Execution price'], ['随你的单量变动', 'Moves with your size', ''], ['清算价', 'Clearing price', ''], ['预言机中间价', 'Oracle midpoint']],
                  [['抗量子方案', 'Quantum story'], ['无', 'None', ''], ['取决于方案', 'Depends on scheme', ''], ['格基 FHE + Lamport 提现', 'Lattice FHE + Lamport withdrawals']],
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
