'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatEstimate } from '@/lib/ai-catalog';
import { api } from '@/lib/api-client';
import { useWorkspace } from '../workspace-provider';
import { Icon } from '../ui/icon';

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

// Upload, then read with the reading model straight away (D46). `onRead` receives { draft, resume, reused }.
export function useResumeReader({ onRead } = {}) {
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
      setError(err.message); setPhase(err.code === 'no-model' ? 'no-ai' : 'failed');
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
      ? <span>{problem} You can still upload your resume and enter your details by hand. <Link href="/connectors">Open Connectors</Link></span>
      : <span>Connect an AI provider to read your resume automatically. You can still upload it and enter your details by hand. <Link href={connectHref}>Connect AI</Link></span>}</p>;
}

export function countSources(profile) {
  const values = Object.values(profile?.sources || {});
  return { resume: values.filter(v => v === 'resume').length, ai: values.filter(v => v === 'ai').length };
}

// The progress card on the upload step: one row per stage of reading.
export function ReadingSteps({ resume, phase, draft, reading, needsYou = 0 }) {
  const status = resume?.parse?.status;
  const read = status === 'ready';
  const counts = countSources(draft);
  const model = resume?.parse?.model && resume.parse.model !== reading?.model ? resume.parse.model : reading?.name || 'AI';
  const steps = [
    { title: 'Upload file', detail: resume ? resumeMeta(resume) : 'PDF or DOCX, up to 10 MB', state: resume ? 'done' : phase === 'uploading' ? 'active' : 'waiting' },
    { title: 'AI reads your resume', detail: read ? `${model}${Number.isFinite(resume?.parse?.costUsd) ? ` · ${formatEstimate(resume.parse.costUsd)}` : ''}` : status === 'failed' || phase === 'failed' ? 'Could not read it. Try again.' : status === 'no-ai' || phase === 'no-ai' ? 'Connect AI to read it automatically' : reading ? `${reading.name} · about ${formatEstimate(reading.costUsd)}` : 'Needs a connected AI provider', state: read ? 'done' : phase === 'reading' ? 'active' : status === 'failed' || phase === 'failed' ? 'failed' : 'waiting' },
    { title: 'Fill your profile', detail: read ? `${counts.resume} fields from your resume` : 'Contact, experience, education, skills and more', state: read ? 'done' : 'waiting' },
    { title: 'AI suggestions', detail: read ? counts.ai ? 'Headline, summary and skill groups. You approve them.' : 'No suggestions needed' : 'Headline, summary and skill groups', state: read ? 'done' : 'waiting', ai: true },
    { title: 'Ready for review', detail: read ? needsYou ? `${needsYou} field${needsYou === 1 ? '' : 's'} need you` : 'Everything is filled in' : 'Check every field before saving', state: read ? 'done' : 'waiting' },
  ];
  const percent = Math.round((steps.filter(s => s.state === 'done').length / steps.length) * 100);
  return <div className="reading-card">
    <header><h2>Reading your resume</h2><span>{percent}%</span></header>
    <div className="meter" role="progressbar" aria-label="Reading progress" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${percent}%` }}/></div>
    <ol className="reading-steps">{steps.map(step => <li key={step.title} className={`step-${step.state}${step.ai ? ' step-ai' : ''}`}>
      <span className="step-icon" aria-hidden="true">{step.state === 'done' ? '✓' : step.state === 'failed' ? '!' : step.state === 'active' ? <i className="spinner"/> : ''}</span>
      <span><strong>{step.title}</strong><small>{step.detail}</small></span>
    </li>)}</ol>
  </div>;
}
