import Link from 'next/link';

import { TAGLINE } from '@/lib/brand';

const steps = [
  {
    t: '1. Encrypt in your browser',
    d: 'Side, size and limit price are encrypted with Zama FHE before they leave the page. The chain only ever sees ciphertext.',
  },
  {
    t: '2. Seal the batch',
    d: 'Orders collect for a short epoch. Nobody (not validators, not bots, not us) can read them, so there is nothing to front-run.',
  },
  {
    t: '3. Match on encrypted data',
    d: 'The contract checks each limit and balance and nets buys against sells at the oracle midpoint, all without decrypting.',
  },
  {
    t: '4. Only you see your fill',
    d: 'Balances move under encryption. Each trader decrypts only their own fill and balance with a wallet signature.',
  },
];

const rows: [string, string, string, string][] = [
  ['Order visible in mempool', 'Yes', 'No', 'No'],
  ['Front-runnable / sandwichable', 'Yes', 'Mostly no', 'No'],
  ['History readable after Q-Day', 'Already public', 'Often (elliptic-curve encryption)', 'No (lattice-based FHE)'],
  ['Withdrawals safe if ECDSA breaks', 'No', 'No', 'Optional Lamport (hash-based) keys'],
];

export default function Home() {
  return (
    <main>
      <div className="hero">
        <div className="eyebrow">{TAGLINE}</div>
        <h1>Trade without showing your hand. Today, and after quantum computers arrive.</h1>
        <p>
          A sealed-batch dark pool on BNB Chain. Your order&apos;s side, size and price stay encrypted while it waits,
          while it is matched, and forever after, using lattice-based FHE that quantum computers are not known to
          break.
        </p>
        <div className="row" style={{ marginTop: 28 }}>
          <Link href="/trade" className="btn">
            Try it on BSC testnet
          </Link>
          <a className="btn ghost" href="#qday">
            Why &ldquo;quantum-safe&rdquo;?
          </a>
        </div>
      </div>

      <section id="how">
        <h2>How it works</h2>
        <div className="grid">
          {steps.map((s) => (
            <div className="card" key={s.t}>
              <h3>{s.t}</h3>
              <p>{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="qday">
        <h2>Harvest now, decrypt later</h2>
        <p className="muted" style={{ maxWidth: 760 }}>
          Blockchains keep everything forever. Data encrypted to elliptic-curve keys can be stored today and opened
          once a large quantum computer exists. Zama&apos;s TFHE is built on lattice problems (the same family as
          NIST&apos;s post-quantum standards), so sealed orders stay sealed. Wallet signatures are still ECDSA, which
          a quantum computer would break, so withdrawals can also require a one-time Lamport signature.
        </p>
        <div className="card" style={{ marginTop: 20, overflowX: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th></th>
                <th>Public DEX</th>
                <th>Typical privacy tool</th>
                <th>This pool</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([q, a, b, c]) => (
                <tr key={q}>
                  <td>{q}</td>
                  <td className="no">{a}</td>
                  <td>{b}</td>
                  <td className="yes">{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2>Honest limits</h2>
        <div className="grid">
          <div className="card">
            <h3>What still leaks</h3>
            <p>That an address placed an order in an epoch, deposit and withdraw events, and the reference price.</p>
          </div>
          <div className="card">
            <h3>Oracle price</h3>
            <p>Orders cross at a reference midpoint. The testnet uses an owner-set oracle; production would use Chainlink.</p>
          </div>
          <div className="card">
            <h3>Not &ldquo;quantum-proof&rdquo;</h3>
            <p>Order data is post-quantum encrypted. ECDSA wallets are not; PQ mode only protects withdrawals.</p>
          </div>
        </div>
      </section>
    </main>
  );
}
