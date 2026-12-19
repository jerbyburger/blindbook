'use client';

import { useState } from 'react';

const FROM = 2026;
const TO = 2040;
/** A hypothetical date for a cryptographically relevant quantum computer. Nobody knows the real one. */
const QDAY = 2033;

export default function QDay() {
  const [year, setYear] = useState(2026);
  const broken = year >= QDAY;
  return (
    <div>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <div className="mono" style={{ color: 'rgba(244,242,236,.5)' }}>Drag the year</div>
          <div style={{ fontSize: 'clamp(56px,8vw,120px)', fontWeight: 600, letterSpacing: '-0.05em', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}>{year}</div>
        </div>
        <span className={`status ${broken ? 'broken' : 'ok'}`}>{broken ? 'Hypothetical Q-Day has passed' : 'Before Q-Day'}</span>
      </div>
      <div className="timeline">
        <input type="range" min={FROM} max={TO} value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Year" />
        <div className="years">
          <span>{FROM} · data harvested today</span>
          <span>{QDAY} · hypothetical Q-Day</span>
          <span>{TO}</span>
        </div>
      </div>
      <div className="qday" style={{ marginTop: 36 }}>
        <div className="qcard">
          <div className="mono" style={{ color: 'rgba(244,242,236,.5)' }}>Privacy built on elliptic curves</div>
          <div className="data">
            <div className="row"><span>Orders recorded in {FROM}</span><span className={broken ? 'bad' : ''}>{broken ? 'DECRYPTED' : 'encrypted'}</span></div>
            <div className="row"><span>Trading history</span><span className={broken ? 'bad' : ''}>{broken ? 'exposed' : 'private'}</span></div>
            <div className="row"><span>Funds behind ECDSA keys</span><span className={broken ? 'bad' : ''}>{broken ? 'at risk' : 'safe'}</span></div>
          </div>
        </div>
        <div className="qcard" style={{ borderColor: 'rgba(43,75,255,.5)' }}>
          <div className="mono" style={{ color: '#b9c4ff' }}>This dark pool</div>
          <div className="data">
            <div className="row"><span>Orders recorded in {FROM}</span><span>still sealed*</span></div>
            <div className="row"><span>Balances &amp; fills</span><span>still sealed*</span></div>
            <div className="row"><span>Pool withdrawals (PQ mode)</span><span>Lamport-signed</span></div>
          </div>
        </div>
      </div>
      <p style={{ fontSize: 13, color: 'rgba(244,242,236,.5)', marginTop: 18, maxWidth: 820 }}>
        * TFHE is built on lattice problems (LWE), which are believed to resist quantum attacks; nothing is proven
        quantum-proof. Your wallet still signs transactions with ECDSA; PQ mode adds a hash-based Lamport signature
        to every withdrawal from the pool. The Q-Day year on this slider is made up for illustration.
      </p>
    </div>
  );
}
