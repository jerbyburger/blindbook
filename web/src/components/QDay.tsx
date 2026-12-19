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
          <div className="mono" style={{ color: '#b9c4ff' }}>{t('本暗池', 'This dark pool')}</div>
          <div className="data">
            <div className="row"><span>{t(`${FROM} 年记录的订单`, `Orders recorded in ${FROM}`)}</span><span>{t('依然密封*', 'still sealed*')}</span></div>
            <div className="row"><span>{t('余额与成交', 'Balances & fills')}</span><span>{t('依然密封*', 'still sealed*')}</span></div>
            <div className="row"><span>{t('资金池提现（抗量子模式）', 'Pool withdrawals (PQ mode)')}</span><span>{t('Lamport 签名', 'Lamport-signed')}</span></div>
          </div>
        </div>
      </div>
      <p style={{ fontSize: 13, color: 'rgba(244,242,236,.5)', marginTop: 18, maxWidth: 820 }}>
        {t(
          '* TFHE 建立在格密码（LWE）难题之上，被普遍认为可以抵御量子攻击。抗量子模式为每一笔资金池提现加上基于哈希的 Lamport 签名。滑块上的 Q-Day 年份仅为示意。',
          '* TFHE is built on lattice problems (LWE), which are believed to resist quantum attacks. PQ mode adds a hash-based Lamport signature to every withdrawal from the pool. The Q-Day year on this slider is for illustration.',
        )}
      </p>
    </div>
  );
}
