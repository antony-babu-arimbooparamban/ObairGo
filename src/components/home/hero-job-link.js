'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

// The Home hero box (D88): paste a job link and ObairGo opens "Add a job" with it.
// The link waits in sessionStorage, never in the address bar. A new workspace goes through onboarding first.
export const PENDING_JOB_LINK = 'obairgo-pending-job-link';

export function HeroJobLink() {
  const router = useRouter();
  const [link, setLink] = useState('');
  const [problem, setProblem] = useState('');
  function submit(e) {
    e.preventDefault();
    const value = link.trim();
    if (value) {
      try { const url = new URL(value); if (!/^https?:$/.test(url.protocol)) throw new Error(); }
      catch { setProblem('Paste the full link of a job post, starting with https://'); return; }
      sessionStorage.setItem(PENDING_JOB_LINK, value);
    }
    router.push(value ? '/jobs?add=link' : '/onboarding');
  }
  return <form className="hero-link" onSubmit={submit} noValidate>
    <label className="hero-link-field">
      <span className="hero-link-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
      </span>
      <span className="hero-link-copy">
        <span className="hero-link-label">Job link</span>
        <input type="url" inputMode="url" value={link} maxLength={2048} placeholder="Paste a job post URL"
          aria-invalid={problem ? 'true' : undefined} aria-describedby={problem ? 'hero-link-problem' : undefined}
          onChange={e => { setLink(e.target.value); setProblem(''); }} />
      </span>
    </label>
    <button type="submit" className="hero-link-go" aria-label={link.trim() ? 'Add this job' : 'Start your workspace'}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
    </button>
    {problem && <p id="hero-link-problem" className="hero-link-problem" role="alert">{problem}</p>}
  </form>;
}
