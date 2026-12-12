import { totalExperience } from './profile.js';

// Job match (D65–D67). The AI lists the job's keywords once; this code checks the profile for them, so
// checking again after the profile changes is free. Used by the browser and the server.

export const importanceWeights = { high: 3, medium: 2, low: 1 };
export const importanceLabels = { high: 'High', medium: 'Medium', low: 'Low' };
export const MAX_KEYWORDS = 25;
export const DEFAULT_TARGET = 85;
// Match colour (D113, owner's ranges): red under 60% (don't apply), yellow 60–79% (moderate), green 80%+ (OK),
// blue when the job has not been analyzed yet.
export function matchLevel(match) {
  if (!Number.isFinite(match)) return { level: 'none', label: 'Not analyzed yet' };
  if (match >= 80) return { level: 'high', label: 'Good match · OK to apply' };
  if (match >= 60) return { level: 'mid', label: 'Moderate match' };
  return { level: 'low', label: 'Low match · not worth applying' };
}
const degreeRanks = { diploma: 1, bachelor: 2, master: 3, doctorate: 4 };
export const degreeLabels = { diploma: 'Diploma', bachelor: "Bachelor's degree", master: "Master's degree", doctorate: 'Doctorate' };

const clip = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');
// Lower case, without accents and with plain quotes, so "Node.js", "node.js" and "Nöde.js" read alike.
export function normalizeText(value) {
  return String(value || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[‘’]/g, "'").replace(/[‐-―]/g, '-').toLowerCase();
}
const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// One regular expression per keyword spelling. Letters, digits, + and # count as part of a word, so "Java" does not
// match "JavaScript" and "C" does not match "C++". A space or hyphen inside a term matches a space, a hyphen or
// nothing ("front end", "front-end", "frontend"). Terms of one or two letters ("Go", "R") match only with the
// capitals the job wrote, so "go" in a sentence does not count.
function termPattern(term) {
  const short = term.replace(/[^a-z0-9]/gi, '').length <= 2;
  const source = (short ? term.trim() : normalizeText(term).trim()).split(/[\s-]+/).map(escape).join('[\\s-]?');
  return { regex: new RegExp(`(?<![A-Za-z0-9+#])${source}(?![A-Za-z0-9+#])`, short ? '' : 'i'), short };
}

// The AI's analysis, kept to what the app uses (any extra fields are dropped).
export function sanitizeAnalysis(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const seen = new Set();
  const keywords = (Array.isArray(raw.keywords) ? raw.keywords : []).map(k => {
    const term = clip(k?.term, 60);
    const importance = Object.hasOwn(importanceWeights, k?.importance) ? k.importance : 'medium';
    const aliases = [...new Set((Array.isArray(k?.aliases) ? k.aliases : []).map(a => clip(a, 60)).filter(a => a && normalizeText(a) !== normalizeText(term)))].slice(0, 6);
    return { term, aliases, importance };
  }).filter(k => k.term && !seen.has(normalizeText(k.term)) && seen.add(normalizeText(k.term))).slice(0, MAX_KEYWORDS);
  const years = value => { const n = Number.parseFloat(value); return Number.isFinite(n) && n >= 0 && n <= 50 ? Math.round(n * 10) / 10 : null; };
  const experience = { min: years(raw.experience?.min ?? raw.experience?.minYears), max: years(raw.experience?.max ?? raw.experience?.maxYears), text: clip(raw.experience?.text, 200) };
  if (experience.max !== null && experience.min !== null && experience.max < experience.min) experience.max = null;
  const level = Object.hasOwn(degreeRanks, raw.degree?.level) ? raw.degree.level : '';
  const degree = { level, field: clip(raw.degree?.field, 120), text: clip(raw.degree?.text, 200) };
  const email = clip(raw.recruiterEmail, 254);
  return {
    keywords, experience, degree,
    recruiterEmail: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '',
    emailHandled: raw.emailHandled === true,
    at: clip(raw.at, 100), model: clip(raw.model, 120),
    costUsd: Number.isFinite(raw.costUsd) && raw.costUsd >= 0 ? raw.costUsd : null,
  };
}

// Where a keyword can be found in the profile, each with the label the match card shows ("Experience · Example Studio").
export function profileSections(profile) {
  const p = profile || {};
  const join = parts => parts.flat().filter(Boolean).join('\n');
  const sections = [{ label: 'Skills', text: join([p.skills || [], (p.skillGroups || []).flatMap(g => g.skills || [])]) }];
  for (const e of p.experience || []) sections.push({ label: `Experience · ${e.company || e.title || 'Role'}`, text: join([e.title, e.bullets || []]) });
  for (const e of p.projects || []) sections.push({ label: `Projects · ${e.name || 'Project'}`, text: join([e.name, e.role, e.bullets || []]) });
  sections.push({ label: 'Summary', text: join([p.headline, p.summary]) });
  sections.push({ label: 'Certifications', text: join((p.certifications || []).map(c => [c.name, c.issuer])) });
  sections.push({ label: 'Education', text: join((p.education || []).map(e => [e.degree, e.school])) });
  return sections.filter(s => s.text.trim()).map(s => ({ ...s, plain: normalizeText(s.text) }));
}

// The tailored resume is checked as one block of text (D68).
export const textSections = (text, label = 'Tailored resume') => (String(text || '').trim() ? [{ label, text: String(text), plain: normalizeText(text) }] : []);

// Each keyword with where it was found. Keywords the user confirmed ("I have this", D67) count as found.
export function matchKeywords(keywords, sections, confirmed = []) {
  const yes = new Set(confirmed.map(normalizeText));
  return (keywords || []).map(k => {
    const patterns = [k.term, ...(k.aliases || [])].map(termPattern);
    const where = sections.filter(s => patterns.some(({ regex, short }) => regex.test(short ? s.text : s.plain))).map(s => s.label);
    const isConfirmed = !where.length && yes.has(normalizeText(k.term));
    return { term: k.term, aliases: k.aliases || [], importance: k.importance, weight: importanceWeights[k.importance] || 2, found: where.length > 0 || isConfirmed, confirmed: isConfirmed, where };
  });
}

// Match = found weight ÷ total weight (D66). Years and degree are separate checks, not part of the percent.
export function score(results) {
  const total = results.reduce((sum, r) => sum + r.weight, 0);
  const found = results.reduce((sum, r) => sum + (r.found ? r.weight : 0), 0);
  return { found, total, percent: total ? Math.round((found / total) * 100) : null };
}

// "4 years 2 months" → 4.2. Uses the profile's total, or the roles' dates when it is empty.
export function profileYears(profile, now = new Date()) {
  const written = String(profile?.totalExperience || '') || totalExperience(profile?.experience || [], now);
  const years = Number(written.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?)/i)?.[1] || 0);
  const months = Number(written.match(/(\d+)\s*months?/i)?.[1] || 0);
  return years || months ? Math.round((years + months / 12) * 10) / 10 : null;
}

// The highest degree level the profile names, or 0 when none can be read.
export function profileDegreeRank(profile) {
  let rank = 0;
  for (const e of profile?.education || []) {
    const d = normalizeText(`${e.degree || ''}`);
    if (/\b(ph\.? ?d|doctor(ate)?|d\.? ?phil)\b/.test(d)) rank = Math.max(rank, 4);
    else if (/\b(master'?s?|m\.? ?tech|m\.? ?sc|m\.? ?s|m\.? ?e|m\.? ?a|mba|mca|m\.? ?com|pgdm|post ?graduat\w*)\b/.test(d)) rank = Math.max(rank, 3);
    else if (/\b(bachelor'?s?|b\.? ?tech|b\.? ?sc|b\.? ?s|b\.? ?e|b\.? ?a|bca|bba|b\.? ?com|undergraduate|graduat\w*)\b/.test(d)) rank = Math.max(rank, 2);
    else if (/\b(diploma|associate'?s?|polytechnic)\b/.test(d)) rank = Math.max(rank, 1);
  }
  return rank;
}

export function experienceCheck(analysis, profile, now = new Date()) {
  const need = analysis?.experience;
  if (!need || (need.min === null && need.max === null)) return null;
  const have = profileYears(profile, now);
  const required = need.min !== null && need.max !== null ? `${need.min}–${need.max} years` : need.min !== null ? `${need.min}+ years` : `Up to ${need.max} years`;
  return { required, have: have === null ? '' : `${have} years`, ok: have === null ? null : need.min === null || have >= need.min, text: need.text };
}

export function degreeCheck(analysis, profile) {
  const need = analysis?.degree;
  if (!need?.level) return null;
  const rank = profileDegreeRank(profile);
  const names = Object.keys(degreeRanks);
  return { required: [degreeLabels[need.level], need.field].filter(Boolean).join(' · '), have: rank ? degreeLabels[names[rank - 1]] : '', ok: rank ? rank >= degreeRanks[need.level] : null, text: need.text };
}

// Everything the Jobs page shows for one job, from its saved analysis and the profile as it is now.
export function jobMatch(job, profile, now = new Date()) {
  if (!job?.analysis?.keywords?.length) return null;
  const results = matchKeywords(job.analysis.keywords, profileSections(profile), job.confirmed || []);
  return { results, ...score(results), experience: experienceCheck(job.analysis, profile, now), degree: degreeCheck(job.analysis, profile) };
}

// The tailored resume's own match, from its text alone: what an applicant tracking system would read.
export function documentMatch(job, text) {
  if (!job?.analysis?.keywords?.length || !String(text || '').trim()) return null;
  const results = matchKeywords(job.analysis.keywords, textSections(text));
  return { results, ...score(results) };
}

// The stored percent follows the profile: called when the profile, an analysis or a confirmation changes.
// Jobs whose percent did not change keep the same object, so only changed jobs are saved.
export function refreshMatches(state, now = new Date()) {
  let changed = false;
  const jobs = state.jobs.map(job => {
    const match = job.analysis ? jobMatch(job, state.profile, now)?.percent ?? null : job.match;
    if (match === job.match) return job;
    changed = true;
    return { ...job, match };
  });
  return changed ? { ...state, jobs } : state;
}
