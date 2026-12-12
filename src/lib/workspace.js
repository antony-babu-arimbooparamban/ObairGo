import { stages } from './dashboard-data.js';
import { normalizeJobUrl, readDrafts, validateDraft } from './job-drafts.js';
import { DEFAULT_TARGET, refreshMatches, sanitizeAnalysis } from './job-match.js';
import { blankProfile, sanitizeProfile } from './profile.js';
import { autoTagPlace, defaultTagGroups, sanitizeTagGroups, sanitizeTagIds } from './tags.js';
import { sanitizeOrganisations } from './organisations.js';

export { emptyProfile, sanitizeProfile } from './profile.js';

export const WORKSPACE_KEY = 'obairgo.workspace.v2';
export const documentTypes = ['ATS resume', 'Cover letter', 'Email draft'];

// A new workspace starts empty (D17). Onboarding runs until the profile is saved or setup is skipped.
export function emptyWorkspace() {
  return { version: 2, jobs: [], documents: [], profile: blankProfile(), profileSaved: false, onboarded: false, preferences: { theme: 'light', accent: 'green', motion: 'system' }, servers: [], resume: null, tagGroups: defaultTagGroups(), organisations: [] };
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
export const MAX_JOBS = 200;
export const MAX_DOCUMENTS = 200;
// Settings that live beside jobs, documents and the profile; the server stores them in one record.
// The resume is not one of them: the server owns it (uploaded file, reading status, draft).
// Tag groups and organisation records (D101–D105) are settings too.
export const settingKeys = ['onboarded', 'profileSaved', 'preferences', 'servers', 'tagGroups', 'organisations'];

// How a job was added: typed in, read from the page's standard job details, read by the AI, pasted (D63), or added by Claude (D77).
export const jobSources = ['manual', 'details', 'ai', 'paste', 'link', 'claude'];
// Who wrote a document version: '' typed or edited by the person, 'ai' their API key, 'claude' Claude through the MCP connector (D78).
export const writers = ['', 'ai', 'claude'];
const writer = value => (writers.includes(value) ? value : '');
const strings = (value, max) => Array.isArray(value) ? [...new Set(value.filter(s => typeof s === 'string' && s.trim()).map(s => s.trim().slice(0, 60)))].slice(0, max) : [];

// Each sanitizer keeps only known fields, so secrets or design examples (sample: true) never load or save.
export function sanitizeJob(j) {
  if (!j || j.sample === true || typeof j.id !== 'string' || !j.id || typeof j.role !== 'string' || typeof j.company !== 'string') return null;
  return { id: text(j.id, 100), localDraft: j.localDraft === true, location: text(j.location, 160), workMode: text(j.workMode, 160), salary: text(j.salary, 160), email: text(j.email, 254), updated: text(j.updated, 100), files: 0, role: text(j.role, 160), company: text(j.company, 160), description: text(j.description), url: safeUrl(j.url), stage: stages.includes(j.stage) ? j.stage : 'Saved', match: Number.isFinite(j.match) ? Math.max(0, Math.min(100, Math.round(j.match))) : null, confirmed: strings(j.confirmed, 30), jobOnly: strings(j.jobOnly, 30), analysis: sanitizeAnalysis(j.analysis), target: Number.isInteger(j.target) && j.target >= 50 && j.target <= 100 ? j.target : DEFAULT_TARGET, source: jobSources.includes(j.source) ? j.source : j.url ? 'link' : 'manual', tags: sanitizeTagIds(j.tags), placeTagged: j.placeTagged === true, isNew: j.isNew === true, activity: Array.isArray(j.activity) ? j.activity.filter(a => a && typeof a.text === 'string' && typeof a.at === 'string').slice(0, 100).map(a => ({ text: text(a.text, 300), at: text(a.at, 100) })) : [] };
}
export function sanitizeDocument(d) {
  if (!d || d.sample === true || typeof d.id !== 'string' || !d.id || typeof d.jobId !== 'string' || !documentTypes.includes(d.type)) return null;
  return { id: text(d.id, 100), jobId: text(d.jobId, 100), type: d.type, updatedAt: text(d.updatedAt, 100), text: text(d.text, 60000), subject: text(d.subject, 300), recipient: text(d.recipient, 254), version: Number.isInteger(d.version) ? d.version : 1, by: writer(d.by), versions: Array.isArray(d.versions) ? d.versions.filter(v => v && Number.isInteger(v.version) && typeof v.text === 'string').slice(-20).map(v => ({ version: v.version, text: text(v.text, 60000), recipient: text(v.recipient ?? d.recipient, 254), subject: text(v.subject ?? d.subject, 300), at: text(v.at, 100), by: writer(v.by) })) : [] };
}
export function sanitizePreferences(p = {}) { return { theme: ['light','dark','system'].includes(p?.theme) ? p.theme : 'light', accent: ['green','violet','blue'].includes(p?.accent) ? p.accent : 'green', motion: ['system','reduce'].includes(p?.motion) ? p.motion : 'system' }; }
export function sanitizeServers(list) { return Array.isArray(list) ? list.map(s => ({ id: text(s?.id, 100), name: text(s?.name, 160), url: safeServerUrl(s?.url) })).filter(s => s.id && s.name && s.url).slice(0, 20) : []; }
export function sanitizeResume(r) { return r && r.sample !== true && typeof r.name === 'string' ? { name: text(r.name, 200), size: Number(r.size) || 0 } : null; }
export function sanitizeSetting(key, value) {
  if (key === 'onboarded' || key === 'profileSaved') return value === true;
  if (key === 'preferences') return sanitizePreferences(value);
  if (key === 'servers') return sanitizeServers(value);
  if (key === 'tagGroups') return sanitizeTagGroups(value);
  if (key === 'organisations') return sanitizeOrganisations(value);
  return undefined;
}

export function hydrateWorkspace(raw, legacy = null) {
  const seed = emptyWorkspace();
  try {
    const saved = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (saved?.version === 2 && Array.isArray(saved.jobs) && Array.isArray(saved.documents)) {
      const seen = new Set();
      const jobs = saved.jobs.map(sanitizeJob).filter(j => j && !seen.has(j.id) && seen.add(j.id)).slice(0, MAX_JOBS);
      const jobIds = new Set(jobs.map(j => j.id));
      const docIds = new Set();
      const documents = saved.documents.map(sanitizeDocument).filter(d => d && jobIds.has(d.jobId) && !docIds.has(d.id) && docIds.add(d.id)).slice(0, MAX_DOCUMENTS);
      // Before D17 the fictional profile was stored with every save; only a profile the user saved is theirs.
      const profileSaved = saved.profileSaved === true;
      const profile = profileSaved ? sanitizeProfile(saved.profile) : blankProfile();
      const onboarded = saved.onboarded === true || profileSaved || jobs.length > 0;
      return { ...seed, jobs, documents, profile, profileSaved, onboarded, preferences: sanitizePreferences(saved.preferences), servers: sanitizeServers(saved.servers), resume: sanitizeResume(saved.resume), tagGroups: sanitizeTagGroups(saved.tagGroups), organisations: sanitizeOrganisations(saved.organisations) };
    }
  } catch { /* Corrupt or missing local data starts an empty workspace. */ }
  const drafts = readDrafts(legacy);
  return { ...seed, onboarded: drafts.length > 0, jobs: drafts.map(d => ({ ...d, confirmed: [], activity: [{ text: 'Migrated from an earlier version', at: '' }] })) };
}

// What changed between the copy the database has (`base`) and the current workspace (`next`).
// Updates are immutable, so an unchanged job, document or setting keeps the same object.
export function workspaceDiff(base, next) {
  const ops = {};
  const changed = (before, after) => { const old = new Map(before.map(x => [x.id, x])); const ids = new Set(after.map(x => x.id)); return [after.filter(x => old.get(x.id) !== x), before.filter(x => !ids.has(x.id)).map(x => x.id)]; };
  const sameOrder = (a, b) => a.length === b.length && a.every((x, i) => x.id === b[i].id);
  const [upsertJobs, deleteJobIds] = changed(base.jobs, next.jobs);
  const [upsertDocuments, deleteDocumentIds] = changed(base.documents, next.documents);
  if (upsertJobs.length) ops.upsertJobs = upsertJobs;
  if (deleteJobIds.length) ops.deleteJobIds = deleteJobIds;
  if (upsertDocuments.length) ops.upsertDocuments = upsertDocuments;
  if (deleteDocumentIds.length) ops.deleteDocumentIds = deleteDocumentIds;
  if (!sameOrder(base.jobs, next.jobs)) ops.jobOrder = next.jobs.map(j => j.id);
  if (!sameOrder(base.documents, next.documents)) ops.documentOrder = next.documents.map(d => d.id);
  if (base.profile !== next.profile) ops.profile = next.profile;
  const settings = Object.fromEntries(settingKeys.filter(key => base[key] !== next[key]).map(key => [key, next[key]]));
  if (Object.keys(settings).length) ops.settings = settings;
  return Object.keys(ops).length ? ops : null;
}

// True when browser data holds something worth moving into the database.
export function hasWorkspaceData(state) {
  const empty = emptyWorkspace();
  return state.jobs.length > 0 || state.onboarded || state.profileSaved || state.servers.length > 0 || state.resume !== null || JSON.stringify(state.preferences) !== JSON.stringify(empty.preferences);
}

const addedText = { manual: 'Job saved manually', details: 'Job read from its link', ai: 'Job read from its link by AI', paste: 'Job saved from a pasted description', link: 'Job saved with its link', claude: 'Job added in Claude' };
export function addWorkspaceJob(state, input, id, at) {
  if (state.jobs.length >= MAX_JOBS) return { error: 'Your workspace has reached 200 jobs. Export a backup before removing old entries.' };
  const result = validateDraft(input, state.jobs);
  if (result.error) return result;
  const source = jobSources.includes(input.source) ? input.source : 'manual';
  const job = { ...result.data, id, localDraft: true, stage: 'Saved', match: null, files: 0, updated: 'Just now', confirmed: [], jobOnly: [], analysis: null, target: DEFAULT_TARGET, source, tags: [], placeTagged: false, isNew: true, activity: [{ text: addedText[source] || addedText.manual, at }] };
  // Country and Location tags come from the job's location (D101).
  const next = autoTagPlace({ ...state, tagGroups: state.tagGroups || defaultTagGroups(), jobs: [job, ...state.jobs] }, id);
  return { state: next, job: next.jobs[0] };
}

// A saved job shows a New badge until the person first opens it (D112).
export function markJobSeen(state, id) { return state.jobs.some(j => j.id === id && j.isNew) ? { ...state, jobs: state.jobs.map(j => j.id === id ? { ...j, isNew: false } : j) } : state; }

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
    const by = writer(changes.by);
    return { ...d, text: content, recipient: text(changes.recipient, 254), subject: text(changes.subject, 300), version, by, updatedAt: at, versions: [...d.versions.map(v=>({...v,recipient:v.recipient??d.recipient,subject:v.subject??d.subject})), { version, text: content, recipient: text(changes.recipient, 254), subject: text(changes.subject, 300), at, by }].slice(-20) };
  }) };
}

// ---- Job analysis and files (D64–D68) ----

const editJob = (state, id, change) => ({ ...state, jobs: state.jobs.map(j => (j.id === id ? change(j) : j)) });
const logged = (job, text, at) => ({ ...job, updated: 'Just now', activity: [{ text, at }, ...job.activity].slice(0, 100) });

// A new analysis replaces the old one; the match is worked out from the profile as it is now.
export function setJobAnalysis(state, id, analysis, at, { by = '' } = {}) {
  const clean = sanitizeAnalysis(analysis);
  if (!clean) return state;
  const next = refreshMatches(editJob(state, id, j => ({ ...j, analysis: clean })));
  const job = next.jobs.find(j => j.id === id);
  const what = by === 'claude' ? 'Job analyzed in Claude' : 'Job analyzed';
  return job ? editJob(next, id, j => logged(j, job.match === null ? what : `${what} · ${job.match}% match`, at)) : next;
}

// "I have this" (D67): counts for this job and its files. Undo removes it again.
export function setKeywordConfirmed(state, id, term, yes) {
  const key = String(term || '').trim().slice(0, 60);
  if (!key) return state;
  return refreshMatches(editJob(state, id, j => ({ ...j, confirmed: yes ? [...new Set([...j.confirmed, key])].slice(0, 30) : j.confirmed.filter(t => t !== key) })));
}
// The asked-once question after "I have this": add to the profile's skills, or keep it for this job only.
export function keepKeywordForJob(state, id, term) {
  const key = String(term || '').trim().slice(0, 60);
  return key ? editJob(state, id, j => ({ ...j, jobOnly: [...new Set([...j.jobOnly, key])].slice(0, 30) })) : state;
}
export function addProfileSkill(state, term) {
  const key = String(term || '').trim().slice(0, 100);
  if (!key || state.profile.skills.some(s => s.toLowerCase() === key.toLowerCase())) return state;
  return refreshMatches({ ...state, profile: { ...state.profile, skills: [...state.profile.skills, key] } });
}
export function setJobTarget(state, id, target) {
  const value = Math.round(Number(target));
  return Number.isFinite(value) && value >= 50 && value <= 100 ? editJob(state, id, j => ({ ...j, target: value })) : state;
}
// A recruiter address found in the post is used only after the person confirms it (D73).
export function settleRecruiterEmail(state, id, use, at) {
  return editJob(state, id, j => {
    if (!j.analysis?.recruiterEmail) return j;
    const next = { ...j, analysis: { ...j.analysis, emailHandled: true } };
    return use ? logged({ ...next, email: j.analysis.recruiterEmail }, 'Recruiter email confirmed', at) : next;
  });
}

const kindTypes = { resume: 'ATS resume', letter: 'Cover letter', email: 'Email draft' };
// Generated texts become new versions of the job's files; earlier versions stay in history (D68, D71).
export function saveGeneratedDocuments(state, jobId, documents, { at, makeId, regenerated = false, by = 'ai' }) {
  const job = state.jobs.find(j => j.id === jobId);
  if (!job) return { state, ids: {} };
  let next = state; const ids = {};
  for (const [kind, type] of Object.entries(kindTypes)) {
    const doc = documents?.[kind];
    if (!doc || typeof doc.text !== 'string' || !doc.text.trim()) continue;
    const existing = next.documents.find(d => d.jobId === jobId && d.type === type);
    const subject = typeof doc.subject === 'string' ? doc.subject : existing?.subject || '';
    const recipient = existing?.recipient || job.email || '';
    if (existing) { next = saveDocumentVersion(next, existing.id, { text: doc.text, recipient, subject, by }, at); ids[kind] = existing.id; continue; }
    if (next.documents.length >= MAX_DOCUMENTS) break;
    const id = makeId();
    const content = text(doc.text, 60000);
    next = { ...next, documents: [...next.documents, { id, jobId, type, updatedAt: at, text: content, subject: text(subject, 300), recipient: text(recipient, 254), version: 1, by: writer(by), versions: [{ version: 1, text: content, recipient: text(recipient, 254), subject: text(subject, 300), at, by: writer(by) }] }] };
    ids[kind] = id;
  }
  const kinds = Object.keys(ids);
  if (!kinds.length) return { state, ids };
  const what = kinds.length === 3 ? 'Resume, cover letter and email written' : `${kinds.map(k => kindTypes[k]).join(' and ')} ${regenerated ? 'rewritten' : 'written'}`;
  return { state: editJob(next, jobId, j => logged(j, by === 'claude' ? `${what} in Claude` : what, at)), ids };
}

export function safeServerUrl(value) {
  try { const u = new URL(value); if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) return ''; return u.toString(); } catch { return ''; }
}

export function workspaceStats(state) {
  const counts = Object.fromEntries(stages.map(stage => [stage, state.jobs.filter(j => j.stage === stage).length]));
  const scores = state.jobs.map(j => j.match).filter(Number.isFinite);
  return { total: state.jobs.length, counts, applied: state.jobs.filter(j => j.stage !== 'Saved').length, responses: counts.Interview + counts.Offer + counts.Rejected, files: state.documents.length, average: scores.length ? Math.round(scores.reduce((a,b) => a+b, 0) / scores.length) : null };
}
