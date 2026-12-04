import test from 'node:test';
import assert from 'node:assert/strict';
import { compareProfiles, formatSkillGroups, mergeProfile, parseSkillGroups, profileFacts, profileFromParsed, sanitizeProfile, totalExperience } from '../src/lib/profile.js';

// Fictional people and companies only.
const now = new Date(2026, 11, 4);

test('profiles saved as free text before D44 become entries and lists', () => {
  const p = sanitizeProfile({
    name: ' Anjali Menon ', skills: 'React, TypeScript, react, CSS', languages: 'English, Malayalam',
    experience: 'Frontend Engineer · Northbank Studio · 2022–Present\nBuilt reusable React interfaces\n\nIntern · Example Labs · 2021–2022',
    education: 'BSc Computer Science · Westbridge College · 2018–2021', certifications: 'UX Design Certificate', reviewed: true, secret: 'dropped',
  });
  assert.equal(p.name, 'Anjali Menon');
  assert.deepEqual(p.skills, ['React', 'TypeScript', 'CSS']);
  assert.equal(p.experience.length, 2);
  assert.deepEqual({ ...p.experience[0], id: '' }, { id: '', title: 'Frontend Engineer', company: 'Northbank Studio', location: '', start: '2022', end: 'Present', current: true, bullets: ['Built reusable React interfaces'] });
  assert.equal(p.education[0].school, 'Westbridge College');
  assert.equal(p.certifications[0].name, 'UX Design Certificate');
  assert.equal(p.reviewed, true);
  assert.ok(!('secret' in p));
  assert.equal(new Set(p.experience.map(e => e.id)).size, 2);
});

test('the AI answer becomes a draft: resume facts, marked suggestions, nothing private', () => {
  const draft = profileFromParsed({
    name: 'Anjali Menon', email: 'anjali@portfolio.example', phone: '', location: 'Kochi, Kerala',
    headline: { value: 'Frontend engineer focused on accessible interfaces', fromResume: false },
    summary: { value: 'Frontend engineer with four years of experience.', fromResume: true },
    skills: ['React', 'Jest', 'CSS'], skillGroups: [{ name: 'Frontend', skills: ['React', 'CSS', 'Vue'] }, { name: 'Invented', skills: ['Kubernetes'] }],
    experience: [{ title: 'Frontend Engineer', company: 'Northbank Studio', location: 'Kochi', start: '06/2022', end: 'Present', current: true, bullets: ['Built reusable React interfaces'] }, { title: 'Intern', company: 'Example Labs', location: '', start: '01/2021', end: '12/2021', current: false, bullets: [] }],
    education: [], projects: [], certifications: [], languages: ['English'], preferredLocations: [], workMode: '', noticePeriod: '',
    currentCtc: '9 LPA', dateOfBirth: '01/01/2000', gender: 'Female',
  }, now);
  assert.equal(draft.sources.headline, 'ai');
  assert.equal(draft.sources.summary, 'resume');
  assert.equal(draft.sources.skillGroups, 'ai');
  assert.equal(draft.sources.experience, 'resume');
  assert.equal(draft.sources.phone, undefined);
  // Groups use only the resume's skills (D45).
  assert.deepEqual(draft.skillGroups, [{ name: 'Frontend', skills: ['React', 'CSS'] }]);
  assert.equal(draft.currentCtc, '');
  assert.ok(!JSON.stringify(draft).includes('2000') && !JSON.stringify(draft).includes('Female'));
  assert.equal(draft.totalExperience, '5 years 7 months');
  assert.equal(draft.sources.totalExperience, 'resume');
});

test('total experience counts overlapping roles once', () => {
  assert.equal(totalExperience([{ start: '01/2020', end: '12/2021' }, { start: '06/2021', end: '05/2022' }], now), '2 years 5 months');
  assert.equal(totalExperience([{ start: 'Mar 2024', end: '', current: true }], now), '2 years 10 months');
  assert.equal(totalExperience([{ start: 'sometime', end: 'later' }], now), '');
});

test('a new resume is compared section by section, and only chosen sections change (D47)', () => {
  const mine = sanitizeProfile({ name: 'Anjali Menon', email: 'anjali@portfolio.example', phone: '+91 90000 00000', headline: 'Frontend engineer focused on accessible interfaces', skills: ['React', 'CSS'], experience: [{ title: 'Frontend Engineer', company: 'Northbank Studio', start: '06/2022', end: 'Present', current: true, bullets: ['Built interfaces'] }], education: [{ degree: 'BSc Computer Science', school: 'Westbridge College' }], sources: { headline: 'user' } });
  const next = sanitizeProfile({ name: 'Anjali Menon', email: 'anjali@portfolio.example', headline: 'Senior frontend engineer, React and design systems', skills: ['React', 'CSS', 'GraphQL', 'Playwright'], experience: [{ title: 'Senior Frontend Engineer', company: 'Northbank Studio', start: '01/2024', end: 'Present', current: true, bullets: [] }, { title: 'Frontend Engineer', company: 'Northbank Studio', start: '06/2022', end: '12/2023', bullets: ['Built interfaces'] }], education: [{ degree: 'BSc Computer Science', school: 'Westbridge College' }], sources: { headline: 'resume', skills: 'resume', experience: 'resume' } });
  const rows = Object.fromEntries(compareProfiles(mine, next).map(r => [r.key, r.change]));
  assert.equal(rows.contact, null, 'an empty phone in the new resume is not a change');
  assert.match(rows.headline, /^Yours: Frontend engineer focused on accessible interfaces\. New: Senior frontend engineer, React and design systems\.$/);
  assert.equal(rows.skills, 'New: GraphQL and Playwright added.');
  assert.equal(rows.experience, 'New: 1 role added, Senior Frontend Engineer at Northbank Studio, 01/2024–Present; 1 role changed.');
  assert.equal(rows.education, null);
  const merged = mergeProfile(mine, next, ['skills', 'experience']);
  assert.equal(merged.headline, mine.headline);
  assert.equal(merged.sources.headline, 'user');
  assert.deepEqual(merged.skills, ['React', 'CSS', 'GraphQL', 'Playwright']);
  assert.equal(merged.experience.length, 2);
  assert.equal(merged.phone, '+91 90000 00000');
});

test('skill groups round-trip as text, and the AI sees facts but no contact details or CTC', () => {
  const groups = parseSkillGroups('Frontend: React, CSS\nnot a group\nTools: Git');
  assert.deepEqual(groups, [{ name: 'Frontend', skills: ['React', 'CSS'] }, { name: 'Tools', skills: ['Git'] }]);
  assert.equal(formatSkillGroups(groups), 'Frontend: React, CSS\nTools: Git');
  const facts = profileFacts(sanitizeProfile({ name: 'Anjali Menon', email: 'anjali@portfolio.example', phone: '+91 90000 00000', currentCtc: '9 LPA', skills: ['React'], experience: [{ title: 'Frontend Engineer', company: 'Northbank Studio', bullets: ['Built interfaces'] }] }));
  assert.match(facts, /Role: Frontend Engineer at Northbank Studio\n- Built interfaces/);
  assert.ok(!/anjali@|90000|9 LPA|Anjali/.test(facts));
});

test('a role renamed at the same company and start date counts as changed, and one changed field shows both values', () => {
  const role = { company: 'Northbank Studio', location: 'Kochi', start: '03/2022', end: 'Present', current: true, bullets: [] };
  const mine = sanitizeProfile({ name: 'Anjali Menon', email: 'anjali@portfolio.example', experience: [{ ...role, title: 'Lead Frontend Engineer' }] });
  const next = sanitizeProfile({ name: 'Anjali Menon', email: 'anjali.work@portfolio.example', experience: [{ ...role, title: 'Staff Frontend Engineer' }, { title: 'Web Intern', company: 'Demo Works', start: '01/2019', end: '05/2019' }] });
  const rows = Object.fromEntries(compareProfiles(mine, next).map(r => [r.key, r.change]));
  assert.equal(rows.experience, 'New: 1 role added, Web Intern at Demo Works, 01/2019–05/2019; 1 role changed.');
  assert.equal(rows.contact, 'New email: anjali.work@portfolio.example (yours: anjali@portfolio.example).');
  const renamed = Object.fromEntries(compareProfiles(mine, sanitizeProfile({ ...mine, experience: [{ ...role, title: 'Staff Frontend Engineer' }] })).map(r => [r.key, r.change]));
  assert.equal(renamed.experience, 'New: 1 role changed, Staff Frontend Engineer at Northbank Studio, 03/2022–Present.');
});
