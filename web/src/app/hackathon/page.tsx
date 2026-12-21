import type { Metadata } from 'next';

import { L } from '@/components/Text';

const ENTRY = 'https://www.hackquest.io/projects/Encryptic';
const TITLE = 'Encryptic 已提交 BNB Privacy Hackathon 参赛作品';
const DESC = 'Sealed-batch order book, live on BNB Chain mainnet: post-quantum encrypted orders, one fair price per round, no front-running. 链上密封订单簿，告别抢跑。';

/** Shareable link for the hackathon entry: its own preview card on X, and a short page that points to the entry. */
export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  openGraph: { title: TITLE, description: DESC, url: '/hackathon', images: [{ url: '/og-hackathon.png', width: 1200, height: 630, alt: TITLE }] },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESC, images: ['/og-hackathon.png'] },
};

export default function HackathonPage() {
  return (
    <div className="app">
      <div className="wrap">
        <span className="eyebrow">
          <L zh="BNB Privacy Hackathon · 已提交" en="BNB Privacy Hackathon · entry submitted" />
        </span>
        <h1 className="h-lg" style={{ margin: '18px 0 24px' }}>
          <L zh={<>参赛作品<span className="accent">已提交。</span></>} en={<>Our entry is <span className="accent">in.</span></>} />
        </h1>
        <p style={{ maxWidth: 640, opacity: 0.8, lineHeight: 1.6, margin: '0 0 32px' }}>
          <L
            zh="Encryptic 已在 BNB Chain 主网上线：订单抗量子加密，每 120 秒一轮密封竞价，同一轮所有人同一个公平价格。"
            en="Encryptic is live on BNB Chain mainnet: post-quantum encrypted orders, a sealed round every 120 seconds, and one fair price for everyone in the round."
          />
        </p>
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
          <a className="btn" href={ENTRY} target="_blank" rel="noopener noreferrer">
            <L zh="查看参赛作品 →" en="View the entry →" />
          </a>
          <a className="btn ghost" href="/trade">
            <L zh="开始交易" en="Start trading" />
          </a>
        </div>
      </div>
    </div>
  );
}
