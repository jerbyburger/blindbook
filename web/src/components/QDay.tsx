'use client';

import { useState } from 'react';

import { useT } from '@/lib/i18n';

const FROM = 2026;
const TO = 2040;
/** A hypothetical date for a cryptographically relevant quantum computer. Nobody knows the real one. */
const QDAY = 2033;

export default function QDay() {
  const t = useT();
  const [year, setYear] = useState(2026);
  const broken = year >= QDAY;
  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <div className="mono" style={{ color: 'rgba(244,242,236,.5)' }}>{t('拖动年份', 'Drag the year')}</div>
          <div style={{ fontSize: 'clamp(56px,8vw,120px)', fontWeight: 600, letterSpacing: '-0.05em', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{year}</div>
        </div>
        <span className={`status ${broken ? 'broken' : 'ok'}`}>{broken ? t('假设的 Q-Day 已到来', 'Hypothetical Q-Day has passed') : t('Q-Day 之前', 'Before Q-Day')}</span>
      </div>
      <div className="timeline">
        <input type="range" min={FROM} max={TO} value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label={t('年份', 'Year')} />
        <div className="years">
          <span>{FROM} · {t('今天被收集的数据', 'data harvested today')}</span>
          <span>{QDAY} · {t('假设的 Q-Day', 'hypothetical Q-Day')}</span>
          <span>{TO}</span>
        </div>
      </div>
      <div className="qday" style={{ marginTop: 36 }}>
        <div className="qcard">
          <div className="mono" style={{ color: 'rgba(244,242,236,.5)' }}>{t('基于椭圆曲线的隐私方案', 'Privacy built on elliptic curves')}</div>
          <div className="data">
            <div className="row"><span>{t(`${FROM} 年记录的订单`, `Orders recorded in ${FROM}`)}</span><span className={broken ? 'bad' : ''}>{broken ? t('已被解密', 'DECRYPTED') : t('加密中', 'encrypted')}</span></div>
            <div className="row"><span>{t('交易历史', 'Trading history')}</span><span className={broken ? 'bad' : ''}>{broken ? t('已暴露', 'exposed') : t('私密', 'private')}</span></div>
            <div className="row"><span>{t('ECDSA 密钥保护的资金', 'Funds behind ECDSA keys')}</span><span className={broken ? 'bad' : ''}>{broken ? t('面临风险', 'at risk') : t('安全', 'safe')}</span></div>
          </div>
        </div>
        <div className="qcard" style={{ borderColor: 'rgba(43,75,255,.5)' }}>
          <div className="mono" style={{ color: 'var(--hot)' }}>{t('密易', 'Encryptic')}</div>
          <div className="data">
            <div className="row"><span>{t('本轮进行中的订单', 'Orders during an open round')}</span><span>{t('依然密封*', 'still sealed*')}</span></div>
            <div className="row"><span>{t(`${FROM} 年撤销、从未公开的订单`, `Orders cancelled in ${FROM}, never revealed`)}</span><span>{t('依然密封*', 'still sealed*')}</span></div>
            <div className="row"><span>{t('已结算的成交', 'Settled trades')}</span><span>{t('本轮结束后公开（设计如此）', 'public after the round, by design')}</span></div>
          </div>
        </div>
      </div>
      <p style={{ fontSize: 13, color: 'rgba(244,242,236,.5)', marginTop: 18, maxWidth: 820 }}>
        {t(
          '* ML-KEM-768 建立在格密码（Module-LWE）难题之上，被普遍认为可以抵御量子攻击。订单在本轮结束后才会公开，所以保密的正是抢跑最关心的那段时间，以及所有被撤销的订单。你的钱包本身仍使用 ECDSA，和所有 BNB Chain 账户一样。滑块上的 Q-Day 年份仅为示意。',
          '* ML-KEM-768 rests on lattice problems (Module-LWE), which are believed to resist quantum attacks. Orders are opened once their round closes, so what stays secret is the window front-runners care about, plus any order that is cancelled. Your wallet itself still uses ECDSA, like every BNB Chain account. The Q-Day year on this slider is for illustration.',
        )}
      </p>
    </div>
  );
}
