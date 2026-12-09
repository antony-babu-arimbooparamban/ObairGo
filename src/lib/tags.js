import { canonicalCountry, notACity, parseLocation } from './countries.js';

// Tags (D101–D103). A tag group holds a list of values; a job (or an organisation) keeps the ids of its values, so a
// renamed value changes everywhere at once. Country and Location are built-in groups: filled from the job's location
// when it is saved, one value per job, never deleted. Every other group is the person's own.
export const COUNTRY = 'country';
export const LOCATION = 'location';
export const builtInGroups = [COUNTRY, LOCATION];
export const tagColors = ['green', 'blue', 'violet', 'amber', 'rose', 'teal', 'slate'];
export const MAX_GROUPS = 20;
export const MAX_VALUES = 200;
export const MAX_JOB_TAGS = 30;

const clean = (value, max = 40) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : '');
const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
const newId = () => (globalThis.crypto?.randomUUID?.() || `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`).slice(0, 36);

export function defaultTagGroups() {
  return [
    { id: COUNTRY, name: 'Country', color: 'blue', values: [] },
    { id: LOCATION, name: 'Location', color: 'green', values: [] },
  ];
}

export const isBuiltIn = id => builtInGroups.includes(id);
// Country and Location hold one value per job; the person's own groups may hold several.
export const singleValue = id => isBuiltIn(id);

export function sanitizeTagGroups(list) {
  const defaults = defaultTagGroups();
  const groups = Array.isArray(list) ? list : [];
  const ids = new Set(); const valueIds = new Set();
  const out = [];
  for (const raw of [...defaults.map(d => groups.find(g => g?.id === d.id) || d), ...groups.filter(g => !isBuiltIn(g?.id))]) {
    const id = clean(raw?.id, 40); const fallback = defaults.find(d => d.id === id);
    const name = fallback ? fallback.name : clean(raw?.name);
    if (!id || !name || ids.has(id) || out.length >= MAX_GROUPS) continue;
    ids.add(id);
    const names = new Set();
    const values = (Array.isArray(raw.values) ? raw.values : []).map(v => {
      let label = clean(v?.name, 60); const vid = clean(v?.id, 40);
      if (id === COUNTRY) label = canonicalCountry(label);
      if (!vid || !label || valueIds.has(vid) || names.has(label.toLowerCase())) return null;
      valueIds.add(vid); names.add(label.toLowerCase());
      return { id: vid, name: label };
    }).filter(Boolean).slice(0, MAX_VALUES);
    out.push({ id, name, color: tagColors.includes(raw.color) ? raw.color : fallback?.color || 'slate', values });
  }
  return out;
}

export function sanitizeTagIds(list) {
  return Array.isArray(list) ? [...new Set(list.filter(id => typeof id === 'string' && id && id.length <= 40))].slice(0, MAX_JOB_TAGS) : [];
}

// valueId → { value, group }
export function tagIndex(groups) {
  const index = new Map();
  for (const group of groups || []) for (const value of group.values) index.set(value.id, { value, group });
  return index;
}

// "Country: India" for Claude and for text search.
export const tagLabel = ({ value, group }) => `${group.name}: ${value.name}`;

// How many jobs and organisations use each value.
export function tagUsage(state) {
  const usage = new Map();
  const count = (ids, key) => { for (const id of ids || []) { const u = usage.get(id) || { jobs: 0, organisations: 0 }; u[key] += 1; usage.set(id, u); } };
  for (const job of state.jobs) count(job.tags, 'jobs');
  for (const org of state.organisations || []) count(org.tags, 'organisations');
  return usage;
}

const withGroups = (state, change) => ({ ...state, tagGroups: change(state.tagGroups || defaultTagGroups()) });
const editGroup = (state, groupId, change) => withGroups(state, groups => groups.map(g => (g.id === groupId ? change(g) : g)));
// Removes value ids from every job and organisation.
function dropValues(state, ids) {
  const gone = new Set(ids);
  if (!gone.size) return state;
  const strip = item => (item.tags?.some(id => gone.has(id)) ? { ...item, tags: item.tags.filter(id => !gone.has(id)) } : item);
  return { ...state, jobs: state.jobs.map(strip), organisations: (state.organisations || []).map(strip) };
}

// ---- Groups ----
export function addTagGroup(state, name, color = 'violet') {
  const label = clean(name);
  const groups = state.tagGroups || defaultTagGroups();
  if (!label) return { error: 'Give the group a name.' };
  if (groups.some(g => sameName(g.name, label))) return { error: `There is already a group called ${label}.` };
  if (groups.length >= MAX_GROUPS) return { error: `You can have up to ${MAX_GROUPS} tag groups.` };
  const group = { id: newId(), name: label, color: tagColors.includes(color) ? color : 'violet', values: [] };
  return { state: { ...state, tagGroups: [...groups, group] }, group };
}
export function renameTagGroup(state, groupId, name) {
  const label = clean(name);
  if (isBuiltIn(groupId)) return { error: 'Country and Location keep their names.' };
  if (!label) return { error: 'Give the group a name.' };
  if ((state.tagGroups || []).some(g => g.id !== groupId && sameName(g.name, label))) return { error: `There is already a group called ${label}.` };
  return { state: editGroup(state, groupId, g => ({ ...g, name: label })) };
}
export function recolorTagGroup(state, groupId, color) {
  return tagColors.includes(color) ? editGroup(state, groupId, g => ({ ...g, color })) : state;
}
export function deleteTagGroup(state, groupId) {
  if (isBuiltIn(groupId)) return state;
  const group = (state.tagGroups || []).find(g => g.id === groupId);
  if (!group) return state;
  return dropValues(withGroups(state, groups => groups.filter(g => g.id !== groupId)), group.values.map(v => v.id));
}

// ---- Values ----
// Finds a value by name (any case) or adds it. Country values must be a country from the list.
export function addTagValue(state, groupId, name) {
  const group = (state.tagGroups || defaultTagGroups()).find(g => g.id === groupId);
  if (!group) return { error: 'That tag group no longer exists.' };
  let label = clean(name, 60);
  if (groupId === COUNTRY) { label = canonicalCountry(label); if (!label) return { error: 'Pick a country from the list.' }; }
  if (!label) return { error: 'Type a tag name.' };
  const existing = group.values.find(v => sameName(v.name, label));
  if (existing) return { state, value: existing, existed: true };
  if (group.values.length >= MAX_VALUES) return { error: `A group holds up to ${MAX_VALUES} tags.` };
  // Country and Location values get an id made from their name, so two open pages tagging at once agree (D107).
  const fixed = isBuiltIn(groupId) ? `${groupId}-${label.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`.slice(0, 40) : '';
  const taken = fixed && (state.tagGroups || []).some(g => g.values.some(v => v.id === fixed));
  const value = { id: fixed && !taken ? fixed : newId(), name: label };
  return { state: editGroup(state, groupId, g => ({ ...g, values: [...g.values, value] })), value };
}
export function renameTagValue(state, valueId, name) {
  const found = tagIndex(state.tagGroups).get(valueId);
  if (!found) return { error: 'That tag no longer exists.' };
  let label = clean(name, 60);
  if (found.group.id === COUNTRY) { label = canonicalCountry(label); if (!label) return { error: 'Pick a country from the list.' }; }
  if (!label) return { error: 'Type a tag name.' };
  if (found.group.values.some(v => v.id !== valueId && sameName(v.name, label))) return { error: `${found.group.name} already has ${label}.` };
  return { state: editGroup(state, found.group.id, g => ({ ...g, values: g.values.map(v => (v.id === valueId ? { ...v, name: label } : v)) })) };
}
export function deleteTagValue(state, valueId) {
  const found = tagIndex(state.tagGroups).get(valueId);
  if (!found) return state;
  return dropValues(editGroup(state, found.group.id, g => ({ ...g, values: g.values.filter(v => v.id !== valueId) })), [valueId]);
}

// ---- Tags on a job or an organisation ----
// `kind` is 'jobs' or 'organisations'. Adding a Country or Location value replaces the one the item had.
function editTagged(state, kind, id, change) {
  const list = kind === 'jobs' ? state.jobs : state.organisations || [];
  const next = list.map(item => (item.id === id ? { ...item, tags: sanitizeTagIds(change(item.tags || [])) } : item));
  return { ...state, [kind]: next };
}
export function addTag(state, kind, id, valueId) {
  const index = tagIndex(state.tagGroups);
  const found = index.get(valueId);
  if (!found) return state;
  return editTagged(state, kind, id, tags => {
    const kept = singleValue(found.group.id) ? tags.filter(t => index.get(t)?.group.id !== found.group.id) : tags;
    return kept.includes(valueId) ? kept : [...kept, valueId];
  });
}
export function removeTag(state, kind, id, valueId) { return editTagged(state, kind, id, tags => tags.filter(t => t !== valueId)); }

// Adds a value by name (creating it when new) and puts it on the item.
export function addTagByName(state, kind, id, groupId, name) {
  const result = addTagValue(state, groupId, name);
  if (result.error) return result;
  return { state: addTag(result.state, kind, id, result.value.id), value: result.value };
}

// D101: a job's Country and Location come from its location text, once, when it is saved or first loaded.
// `placeTagged` stops it from coming back after the person removes or changes them.
export function autoTagPlace(state, jobId) {
  const job = state.jobs.find(j => j.id === jobId);
  if (!job || job.placeTagged) return state;
  const { city, country } = parseLocation(job.location, { home: homeCountry(state) });
  let next = state;
  if (country) { const r = addTagByName(next, 'jobs', jobId, COUNTRY, country); if (!r.error) next = r.state; }
  if (city) { const r = addTagByName(next, 'jobs', jobId, LOCATION, city); if (!r.error) next = r.state; }
  return { ...next, jobs: next.jobs.map(j => (j.id === jobId ? { ...j, placeTagged: true } : j)) };
}
// The person's own country, from the profile's location ("Kochi, Kerala, India" → India).
export const homeCountry = state => parseLocation(state.profile?.location || '').country;

// Jobs saved before tags existed get theirs the first time the workspace loads. It also repairs (D107):
// tags whose value no longer exists (two pages tagged at once and one list of values won), and Location
// values that are really a code or a country ("IN", "IND"). Those jobs are tagged again from their location.
export function autoTagAll(state) {
  const groups = state.tagGroups || defaultTagGroups();
  const wrong = new Set((groups.find(g => g.id === LOCATION)?.values || []).filter(v => notACity(v.name)).map(v => v.id));
  const known = new Set(groups.flatMap(g => g.values.map(v => v.id)));
  let next = state;
  if (wrong.size) next = { ...next, tagGroups: groups.map(g => (g.id === LOCATION ? { ...g, values: g.values.filter(v => !wrong.has(v.id)) } : g)) };
  let repaired = false;
  const jobs = next.jobs.map(job => {
    const tags = job.tags || [];
    const broken = tags.some(id => !known.has(id) || wrong.has(id));
    if (!broken) return job;
    repaired = true;
    return { ...job, tags: tags.filter(id => known.has(id) && !wrong.has(id)), placeTagged: false };
  });
  if (repaired || wrong.size) next = { ...next, jobs };
  for (const job of next.jobs) if (!job.placeTagged) next = autoTagPlace(next, job.id);
  return next;
}

// The values of one group on an item, in the group's order.
export function tagsInGroup(group, ids) {
  const set = new Set(ids || []);
  return group.values.filter(v => set.has(v.id));
}
