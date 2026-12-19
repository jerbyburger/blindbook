import type { Metadata } from 'next';
import { Fragment_Mono, Inter_Tight, Noto_Sans_SC } from 'next/font/google';
import Link from 'next/link';

import Countdown from '@/components/Countdown';
import Motion from '@/components/Motion';
import Nav from '@/components/Nav';
import { L } from '@/components/Text';
import { APP_NAME } from '@/lib/brand';
import { LANG_BOOT } from '@/lib/i18n';

import './globals.css';

const sans = Inter_Tight({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const mono = Fragment_Mono({ subsets: ['latin'], weight: '400', variable: '--font-mono', display: 'swap' });
// Google serves CJK fonts in small unicode-range slices, so only the characters on the page are downloaded.
const cjk = Noto_Sans_SC({ weight: ['400', '500', '700'], variable: '--font-cjk', display: 'swap', preload: false });

export const metadata: Metadata = {
  title: `${APP_NAME} 盲簿 — BNB Chain 上没人看得见的订单簿`,
  description:
    'BlindBook 盲簿：基于 Zama 全同态加密（FHE）的 BNB Chain 密封批量订单簿，订单、余额和成交始终加密。BlindBook: the order book no one can see, a sealed-batch dark pool on BNB Chain built on Zama FHE.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" data-lang="zh" className={`${sans.variable} ${mono.variable} ${cjk.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LANG_BOOT }} />
      </head>
      <body>
        <Nav />
        {children}
        <footer className="footer">
          <div className="wrap">
            <div className="footer-grid">
              <div>
                <p className="h-md" style={{ maxWidth: 420 }}>
                  <L zh="在暗处交易，在链上结算。" en="Trade in the dark. Settle in the open." />
                </p>
                <p className="muted" style={{ maxWidth: 420 }}>
                  <L
                    zh="BNB Chain 隐私黑客松（Zama 赛道）参赛作品。"
                    en="Built for the BNB Chain Privacy Hackathon (Zama track)."
                  />
                </p>
              </div>
              <div>
                <h4><L zh="浏览" en="EXPLORE" /></h4>
                <ul>
                  <li><Link href="/#problem"><L zh="问题所在" en="The problem" /></Link></li>
                  <li><Link href="/#how"><L zh="工作原理" en="How it works" /></Link></li>
                  <li><Link href="/#quantum"><L zh="抗量子安全" en="Quantum safety" /></Link></li>
                  <li><Link href="/#compare"><L zh="方案对比" en="Compare" /></Link></li>
                </ul>
              </div>
              <div>
                <h4><L zh="应用" en="APP" /></h4>
                <ul>
                  <li><Link href="/trade"><L zh="启动应用" en="Launch app" /></Link></li>
                  <li><Link href="/trade"><L zh="加密自检" en="Encryption self-test" /></Link></li>
                </ul>
              </div>
              <div>
                <h4><L zh="技术栈" en="BUILT WITH" /></h4>
                <ul>
                  <li>Zama FHEVM</li>
                  <li>BNB Smart Chain</li>
                  <li><L zh="Lamport 签名" en="Lamport signatures" /></li>
                </ul>
              </div>
            </div>
            <div className="footer-big" aria-hidden>
              {APP_NAME}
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
