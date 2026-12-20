import type { Metadata } from 'next';
import { Epilogue, Fragment_Mono, Instrument_Serif, Noto_Sans_SC, Noto_Serif_SC } from 'next/font/google';
import Link from 'next/link';

import Countdown from '@/components/Countdown';
import Motion from '@/components/Motion';
import Logo from '@/components/Logo';
import Nav from '@/components/Nav';
import { L } from '@/components/Text';
import { APP_NAME } from '@/lib/brand';
import { LANG_BOOT } from '@/lib/i18n';

import './globals.css';

const sans = Epilogue({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-serif', display: 'swap' });
const mono = Fragment_Mono({ subsets: ['latin'], weight: '400', variable: '--font-mono', display: 'swap' });
// Google serves CJK fonts in small unicode-range slices, so only the characters on the page are downloaded.
const cjk = Noto_Sans_SC({ weight: ['400', '500', '700', '900'], variable: '--font-cjk', display: 'swap', preload: false });
const cjkSerif = Noto_Serif_SC({ weight: ['700', '900'], variable: '--font-cjk-serif', display: 'swap', preload: false });

export const metadata: Metadata = {
  title: `${APP_NAME} 盲簿 — BNB Chain 上没人看得见的订单簿`,
  description:
    'BlindBook 盲簿：BNB Chain 上的密封批量订单簿，订单在浏览器里用抗量子的 ML-KEM-768 加密，按 Chainlink 价格统一成交。BlindBook: the order book no one can see. Sealed-batch trading on BNB Chain with post-quantum ML-KEM-768 orders and Chainlink pricing.',
};

/**
 * Netlify inserts an advert comment ("This site is hosted on Netlify...") into <head>. React hydrates <head> too, finds
 * a node it did not render and throws error 418, re-rendering the page on the client. This runs while the page is still
 * being parsed, before React starts, and removes that comment and the blank text it leaves (React's own <head> has no
 * text nodes).
 */
const HOST_CLEANUP = `try{for(var n=document.head.firstChild;n;){var x=n.nextSibling;if((n.nodeType===8&&/Netlify/.test(n.nodeValue))||(n.nodeType===3&&!n.nodeValue.trim()))n.remove();n=x}}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" data-lang="zh" className={`${sans.variable} ${serif.variable} ${mono.variable} ${cjk.variable} ${cjkSerif.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: HOST_CLEANUP }} />
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOT }} />
      </head>
      <body>
        <Nav />
        {children}
        <footer className="footer">
          <div className="wrap">
            <div className="footer-grid">
              <div>
                <Logo full />
                <p className="h-md" style={{ maxWidth: 420, marginTop: 28 }}>
                  <L zh="在暗处交易，在链上结算。" en="Trade in the dark. Settle in the open." />
                </p>
                <p className="muted" style={{ maxWidth: 420 }}>
                  <L
                    zh="BNB Chain 隐私黑客松参赛作品。"
                    en="Built for the BNB Chain Privacy Hackathon."
                  />
                </p>
              </div>
              <div>
                <h4><L zh="浏览" en="EXPLORE" /></h4>
                <ul>
                  <li><Link href="/#problem"><L zh="问题所在" en="The problem" /></Link></li>
                  <li><Link href="/#how"><L zh="工作原理" en="How it works" /></Link></li>
                  <li><Link href="/#quantum"><L zh="抗量子安全" en="Quantum safety" /></Link></li>
                </ul>
              </div>
              <div>
                <h4><L zh="应用" en="APP" /></h4>
                <ul>
                  <li><Link href="/trade"><L zh="启动应用" en="Launch app" /></Link></li>
                </ul>
              </div>
              <div>
                <h4><L zh="技术栈" en="BUILT WITH" /></h4>
                <ul>
                  <li>ML-KEM-768</li>
                  <li>BNB Smart Chain</li>
                  <li>Chainlink</li>
                </ul>
              </div>
            </div>
            <div className="footer-big" aria-hidden>
              <b>Blind</b><i>book</i>
            </div>
            <div className="footer-end">
              <div className="mono" style={{ color: 'rgba(244,242,236,.4)' }}>
                © 2026 {APP_NAME}
              </div>
              <div className="footer-deadline">
                <div className="mono" style={{ color: 'rgba(244,242,236,.5)', marginBottom: 8 }}>
                  <L zh="BNB 隐私黑客松 · 提交截止倒计时" en="BNB Privacy Hackathon · submissions close" />
                </div>
                <Countdown />
              </div>
            </div>
          </div>
        </footer>
        <Motion />
      </body>
    </html>
  );
}
