'use client';

import { useEffect, useRef, useState } from 'react';

import { useLang } from '@/lib/i18n';

type Mode = 'public' | 'sealed';
type Txt = [string, string]; // [zh, en]
type Row = { id: number; kind: 'trader' | 'you' | 'bot' | 'batch'; tag: Txt; text: Txt; right: Txt; tone?: 'loss' | 'safe' };

const hex = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
const cipher = (): Txt => {
  const c = `0x${hex(6)}…${hex(3)}`;
  return [c, c];
};
const same = (x: string): Txt => [x, x];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]!;
const hidden: Txt = ['字段全部隐藏', 'all fields hidden'];
const crowd = (): Omit<Row, 'id'> => {
  const buy = Math.random() > 0.5;
  const n = (Math.random() * 9 + 0.5).toFixed(2);
  return {
    kind: 'trader',
    tag: buy ? ['买入', 'buy'] : ['卖出', 'sell'],
    text: [`${n} BNB · 市价`, `${n} BNB @ market`],
    right: same(pick(['0x8f2…a1', '0x31c…9e', '0xa07…44', '0x5d9…b3'])),
  };
};

/** One cycle of events per mode; the feed plays them in a loop. Numbers are illustrative. */
const SCRIPT: Record<Mode, (() => Omit<Row, 'id'>)[]> = {
  public: [
    crowd,
    () => ({ kind: 'you', tag: ['你 · 买入', 'you · buy'], text: ['5.00 BNB，限价 $712', '5.00 BNB, limit $712'], right: ['所有人可见', 'visible to all'] }),
    () => ({ kind: 'bot', tag: ['抢跑', 'front-run'], text: ['机器人抢先买入 38 BNB，价格被推高', 'BOT buys 38 BNB first, price moves up'], right: same('') }),
    () => ({ kind: 'you', tag: ['你 · 成交', 'you · filled'], text: ['5.00 BNB @ $706.40', '5.00 BNB @ $706.40'], right: same('−$32.00'), tone: 'loss' }),
    () => ({ kind: 'bot', tag: ['尾随', 'back-run'], text: ['机器人把 38 BNB 卖给你的买单', 'BOT sells 38 BNB into your buy'], right: ['机器人 +$241', 'bot +$241'], tone: 'loss' }),
    crowd,
  ],
  sealed: [
    () => ({ kind: 'trader', tag: ['已密封', 'sealed'], text: cipher(), right: hidden }),
    () => ({ kind: 'you', tag: ['你', 'you'], text: cipher(), right: hidden }),
    () => ({ kind: 'trader', tag: ['已密封', 'sealed'], text: cipher(), right: hidden }),
    () => ({ kind: 'trader', tag: ['已密封', 'sealed'], text: cipher(), right: hidden }),
    () => ({ kind: 'batch', tag: ['批次', 'batch'], text: ['本周期按预言机中间价 $700.00 成交', 'Epoch cleared at oracle mid $700.00'], right: ['你：损失 $0.00', 'you: $0.00 lost'], tone: 'safe' }),
  ],
};

const ROW_H = 60;
const MAX = 7;

export default function MempoolDemo() {
  const lang = useLang();
  const k = lang === 'zh' ? 0 : 1;
  const t = (zh: string, en: string) => (lang === 'zh' ? zh : en);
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
        if (mode === 'public' && ev.tag[1] === 'front-run') setBots((b) => b + 1);
        if (mode === 'public' && ev.tag[1] === 'you · filled') setLost((l) => l + 32);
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
  }, [mode, lang]);

  return (
    <div className="demo">
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div>
          <div className="mono muted" style={{ marginBottom: 10 }}>{t('切换交易场所', 'Switch the venue')}</div>
          <div className="seg" ref={seg}>
            <span className="pill" style={{ width: pill.w, transform: `translate3d(${pill.x}px,0,0)` }} />
            {(['public', 'sealed'] as Mode[]).map((m) => (
              <button key={m} data-m={m} aria-pressed={mode === m} onClick={() => switchMode(m)}>
                {m === 'public' ? t('公开内存池', 'Public mempool') : t('密封批次', 'Sealed batch')}
              </button>
            ))}
          </div>
        </div>
        <div className="kpi">
          <span className="mono muted">{t('本轮被机器人吃掉的金额', 'Lost to bots this session')}</span>
          <span className="v" style={{ color: lost ? 'var(--bad)' : undefined }}>${lost.toFixed(2)}</span>
        </div>
        <div className="kpi">
          <span className="mono muted">{t('能读到你订单的机器人', 'Bots that could read your order')}</span>
          <span className="v">{mode === 'public' ? Math.max(bots, rows.some((r) => r.kind === 'you') ? 1 : 0) : 0}</span>
        </div>
        <p className="muted" style={{ fontSize: 14, margin: 0 }}>
          {mode === 'public'
            ? t('在公开内存池里，你的买单上链前就能被读到：机器人抢在你前面买入，再卖给你，这就是三明治攻击。', 'In a public mempool your buy is readable before it lands, so a bot buys ahead of you and sells into you: a sandwich.')
            : t('在这里，机器人只能看到密文：看不到方向、数量和限价，根本无单可抢。', 'Here the bot sees only ciphertext: not the side, not the size, not the limit. There is nothing to trade ahead of.')}
        </p>
        <span className="mono muted" style={{ fontSize: 10.5, marginTop: 'auto' }}>{t('模拟演示', 'Illustrative simulation')}</span>
      </div>
      <div className="feed" aria-live="off">
        {rows.map((r, i) => (
          <div key={r.id} className={`feed-row ${r.kind}${mode === 'sealed' && r.kind !== 'batch' ? ' sealed' : ''}`} style={{ transform: `translate3d(0, ${24 + i * ROW_H}px, 0)`, transition: 'transform .6s var(--ease), opacity .6s', opacity: i === MAX - 1 ? 0 : 1 }}>
            <span className="tag">{r.tag[k]}</span>
            <span className={mode === 'sealed' && r.kind !== 'batch' ? 'cipher' : ''}>{r.text[k]}</span>
            <span className={r.tone ?? 'muted'} style={{ textAlign: 'right' }}>{r.right[k]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
