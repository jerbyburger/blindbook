import type { Metadata } from 'next';
import { Fragment_Mono, Inter, Instrument_Serif, Noto_Sans_SC, Noto_Serif_SC } from 'next/font/google';

import Motion from '@/components/Motion';
import Nav from '@/components/Nav';
import SiteFoot from '@/components/SiteFoot';
import { APP_NAME } from '@/lib/brand';
import { LANG_BOOT } from '@/lib/i18n';

import './globals.css';

// Inter with its optical-size axis: large text gets the tighter Display cut automatically, as in the template.
const sans = Inter({ subsets: ['latin'], axes: ['opsz'], variable: '--font-sans', display: 'swap' });
const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-serif', display: 'swap' });
const mono = Fragment_Mono({ subsets: ['latin'], weight: '400', variable: '--font-mono', display: 'swap' });
// Google serves CJK fonts in small unicode-range slices, so only the characters on the page are downloaded.
const cjk = Noto_Sans_SC({ weight: ['400', '500', '700', '900'], variable: '--font-cjk', display: 'swap', preload: false });
const cjkSerif = Noto_Serif_SC({ weight: ['700', '900'], variable: '--font-cjk-serif', display: 'swap', preload: false });

export const metadata: Metadata = {
  metadataBase: new URL('https://encrypticqtm.xyz'),
  openGraph: { type: 'website', siteName: APP_NAME, images: [{ url: '/og.png', width: 1200, height: 630, alt: 'Encryptic 密易' }] },
  twitter: { card: 'summary_large_image', images: ['/og.png'] },
  title: `${APP_NAME} 密易 — BNB Chain 上没人看得见的订单簿`,
  description:
    'Encryptic 密易：BNB Chain 上的密封批量订单簿，订单在浏览器里用抗量子的 ML-KEM-768 加密，按 Chainlink 价格统一成交。Encryptic: the order book no one can see. Sealed-batch trading on BNB Chain with post-quantum ML-KEM-768 orders and Chainlink pricing.',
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
        <div className="xm" aria-label="Menu">
          <SiteFoot />
        </div>
        {children}
        <footer className="xf" id="contact">
          <SiteFoot />
        </footer>
        <Motion />
      </body>
    </html>
  );
}
