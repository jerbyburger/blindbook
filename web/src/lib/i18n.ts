'use client';

import { useSyncExternalStore } from 'react';

/** Site language. Chinese (Simplified) is the default; English is one click away in the nav. */
export type Lang = 'zh' | 'en';
export const LANG_KEY = 'blindbook-lang';

const EVENT = 'langchange';

export function getLang(): Lang {
  if (typeof document === 'undefined') return 'zh';
  return document.documentElement.dataset.lang === 'en' ? 'en' : 'zh';
}

export function setLang(lang: Lang) {
  const html = document.documentElement;
  html.dataset.lang = lang;
  html.lang = lang === 'zh' ? 'zh-CN' : 'en';
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

/** Current language in client components (renders Chinese on the server, then follows the toggle). */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, () => 'zh');
}

/** Pick a string for the current language: t('中文', 'English'). */
export function useT() {
  const lang = useLang();
  return (zh: string, en: string) => (lang === 'zh' ? zh : en);
}

/** Runs before first paint, so a returning English reader never sees a flash of Chinese. */
export const LANG_BOOT = `try{var l=localStorage.getItem('${LANG_KEY}');if(l==='en'){document.documentElement.dataset.lang='en';document.documentElement.lang='en'}}catch(e){}`;
