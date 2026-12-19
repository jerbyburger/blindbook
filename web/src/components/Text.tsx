import type { CSSProperties } from 'react';

const v = (i: number) => ({ '--i': i }) as CSSProperties;

/**
 * Bilingual text. Both languages are rendered on the server and CSS shows the one picked on <html data-lang>, so the
 * first paint is already in the right language and switching needs no re-render.
 */
export function L({ zh, en }: { zh: React.ReactNode; en: React.ReactNode }) {
  return (
    <>
      <span className="l-zh">{zh}</span>
      <span className="l-en">{en}</span>
    </>
  );
}

function RollOne({ text, cls }: { text: string; cls: string }) {
  return (
    <span className={`roll ${cls}`} aria-label={text}>
      {[...text].map((c, i) => (
        <span key={i} aria-hidden data-c={c} style={v(i)}>
          {c}
        </span>
      ))}
    </span>
  );
}

/** Letters that roll up on hover (each letter is drawn twice; the copy slides in from below). */
export function Roll({ zh, en }: { zh: string; en: string }) {
  return (
    <>
      <RollOne text={zh} cls="l-zh" />
      <RollOne text={en} cls="l-en" />
    </>
  );
}

type Tag = 'h1' | 'h2' | 'h3' | 'p';

function WordsOne({ chunks, joiner, as: T, className, lang }: { chunks: string[]; joiner: string; as: Tag; className: string; lang: string }) {
  return (
    <T className={`words ${className} l-${lang}`} aria-label={chunks.join(joiner)} suppressHydrationWarning>
      {chunks.map((w, i) => (
        <span key={i} aria-hidden>
          <span className="w">
            <span style={v(i)}>{w}</span>
          </span>
          {i < chunks.length - 1 ? joiner : ''}
        </span>
      ))}
    </T>
  );
}

/**
 * A headline whose words slide up one after another when it scrolls into view. Chinese has no spaces, so the Chinese
 * text marks its chunks with "|".
 */
export function Words({ zh, en, as = 'h2', className = '' }: { zh: string; en: string; as?: Tag; className?: string }) {
  return (
    <>
      <WordsOne chunks={zh.split('|')} joiner="" as={as} className={className} lang="zh" />
      <WordsOne chunks={en.split(' ')} joiner=" " as={as} className={className} lang="en" />
    </>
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
