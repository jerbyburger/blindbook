import type { Metadata } from 'next';
import { Fragment_Mono, Inter, Instrument_Serif, Noto_Sans_SC, Noto_Serif_SC } from 'next/font/google';
import Link from 'next/link';

import Clock from '@/components/Clock';
import Countdown from '@/components/Countdown';
import Motion from '@/components/Motion';
import Logo from '@/components/Logo';
import Nav from '@/components/Nav';
import { L } from '@/components/Text';
import { APP_NAME } from '@/lib/brand';
import { LANG_BOOT } from '@/lib/i18n';

import './globals.css';

const sans = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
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
        <footer className="footer xf" data-tone="light">
          <div className="wrap">
            <div className="xf-grid">
              <div>
                <p className="xf-say">
                  <L zh={<>在暗处交易，<br /><b>在链上结算。</b></>} en={<>Trade in the dark.<br /><b>Settle in the open.</b></>} />
                </p>
                <Clock className="xf-clock" />
                <p className="xf-small">
                  <L zh={<>BNB Chain 隐私黑客松<br />参赛作品</>} en={<>Built for the BNB Chain<br />Privacy Hackathon</>} />
                </p>
              </div>
              <div className="xf-right">
                <div className="xf-cols">
                  <ul>
                    <li><Link href="/#problem"><L zh="关于" en="About" /> →</Link></li>
                    <li><Link href="/#demo"><L zh="演示" en="Demo" /> →</Link></li>
                    <li><Link href="/#how"><L zh="工作原理" en="How it works" /> →</Link></li>
                    <li><Link href="/#quantum"><L zh="抗量子" en="Quantum" /> →</Link></li>
                  </ul>
                  <ul>
                    <li>ML-KEM-768</li>
                    <li>BNB Smart Chain</li>
                    <li>Chainlink</li>
                  </ul>
                </div>
                <Link href="/trade" className="xf-big">
                  <L zh="启动应用 ↗" en="Launch app ↗" />
                </Link>
                <div className="xf-deadline">
                  <span className="mono"><L zh="提交截止倒计时" en="Submissions close in" /></span>
                  <Countdown />
                </div>
              </div>
            </div>
            <div className="xf-end">
              <Logo />
              <span>© 2026 {APP_NAME}</span>
            </div>
          </div>
        </footer>
        <Motion />
      </body>
    </html>
  );
}
