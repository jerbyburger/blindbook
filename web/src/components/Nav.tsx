import Link from 'next/link';

import { APP_NAME } from '@/lib/brand';

import LangToggle from './LangToggle';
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
          <Link href="/#problem"><Roll zh="问题" en="Problem" /></Link>
          <Link href="/#how"><Roll zh="工作原理" en="How it works" /></Link>
          <Link href="/#quantum"><Roll zh="抗量子" en="Quantum" /></Link>
          <Link href="/#compare"><Roll zh="对比" en="Compare" /></Link>
        </nav>
        <div className="nav-right">
          <Link href="/trade" className="btn">
            <span className="dot" />
            <Roll zh="启动应用" en="Launch app" />
          </Link>
          <LangToggle />
        </div>
      </div>
    </header>
  );
}
