import { sanitizeTagIds } from './tags.js';

// Organisations (D104–D106). Jobs are grouped by company without any setup: the company name is matched ignoring case,
// spacing, punctuation and endings such as "Pvt Ltd", "Inc" or "LLC". A record is stored only when the person gives a
// company notes, tags, a new name, or merges two names; its `keys` are every company name it covers.
export const MAX_ORGANISATIONS = 200;
const suffixes = new Set(['pvt', 'private', 'ltd', 'limited', 'inc', 'incorporated', 'llc', 'llp', 'corp', 'corporation', 'co', 'company', 'gmbh', 'plc', 'ag', 'sa', 'bv', 'pty', 'srl', 'oy', 'ab', 'as', 'kk']);

export function companyKey(name) {
  const words = String(name || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
  while (words.length > 1 && suffixes.has(words[words.length - 1])) words.pop();
  if (words.length > 1 && words[0] === 'the') words.shift();
  return words.join(' ').slice(0, 120);
}

const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');
export function sanitizeOrganisations(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set(); const keysSeen = new Set();
  const out = [];
  for (const raw of list) {
    const id = text(raw?.id, 120);
    if (!id || seen.has(id) || out.length >= MAX_ORGANISATIONS) continue;
    const keys = [...new Set([id, ...(Array.isArray(raw.keys) ? raw.keys : [])].filter(k => typeof k === 'string' && k && k.length <= 120 && !keysSeen.has(k)))].slice(0, 20);
    if (!keys.includes(id)) continue;
    seen.add(id); keys.forEach(k => keysSeen.add(k));
    out.push({ id, name: text(raw.name, 160).trim(), notes: text(raw.notes, 5000), tags: sanitizeTagIds(raw.tags), keys });
  }
  return out;
}

// company key → organisation id
function keyMap(state) {
  const map = new Map();
  for (const org of state.organisations || []) for (const key of org.keys) map.set(key, org.id);
  return map;
}
export function organisationIdFor(state, company) {
  const key = companyKey(company);
  return keyMap(state).get(key) || key;
}
export const organisationRecord = (state, id) => (state.organisations || []).find(o => o.id === id) || null;

// The spelling used most; on a tie, one with capitals ("Northwind Inc" before "northwind"), then the first listed.
const mostCommon = names => { const counts = new Map(); for (const n of names) counts.set(n, (counts.get(n) || 0) + 1); return [...counts.entries()].sort((a, b) => b[1] - a[1] || Number(/[A-Z]/.test(b[0])) - Number(/[A-Z]/.test(a[0])))[0]?.[0] || ''; };

// Every organisation with its jobs, newest job first. Stored records with no jobs left are listed too.
export function listOrganisations(state) {
  const keys = keyMap(state);
  const groups = new Map();
  for (const job of state.jobs) {
    const key = companyKey(job.company);
    if (!key) continue;
    const id = keys.get(key) || key;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(job);
  }
  for (const org of state.organisations || []) if (!groups.has(org.id)) groups.set(org.id, []);
  return [...groups.entries()].map(([id, jobs]) => {
    const record = organisationRecord(state, id);
    const oldestFirst = [...jobs].reverse(); // On a tie, the spelling saved first.
    const names = [...new Set(jobs.map(j => j.company.trim()))];
    return { id, name: record?.name || mostCommon(oldestFirst.filter(j => companyKey(j.company) === id).map(j => j.company.trim())) || mostCommon(oldestFirst.map(j => j.company.trim())) || id, names, jobs, notes: record?.notes || '', tags: record?.tags || [], keys: record?.keys || [id], record };
  });
}
export function getOrganisation(state, id) {
  const resolved = keyMap(state).get(id) || id;
  return listOrganisations(state).find(o => o.id === resolved) || null;
}

// Jobs saved at the same company as `company` (for the warning when adding a job, D106).
export function jobsAtCompany(state, company) {
  if (!companyKey(company)) return [];
  const id = organisationIdFor(state, company);
  return state.jobs.filter(j => organisationIdFor(state, j.company) === id);
}

// A job's tags plus its organisation's, so filtering by "Dream company" finds every job there.
export function jobTagIds(state, job) {
  const org = organisationRecord(state, organisationIdFor(state, job.company));
  return org?.tags?.length ? [...new Set([...(job.tags || []), ...org.tags])] : job.tags || [];
}

// Creates the record on first change.
function editRecord(state, id, change) {
  const list = state.organisations || [];
  const existing = list.find(o => o.id === id);
  if (!existing && list.length >= MAX_ORGANISATIONS) return state;
  const base = existing || { id, name: '', notes: '', tags: [], keys: [id] };
  const next = change(base);
  return { ...state, organisations: existing ? list.map(o => (o.id === id ? next : o)) : [...list, next] };
}
export function renameOrganisation(state, id, name) {
  const label = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 160);
  if (!label) return { error: 'Give the organisation a name.' };
  return { state: editRecord(state, id, o => ({ ...o, name: label })) };
}
export function setOrganisationNotes(state, id, notes) { return editRecord(state, id, o => ({ ...o, notes: text(notes, 5000) })); }
// Organisation tags are edited with the tag helpers (kind 'organisations'); this makes sure the record exists first.
export function ensureOrganisation(state, id) { return (state.organisations || []).some(o => o.id === id) ? state : editRecord(state, id, o => o); }

// Moves every company name of `sourceId` into `targetId`; notes are joined and tags combined.
export function mergeOrganisations(state, targetId, sourceId) {
  if (!targetId || !sourceId || targetId === sourceId) return { error: 'Pick a different organisation to merge.' };
  const source = getOrganisation(state, sourceId);
  if (!source) return { error: 'That organisation no longer exists.' };
  const withTarget = ensureOrganisation(state, targetId);
  const list = withTarget.organisations.filter(o => o.id !== source.id);
  const merged = list.map(o => (o.id !== targetId ? o : {
    ...o,
    keys: [...new Set([...o.keys, ...source.keys])].slice(0, 20),
    tags: sanitizeTagIds([...o.tags, ...source.tags]),
    notes: [o.notes, source.notes].filter(n => n.trim()).join('\n\n').slice(0, 5000),
  }));
  return { state: { ...withTarget, organisations: merged } };
}
// Takes one merged company name back out, so its jobs form their own organisation again.
export function separateCompany(state, orgId, key) {
  if (key === orgId) return state;
  return { ...state, organisations: (state.organisations || []).map(o => (o.id === orgId ? { ...o, keys: o.keys.filter(k => k !== key) } : o)) };
}
// A stored record with nothing in it is dropped, to keep the settings small.
export function pruneOrganisations(state) {
  const list = state.organisations || [];
  const kept = list.filter(o => o.name || o.notes.trim() || o.tags.length || o.keys.length > 1);
  return kept.length === list.length ? state : { ...state, organisations: kept };
}
