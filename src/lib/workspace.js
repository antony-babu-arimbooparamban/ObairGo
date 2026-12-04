import { recentJobs, stages } from './dashboard-data.js';
import { normalizeJobUrl, readDrafts, validateDraft } from './job-drafts.js';

export const WORKSPACE_KEY = 'obairgo.workspace.v2';
export const documentTypes = ['ATS resume', 'Cover letter', 'Email draft'];
export const defaultProfile = {
  name: 'Anjali Menon', email: 'anjali@portfolio.example', phone: '+91 90000 00000', location: 'Kochi, Kerala',
  headline: 'Frontend engineer focused on accessible interfaces',
  summary: 'Frontend engineer with four years of experience building React applications and reusable UI systems. Focused on accessibility, clear interfaces and reliable delivery.',
  skills: 'React, TypeScript, Next.js, CSS, Accessibility, Jest, REST APIs, Git, Figma',
  experience: 'Frontend Engineer · Northbank Studio · 2022–Present\nBuilt reusable React interfaces and improved accessibility across customer workflows.',
  education: 'BSc Computer Science · Westbridge College · 2018–2021',
  projects: 'Component library · React + TypeScript\nA reusable accessible UI library with documented components.',
  certifications: '', languages: 'English, Malayalam', portfolio: 'https://portfolio.example', github: 'https://github.example/anjali', noticePeriod: '', workMode: 'Remote / Hybrid', reviewed: false,
};

const description = 'Northwind is hiring a Frontend Engineer to build customer-facing product interfaces. Own features end to end in React and TypeScript on a Next.js app, work closely with design on a reusable design system, and integrate a GraphQL API.\n\nRequirements\n• 3–5 years building production web apps with React and TypeScript\n• Experience with Next.js and server-side rendering\n• Testing with Jest and Playwright\n• Care for accessibility and performance\n• Nice to have: Storybook, AWS and a component library you shipped';

export function resumeText(profile = defaultProfile) {
  return `${profile.name.toUpperCase()}\n${profile.headline}\n${profile.location} · ${profile.email}\n\nSUMMARY\n${profile.summary}\n\nSKILLS\n${profile.skills}\n\nEXPERIENCE\n${profile.experience}\n\nPROJECTS\n${profile.projects}\n\nEDUCATION\n${profile.education}\n\nLANGUAGES\n${profile.languages}`;
}

export function seedWorkspace() {
  const extra = [
    { id: 'tidewater', role: 'Senior Frontend Developer', company: 'Tidewater Systems', location: 'Pune', stage: 'Applied', match: 81, files: 0, updated: '1w ago' },
    { id: 'pinecrest', role: 'Frontend Developer', company: 'Pinecrest', location: 'Remote', stage: 'Offer', match: 90, files: 0, updated: '2w ago' },
    { id: 'monsoon', role: 'Web Developer', company: 'Monsoon Labs', location: 'Kochi', stage: 'Saved', match: 69, files: 0, updated: '2w ago' },
  ];
  const jobs = [...recentJobs, ...extra].map(job => ({ ...job, sample: true, description: job.id === 'northwind' ? description : `${job.company} is looking for a ${job.role}. This is a sample job from the product design.`, email: job.id === 'northwind' ? 'hiring@northwind.example' : '', salary: job.id === 'northwind' ? '₹28–36 LPA' : '', confirmed: job.id === 'northwind' ? ['GraphQL', 'Storybook'] : [], activity: [{ text: `Sample job marked ${job.stage}`, at: 'Design example' }], files: 0 }));
  const docs = [
    ['resume-northwind', 'northwind', 'ATS resume', resumeText()],
    ['letter-northwind', 'northwind', 'Cover letter', 'Dear Hiring Team,\n\nI’m applying for the Frontend Engineer role at Northwind. Your focus on accessible product interfaces matches the kind of work I enjoy: building React applications that are clear, reliable and easy to use.\n\nIn my current role, I build reusable components, collaborate with designers and backend developers, and support delivery with component tests. My experience with React, TypeScript and accessible UI patterns would help me contribute to your team.\n\nI would welcome a conversation about the role. Thank you for considering my application.\n\nKind regards,\nAnjali Menon'],
    ['email-northwind', 'northwind', 'Email draft', 'Hi Northwind hiring team,\n\nI’m interested in the Frontend Engineer role. I have four years of experience building React interfaces with TypeScript, with a focus on reusable components and accessibility.\n\nI’ve prepared a resume and a short cover letter for the role. I would be glad to discuss how my experience fits your team.\n\nThank you,\nAnjali Menon'],
    ['resume-brightwave', 'brightwave', 'ATS resume', resumeText()],
    ['letter-brightwave', 'brightwave', 'Cover letter', 'Dear Brightwave Hiring Team,\n\nI’m interested in your Full-stack Developer role. Please review my resume for my React and TypeScript experience.\n\nThank you,\nAnjali Menon'],
  ].map(([id, jobId, type, text]) => ({ id, jobId, type, text, sample: true, version: 1, versions: [{ version: 1, text, at: 'Design example' }], recipient: jobId === 'northwind' ? 'hiring@northwind.example' : '', subject: `Application for ${jobs.find(j => j.id === jobId).role} — Anjali Menon`, updatedAt: '2026-12-03T10:00:00.000Z' }));
  return { version: 2, jobs, documents: docs, profile: { ...defaultProfile }, profileSaved: false, preferences: { theme: 'light', accent: 'green', motion: 'system' }, servers: [], database: 'mongodb://127.0.0.1:27017/obairgo', resume: null };
}

export function safeUrl(value) { try { return normalizeJobUrl(typeof value === 'string' ? value : ''); } catch { return ''; } }
const text = (value, max = 30000) => typeof value === 'string' ? value.slice(0, max) : '';
export function hydrateWorkspace(raw, legacy = null) {
  const seed = seedWorkspace();
  try {
    const saved = JSON.parse(raw);
    if (saved?.version === 2 && Array.isArray(saved.jobs) && Array.isArray(saved.documents)) {
      const seen = new Set();
      const jobs = saved.jobs.filter(j => j && typeof j.id === 'string' && typeof j.role === 'string' && typeof j.company === 'string' && !seen.has(j.id) && seen.add(j.id)).slice(0, 200).map(j => ({ id: text(j.id, 100), sample: j.sample === true, localDraft: j.localDraft === true, location: text(j.location, 160), workMode: text(j.workMode, 160), salary: text(j.salary, 160), email: text(j.email, 254), updated: text(j.updated, 100), files: 0, role: text(j.role, 160), company: text(j.company, 160), description: text(j.description), url: safeUrl(j.url), stage: stages.includes(j.stage) ? j.stage : 'Saved', match: j.sample && Number.isFinite(j.match) ? Math.max(0, Math.min(100, j.match)) : null, confirmed: Array.isArray(j.confirmed) ? j.confirmed.filter(s => typeof s === 'string').slice(0, 30) : [], activity: Array.isArray(j.activity) ? j.activity.filter(a => a && typeof a.text === 'string' && typeof a.at === 'string').slice(0, 100) : [] }));
      const docIds = new Set();
      const documents = saved.documents.filter(d => d && typeof d.id === 'string' && !docIds.has(d.id) && docIds.add(d.id) && jobs.some(j => j.id === d.jobId) && documentTypes.includes(d.type)).slice(0, 200).map(d => ({ id: text(d.id, 100), jobId: d.jobId, type: d.type, sample: d.sample === true, updatedAt: text(d.updatedAt, 100), text: text(d.text, 60000), subject: text(d.subject, 300), recipient: text(d.recipient, 254), version: Number.isInteger(d.version) ? d.version : 1, versions: Array.isArray(d.versions) ? d.versions.filter(v => v && Number.isInteger(v.version) && typeof v.text === 'string').slice(-20).map(v => ({ version: v.version, text: text(v.text, 60000), recipient: text(v.recipient ?? d.recipient, 254), subject: text(v.subject ?? d.subject, 300), at: text(v.at, 100) })) : [] }));
      const profile = Object.fromEntries(Object.keys(defaultProfile).map(key => [key, key === 'reviewed' ? saved.profile?.reviewed === true : text(saved.profile?.[key] ?? seed.profile[key], 10000)]));
      const p = saved.preferences || {};
      const preferences = { theme: ['light','dark','system'].includes(p.theme) ? p.theme : 'light', accent: ['green','violet','blue'].includes(p.accent) ? p.accent : 'green', motion: ['system','reduce'].includes(p.motion) ? p.motion : 'system' };
      const servers = Array.isArray(saved.servers) ? saved.servers.map(s => ({ id: text(s?.id, 100), name: text(s?.name, 160), url: safeServerUrl(s?.url) })).filter(s => s.id && s.name && s.url).slice(0, 20) : [];
      return { ...seed, jobs, documents, profile, preferences, servers, database: safeDatabaseUri(saved.database) || seed.database, profileSaved: saved.profileSaved === true, resume: saved.resume && typeof saved.resume.name === 'string' ? { name: text(saved.resume.name, 200), size: Number(saved.resume.size) || 0, sample: saved.resume.sample === true } : null };
    }
  } catch { /* Start with the design examples if local data is corrupt. */ }
  const drafts = readDrafts(legacy);
  return { ...seed, jobs: [...drafts.map(d=>({...d,sample:false,confirmed:[],activity:[{text:'Migrated local draft',at:'Design example'}]})), ...seed.jobs] };
}

export function addWorkspaceJob(state, input, id, at) {
  if (state.jobs.length >= 200) return { error: 'Your workspace has reached 200 jobs. Export a backup before removing old entries.' };
  const result = validateDraft(input, state.jobs);
  if (result.error) return result;
  const job = { ...result.data, id, localDraft: true, stage: 'Saved', match: null, sample: false, files: 0, updated: 'Just now', confirmed: [], activity: [{ text: 'Job saved manually', at }] };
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
