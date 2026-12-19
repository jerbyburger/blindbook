import type { CSSProperties } from 'react';

const v = (i: number) => ({ '--i': i }) as CSSProperties;

/** Letters that roll up on hover (each letter is drawn twice; the copy slides in from below). */
export function Roll({ text }: { text: string }) {
  return (
    <span className="roll" aria-label={text}>
      {[...text].map((c, i) => (
        <span key={i} aria-hidden data-c={c} style={v(i)}>
          {c}
        </span>
      ))}
    </span>
  );
}

/** A headline whose words slide up one after another when it scrolls into view. */
export function Words({ text, as: Tag = 'h2', className = '' }: { text: string; as?: 'h1' | 'h2' | 'h3' | 'p'; className?: string }) {
  const words = text.split(' ');
  return (
    <Tag className={`words ${className}`} aria-label={text} suppressHydrationWarning>
      {words.map((w, i) => (
        <span key={i} aria-hidden>
          <span className="w">
            <span style={v(i)}>{w}</span>
          </span>
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </Tag>
  );
}

/** A number whose digits roll up like an odometer when it scrolls into view. */
export function Odo({ value }: { value: string }) {
  return (
    <span className="odo" aria-label={value} suppressHydrationWarning>
      {[...value].map((c, i) =>
        /\d/.test(c) ? (
          <span key={i} className="col" aria-hidden style={{ '--i': i, '--n': Number(c) } as CSSProperties}>
            {'0123456789'.split('').map((d) => (
              <span key={d}>{d}</span>
            ))}
          </span>
        ) : (
          <span key={i} aria-hidden>
            {c}
          </span>
        ),
      )}
    </span>
  );
}
