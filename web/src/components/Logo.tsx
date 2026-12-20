import { APP_NAME, APP_NAME_ZH } from '@/lib/brand';

/**
 * Encryptic mark: a lattice of cubes with one orange cube at its heart. Lattice cryptography (ML-KEM) guards
 * every order, and yours is the one inside. Drawn with Higgsfield (Recraft vector), file in /public/brand/mark.svg.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function LogoMark({ size = 32, simple = false, className }: { size?: number; simple?: boolean; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img className={className ?? 'logo-mark'} src="/brand/mark.svg" width={size} height={size} alt="" aria-hidden />
  );
}

export default function Logo({ full = false }: { full?: boolean }) {
  return (
    <span className="logo">
      <LogoMark size={full ? 48 : 34} simple={!full} />
      <span className="logo-word">{APP_NAME}</span>
      <span className="logo-zh">{APP_NAME_ZH}</span>
    </span>
  );
}
