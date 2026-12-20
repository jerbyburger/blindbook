import Link from 'next/link';
import type { CSSProperties } from 'react';

import { L, Roll } from './Text';

/** Cover: nothing but the white ENCRYPTIC wordmark. Then the short statement on its own screen. */
export default function Hero() {
  return (
    <>
      <section className="xh" aria-label="Encryptic">
        <h1 className="xh-word" aria-label="Encryptic">
          {'ENCRYPTIC'.split('').map((c, i) => (
            <span key={i} aria-hidden style={{ '--i': i } as CSSProperties}>{c}</span>
          ))}
        </h1>
      </section>

      <section className="xq" aria-label="Introduction">
        <p className="xh-tag rv" suppressHydrationWarning>
          <L zh="密封批量订单簿 — 运行于 BNB Chain" en="Sealed-batch order book — live on BNB Chain" />
          <svg className="xh-pin" viewBox="0 0 24 24" aria-hidden>
            <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" fill="currentColor" />
          </svg>
        </p>
        <div className="xh-mid rv" suppressHydrationWarning>
          <p className="xh-say">
            <L
              zh={<>在一个人人都能偷看的链上，<br />我们让订单<span className="hot">彻底隐身</span><br />——密封、批量、抗量子，<br />直到本轮结束才公开。</>}
              en={<>On a chain where everyone peeks,<br />we keep your order <span className="hot">out of sight</span><br />— sealed, batched, post-quantum,<br />opened only when the round ends.</>}
            />
          </p>
          <Link href="/trade" className="x-btn hot">
            <Roll zh="启动应用" en="Launch App" />
          </Link>
        </div>
      </section>
    </>
  );
}
