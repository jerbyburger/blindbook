import type { Metadata } from 'next';
import { Fragment_Mono, Inter_Tight } from 'next/font/google';
import Link from 'next/link';

import Countdown from '@/components/Countdown';
import Motion from '@/components/Motion';
import Nav from '@/components/Nav';
import { APP_NAME, TAGLINE } from '@/lib/brand';

import './globals.css';

const sans = Inter_Tight({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const mono = Fragment_Mono({ subsets: ['latin'], weight: '400', variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  title: `${APP_NAME} — ${TAGLINE}`,
  description:
    'A sealed-batch dark pool on BNB Chain. Orders, balances and fills stay encrypted with Zama FHE (lattice-based, believed post-quantum).',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body>
        <Nav />
        {children}
        <footer className="footer">
          <div className="wrap">
            <div className="footer-grid">
              <div>
                <p className="h-md" style={{ maxWidth: 420 }}>
                  Trade in the dark. Settle in the open.
                </p>
                <p className="muted" style={{ color: 'rgba(244,242,236,.55)', maxWidth: 420 }}>
                  Testnet demo for the BNB Chain Privacy Hackathon (Zama track). Not audited. Test tokens only, no real
                  funds.
                </p>
              </div>
              <div>
                <h4>EXPLORE</h4>
                <ul>
                  <li><Link href="/#problem">The problem</Link></li>
                  <li><Link href="/#how">How it works</Link></li>
                  <li><Link href="/#quantum">Quantum safety</Link></li>
                  <li><Link href="/#faq">FAQ &amp; limits</Link></li>
                </ul>
              </div>
              <div>
                <h4>APP</h4>
                <ul>
                  <li><Link href="/trade">Launch testnet app</Link></li>
                  <li><Link href="/trade">Encryption self-test</Link></li>
                </ul>
              </div>
              <div>
                <h4>BUILT WITH</h4>
                <ul>
                  <li>Zama FHEVM</li>
                  <li>BNB Smart Chain</li>
                  <li>Lamport signatures</li>
                </ul>
              </div>
            </div>
            <div className="footer-big" aria-hidden>
              {APP_NAME}
            </div>
            <div className="footer-end">
              <div className="mono" style={{ color: 'rgba(244,242,236,.4)' }}>
                © 2026 {APP_NAME} · name not final
              </div>
              <div className="footer-deadline">
                <div className="mono" style={{ color: 'rgba(244,242,236,.5)', marginBottom: 8 }}>
                  BNB Privacy Hackathon · submissions close
                </div>
                <Countdown />
              </div>
            </div>
          </div>
        </footer>
        <Motion />
      </body>
    </html>
  );
}
