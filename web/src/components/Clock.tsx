'use client';

import { useEffect, useState } from 'react';

import { useLang } from '@/lib/i18n';

/**
 * Today's date and a ticking clock in the reader's own time zone. The server cannot know either, so it renders an
 * empty placeholder of the same size and the browser fills it in after hydration.
 */
export default function Clock({ className }: { className?: string }) {
  const lang = useLang();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  const date = now ? now.toLocaleDateString(lang === 'zh' ? 'zh-CN' : 'en-US', { month: 'long', day: 'numeric' }) : '\u00a0';
  const time = now ? now.toLocaleTimeString('en-GB', { hour12: false }) : '\u00a0';
  return (
    <div className={className} aria-hidden>
      <div>{date}</div>
      <div className="tnum">{time}</div>
    </div>
  );
}
