// The candidate profile (D44, D45, D49). Shared by the browser and the local server.
// Lists hold entries (one card each); `sources` says where each value came from:
// 'resume' (read from the resume), 'ai' (an AI suggestion the user approves) or 'user'.

export const entryFields = {
  experience: ['title', 'company', 'location', 'start', 'end'],
  education: ['degree', 'school', 'location', 'start', 'end', 'grade'],
  projects: ['name', 'role', 'link', 'start', 'end'],
  certifications: ['name', 'issuer', 'date', 'link'],
};
export const entryKinds = Object.keys(entryFields);
// Entries with a bullet list. Experience may also be the current role.
const withBullets = new Set(['experience', 'projects']);

export const textFields = ['name', 'email', 'phone', 'location', 'headline', 'summary', 'linkedin', 'portfolio', 'github', 'totalExperience', 'currentCtc', 'expectedCtc', 'noticePeriod', 'workMode'];
export const listFields = ['skills', 'languages', 'preferredLocations'];
export const sourceKeys = [...textFields, ...listFields, 'skillGroups', ...entryKinds];
export const sourceValues = ['resume', 'ai', 'user'];
// CTC is the user's own information: the parser never fills it and generated resumes never show it (D49).
export const privateFields = ['currentCtc', 'expectedCtc'];

export const MAX_ENTRIES = 40;
const MAX_BULLETS = 30;
const MAX_LIST = 150;

export const emptyProfile = {
  ...Object.fromEntries(textFields.map(key => [key, ''])),
  ...Object.fromEntries(listFields.map(key => [key, []])),
  skillGroups: [],
  ...Object.fromEntries(entryKinds.map(key => [key, []])),
  sources: {},
  reviewed: false,
};
export function blankProfile() { return structuredClone(emptyProfile); }

const str = (value, max = 500) => typeof value === 'string' ? value.replace(/\u0000/g, '').trim().slice(0, max) : '';
const textLimit = key => key === 'summary' ? 5000 : 500;

// "React, CSS" or ["React", "CSS"] → unique, trimmed list.
export function toList(value, max = MAX_LIST, itemMax = 100) {
  const items = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/[,\n;]/) : [];
  const seen = new Set(); const out = [];
  for (const item of items) {
    const clean = str(item, itemMax).replace(/^[•\-*]\s*/, '');
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) { seen.add(key); out.push(clean); }
    if (out.length >= max) break;
  }
  return out;
}

function bullets(value) {
  const items = Array.isArray(value) ? value : typeof value === 'string' ? value.split('\n') : [];
  return items.map(b => str(b, 1000).replace(/^[•\-*]\s*/, '')).filter(Boolean).slice(0, MAX_BULLETS);
}

function sanitizeEntry(kind, raw, index, used) {
  if (!raw || typeof raw !== 'object') return null;
  const entry = { id: '' };
  for (const field of entryFields[kind]) entry[field] = str(raw[field], field === 'link' ? 300 : 200);
  if (kind === 'experience') entry.current = raw.current === true;
  if (withBullets.has(kind)) entry.bullets = bullets(raw.bullets);
  const hasContent = Object.entries(entry).some(([key, value]) => key !== 'id' && key !== 'current' && (Array.isArray(value) ? value.length : value));
  if (!hasContent) return null;
  let id = str(raw.id, 60);
  if (!id || used.has(id)) id = `${kind}-${index + 1}`;
  while (used.has(id)) id = `${id}-x`;
  used.add(id); entry.id = id;
  return entry;
}

// Profiles saved before D44 kept these sections as free text. Blocks separated by a blank line become
// entries; the first line is split on " · " (title · company · dates), the rest become bullet points.
function legacyEntries(kind, value) {
  if (typeof value !== 'string' || !value.trim()) return [];
  if (kind === 'certifications') return value.split('\n').map(line => ({ name: line }));
  return value.split(/\n\s*\n/).map(block => {
    const [first = '', ...rest] = block.split('\n');
    const parts = first.split(/\s+[·|]\s+/).map(p => p.trim());
    const dates = parts.find(p => /\d{4}/.test(p)) || '';
    const [start = '', end = ''] = dates.split(/\s*[–—-]\s*/);
    const named = parts.filter(p => p !== dates);
    if (kind === 'experience') return { title: named[0], company: named[1], start, end, current: /present/i.test(end), bullets: rest };
    if (kind === 'education') return { degree: named[0], school: named[1], start, end, grade: rest.join(' ') };
    return { name: named[0], role: named.slice(1).join(' · '), start, end, bullets: rest };
  });
}

export function sanitizeSkillGroups(value, skills = null) {
  if (!Array.isArray(value)) return [];
  const allowed = skills && new Map(skills.map(s => [s.toLowerCase(), s]));
  return value.map(group => {
    const name = str(group?.name, 60);
    let items = toList(group?.skills, 60);
    // Groups may only use skills from the profile (D45).
    if (allowed) items = items.map(s => allowed.get(s.toLowerCase())).filter(Boolean);
    return name && items.length ? { name, skills: items } : null;
  }).filter(Boolean).slice(0, 12);
}

export function sanitizeSources(value) {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(sourceKeys.filter(key => sourceValues.includes(value[key])).map(key => [key, value[key]]));
}

export function sanitizeProfile(p) {
  const profile = blankProfile();
  if (!p || typeof p !== 'object') return profile;
  for (const key of textFields) profile[key] = str(p[key], textLimit(key));
  for (const key of listFields) profile[key] = toList(p[key]);
  profile.skillGroups = sanitizeSkillGroups(p.skillGroups);
  for (const kind of entryKinds) {
    const raw = Array.isArray(p[kind]) ? p[kind] : legacyEntries(kind, p[kind]);
    const used = new Set();
    profile[kind] = raw.slice(0, MAX_ENTRIES).map((entry, i) => sanitizeEntry(kind, entry, i, used)).filter(Boolean);
  }
  profile.sources = sanitizeSources(p.sources);
  profile.reviewed = p.reviewed === true;
  return profile;
}

export function hasValue(profile, key) { const value = profile?.[key]; return Array.isArray(value) ? value.length > 0 : typeof value === 'string' ? value.trim() !== '' : false; }

// "Frontend: React, CSS" lines ↔ skill groups.
export function formatSkillGroups(groups) { return (groups || []).map(g => `${g.name}: ${g.skills.join(', ')}`).join('\n'); }
export function parseSkillGroups(text) {
  return sanitizeSkillGroups(String(text || '').split('\n').map(line => { const at = line.indexOf(':'); return at > 0 ? { name: line.slice(0, at), skills: line.slice(at + 1) } : null; }).filter(Boolean));
}

// Dates are kept as written; these readers understand the usual resume forms.
const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function monthIndex(value, now = new Date(), end = false) {
  const v = String(value || '').trim().toLowerCase();
  if (!v) return null;
  if (/^(present|current|now|till date|ongoing)$/.test(v)) return now.getFullYear() * 12 + now.getMonth();
  let m = v.match(/^(\d{1,2})[/.-](\d{4})$/); if (m && +m[1] >= 1 && +m[1] <= 12) return +m[2] * 12 + (+m[1] - 1);
  m = v.match(/^(\d{4})[/.-](\d{1,2})$/); if (m && +m[2] >= 1 && +m[2] <= 12) return +m[1] * 12 + (+m[2] - 1);
  m = v.match(/^([a-z]{3})[a-z]*\.?\s+(\d{4})$/); if (m && months.includes(m[1])) return +m[2] * 12 + months.indexOf(m[1]);
  m = v.match(/^(\d{4})$/); if (m) return +m[1] * 12 + (end ? 11 : 0);
  return null;
}

// Total experience from the roles' dates, overlapping roles counted once. Empty when no dates can be read.
export function totalExperience(experience, now = new Date()) {
  const spans = (experience || []).map(e => {
    const from = monthIndex(e.start, now); const to = e.current ? now.getFullYear() * 12 + now.getMonth() : monthIndex(e.end, now, true);
    return from !== null && to !== null && to >= from ? [from, to + 1] : null;
  }).filter(Boolean).sort((a, b) => a[0] - b[0]);
  let total = 0; let cursor = -Infinity;
  for (const [from, to] of spans) { const start = Math.max(from, cursor); if (to > start) total += to - start; cursor = Math.max(cursor, to); }
  if (!total) return '';
  const years = Math.floor(total / 12); const rest = total % 12;
  const y = years ? `${years} year${years === 1 ? '' : 's'}` : ''; const mo = rest ? `${rest} month${rest === 1 ? '' : 's'}` : '';
  return [y, mo].filter(Boolean).join(' ');
}

export function dateRange(entry) {
  const end = entry.current ? 'Present' : entry.end;
  return [entry.start, end].filter(Boolean).join('–');
}

// The AI's answer (see src/lib/server/resume-prompt.js) → a profile draft and where each value came from.
// Values written in the resume are 'resume'; a headline or summary the AI wrote, and skill groups, are 'ai' (D45).
export function profileFromParsed(raw, now = new Date()) {
  const data = raw && typeof raw === 'object' ? raw : {};
  const pick = value => value && typeof value === 'object' && !Array.isArray(value) ? value : { value, fromResume: true };
  const headline = pick(data.headline); const summary = pick(data.summary);
  const input = { ...data, headline: headline.value, summary: summary.value };
  for (const key of privateFields) delete input[key];
  delete input.sources; delete input.reviewed; delete input.totalExperience; delete input.currentCtc; delete input.expectedCtc;
  const profile = sanitizeProfile(input);
  profile.skillGroups = sanitizeSkillGroups(data.skillGroups, profile.skills);
  profile.totalExperience = totalExperience(profile.experience, now);
  const sources = {};
  for (const key of sourceKeys) if (hasValue(profile, key)) sources[key] = 'resume';
  if (profile.headline && headline.fromResume === false) sources.headline = 'ai';
  if (profile.summary && summary.fromResume === false) sources.summary = 'ai';
  if (profile.skillGroups.length) sources.skillGroups = 'ai';
  profile.sources = sources;
  return profile;
}

// D47: sections compared when a new resume is read and a profile already exists.
export const compareSections = [
  { key: 'contact', label: 'Personal details', fields: ['name', 'email', 'phone', 'location'] },
  { key: 'headline', label: 'Headline', fields: ['headline'] },
  { key: 'summary', label: 'Summary', fields: ['summary'] },
  { key: 'skills', label: 'Skills', fields: ['skills', 'skillGroups'] },
  { key: 'experience', label: 'Experience', fields: ['experience', 'totalExperience'] },
  { key: 'education', label: 'Education', fields: ['education'] },
  { key: 'projects', label: 'Projects', fields: ['projects'] },
  { key: 'certifications', label: 'Certifications', fields: ['certifications'] },
  { key: 'languages', label: 'Languages', fields: ['languages'] },
  { key: 'links', label: 'Links', fields: ['linkedin', 'portfolio', 'github'] },
  { key: 'preferences', label: 'Job preferences', fields: ['preferredLocations', 'workMode', 'noticePeriod'] },
];
const fieldLabels = { name: 'name', email: 'email', phone: 'phone', location: 'location', linkedin: 'LinkedIn', portfolio: 'portfolio', github: 'GitHub', preferredLocations: 'preferred locations', workMode: 'work mode', noticePeriod: 'notice period' };
const entryKey = { experience: e => `${e.title}|${e.company}`, education: e => `${e.degree}|${e.school}`, projects: e => e.name, certifications: e => e.name };
// A second, looser match, so a role whose title changed at the same company and start date counts as changed, not as new.
const looseKey = { experience: e => (e.company && e.start ? `${e.company}|${e.start}` : ''), education: e => e.school || '', projects: () => '', certifications: () => '' };

// Pairs the new resume's entries with yours: exact matches first, then loose ones.
function pairEntries(kind, mine, next) {
  const exact = e => entryKey[kind](e).toLowerCase().trim(); const loose = e => looseKey[kind](e).toLowerCase().trim();
  const left = [...mine]; const pairs = new Map();
  for (const key of [exact, loose]) {
    for (const e of next) {
      if (pairs.has(e) || !key(e)) continue;
      const i = left.findIndex(o => key(o) === key(e));
      if (i >= 0) pairs.set(e, left.splice(i, 1)[0]);
    }
  }
  const added = next.filter(e => !pairs.has(e));
  const changed = next.filter(e => pairs.has(e) && !same({ ...pairs.get(e), id: '' }, { ...e, id: '' }));
  return { added, changed, removed: left };
}
const entryName = { experience: ['role', 'roles'], education: ['qualification', 'qualifications'], projects: ['project', 'projects'], certifications: ['certification', 'certifications'] };
const describeEntry = { experience: e => [e.title, e.company && `at ${e.company}`].filter(Boolean).join(' ') + (dateRange(e) ? `, ${dateRange(e)}` : ''), education: e => [e.degree, e.school].filter(Boolean).join(', '), projects: e => e.name, certifications: e => e.name };
const clip = (s, n = 90) => s.length > n ? `${s.slice(0, n - 1)}…` : s;
const sentence = s => (/[.!?…]$/.test(s) ? s : `${s}.`);
const listText = items => items.length <= 3 ? items.join(items.length === 2 ? ' and ' : ', ') : `${items.slice(0, 3).join(', ')} and ${items.length - 3} more`;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function changeFor(section, mine, next) {
  const [first] = section.fields;
  if (entryKinds.includes(first)) {
    if (!next[first].length) return null;
    const { added, changed, removed } = pairEntries(first, mine[first], next[first]);
    if (!added.length && !changed.length && !removed.length) return null;
    const [one, many] = entryName[first]; const word = n => (n === 1 ? one : many);
    const parts = [];
    if (added.length) parts.push(`${added.length} ${word(added.length)} added${added.length === 1 ? `, ${describeEntry[first](added[0])}` : ''}`);
    if (changed.length) parts.push(`${changed.length} ${word(changed.length)} changed${changed.length === 1 && !added.length ? `, ${describeEntry[first](changed[0])}` : ''}`);
    if (removed.length) parts.push(`${removed.length} ${word(removed.length)} not in the new resume`);
    return `New: ${parts.join('; ')}.`;
  }
  if (listFields.includes(first) && section.key !== 'preferences') {
    const nextList = next[first]; if (!nextList.length && !(section.key === 'skills' && next.skillGroups.length)) return null;
    const lower = new Set(mine[first].map(s => s.toLowerCase()));
    const added = nextList.filter(s => !lower.has(s.toLowerCase()));
    const removed = mine[first].filter(s => !nextList.some(n => n.toLowerCase() === s.toLowerCase()));
    const groups = section.key === 'skills' && next.skillGroups.length && !same(mine.skillGroups, next.skillGroups);
    const parts = [];
    if (added.length) parts.push(`${listText(added)} added`);
    if (removed.length) parts.push(`${listText(removed)} not in the new resume`);
    if (groups) parts.push('new skill groups suggested');
    return parts.length ? `New: ${parts.join('; ')}.` : null;
  }
  const changedFields = section.fields.filter(f => hasValue(next, f) && !same(mine[f], next[f]));
  if (!changedFields.length) return null;
  if (section.fields.length === 1) {
    const a = String(mine[first] || ''); const b = String(next[first]);
    return a ? `Yours: ${sentence(clip(a))} New: ${sentence(clip(b))}` : `New: ${sentence(clip(b))}`;
  }
  if (changedFields.length === 1) {
    const [f] = changedFields; const a = String(mine[f] || ''); const b = String(next[f]);
    return `New ${fieldLabels[f] || f}: ${clip(b, 60)}${a ? ` (yours: ${clip(a, 60)})` : ''}.`;
  }
  return `New ${listText(changedFields.map(f => fieldLabels[f] || f))}.`;
}

// One row per section: what the new resume changes, or null when nothing changed.
export function compareProfiles(mine, next) {
  return compareSections.map(section => ({ key: section.key, label: section.label, change: changeFor(section, mine, next) }));
}

// Applies the sections the user chose ("Use new"). Empty values in the new resume never clear yours.
export function mergeProfile(mine, next, useNew) {
  const out = { ...mine, sources: { ...mine.sources } };
  for (const section of compareSections) {
    if (!useNew.includes(section.key)) continue;
    for (const field of section.fields) {
      if (!hasValue(next, field)) continue;
      out[field] = structuredClone(next[field]);
      if (next.sources[field]) out.sources[field] = next.sources[field]; else delete out.sources[field];
    }
  }
  return out;
}

// What the AI sees when it rewrites the summary: facts only, no contact details or CTC.
export function profileFacts(profile) {
  const lines = [];
  if (profile.headline) lines.push(`Headline: ${profile.headline}`);
  if (profile.totalExperience) lines.push(`Total experience: ${profile.totalExperience}`);
  if (profile.summary) lines.push(`Current summary: ${profile.summary}`);
  if (profile.skills.length) lines.push(`Skills: ${profile.skills.join(', ')}`);
  for (const e of profile.experience) lines.push(`Role: ${describeEntry.experience(e)}${e.bullets.length ? `\n${e.bullets.map(b => `- ${b}`).join('\n')}` : ''}`);
  for (const e of profile.projects) lines.push(`Project: ${e.name}${e.role ? ` (${e.role})` : ''}${e.bullets.length ? `\n${e.bullets.map(b => `- ${b}`).join('\n')}` : ''}`);
  for (const e of profile.education) lines.push(`Education: ${describeEntry.education(e)}`);
  for (const e of profile.certifications) lines.push(`Certification: ${[e.name, e.issuer].filter(Boolean).join(', ')}`);
  return lines.join('\n');
}
