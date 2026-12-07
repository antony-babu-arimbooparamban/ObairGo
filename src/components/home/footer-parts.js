'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// Footer pieces that need the browser (D95).

// A word that changes every few seconds in the footer heading. Screen readers get the whole sentence once.
export function RotatingWord({ words }) {
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState(null);
  const box = useRef(null);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setIndex(i => (i + 1) % words.length), 2400);
    return () => clearInterval(timer);
  }, [words.length]);
  // The box takes the width of the word on show, so the "?" sits right after it.
  useLayoutEffect(() => {
    const measure = () => { const current = box.current?.children[index]; if (current) setWidth(current.scrollWidth); };
    measure();
    document.fonts?.ready.then(measure);
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [index]);
  return <span className="rotating-word" aria-hidden="true" ref={box} style={width ? { width } : undefined}>
    {words.map((word, i) => <span key={word} className={i === index ? 'is-current' : i === (index + words.length - 1) % words.length ? 'is-leaving' : ''}>{word}</span>)}
  </span>;
}

// The setup commands with ObairGo's own Copy feedback (no browser alert).
export function InstallCommands({ commands }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try { await navigator.clipboard.writeText(commands.join('\n')); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { setCopied(false); }
  }
  return <div className="footer-install" id="install">
    <div className="footer-install-top"><span>Run from your project folder</span><button type="button" onClick={copy} aria-live="polite">{copied ? 'Copied' : 'Copy'}</button></div>
    <pre>{commands.map(line => <code key={line}><i aria-hidden="true">$</i>{line}</code>)}</pre>
  </div>;
}

export function BackToTop() {
  return <button type="button" className="footer-top-link" onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>Back to top <span aria-hidden="true">↑</span></button>;
}
