import Link from 'next/link';

import LangToggle from './LangToggle';
import Logo from './Logo';
import MenuButton from './MenuButton';

/** Template nav: the logo on the left; on the right only the language switch and the two-line menu button. */
export default function Nav() {
  return (
    <header className="nav xn" suppressHydrationWarning>
      <div className="xn-bar">
        <Link href="/" className="brand" aria-label="Encryptic 密易">
          <Logo />
        </Link>
        <div className="xn-right">
          <LangToggle />
          <MenuButton />
        </div>
      </div>
    </header>
  );
}
