import type { Metadata } from 'next';
import Link from 'next/link';

import { APP_NAME, TAGLINE } from '@/lib/brand';

import './globals.css';

export const metadata: Metadata = {
  title: `${APP_NAME} — ${TAGLINE}`,
  description:
    'A sealed-batch dark pool on BNB Chain. Orders, balances and fills stay encrypted with Zama FHE (lattice-based, believed post-quantum).',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <div className="wrap">
          <nav className="nav">
            <Link href="/" className="brand">
              {APP_NAME}
              <span>.</span>
            </Link>
            <div className="row">
              <Link href="/#how">How it works</Link>
              <Link href="/trade" className="btn">
                Launch testnet app
              </Link>
            </div>
          </nav>
          {children}
          <footer className="footer">
            Testnet demo for the BNB Chain Privacy Hackathon (Zama track). Not audited. No real funds.
          </footer>
        </div>
      </body>
    </html>
  );
}
