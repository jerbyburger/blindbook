import { APP_NAME_ZH } from '@/lib/brand';

/** Wordmark: heavy "Blind", italic serif "book". Placeholder until the new mark is chosen. */
export default function Logo() {
  return (
    <span className="logo">
      <span className="logo-word">
        <b>Blind</b>
        <i>book</i>
      </span>
      <span className="logo-zh">{APP_NAME_ZH}</span>
    </span>
  );
}
