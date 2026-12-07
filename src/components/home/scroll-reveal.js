'use client';

import { useEffect } from 'react';

// Home animations (D94): every `.reveal` element fades and rises into place the first time it scrolls into view.
// Content stays visible without JavaScript and for people who prefer reduced motion.
export function ScrollReveal() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const root = document.documentElement;
    root.classList.add('reveal-ready');
    const seen = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      seen.unobserve(entry.target);
    }), { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    document.querySelectorAll('.reveal').forEach(el => seen.observe(el));
    return () => { seen.disconnect(); root.classList.remove('reveal-ready'); };
  }, []);
  return null;
}
