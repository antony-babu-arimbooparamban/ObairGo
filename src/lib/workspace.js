import { stages } from './dashboard-data.js';
import { normalizeJobUrl, readDrafts, validateDraft } from './job-drafts.js';

export const WORKSPACE_KEY = 'obairgo.workspace.v2';
export const documentTypes = ['ATS resume', 'Cover letter', 'Email draft'];

// A new workspace starts empty (D17). Onboarding runs until the profile is saved or setup is skipped.
export const emptyProfile = {
  name: '', email: '', phone: '', location: '', headline: '', summary: '', skills: '', experience: '', education: '', projects: '',
  certifications: '', languages: '', portfolio: '', github: '', noticePeriod: '', workMode: '', reviewed: false,
};

export function emptyWorkspace() {
  return { version: 2, jobs: [], documents: [], profile: { ...emptyProfile }, profileSaved: false, onboarded: false, preferences: { theme: 'light', accent: 'green', motion: 'system' }, servers: [], database: 'mongodb://127.0.0.1:27017/obairgo', resume: null };
}

export function formatWhen(at) { const time = Date.parse(at); return Number.isNaN(time) ? at : new Date(time).toLocaleString(); }

// Jobs marked Applied, and jobs that reached Interview/Offer/Rejected, per week for the last `weeks` weeks (weeks start on Monday).
export function weeklyActivity(jobs, now = new Date(), weeks = 8) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) - (weeks - 1) * 7);
  const rows = Array.from({ length: weeks }, (_, i) => { const from = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i * 7); return { from, week: from.toLocaleDateString('en', { month: 'short', day: 'numeric' }), applied: new Set(), responses: new Set() }; });
  for (const job of jobs) for (const entry of job.activity || []) {
    const time = Date.parse(entry.at); if (Number.isNaN(time) || time < start.getTime() || time > now.getTime()) continue;
    const row = rows[Math.min(weeks - 1, Math.floor((time - start.getTime()) / 6048e5))];
    if (entry.text === 'Marked as Applied') row.applied.add(job.id);
    else if (/^Marked as (Interview|Offer|Rejected)$/.test(entry.text)) row.responses.add(job.id);
  }
  return rows.map(({ week, applied, responses }) => ({ week, applied: applied.size, responses: responses.size }));
}

export function safeUrl(value) { try { return normalizeJobUrl(typeof value === 'string' ? value : ''); } catch { return ''; } }
const text = (value, max = 30000) => typeof value === 'string' ? value.slice(0, max) : '';
// Design examples saved by earlier versions (sample: true) are dropped; only the user's own records load.
export function hydrateWorkspace(raw, legacy = null) {
  const seed = emptyWorkspace();
  try {
    const saved = JSON.parse(raw);
    if (saved?.version === 2 && Array.isArray(saved.jobs) && Array.isArray(saved.documents)) {
      const seen = new Set();
      const jobs = saved.jobs.filter(j => j && j.sample !== true && typeof j.id === 'string' && typeof j.role === 'string' && typeof j.company === 'string' && !seen.has(j.id) && seen.add(j.id)).slice(0, 200).map(j => ({ id: text(j.id, 100), localDraft: j.localDraft === true, location: text(j.location, 160), workMode: text(j.workMode, 160), salary: text(j.salary, 160), email: text(j.email, 254), updated: text(j.updated, 100), files: 0, role: text(j.role, 160), company: text(j.company, 160), description: text(j.description), url: safeUrl(j.url), stage: stages.includes(j.stage) ? j.stage : 'Saved', match: Number.isFinite(j.match) ? Math.max(0, Math.min(100, Math.round(j.match))) : null, confirmed: Array.isArray(j.confirmed) ? j.confirmed.filter(s => typeof s === 'string').slice(0, 30) : [], activity: Array.isArray(j.activity) ? j.activity.filter(a => a && typeof a.text === 'string' && typeof a.at === 'string').slice(0, 100) : [] }));
      const docIds = new Set();
      const documents = saved.documents.filter(d => d && d.sample !== true && typeof d.id === 'string' && !docIds.has(d.id) && docIds.add(d.id) && jobs.some(j => j.id === d.jobId) && documentTypes.includes(d.type)).slice(0, 200).map(d => ({ id: text(d.id, 100), jobId: d.jobId, type: d.type, updatedAt: text(d.updatedAt, 100), text: text(d.text, 60000), subject: text(d.subject, 300), recipient: text(d.recipient, 254), version: Number.isInteger(d.version) ? d.version : 1, versions: Array.isArray(d.versions) ? d.versions.filter(v => v && Number.isInteger(v.version) && typeof v.text === 'string').slice(-20).map(v => ({ version: v.version, text: text(v.text, 60000), recipient: text(v.recipient ?? d.recipient, 254), subject: text(v.subject ?? d.subject, 300), at: text(v.at, 100) })) : [] }));
      // Before D17 the fictional profile was stored with every save; only a profile the user saved is theirs.
      const profileSaved = saved.profileSaved === true;
      const profile = profileSaved ? Object.fromEntries(Object.keys(emptyProfile).map(key => [key, key === 'reviewed' ? saved.profile?.reviewed === true : text(saved.profile?.[key], 10000)])) : { ...emptyProfile };
      const p = saved.preferences || {};
      const preferences = { theme: ['light','dark','system'].includes(p.theme) ? p.theme : 'light', accent: ['green','violet','blue'].includes(p.accent) ? p.accent : 'green', motion: ['system','reduce'].includes(p.motion) ? p.motion : 'system' };
      const servers = Array.isArray(saved.servers) ? saved.servers.map(s => ({ id: text(s?.id, 100), name: text(s?.name, 160), url: safeServerUrl(s?.url) })).filter(s => s.id && s.name && s.url).slice(0, 20) : [];
      const resume = saved.resume && saved.resume.sample !== true && typeof saved.resume.name === 'string' ? { name: text(saved.resume.name, 200), size: Number(saved.resume.size) || 0 } : null;
      const onboarded = saved.onboarded === true || profileSaved || jobs.length > 0;
      return { ...seed, jobs, documents, profile, profileSaved, onboarded, preferences, servers, database: safeDatabaseUri(saved.database) || seed.database, resume };
    }
  } catch { /* Corrupt or missing local data starts an empty workspace. */ }
  const drafts = readDrafts(legacy);
  return { ...seed, onboarded: drafts.length > 0, jobs: drafts.map(d => ({ ...d, confirmed: [], activity: [{ text: 'Migrated from an earlier version', at: '' }] })) };
}

export function addWorkspaceJob(state, input, id, at) {
  if (state.jobs.length >= 200) return { error: 'Your workspace has reached 200 jobs. Export a backup before removing old entries.' };
  const result = validateDraft(input, state.jobs);
  if (result.error) return result;
  const job = { ...result.data, id, localDraft: true, stage: 'Saved', match: null, files: 0, updated: 'Just now', confirmed: [], activity: [{ text: 'Job saved manually', at }] };
  return { state: { ...state, jobs: [job, ...state.jobs] }, job };
}

export function changeStage(state, id, stage, at) {
  if (!stages.includes(stage)) return state;
  return { ...state, jobs: state.jobs.map(j => j.id === id && j.stage !== stage ? { ...j, stage, updated: 'Just now', activity: [{ text: `Marked as ${stage}`, at }, ...j.activity].slice(0, 100) } : j) };
}

export function removeWorkspaceJob(state, id) { return { ...state, jobs: state.jobs.filter(j => j.id !== id), documents: state.documents.filter(d => d.jobId !== id) }; }
export function saveDocumentVersion(state, id, changes, at) {
  return { ...state, documents: state.documents.map(d => {
    if (d.id !== id) return d;
    const content = text(changes.text, 60000);
    const version = d.version + 1;
    return { ...d, text: content, recipient: text(changes.recipient, 254), subject: text(changes.subject, 300), version, updatedAt: at, versions: [...d.versions.map(v=>({...v,recipient:v.recipient??d.recipient,subject:v.subject??d.subject})), { version, text: content, recipient: text(changes.recipient, 254), subject: text(changes.subject, 300), at }].slice(-20) };
  }) };
}

export function safeServerUrl(value) {
  try { const u = new URL(value); if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) return ''; return u.toString(); } catch { return ''; }
}
export function safeDatabaseUri(value) {
  if (typeof value !== 'string' || value.length > 300 || !/^mongodb:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?\/[a-zA-Z0-9_-]+$/.test(value)) return '';
  return value;
}

export function workspaceStats(state) {
  const counts = Object.fromEntries(stages.map(stage => [stage, state.jobs.filter(j => j.stage === stage).length]));
  const scores = state.jobs.map(j => j.match).filter(Number.isFinite);
  return { total: state.jobs.length, counts, applied: state.jobs.filter(j => j.stage !== 'Saved').length, responses: counts.Interview + counts.Offer + counts.Rejected, files: state.documents.length, average: scores.length ? Math.round(scores.reduce((a,b) => a+b, 0) / scores.length) : null };
}
