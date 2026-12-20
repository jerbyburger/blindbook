'use client';

import Lenis from 'lenis';
import { useEffect } from 'react';

/** One observer for the whole page: adds `in` to reveal targets as they enter, and `is-scrolled` to the nav. */
export default function Motion() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -12% 0px' },
    );
    document.querySelectorAll('.rv, .words, .odo').forEach((n) => io.observe(n));
    const nav = document.querySelector('.nav');
    let on = false;
    let light = false;
    // Sections mark themselves data-tone="light" | "dark"; the nav takes the tone of whatever is under it. The topmost
    // match wins (later in the page = drawn on top), and a section still fading in (the portal) does not count yet.
    const tones = [...document.querySelectorAll<HTMLElement>('[data-tone]')];
    const onScroll = () => {
      const next = window.scrollY > 24;
      if (next !== on) nav?.classList.toggle('is-scrolled', (on = next));
      let tone = 'dark';
      for (const el of tones) {
        const r = el.getBoundingClientRect();
        if (r.top <= 36 && r.bottom > 36 && (el.style.opacity === '' || Number(el.style.opacity) > 0.6)) tone = el.dataset.tone!;
      }
      const isLight = tone === 'light';
      if (isLight !== light) nav?.classList.toggle('on-light', (light = isLight));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    // Smooth wheel scrolling (native scroll events still fire, so every scroll effect keeps working).
    const lenis = matchMedia('(prefers-reduced-motion: reduce)').matches ? null : new Lenis({ lerp: 0.1, anchors: true, autoRaf: true });
    return () => {
      lenis?.destroy();
      io.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, []);
  return null;
}
