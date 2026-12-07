'use client';

import { useEffect, useRef } from 'react';

// The people arc on Home (D92): the photo cards turn along the arc as the page scrolls.
// Scroll position sets --spin on the wrapper; CSS adds it to each card's angle. Reduced motion keeps them still.
const photos = [
  '/home/people-1.jpg', '/home/people-2.jpg', '/home/photos/what-seekers.jpg',
  '/home/people-3.jpg', '/home/people-4.jpg', '/home/people-5.jpg',
  '/home/photos/confidence-study.jpg', '/home/people-6.jpg', '/home/people-7.jpg',
];
const cards = photos.map((src, i) => ({ slot: i - 4, src }));

export function ArcPhotos() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      // -1 when the arc enters at the bottom of the window, +1 when it leaves at the top.
      const progress = Math.max(-1, Math.min(1, 1 - ((box.top + box.height / 2) / window.innerHeight) * 2));
      el.style.setProperty('--spin', progress.toFixed(3));
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, []);
  return <div className="arc-photos" ref={ref} aria-hidden="true">
    {cards.map(card => <span key={card.slot} className="arc-photo" style={{ '--i': card.slot }}><img src={card.src} alt="" width="360" height="440" loading="lazy" /></span>)}
    <i className="arc-ticks" />
  </div>;
}
