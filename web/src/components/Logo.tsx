import { APP_NAME, APP_NAME_ZH } from '@/lib/brand';

/** BlindBook mark: a ledger page with one line blacked out ("blinded") in blue, on a hard offset shadow. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 28 28" aria-hidden>
      <rect x="7" y="7" width="20" height="20" fill="var(--cobalt)" />
      <rect x="2" y="2" width="20" height="20" fill="#000" stroke="#fff" strokeWidth="2" />
      <rect x="6" y="6.5" width="12" height="2" fill="#fff" />
      <rect x="6" y="11" width="12" height="5" fill="var(--cobalt)" />
      <rect x="6" y="18.5" width="7" height="2" fill="#fff" />
    </svg>
  );
}

export default function Logo() {
  return (
    <span className="logo">
      <LogoMark />
      <span className="logo-word">{APP_NAME.toUpperCase()}</span>
      <span className="logo-zh">{APP_NAME_ZH}</span>
    </span>
  );
}
