import Link from 'next/link';

import Countdown from './Countdown';
import { L } from './Text';
import { chain, contracts } from '@/lib/config';

const POOL = `${chain.blockExplorers!.default.url}${contracts.pool ? `/address/${contracts.pool}` : ''}`;

const MENU: [string, string, string][] = [
  ['/', '首页', 'Home'],
  ['/#problem', '关于', 'About'],
  ['/#lab', '实验室', 'Lab'],
  ['/#demo', '演示', 'Demo'],
  ['/#how', '工作原理', 'How it works'],
  ['/trade', '交易', 'Trade'],
];
const OUT: [string, string, string][] = [
  [POOL, 'BscScan 合约', 'BscScan contract'],
  ['https://www.bnbchain.org', 'BNB Chain', 'BNB Chain'],
  ['https://chain.link', 'Chainlink', 'Chainlink'],
  ['https://csrc.nist.gov/pubs/fips/203/final', 'NIST FIPS 203', 'NIST FIPS 203'],
];

/** The footer's content. The full-screen menu shows the same block, as in the template. */
export default function SiteFoot() {
  return (
    <div className="xf-in">
      <div className="xf-top">
        <div className="xf-left">
          <p className="xf-tag">
            <L zh="密封批量订单簿 — 运行于 BNB Chain" en="Sealed-batch order book — live on BNB Chain" />
          </p>
          <p className="xf-say">
            <L zh={<>在暗处交易，<br /><b>在链上结算</b>。</>} en={<>Trade in the dark,<br /><b>settle in the open</b>.</>} />
          </p>
        </div>
        <div className="xf-col">
          <span className="xf-label">MENU</span>
          <ul>
            {MENU.map(([href, zh, en]) => (
              <li key={href}>
                <Link href={href}><L zh={zh} en={en} /> →</Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="xf-col">
          <span className="xf-label"><L zh="链接" en="LINKS" /></span>
          <ul>
            {OUT.map(([href, zh, en]) => (
              <li key={href}>
                <a href={href} target="_blank" rel="noreferrer"><L zh={zh} en={en} /> ↗</a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="xf-mid">
        <p className="xf-small">
          <L zh={<>你的<b>下一笔订单</b>，<br />从<b>一轮结算</b>开始</>} en={<>Your <b>next order</b> starts<br />with <b>one round</b></>} />
        </p>
        <div className="xf-big">
          <Link href="/trade"><L zh="启动应用" en="Launch the app" /></Link>
          <a href={POOL} target="_blank" rel="noreferrer"><L zh="查看合约" en="View the contract" /></a>
        </div>
      </div>
      <div className="xf-end">
        <span>
          © 2026 <b>Encryptic 密易</b> — <L zh="BNB 隐私黑客松参赛作品" en="BNB Privacy Hackathon entry" />
        </span>
        <span className="xf-count">
          <L zh="提交截止" en="Submissions close in" />
          <Countdown />
        </span>
      </div>
    </div>
  );
}
