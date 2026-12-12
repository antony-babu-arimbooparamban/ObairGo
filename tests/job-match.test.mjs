import test from 'node:test';
import assert from 'node:assert/strict';
import { degreeCheck, documentMatch, experienceCheck, jobMatch, matchKeywords, profileSections, refreshMatches, sanitizeAnalysis, score } from '../src/lib/job-match.js';
import { exportFileName, exportNames, parseResumeText } from '../src/lib/resume-format.js';
import { addProfileSkill, emptyWorkspace, keepKeywordForJob, sanitizeJob, saveGeneratedDocuments, setJobAnalysis, setKeywordConfirmed, settleRecruiterEmail } from '../src/lib/workspace.js';

// Fictional profile and job (D65–D67, D71). Nothing here calls an AI.
const profile = {
  ...emptyWorkspace().profile,
  name: 'Riya Example', headline: 'Frontend Engineer', summary: 'Builds accessible web apps.',
  totalExperience: '4 years 2 months',
  skills: ['React', 'TypeScript', 'CSS', 'Node.js'],
  experience: [{ id: 'e1', title: 'Frontend Engineer', company: 'Example Studio', location: 'Kochi', start: '01/2023', end: '', current: true, bullets: ['Built a design system in React.js', 'Wrote Playwright tests for sign-up'] }],
  projects: [{ id: 'p1', name: 'Recipe finder', role: '', link: '', start: '', end: '', bullets: ['Used GraphQL with Apollo'] }],
  education: [{ id: 'd1', degree: 'B.Sc Computer Science', school: 'Example University', location: '', start: '2016', end: '2019', grade: '' }],
};
const analysis = sanitizeAnalysis({
  keywords: [
    { term: 'React', aliases: ['ReactJS', 'React.js'], importance: 'high' },
    { term: 'TypeScript', aliases: [], importance: 'high' },
    { term: 'Java', aliases: [], importance: 'medium' },
    { term: 'Storybook', aliases: ['storybook.js'], importance: 'medium' },
    { term: 'Kubernetes', aliases: ['k8s'], importance: 'low' },
  ],
  experience: { minYears: '3', maxYears: '5', text: '3–5 years' },
  degree: { level: 'bachelor', field: 'Computer Science', text: '' },
  recruiterEmail: 'hiring@northwind.example',
});

test('the AI answer is kept to 25 unique keywords with known importance', () => {
  const many = sanitizeAnalysis({ keywords: [...Array.from({ length: 30 }, (_, i) => ({ term: `Skill ${i}`, aliases: [`Skill ${i}`, 'x'], importance: 'urgent' })), { term: 'skill 0' }], recruiterEmail: 'not an email', experience: { minYears: 'three', maxYears: '2' } });
  assert.equal(many.keywords.length, 25);
  assert.deepEqual(many.keywords[0], { term: 'Skill 0', aliases: ['x'], importance: 'medium' });
  assert.equal(many.recruiterEmail, '');
  assert.deepEqual([many.experience.min, many.experience.max], [null, 2]);
  assert.deepEqual([analysis.experience.min, analysis.experience.max], [3, 5]);
});

test('keywords are found with their aliases and word boundaries, and the profile section is named', () => {
  const sections = profileSections(profile);
  assert.deepEqual(sections.map(s => s.label), ['Skills', 'Experience · Example Studio', 'Projects · Recipe finder', 'Summary', 'Education']);
  const results = matchKeywords(analysis.keywords, sections);
  const by = Object.fromEntries(results.map(r => [r.term, r]));
  assert.deepEqual(by.React.where, ['Skills', 'Experience · Example Studio']);
  assert.equal(by.Java.found, false, '"Java" is not "JavaScript"');
  assert.equal(by.Storybook.found, false);
  // High 3 + High 3 found; Medium 2 + Medium 2 + Low 1 missing: 6 ÷ 11.
  assert.deepEqual(score(results), { found: 6, total: 11, percent: 55 });
  const confirmed = matchKeywords(analysis.keywords, sections, ['Storybook']);
  assert.equal(confirmed.find(r => r.term === 'Storybook').confirmed, true);
  assert.deepEqual(score(confirmed), { found: 8, total: 11, percent: 73 });
});

test('spellings: spaces and hyphens, C and C++, and short terms with their capitals', () => {
  const s = text => [{ label: 'Text', text, plain: text.toLowerCase() }];
  const found = (term, text) => matchKeywords([{ term, aliases: [], importance: 'high' }], s(text))[0].found;
  assert.equal(found('front-end', 'Frontend developer'), true);
  assert.equal(found('Front End', 'front-end work'), true);
  assert.equal(found('C', 'Wrote C++ services'), false);
  assert.equal(found('C++', 'Wrote C++ services'), true);
  assert.equal(found('Go', 'Ready to go live'), false);
  assert.equal(found('Go', 'Services in Go and Rust'), true);
  assert.equal(found('Node.js', 'Node.js APIs.'), true);
  assert.equal(found('CI/CD', 'Set up ci/cd pipelines'), true);
});

test('experience and degree are separate checks', () => {
  const now = new Date('2026-12-05');
  assert.deepEqual(experienceCheck(analysis, profile, now), { required: '3–5 years', have: '4.2 years', ok: true, text: '3–5 years' });
  assert.equal(experienceCheck(analysis, { ...profile, totalExperience: '1 year' }, now).ok, false);
  assert.equal(experienceCheck(analysis, { ...profile, totalExperience: '', experience: [] }, now).ok, null);
  assert.deepEqual(degreeCheck(analysis, profile), { required: "Bachelor's degree · Computer Science", have: "Bachelor's degree", ok: true, text: '' });
  assert.equal(degreeCheck({ degree: { level: 'master' } }, profile).ok, false);
  assert.equal(degreeCheck({ degree: { level: 'bachelor' } }, { education: [{ degree: 'M.Tech Software' }] }).ok, true);
  assert.equal(degreeCheck({ degree: { level: '' } }, profile), null);
});

test('a job keeps its analysis; the match follows the profile, confirmations and the tailored resume', () => {
  const at = '2026-12-05T10:00:00.000Z';
  let state = { ...emptyWorkspace(), profile, profileSaved: true, jobs: [sanitizeJob({ id: 'j1', role: 'Frontend Engineer', company: 'Northwind', description: 'x', stage: 'Saved', confirmed: [], activity: [] }), sanitizeJob({ id: 'j2', role: 'Other', company: 'Other', description: 'y', activity: [] })] };
  assert.deepEqual([state.jobs[0].analysis, state.jobs[0].target, state.jobs[0].source, state.jobs[0].match], [null, 85, 'manual', null]);
  state = setJobAnalysis(state, 'j1', analysis, at);
  assert.equal(state.jobs[0].match, 55);
  assert.equal(state.jobs[0].activity[0].text, 'Job analyzed · 55% match');
  const untouched = state.jobs[1];
  state = setKeywordConfirmed(state, 'j1', 'Storybook', true);
  assert.deepEqual([state.jobs[0].confirmed, state.jobs[0].match], [['Storybook'], 73]);
  assert.equal(state.jobs[1], untouched, 'other jobs keep the same object, so only the changed job is saved');
  state = keepKeywordForJob(state, 'j1', 'Storybook');
  assert.deepEqual(state.jobs[0].jobOnly, ['Storybook']);
  state = addProfileSkill(state, 'Kubernetes');
  assert.equal(state.jobs[0].match, 82, 'a skill added to the profile counts at once');
  // Saved and loaded again, the analysis survives.
  const saved = sanitizeJob(JSON.parse(JSON.stringify(state.jobs[0])));
  assert.deepEqual(saved.analysis.keywords, analysis.keywords);
  assert.equal(jobMatch(saved, state.profile).percent, 82);
  // A profile edit elsewhere: refreshMatches brings the stored percent up to date.
  const edited = refreshMatches({ ...state, profile: { ...state.profile, skills: ['React'] } });
  assert.equal(edited.jobs[0].match, 45, 'React 3 + Storybook (ticked) 2 of 11');
  assert.equal(documentMatch(saved, 'SKILLS\nReact, TypeScript, Java, Storybook, Kubernetes').percent, 100);
  // A recruiter address from the post is used only when confirmed.
  state = settleRecruiterEmail(state, 'j1', true, at);
  assert.deepEqual([state.jobs[0].email, state.jobs[0].analysis.emailHandled], ['hiring@northwind.example', true]);
});

test('generated files become documents, and a rewrite becomes a new version', () => {
  let state = { ...emptyWorkspace(), jobs: [sanitizeJob({ id: 'j1', role: 'Frontend Engineer', company: 'Northwind', description: 'x', email: 'hiring@northwind.example', activity: [] })] };
  let n = 0; const makeId = () => `d${++n}`;
  let result = saveGeneratedDocuments(state, 'j1', { resume: { text: 'Riya Example\n\nSUMMARY\nOne' }, letter: { text: 'Dear Hiring Team' }, email: { text: 'Hello', subject: 'Application' } }, { at: 't1', makeId });
  state = result.state;
  assert.deepEqual(result.ids, { resume: 'd1', letter: 'd2', email: 'd3' });
  assert.deepEqual(state.documents.map(d => [d.type, d.version]), [['ATS resume', 1], ['Cover letter', 1], ['Email draft', 1]]);
  assert.equal(state.documents[2].recipient, 'hiring@northwind.example');
  assert.equal(state.jobs[0].activity[0].text, 'Resume, cover letter and email written');
  result = saveGeneratedDocuments(state, 'j1', { letter: { text: 'Dear Hiring Team, again' } }, { at: 't2', makeId, regenerated: true });
  const letter = result.state.documents.find(d => d.type === 'Cover letter');
  assert.deepEqual([letter.version, letter.versions.length, letter.text], [2, 2, 'Dear Hiring Team, again']);
  assert.equal(result.state.jobs[0].activity[0].text, 'Cover letter rewritten');
});

test('the editor format: header lines, capital headings, bullets and entries (D71)', () => {
  const { header, blocks } = parseResumeText('RIYA EXAMPLE\nFrontend Engineer\nKochi | riya@example.com\n\nSUMMARY\nBuilds apps.\n\nEXPERIENCE\nFrontend Engineer, Example Studio | Jan 2023 – Present | Kochi\n• Built a design system\n- Wrote tests\n\nSincerely,\nRiya Example');
  assert.deepEqual(header, { name: 'RIYA EXAMPLE', title: 'Frontend Engineer', contact: 'Kochi | riya@example.com' });
  assert.deepEqual(blocks.map(b => b.type), ['heading', 'paragraph', 'heading', 'entry', 'bullet', 'bullet', 'paragraph', 'paragraph']);
  assert.deepEqual(blocks[3], { type: 'entry', title: 'Frontend Engineer, Example Studio', right: 'Jan 2023 – Present · Kochi', spaced: false });
  assert.equal(blocks[6].spaced, true);
  assert.deepEqual(parseResumeText('Riya Example\nriya@example.com\n\nDear Team,').header, { name: 'Riya Example', title: '', contact: 'riya@example.com' });
  assert.equal(exportFileName({ name: 'Riya Example', middle: 'Frontend Engineer', company: 'North/wind', format: 'pdf' }), 'Riya Example – Frontend Engineer – North wind.pdf');
  assert.deepEqual(exportNames({ type: 'Cover letter', text: 'Riya Example\n\nDear Team,', profileName: 'X', role: 'Frontend Engineer', company: 'Northwind', format: 'docx' }), { fileName: 'Riya Example – Cover letter – Northwind.docx', title: 'Riya Example – Cover letter – Northwind' });
});

test('match colour: red under 60, yellow 60–79, green 80+, blue when not analyzed (D113)', async () => {
  const { matchLevel } = await import('../src/lib/job-match.js');
  assert.deepEqual([null, undefined, 0, 59, 60, 79, 80, 100].map(m => matchLevel(m).level), ['none', 'none', 'low', 'low', 'mid', 'mid', 'high', 'high']);
});
