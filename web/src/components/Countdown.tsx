'use client';

import { useEffect, useState } from 'react';

/** Submission deadline of the BNB Chain Privacy Hackathon (read as UTC). */
export const DEADLINE = Date.UTC(2027, 0, 15, 23, 59, 0);

const pad = (n: number) => String(n).padStart(2, '0');

export default function Countdown({ to = DEADLINE }: { to?: number }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  const left = now === null ? null : Math.max(0, to - now);
  const parts: [string, number | null][] = [
    ['DAYS', left === null ? null : Math.floor(left / 86400000)],
    ['HRS', left === null ? null : Math.floor(left / 3600000) % 24],
    ['MIN', left === null ? null : Math.floor(left / 60000) % 60],
    ['SEC', left === null ? null : Math.floor(left / 1000) % 60],
  ];
  return (
    <div className="countdown" role="timer" aria-label="Time until hackathon submissions close">
      {parts.map(([lbl, n], i) => (
        <div key={lbl} style={{ display: 'contents' }}>
          {i > 0 && <span className="sep">:</span>}
          <div className="unit">
            <span className="num">{n === null ? '--' : pad(n)}</span>
            <span className="lbl">{lbl}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
