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
    const onScroll = () => {
      const next = window.scrollY > 24;
      if (next !== on) nav?.classList.toggle('is-scrolled', (on = next));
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
