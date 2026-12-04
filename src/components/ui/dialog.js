'use client';

import { useEffect, useRef } from 'react';
import { Icon } from './icon';

export function Dialog({ title, children, onClose, className = '', closeIcon }) {
  const ref = useRef(null);
  useEffect(() => {
    const opener = document.activeElement;
    const dialog = ref.current;
    dialog.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { dialog.close(); document.body.style.overflow = previous; opener?.focus?.(); };
  }, []);
  return <dialog ref={ref} className={`dialog ${className}`} aria-labelledby="dialog-title" onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === ref.current) { const r = ref.current.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) onClose(); } }}>
    <header className="dialog-header"><h2 id="dialog-title">{title}</h2><button type="button" className="text-button dialog-close" onClick={onClose} aria-label="Close dialog">{closeIcon && <Icon name={closeIcon} />}Close</button></header>
    {children}
  </dialog>;
}
