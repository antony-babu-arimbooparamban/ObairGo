'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { api } from '@/lib/api-client';
import { formatEstimate } from '@/lib/ai-catalog';
import { saveGeneratedDocuments, setJobAnalysis } from '@/lib/workspace';

// AI actions for one job (D64, D68). They keep running when the person opens another page in ObairGo:
// the result is merged into the workspace when it arrives. The same action is never started twice at once.

const running = new Map();
const listeners = new Set();
let snapshot = new Map();
const emit = () => { snapshot = new Map(running); listeners.forEach(listener => listener()); };
const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };
export function useRunning() { return useSyncExternalStore(subscribe, () => snapshot, () => snapshot); }

async function runOnce(key, label, work) {
  if (running.has(key)) return null;
  running.set(key, label); emit();
  try { return await work(); } finally { running.delete(key); emit(); }
}

// "about $0.001" for a cost preview, or '' when the price is unknown.
export const about = preview => (preview && Number.isFinite(preview.costUsd) ? `about ${formatEstimate(preview.costUsd)}` : '');
export const limitNote = limit => (limit?.level === 'over' ? ` You are over your monthly limit (${limit.percent}%).` : limit?.level === 'near' ? ` You have used ${limit.percent}% of your monthly limit.` : '');
const spent = (what, result) => `${what} for about ${formatEstimate(result.costUsd) || 'an unknown cost'}.${limitNote(result.limit)}`;

// A request that found no model, or an account with no credit or a missing permission, changes what the job pages
// offer: they read the costs again and show "Do this in Claude" without a reload (D84).
const AI_CHANGED = 'obairgo:ai-changed';
const NO_AI_CODES = new Set(['no-model', 'billing', 'permission', 'auth']);
function noticeAiProblem(err) { if (NO_AI_CODES.has(err?.code)) window.dispatchEvent(new Event(AI_CHANGED)); }

// What each action costs with the models chosen now. Nothing is sent to the AI.
export function useJobCosts() {
  const [costs, setCosts] = useState(null);
  useEffect(() => {
    let live = true;
    const load = () => api('/api/jobs').then(value => { if (live) setCosts(value); }).catch(err => { if (live) setCosts(current => current || { error: err.message }); });
    load();
    window.addEventListener(AI_CHANGED, load);
    return () => { live = false; window.removeEventListener(AI_CHANGED, load); };
  }, []);
  return costs;
}

export function analyzeJob({ job, update, notify }) {
  return runOnce(`analyze:${job.id}`, 'analyze', async () => {
    try {
      const result = await api('/api/jobs/analyze', { method: 'POST', body: { job: { id: job.id, role: job.role, company: job.company, description: job.description } } });
      update(state => setJobAnalysis(state, job.id, result.analysis, new Date().toISOString()));
      notify(spent('Job analyzed', result));
      return result;
    } catch (err) { notify(err.message); noticeAiProblem(err); return null; }
  });
}

const names = { resume: 'Resume', letter: 'Cover letter', email: 'Email draft' };
// which: ['resume', 'letter', 'email'] for all three (one request), or one of them.
export function generateDocuments({ job, which, tone, length, update, notify }) {
  const key = which.length > 1 ? `generate:${job.id}` : `generate:${job.id}:${which[0]}`;
  return runOnce(key, 'generate', async () => {
    try {
      const body = { job: { id: job.id, role: job.role, company: job.company, description: job.description, analysis: job.analysis, confirmed: job.confirmed }, which, tone, length };
      const result = await api('/api/jobs/generate', { method: 'POST', body });
      let ids = {};
      update(state => { const saved = saveGeneratedDocuments(state, job.id, result.documents, { at: new Date().toISOString(), makeId: () => crypto.randomUUID(), regenerated: which.length === 1 }); ids = saved.ids; return saved.state; });
      const missing = result.missing?.length ? ` The AI did not return: ${result.missing.map(kind => names[kind].toLowerCase()).join(', ')}. Try that one again.` : '';
      notify(spent(which.length > 1 ? 'Files written' : `${names[which[0]]} rewritten`, result) + missing);
      return { ...result, ids };
    } catch (err) { notify(err.message); noticeAiProblem(err); return null; }
  });
}
export const isGenerating = (runningMap, jobId, kind) => runningMap.has(`generate:${jobId}`) || (kind ? runningMap.has(`generate:${jobId}:${kind}`) : [...runningMap.keys()].some(key => key.startsWith(`generate:${jobId}:`)));
