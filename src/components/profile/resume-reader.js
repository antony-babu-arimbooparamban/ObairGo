'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatEstimate } from '@/lib/ai-catalog';
import { api } from '@/lib/api-client';
import { claudeMessage } from '@/lib/claude-connector';
import { useWorkspace } from '../workspace-provider';
import { Icon } from '../ui/icon';
import { ClaudeButton, claudeWhy, useDoInClaude } from '../claude/do-in-claude';

const MAX_BYTES = 10 * 1024 * 1024;

// GET /api/resume: the resume, a draft waiting for review, and the reading and writing models with their usual cost.
export function useResumeView() {
  const { ready, adopt } = useWorkspace();
  const adoptRef = useRef(adopt); adoptRef.current = adopt;
  const [view, setView] = useState(null);
  const reload = useCallback(async () => {
    try { const data = await api('/api/resume'); setView(data); adoptRef.current({ resume: data.resume }); return data; }
    catch (err) { setView(v => v || { resume: null, draft: null, reading: null, writing: null, error: err.message }); return null; }
  }, []);
  useEffect(() => { if (ready) reload(); }, [ready, reload]);
  return { view, setView, reload };
}

// Errors that mean no API model can read now, not that the resume is wrong: Claude can read it instead (D82, D84).
const NO_AI_CODES = new Set(['no-model', 'ai-unavailable', 'billing', 'permission', 'auth']);

// Upload, then read with the reading model straight away (D46). `onRead` receives { draft, resume, reused };
// `onFail` runs after a reading that did not happen, so the page can offer Claude at once.
export function useResumeReader({ onRead, onFail } = {}) {
  const { adopt, notify } = useWorkspace();
  const [phase, setPhase] = useState('idle'); // idle → uploading → reading → done, or failed / no-ai
  const [error, setError] = useState('');

  async function parse() {
    setPhase('reading'); setError('');
    try {
      const result = await api('/api/resume/parse', { method: 'POST', body: {} });
      adopt({ resume: result.resume }); setPhase('done');
      const limit = result.limit?.level === 'over' ? ` You are over your monthly limit (${result.limit.percent}%).` : result.limit?.level === 'near' ? ` You have used ${result.limit.percent}% of your monthly limit.` : '';
      notify(result.reused ? 'This resume was read before, so it was not paid for again.' : `Resume read for about ${formatEstimate(result.costUsd) || 'an unknown cost'}.${limit}`);
      onRead?.(result);
      return result;
    } catch (err) {
      try { adopt({ resume: (await api('/api/resume')).resume }); } catch { /* The status stays as it was. */ }
      setError(err.message); setPhase(NO_AI_CODES.has(err.code) ? 'no-ai' : 'failed');
      onFail?.(err);
      return null;
    }
  }

  async function read(file) {
    if (!file) return null;
    if (!/\.(pdf|docx)$/i.test(file.name)) { setError('Choose a PDF or DOCX resume.'); return null; }
    if (!file.size || file.size > MAX_BYTES) { setError('Choose a non-empty resume up to 10 MB.'); return null; }
    setError(''); setPhase('uploading');
    try {
      const form = new FormData(); form.append('file', file);
      const uploaded = await api('/api/resume', { method: 'POST', form });
      adopt({ resume: uploaded.resume });
    } catch (err) { setError(err.message); setPhase('failed'); return null; }
    return parse();
  }

  return { phase, error, read, parse, busy: phase === 'uploading' || phase === 'reading' };
}

// "Read it in Claude" (D82): without an API key Claude reads the resume through the ObairGo extension. The resume
// record is not part of the workspace, so the page checks it every 3 seconds (and on focus) until Claude saved a draft.
export function useResumeInClaude({ resume, reload, onDone }) {
  const readByClaude = resume?.parse?.by === 'claude' ? resume.parse.at : null;
  const claude = useDoInClaude(readByClaude);
  const [waiting, setWaiting] = useState(false);
  const since = useRef(null);
  const done = useRef(onDone); done.current = onDone;
  useEffect(() => {
    if (!waiting) return undefined;
    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      const data = await reload();
      const parse = data?.resume?.parse;
      if (parse?.by === 'claude' && parse.at && parse.at !== since.current) { setWaiting(false); done.current?.(data); }
    };
    const timer = setInterval(check, 3000);
    window.addEventListener('focus', check);
    return () => { clearInterval(timer); window.removeEventListener('focus', check); };
  }, [waiting, reload]);
  async function start() {
    since.current = readByClaude;
    if (await claude.start(claudeMessage('resume'))) setWaiting(true);
  }
  return { start, panel: claude.panel, waiting };
}

// The box on the upload step and the Profile resume card (Figma 101:7135). `problem` is why a saved API key cannot
// read now (no credit, a missing permission); the box then says so in one line (D84).
export function ClaudeReadBox({ claude, problem = null }) {
  const reason = problem ? problem.replace(/^No AI model can run right now\.\s*/, '') : '';
  return <>
    <div className="claude-read-box">
      <p className="claude-read-title"><Icon name="jobs-match-imgIconSparkles" size={18} themed={false}/>{claudeWhy(Boolean(problem))} reads it</p>
      <p>Claude reads your resume through ObairGo with the same rules: facts copied exactly, nothing added. Claude does not see your email or phone; ObairGo fills them in from the file.</p>
      {reason && <p className="caption muted">{reason} Reading in Claude uses your Claude plan instead.</p>}
      <ClaudeButton onClick={claude.start} disabled={claude.waiting}>{claude.waiting ? 'Waiting for Claude…' : 'Read it in Claude'}</ClaudeButton>
    </div>
    {claude.panel}
  </>;
}

export function resumeMeta(resume) {
  if (!resume) return '';
  const size = `${Math.max(1, Math.round(resume.size / 1024))} KB`;
  const pages = resume.pages ? `${resume.pages} page${resume.pages === 1 ? '' : 's'}` : '';
  return [resume.type?.toUpperCase(), size, pages].filter(Boolean).join(' · ');
}

// "Reading uses Claude Haiku 5.5 and costs about $0.002." Shown before a file is chosen (D46).
// `problem` is set when a provider is connected but cannot be used (no credit, missing permission).
export function CostNote({ reading, problem = null, connectHref = '/connectors', className = '' }) {
  return <p className={`cost-note ${className}`}><Icon name="imgIconSparkles2" size={14}/>{reading
    ? <span>Reading uses {reading.name}{reading.costUsd !== null ? ` and costs about ${formatEstimate(reading.costUsd)}` : ''}. You can change the model in Connectors.</span>
    : problem
      ? <span>{problem} Upload your resume and Claude can read it instead, or enter your details by hand. <Link href="/connectors">Open Connectors</Link></span>
      : <span>No API key? Upload your resume and Claude can read it for you, or enter your details by hand. <Link href={connectHref}>Connect AI</Link></span>}</p>;
}

export function countSources(profile) {
  const values = Object.values(profile?.sources || {});
  return { resume: values.filter(v => v === 'resume').length, ai: values.filter(v => v === 'ai').length };
}

// The progress card on the upload step: one row per stage of reading.
export function ReadingSteps({ resume, phase, draft, reading, needsYou = 0, waitingForClaude = false }) {
  const status = resume?.parse?.status;
  const read = status === 'ready';
  const byClaude = read && resume.parse.by === 'claude';
  const counts = countSources(draft);
  const model = resume?.parse?.model && resume.parse.model !== reading?.model ? resume.parse.model : reading?.name || 'AI';
  const steps = [
    { title: 'Upload file', detail: resume ? resumeMeta(resume) : 'PDF or DOCX, up to 10 MB', state: resume ? 'done' : phase === 'uploading' ? 'active' : 'waiting' },
    byClaude || waitingForClaude
      ? { title: 'Claude reads your resume', detail: read ? 'In your Claude chat · no API cost here' : 'Waiting for Claude. Paste the message into a new Claude chat.', state: read ? 'done' : 'active' }
      : { title: 'AI reads your resume', detail: read ? `${model}${Number.isFinite(resume?.parse?.costUsd) ? ` · ${formatEstimate(resume.parse.costUsd)}` : ''}` : status === 'failed' || phase === 'failed' ? 'Could not read it. Try again.' : status === 'no-ai' || phase === 'no-ai' ? 'Read it in Claude, or connect an API key' : reading ? `${reading.name} · about ${formatEstimate(reading.costUsd)}` : 'Needs a connected AI provider', state: read ? 'done' : phase === 'reading' ? 'active' : status === 'failed' || phase === 'failed' ? 'failed' : 'waiting' },
    { title: 'Fill your profile', detail: read ? `${counts.resume} fields from your resume${byClaude ? ' · email and phone by ObairGo' : ''}` : 'Contact, experience, education, skills and more', state: read ? 'done' : 'waiting' },
    { title: 'AI suggestions', detail: read ? counts.ai ? 'Headline, summary and skill groups. You approve them.' : 'No suggestions needed' : 'Headline, summary and skill groups', state: read ? 'done' : 'waiting', ai: true },
    { title: 'Ready for review', detail: read ? needsYou ? `${needsYou} field${needsYou === 1 ? '' : 's'} need you` : 'Everything is filled in' : 'Check every field before saving', state: read ? 'done' : 'waiting' },
  ];
  const percent = Math.round((steps.filter(s => s.state === 'done').length / steps.length) * 100);
  return <div className="reading-card">
    <header><h2>{waitingForClaude && !read ? 'Claude is reading your resume' : 'Reading your resume'}</h2><span>{percent}%</span></header>
    <div className="meter" role="progressbar" aria-label="Reading progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${percent}%` }}/></div>
    <ol className="reading-steps">{steps.map(step => <li key={step.title} className={`step-${step.state}${step.ai ? ' step-ai' : ''}`}>
      <span className="step-icon" aria-hidden="true">{step.state === 'done' ? '✓' : step.state === 'failed' ? '!' : step.state === 'active' ? <i className="spinner"/> : ''}</span>
      <span><strong>{step.title}</strong><small>{step.detail}</small></span>
    </li>)}</ol>
  </div>;
}
