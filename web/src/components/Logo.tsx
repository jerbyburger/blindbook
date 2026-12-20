import { APP_NAME_ZH } from '@/lib/brand';

/**
 * BlindBook mark: a split-stem B with a gold padlock where the middle bar would be. The full version adds two order
 * traces (steel = the bots, amber = your order) that stop short of the lock. Under ~40px use `simple`: the traces
 * would blur, so it is just the B and the lock.
 */
export function LogoMark({ size = 32, simple = false, className }: { size?: number; simple?: boolean; className?: string }) {
  return (
    <svg className={className ?? 'logo-mark'} width={size} height={size * (84 / 76)} viewBox="22 18 76 84" aria-hidden>
      <g className="lm-b" fill="#f6ece0">
        <rect x="26" y="22" width="12" height="35" />
        <rect x="26" y="59" width="12" height="39" />
        <rect x="38" y="53" width="12" height="4" />
        <rect x="38" y="59" width="12" height="4" />
      </g>
      <g className="lm-s" fill="none" stroke="#f6ece0" strokeWidth="12">
        <path d="M26 28 H70 A15 15 0 0 1 70 58" />
        <path d="M70 58 A17 17 0 0 1 70 92 H26" />
      </g>
      {!simple && (
        <g fill="none" strokeWidth="3.4" strokeLinejoin="round">
          <path d="M38 46 H45 L51 40 H68" stroke="#7fa7c9" />
          <circle cx="71" cy="40" r="3.8" fill="#7fa7c9" stroke="none" />
          <path d="M38 70 H45 L51 76 H68" stroke="#e8a25a" />
          <circle cx="71" cy="76" r="3.8" fill="#e8a25a" stroke="none" />
        </g>
      )}
      <g transform={simple ? 'translate(59 60) scale(1.5) translate(-59 -60)' : undefined}>
        <path d="M55 56 V52.5 A4 4 0 0 1 63 52.5 V56" fill="none" stroke="#ffb347" strokeWidth={simple ? 3 : 2.6} />
        <rect x="52.5" y="55.5" width="13" height="11" rx="2" fill="#ffb347" />
        <circle cx="59" cy="60" r="1.7" fill="#120c09" />
        <rect x="58.25" y="60.5" width="1.5" height="3.2" rx="0.5" fill="#120c09" />
      </g>
    </svg>
  );
}

export default function Logo({ full = false }: { full?: boolean }) {
  return (
    <span className="logo">
      <LogoMark size={full ? 44 : 28} simple={!full} />
      <span className="logo-word">
        <b>Blind</b>
        <i>book</i>
      </span>
      <span className="logo-zh">{APP_NAME_ZH}</span>
    </span>
  );
}
