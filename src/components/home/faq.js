'use client';

import { useState } from 'react';

// "Before you start" (D96): questions on the left with an arrow; the answer opens in the panel on the right.
// The reveal class sits on an inner div: React rewrites the li's class when it opens, which would drop `is-visible`.
// With nothing picked the panel shows an illustration. On narrow screens the answer opens under its question.
export function Faq({ questions }) {
  const [open, setOpen] = useState(-1);
  const pick = i => setOpen(current => (current === i ? -1 : i));
  const answer = open >= 0 ? questions[open] : null;
  return <div className="faq">
    <ol className="faq-list">{questions.map(([q, a], i) => <li key={q} className={open === i ? 'is-open' : undefined}><div className="faq-item reveal" style={{ '--d': `${i * 60}ms` }}>
      <button type="button" aria-expanded={open === i} aria-controls="faq-answer" onClick={() => pick(i)}>
        <span>{q}</span>
        <i className="faq-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></i>
      </button>
      {open === i && <p className="faq-inline">{a}</p>}
    </div></li>)}</ol>
    <div className="faq-panel reveal" id="faq-answer" aria-live="polite">
      {answer ? <div className="faq-answer" key={open}>
        <span className="faq-count">Question {open + 1} of {questions.length}</span>
        <h3>{answer[0]}</h3>
        <p>{answer[1]}</p>
        <div className="faq-nav">
          <button type="button" onClick={() => setOpen((open + questions.length - 1) % questions.length)} aria-label="Previous question">←</button>
          <button type="button" onClick={() => setOpen((open + 1) % questions.length)} aria-label="Next question">→</button>
          <button type="button" className="faq-close" onClick={() => setOpen(-1)}>Close</button>
        </div>
      </div> : <div className="faq-empty">
        <img src="/home/illustrations/faq-empty.svg" alt="" width="300" height="220" loading="lazy" />
        <h3>Any question?</h3>
        <p>Pick a question on the left and the answer shows here.</p>
      </div>}
    </div>
  </div>;
}
