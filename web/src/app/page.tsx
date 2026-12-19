import Link from 'next/link';
import type { CSSProperties } from 'react';

import MempoolDemo from '@/components/MempoolDemo';
import QDay from '@/components/QDay';
import ScrollStory from '@/components/ScrollStory';
import SealPlayground from '@/components/SealPlayground';
import { Odo, Roll, Words } from '@/components/Text';

/** Higgsfield fly-in, scrubbed by scroll (WebCodecs). Set to undefined to fall back to the still plate. */
const STORY_FRAMES: string | undefined = '/media/story.h264';

const d = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties;

const STEPS = [
  {
    t: 'Deposit, and your balance turns to ciphertext',
    p: 'Move test cBNB or cUSDT into the pool. From that moment your balance is an encrypted euint64 on-chain. The contract can add to it and subtract from it; nobody can read it.',
    o: 'Outcome: an on-chain balance with no visible number.',
    vis: 'tiles',
  },
  {
    t: 'Seal your order in the browser',
    p: 'Side, size and limit are encrypted on your device with Zama’s public key and sent with one zero-knowledge proof that they are well formed. Even whether you buy or sell is hidden.',
    o: 'Outcome: one order per trader per epoch, 3 encrypted values, 1 proof.',
    vis: 'cipher',
  },
  {
    t: 'The batch closes at one fair price',
    p: 'When the epoch ends the oracle midpoint is snapshotted. The contract checks every order’s limit and funds against that price on ciphertext, computing the buy and the sell branch for each so the side never leaks.',
    o: 'Outcome: total buy and sell volume worked out without decrypting a single order.',
    vis: 'bars',
  },
  {
    t: 'Settle, and only you can read your fill',
    p: 'Matched volume is filled first come, first served, and balances move while still encrypted. You sign a permit and decrypt your own fill. Nobody else can.',
    o: 'Outcome: a trade that happened in public, with terms only you can see.',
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
        {['side', 'size', 'limit'].map((k, i) => (
          <div key={k} className="cbox" style={{ minHeight: 0, padding: '12px 14px' }}>
            <span className="muted">{k} · </span>0x{['9f3a1c7e0b', '41d0e8a2c6', 'c2b7f09d13'][i]}…{['e2', '7a', '5f'][i]}
          </div>
        ))}
        <div className="mono muted" style={{ textAlign: 'center' }}>+ input proof · 262 bytes</div>
      </div>
    );
  if (kind === 'bars')
    return (
      <div className="bars">
        {[0.7, 0.45, 0.9, 0.6, 0.8, 0.5].map((h, i) => (
          <div key={i} style={{ height: `${h * 100}%`, background: i % 2 ? 'var(--ink)' : 'var(--cobalt)', animationDelay: `${i * -0.4}s` }} />
        ))}
      </div>
    );
  return (
    <div className="roll-host" style={{ position: 'absolute', inset: 24, display: 'grid', placeContent: 'center', textAlign: 'center', gap: 8 }}>
      <span className="mono muted">Your fill · hover to decrypt</span>
      <span className="reveal-num">+5.000 cBNB @ $700.00</span>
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
          <div className="sec-head">
            <div>
              <span className="eyebrow rv" suppressHydrationWarning>The problem</span>
              <Words className="h-lg" text="Public chains leak your trade twice." />
            </div>
            <p className="lead rv" suppressHydrationWarning style={d(120)}>
              Once today, to the bots watching the mempool. And once again later, when today&apos;s recorded
              encrypted data meets tomorrow&apos;s quantum computers. We built a venue that answers both.
            </p>
          </div>
          <div className="grid-3">
            {[
              ['Today · front-running', 'Your order sits readable in a public mempool. Bots buy ahead and sell into you, and you pay the difference as slippage.'],
              ['Today · strategy leakage', 'Every fill is public forever. Anyone can map your wallet, size your positions and trade against your next move.'],
              ['Tomorrow · harvest now, decrypt later', 'Privacy built on elliptic curves can be recorded now and broken once a large quantum computer exists.'],
            ].map(([h, p], i) => (
              <div key={h} className="card rv" suppressHydrationWarning style={d(i * 100)}>
                <div className="mono accent" style={{ marginBottom: 40 }}>0{i + 1}</div>
                <h3 className="h-md" style={{ fontSize: 24 }}>{h}</h3>
                <p className="muted" style={{ marginBottom: 0 }}>{p}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------------- demo */}
      <section className="section alt" id="demo">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <span className="eyebrow rv" suppressHydrationWarning>Interactive</span>
              <Words className="h-lg" text="Watch the same buy in two venues." />
            </div>
            <p className="lead rv" suppressHydrationWarning style={d(120)}>
              Flip between a public mempool and a sealed batch. Same trader, same 5 BNB buy. One gets sandwiched; one
              settles at the midpoint.
            </p>
          </div>
          <MempoolDemo />
        </div>
      </section>

      {/* ---------------------------------------------------------------------- how */}
      <section className="section" id="how">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <span className="eyebrow rv" suppressHydrationWarning>How it works</span>
              <Words className="h-lg" text="Four steps. Zero plaintext." />
            </div>
            <p className="lead rv" suppressHydrationWarning style={d(120)}>
              A sealed batch auction on BNB Chain. Every value that could hurt you is encrypted with fully homomorphic
              encryption, so the contract computes on it without ever seeing it.
            </p>
          </div>
          <div className="stack">
            {STEPS.map((s, i) => (
              <article key={s.t} className="step" style={{ '--n': i } as CSSProperties}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <span className="num">STEP 0{i + 1}</span>
                  <h3 className="h-md">{s.t}</h3>
                  <p className="muted" style={{ margin: 0, fontSize: 17 }}>{s.p}</p>
                  <p className="mono" style={{ marginTop: 'auto', marginBottom: 0, textTransform: 'none', letterSpacing: 0, fontSize: 13 }}>{s.o}</p>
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
          <div className="sec-head">
            <div>
              <span className="eyebrow rv" suppressHydrationWarning>Try it</span>
              <Words className="h-lg" text="Seal an order." />
            </div>
            <p className="lead rv" suppressHydrationWarning style={d(120)}>
              Move the sliders. On the left is what you mean; on the right is everything the rest of the world gets.
            </p>
          </div>
          <SealPlayground />
        </div>
      </section>

      {/* ------------------------------------------------------------------ quantum */}
      <section className="section ink" id="quantum">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <span className="eyebrow rv" suppressHydrationWarning style={{ color: 'rgba(244,242,236,.6)' }}>Quantum safety</span>
              <Words className="h-lg" text="Built for the day the curves break." />
            </div>
            <p className="lead rv" suppressHydrationWarning style={d(120)}>
              Zama&apos;s FHE rests on lattice problems, not elliptic curves. And for the part that still uses
              ECDSA, withdrawals, you can switch on a hash-based one-time signature.
            </p>
          </div>
          <QDay />
        </div>
      </section>

      {/* -------------------------------------------------------------------- stats */}
      <section className="section">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <span className="eyebrow rv" suppressHydrationWarning>Measured, not promised</span>
              <Words className="h-lg" text="Numbers from our own test runs." />
            </div>
            <p className="lead rv" suppressHydrationWarning style={d(120)}>
              From the contract test suite on the FHEVM mock and Zama’s live BSC-testnet relayer. Unaudited.
            </p>
          </div>
          <div className="stats">
            <div className="rv" suppressHydrationWarning>
              <div className="big"><Odo value="10" /><small>/10</small></div>
              <p className="muted">contract tests passing: matching, limits, funding, epochs, PQ withdraw</p>
            </div>
            <div className="rv" suppressHydrationWarning style={d(100)}>
              <div className="big"><Odo value="37" /><small>%</small></div>
              <p className="muted">of the per-transaction FHE budget used by a 4-order settle chunk</p>
            </div>
            <div className="rv" suppressHydrationWarning style={d(200)}>
              <div className="big"><Odo value="32" /></div>
              <p className="muted">sealed orders per batch, settled in chunks</p>
            </div>
            <div className="rv" suppressHydrationWarning style={d(300)}>
              <div className="big"><Odo value="262" /><small>B</small></div>
              <p className="muted">input proof for an encrypted order, made in your browser</p>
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
                ['Zama FHEVM', 'Encrypted integers and booleans computed on-chain.'],
                ['TFHE · lattices', 'Security from Learning With Errors, believed quantum-resistant.'],
                ['BNB Smart Chain', 'Fast, cheap blocks; Zama runs FHE on BSC mainnet.'],
                ['Lamport signatures', 'Hash-based one-time keys guard PQ-mode withdrawals.'],
                ['Oracle midpoint', 'One reference price per batch, no order book to game.'],
                ['Threshold KMS', 'Decryption keys split across a network, never held by one party.'],
              ].map(([b, s]) => (
                <div key={`${k}${b}`} className="tech" aria-hidden={k === 1}>
                  <b>{b}</b>
                  <span>{s}</span>
                </div>
              )),
            )}
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------------- comparison */}
      <section className="section alt">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <span className="eyebrow rv" suppressHydrationWarning>Compared</span>
              <Words className="h-lg" text="Where this sits." />
            </div>
            <p className="lead rv" suppressHydrationWarning style={d(120)}>A plain look at what each kind of venue shows the world.</p>
          </div>
          <div className="card rv" suppressHydrationWarning style={{ padding: 8, overflowX: 'auto' }}>
            <table className="cmp">
              <thead>
                <tr><th></th><th>Public DEX</th><th>Commit–reveal auction</th><th>This dark pool</th></tr>
              </thead>
              <tbody>
                <tr><td>Order before it fills</td><td className="bad">Fully public</td><td>Hidden until reveal</td><td className="us">Never revealed</td></tr>
                <tr><td>Order after it fills</td><td className="bad">Public forever</td><td className="bad">Public after reveal</td><td className="us">Only you can decrypt</td></tr>
                <tr><td>Front-running / sandwich</td><td className="bad">Common</td><td>Harder</td><td className="us">Nothing to read</td></tr>
                <tr><td>Execution price</td><td>Moves with your size</td><td>Clearing price</td><td className="us">Oracle midpoint</td></tr>
                <tr><td>Quantum story</td><td>None</td><td>Depends on scheme</td><td className="us">Lattice FHE + Lamport withdrawals</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------- faq */}
      <section className="section" id="faq">
        <div className="wrap" style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1.6fr)', gap: 48 }}>
          <div>
            <span className="eyebrow rv" suppressHydrationWarning>FAQ &amp; honest limits</span>
            <Words className="h-lg" text="What it does not do." />
          </div>
          <div className="faq rv" suppressHydrationWarning>
            {[
              ['Is it really quantum-proof?', 'Nothing is proven quantum-proof. TFHE is built on lattice problems believed to resist quantum attacks. Your wallet still signs transactions with ECDSA; PQ mode adds a hash-based Lamport signature to every withdrawal from the pool, and the key rotates after each use.'],
              ['What still leaks?', 'Which addresses placed an order in an epoch, how many orders there were, and when deposits and withdrawals happen. Side, size, limit, balances and fills stay encrypted.'],
              ['Who can decrypt my order?', 'Only addresses the contract allows. Decryption runs through Zama’s threshold key network, so no single party holds the key. You decrypt your own balance and fill with a signed permit.'],
              ['Why only 32 orders per batch?', 'FHE operations have a per-transaction budget on-chain. Settlement runs in chunks: a chunk of 4 orders uses about 7.3M of the 20M budget, so a full batch settles over several transactions.'],
              ['Where does the price come from?', 'For now, a demo oracle set to $700 per BNB by the deployer. A Chainlink feed is on the roadmap.'],
              ['Can I use it with real money?', 'No. The pool trades free demo tokens (cBNB, cUSDT) from a faucet; they have no value and are not real BNB or USDT. It has not been audited, and the price comes from a demo oracle.'],
            ].map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------------- cta */}
      <section className="cta">
        <div className="cta-bg" aria-hidden />
        <div className="wrap" style={{ position: 'relative' }}>
          <span className="eyebrow rv" suppressHydrationWarning>BNB Chain · live encryption</span>
          <Words as="h2" className="h-xl" text="Place an order nobody can read." />
          <div className="row rv" suppressHydrationWarning style={{ justifyContent: 'center', marginTop: 36, gap: 12, ...d(200) }}>
            <Link href="/trade" className="btn">
              <span className="dot" />
              <Roll text="Launch app" />
            </Link>
            <Link href="#how" className="btn light">
              <Roll text="How it works" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
