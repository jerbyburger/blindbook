'use client';

import { setLang, useLang } from '@/lib/i18n';

export default function LangToggle() {
  const lang = useLang();
  return (
    <button
      className="lang-toggle"
      onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}
      aria-label={lang === 'zh' ? 'Switch to English' : '切换到中文'}
    >
      <span className={lang === 'zh' ? 'on' : ''}>中文</span>
      <span className={lang === 'en' ? 'on' : ''}>EN</span>
    </button>
  );
}
