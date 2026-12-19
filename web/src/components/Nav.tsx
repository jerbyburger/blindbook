import Link from 'next/link';

import { APP_NAME } from '@/lib/brand';

import { Roll } from './Text';

export default function Nav() {
  return (
    <header className="nav" suppressHydrationWarning>
      <div className="wrap nav-bar">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden />
          {APP_NAME}
        </Link>
        <nav className="nav-links" aria-label="Sections">
          <Link href="/#problem"><Roll text="Problem" /></Link>
          <Link href="/#how"><Roll text="How it works" /></Link>
          <Link href="/#quantum"><Roll text="Quantum" /></Link>
          <Link href="/#faq"><Roll text="FAQ" /></Link>
        </nav>
        <Link href="/trade" className="btn">
          <span className="dot" />
          <Roll text="Launch testnet app" />
        </Link>
      </div>
    </header>
  );
}
