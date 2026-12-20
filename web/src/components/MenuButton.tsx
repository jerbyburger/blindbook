'use client';

import { useEffect } from 'react';

import { useT } from '@/lib/i18n';

/**
 * The two-line menu button. It only toggles `menu-open` on <html>; the menu itself is plain server markup (.xm) that
 * CSS shows and hides. Escape, or following any link inside the menu, closes it.
 */
export default function MenuButton() {
  const t = useT();
  useEffect(() => {
    const root = document.documentElement;
    const close = () => root.classList.remove('menu-open');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest('.xm a')) close();
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onClick);
    };
  }, []);
  return (
    <button
      type="button"
      className="xn-burger"
      aria-label={t('打开或关闭菜单', 'Open or close the menu')}
      onClick={() => document.documentElement.classList.toggle('menu-open')}
    >
      <i />
      <i />
    </button>
  );
}
