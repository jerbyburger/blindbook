'use client';

import { useEffect, useRef, useState } from 'react';

type Mode = 'public' | 'sealed';
type Row = { id: number; kind: 'trader' | 'you' | 'bot' | 'batch'; tag: string; text: string; right: string; tone?: 'loss' | 'safe' };

const hex = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
const cipher = () => `0x${hex(6)}…${hex(3)}`;
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;
const crowd = (): Omit<Row, 'id'> => {
  const buy = Math.random() > 0.5;
  return { kind: 'trader', tag: buy ? 'buy' : 'sell', text: `${(Math.random() * 9 + 0.5).toFixed(2)} BNB @ market`, right: pick(['0x8f2…a1', '0x31c…9e', '0xa07…44', '0x5d9…b3']) };
};

/** One cycle of events per mode; the feed plays them in a loop. Numbers are illustrative. */
const SCRIPT: Record<Mode, (() => Omit<Row, 'id'>)[]> = {
  public: [
    crowd,
    () => ({ kind: 'you', tag: 'you · buy', text: '5.00 BNB, limit $712', right: 'visible to all' }),
    () => ({ kind: 'bot', tag: 'front-run', text: 'BOT buys 38 BNB first, price moves up', right: '' }),
    () => ({ kind: 'you', tag: 'you · filled', text: '5.00 BNB @ $706.40', right: '−$32.00', tone: 'loss' }),
    () => ({ kind: 'bot', tag: 'back-run', text: 'BOT sells 38 BNB into your buy', right: 'bot +$241', tone: 'loss' }),
    crowd,
  ],
  sealed: [
    () => ({ kind: 'trader', tag: 'sealed', text: cipher(), right: 'all fields hidden' }),
    () => ({ kind: 'you', tag: 'you', text: cipher(), right: 'all fields hidden' }),
    () => ({ kind: 'trader', tag: 'sealed', text: cipher(), right: 'all fields hidden' }),
    () => ({ kind: 'trader', tag: 'sealed', text: cipher(), right: 'all fields hidden' }),
    () => ({ kind: 'batch', tag: 'batch', text: 'Epoch cleared at oracle mid $700.00', right: 'you: $0.00 lost', tone: 'safe' }),
  ],
};

const ROW_H = 60;
const MAX = 7;

export default function MempoolDemo() {
  const [mode, setMode] = useState<Mode>('public');
  const [rows, setRows] = useState<Row[]>([]);
  const [lost, setLost] = useState(0);
  const [bots, setBots] = useState(0);
  const step = useRef(0);
  const id = useRef(0);
  const seg = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState({ x: 0, w: 0 });

  useEffect(() => {
    let alive = true;
    let timer = 0;
    const visible = { on: true };
    const io = new IntersectionObserver(([e]) => (visible.on = !!e?.isIntersecting));
    if (seg.current) io.observe(seg.current.closest('section')!);
    const next = () => {
      if (!alive) return;
      if (visible.on && !document.hidden) {
        const script = SCRIPT[mode];
        const ev = script[step.current % script.length]!();
        step.current++;
        setRows((r) => [{ ...ev, id: id.current++ }, ...r].slice(0, MAX));
        if (mode === 'public' && ev.tag === 'front-run') setBots((b) => b + 1);
        if (mode === 'public' && ev.tag === 'you · filled') setLost((l) => l + 32);
      }
      timer = window.setTimeout(next, 1150);
    };
    next();
    return () => {
      alive = false;
      clearTimeout(timer);
      io.disconnect();
    };
  }, [mode]);

  const switchMode = (m: Mode) => {
    if (m === mode) return;
    step.current = 0;
    setRows([]);
    setBots(0);
    setLost(0);
    setMode(m);
  };

  useEffect(() => {
    const b = seg.current?.querySelector<HTMLButtonElement>(`[data-m="${mode}"]`);
    if (b) setPill({ x: b.offsetLeft - 4, w: b.offsetWidth });
  }, [mode]);

  return (
    <div className="demo">
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div>
          <div className="mono muted" style={{ marginBottom: 10 }}>Switch the venue</div>
          <div className="seg" ref={seg}>
            <span className="pill" style={{ width: pill.w, transform: `translate3d(${pill.x}px,0,0)` }} />
            {(['public', 'sealed'] as Mode[]).map((m) => (
              <button key={m} data-m={m} aria-pressed={mode === m} onClick={() => switchMode(m)}>
                {m === 'public' ? 'Public mempool' : 'Sealed batch'}
              </button>
            ))}
          </div>
        </div>
        <div className="kpi">
          <span className="mono muted">Lost to bots this session</span>
          <span className="v" style={{ color: lost ? 'var(--bad)' : undefined }}>${lost.toFixed(2)}</span>
        </div>
        <div className="kpi">
          <span className="mono muted">Bots that could read your order</span>
          <span className="v">{mode === 'public' ? Math.max(bots, rows.some((r) => r.kind === 'you') ? 1 : 0) : 0}</span>
        </div>
        <p className="muted" style={{ fontSize: 14, margin: 0 }}>
          {mode === 'public'
            ? 'In a public mempool your buy is readable before it lands, so a bot buys ahead of you and sells into you: a sandwich.'
            : 'Here the bot sees only ciphertext: not the side, not the size, not the limit. There is nothing to trade ahead of.'}
        </p>
        <span className="mono muted" style={{ fontSize: 10.5, marginTop: 'auto' }}>Illustrative simulation · not live data</span>
      </div>
      <div className="feed" aria-live="off">
        {rows.map((r, i) => (
          <div key={r.id} className={`feed-row ${r.kind}${mode === 'sealed' && r.kind !== 'batch' ? ' sealed' : ''}`} style={{ transform: `translate3d(0, ${24 + i * ROW_H}px, 0)`, transition: 'transform .6s var(--ease), opacity .6s', opacity: i === MAX - 1 ? 0 : 1 }}>
            <span className="tag">{r.tag}</span>
            <span className={mode === 'sealed' && r.kind !== 'batch' ? 'cipher' : ''}>{r.text}</span>
            <span className={r.tone ?? 'muted'} style={{ textAlign: 'right' }}>{r.right}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
