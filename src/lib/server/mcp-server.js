import { randomUUID } from 'node:crypto';
import { stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { claudePrompts, claudeTools, promptText } from '../claude-connector.js';
import { stages } from '../dashboard-data.js';
import { normalizeJobUrl } from '../job-drafts.js';
import { documentMatch, jobMatch, normalizeText, profileYears, sanitizeAnalysis } from '../job-match.js';
import { exportNames } from '../resume-format.js';
import { addWorkspaceJob, changeStage, documentTypes, saveGeneratedDocuments, setJobAnalysis, setKeywordConfirmed, workspaceDiff } from '../workspace.js';
import { assembleEmail, assembleLetter, assembleResume, resumeFacts } from './application-text.js';
import { blockedStatus, fetchPublicPage, findJobPosting, guessWorkMode, htmlToText, jobFromPosting, looksLikeLoginWall, pageTitle } from './job-fetch.js';
import { analysisPrompt, analysisRules, documentsPrompt, documentsRules, lengths, tones } from './job-prompts.js';
import { recordMcpUse } from './mcp-status.js';
import { jobTagIds, jobsAtCompany, getOrganisation, organisationIdFor } from '../organisations.js';
import { addTagByName, removeTag, tagIndex, tagLabel, tagUsage } from '../tags.js';
import { resumeForClaude, saveClaudeReading } from './resume.js';
import { applySync, loadWorkspace } from './store.js';

// ObairGo's MCP server (D74–D78). Claude does the AI work; ObairGo keeps the data, checks every value with the same
// sanitizers as the web app, works out the match itself and hands Claude the same rules the API path uses.

const instructions = `ObairGo is the person's own job-application workspace on this computer: their profile, saved jobs, keyword matches and application files. The ObairGo web app shows what you save at once.
- To fill the profile from the uploaded resume: read_resume, follow its rules exactly, then save_resume_reading. The person reviews the draft in ObairGo.
- Find jobs with list_jobs and get_job. For a job link: read_job_link, then add_job once the person wants it saved.
- To analyze a job: get_analysis_brief, follow its rules exactly, then save_job_analysis. ObairGo works out the match % itself. Report it with the missing keywords, most important first, and ask which ones the person really has (confirm_keywords).
- To write a resume, cover letter or email: get_writing_brief, follow its honesty rules and format exactly, then save_documents. Never invent an employer, title, date, degree, number or achievement.
- To search job boards, use another connector (for example Apify) and save only the jobs the person picks with add_job. Keep the location as the post writes it: ObairGo sets the Country and Location tags from it.
- Tags: list_tags shows the groups and tags; set_job_tags (or add_job's tags) adds or removes them. Jobs at one company are grouped as an organisation; get_job says how many other jobs the person has there.`;

const PAGE_TEXT_LIMIT = 30_000;
const read = { readOnlyHint: true, openWorldHint: false };
const write = { readOnlyHint: false, destructiveHint: false, openWorldHint: false };
const kindOf = { resume: 'resume', cover_letter: 'letter', email: 'email' };
const typeOf = { resume: 'ATS resume', letter: 'Cover letter', email: 'Email draft' };

// A problem the person can act on. The SDK turns a thrown error into a tool error Claude can read.
const problem = message => new Error(message);
const reply = value => ({ content: [{ type: 'text', text: JSON.stringify(value, null, 2) }] });

function findJob(workspace, id) {
  const job = workspace.jobs.find(j => j.id === id);
  if (!job) throw problem(`ObairGo has no job with the id "${id}". Call list_jobs to see the saved jobs and their ids.`);
  return job;
}
const filesFor = (workspace, job) => workspace.documents.filter(d => d.jobId === job.id);

function matchView(job, profile, now) {
  const match = jobMatch(job, profile, now);
  if (!match) return null;
  return {
    percent: match.percent, target: job.target,
    formula: `weight found ÷ total weight (High 3 · Medium 2 · Low 1) = ${match.found} ÷ ${match.total}`,
    inProfile: match.results.filter(r => r.found).map(r => ({ term: r.term, importance: r.importance, where: r.confirmed ? ['Confirmed by the person'] : r.where })),
    missing: match.results.filter(r => !r.found).map(r => ({ term: r.term, importance: r.importance })),
    experience: match.experience, degree: match.degree,
  };
}

// "Country: India" labels for a job's own tags and its organisation's.
function tagLabels(workspace, ids) {
  const index = tagIndex(workspace.tagGroups);
  return ids.map(id => index.get(id)).filter(Boolean).map(tagLabel);
}
function organisationView(workspace, job) {
  const org = getOrganisation(workspace, organisationIdFor(workspace, job.company));
  if (!org) return undefined;
  const others = org.jobs.filter(j => j.id !== job.id).map(j => ({ id: j.id, role: j.role, stage: j.stage }));
  return { name: org.name, otherJobsHere: others, tags: tagLabels(workspace, org.tags), notes: org.notes || undefined };
}
// { group: 'Priority', value: 'Urgent' } → the group, found by name in any case.
function findGroup(workspace, name) {
  const group = workspace.tagGroups.find(g => g.name.toLowerCase() === String(name).trim().toLowerCase());
  if (!group) throw problem(`ObairGo has no tag group called "${name}". Groups: ${workspace.tagGroups.map(g => g.name).join(', ')}. The person makes new groups on the Tags page.`);
  return group;
}
function applyTags(workspace, jobId, add = [], remove = []) {
  let next = workspace;
  for (const { group, value } of remove) {
    const g = findGroup(next, group);
    const v = g.values.find(x => x.name.toLowerCase() === value.trim().toLowerCase());
    if (v) next = removeTag(next, 'jobs', jobId, v.id);
  }
  for (const { group, value } of add) {
    const r = addTagByName(next, 'jobs', jobId, findGroup(next, group).id, value);
    if (r.error) throw problem(`${group}: ${r.error}`);
    next = r.state;
  }
  return next;
}
const tagInput = z.object({ group: z.string().min(1).max(40).describe('The tag group, e.g. Country, Location or one of the person’s own from list_tags.'), value: z.string().min(1).max(60).describe('The tag, e.g. India.') });

function jobView(workspace, job, now, { fileText = false } = {}) {
  const files = filesFor(workspace, job);
  const found = job.analysis?.recruiterEmail;
  return {
    id: job.id, role: job.role, company: job.company, location: job.location, workMode: job.workMode, salary: job.salary,
    url: job.url, recruiterEmail: job.email, stage: job.stage, tags: tagLabels(workspace, job.tags), organisation: organisationView(workspace, job), description: job.description,
    match: matchView(job, workspace.profile, now),
    recruiterEmailInPost: found && !job.analysis.emailHandled && found !== job.email ? `${found} (the person can confirm it on the job page in ObairGo)` : undefined,
    confirmedByPerson: job.confirmed,
    files: files.map(d => ({ id: d.id, type: d.type, version: d.version, updatedAt: d.updatedAt, writtenBy: d.by === 'claude' ? 'Claude' : d.by === 'ai' ? 'AI (API key)' : 'the person', subject: d.subject || undefined, text: fileText ? d.text : undefined })),
    next: !job.analysis ? 'Not analyzed yet: get_analysis_brief.' : !files.length ? 'No files yet: get_writing_brief.' : undefined,
  };
}

export function createObairgoServer({ getDb, now = () => new Date(), getPage = fetchPublicPage, downloadsDir = path.join(os.homedir(), 'Downloads'), version = '0.1.0' } = {}) {
  const server = new McpServer({ name: 'obairgo', title: 'ObairGo', version }, { instructions });
  const meta = Object.fromEntries(claudeTools.map(t => [t.name, t]));

  // Every tool reads the workspace fresh; changes are saved with the web app's own diff and sanitizers.
  async function state() {
    const db = await getDb();
    const { workspace } = await loadWorkspace(db);
    return { db, workspace };
  }
  async function save(db, base, next) {
    const ops = workspaceDiff(base, next);
    if (ops) await applySync(db, ops, now(), { by: 'claude' });
  }
  function tool(name, inputSchema, annotations, handler) {
    server.registerTool(name, { title: meta[name].title, description: meta[name].description, inputSchema, annotations: { title: meta[name].title, ...annotations } }, async args => {
      const result = reply(await handler(args || {}));
      getDb().then(db => recordMcpUse(db, name, now())).catch(() => {});
      return result;
    });
  }
  const jobId = z.string().min(1).max(100).describe('The job id from list_jobs.');

  tool('list_jobs', z.object({
    stage: z.enum(stages).optional().describe('Only jobs in this stage.'),
    search: z.string().max(100).optional().describe('Only jobs whose title or company contains this text.'),
    tag: z.string().max(110).optional().describe('Only jobs with this tag, as "Group: Tag" (e.g. "Country: India") or just the tag name.'),
  }), read, async ({ stage, search, tag }) => {
    const { workspace } = await state();
    const term = (search || '').trim().toLowerCase();
    const wanted = (tag || '').trim().toLowerCase();
    const hasTag = j => !wanted || tagLabels(workspace, jobTagIds(workspace, j)).some(l => l.toLowerCase() === wanted || l.toLowerCase().split(': ').slice(1).join(': ') === wanted);
    const jobs = workspace.jobs.filter(j => (!stage || j.stage === stage) && hasTag(j) && (!term || `${j.role} ${j.company}`.toLowerCase().includes(term)));
    return {
      count: jobs.length,
      jobs: jobs.map(j => ({ id: j.id, role: j.role, company: j.company, location: j.location || undefined, tags: tagLabels(workspace, j.tags), stage: j.stage, match: j.match, target: j.target, analyzed: Boolean(j.analysis), files: filesFor(workspace, j).map(d => `${d.type} v${d.version}`) })),
      profileSaved: workspace.profileSaved,
    };
  });

  tool('get_job', z.object({ job_id: jobId, include_file_text: z.boolean().optional().describe('Also return the text of the job’s files.') }), read, async ({ job_id, include_file_text }) => {
    const { workspace } = await state();
    return jobView(workspace, findJob(workspace, job_id), now(), { fileText: include_file_text === true });
  });

  tool('read_resume', z.object({}), read, async () => {
    try { return { ...(await resumeForClaude(await getDb())), next: 'Read the text with these rules, then call save_resume_reading.' }; }
    catch (err) { throw problem(err.message); }
  });

  // Every field is optional: the reading leaves out what the resume does not state. ObairGo's sanitizers clean the rest.
  const line = (max = 300) => z.string().max(max).optional();
  const lines = (max = 300, count = 60) => z.array(z.string().max(max)).max(count).optional();
  const written = z.object({ value: z.string().max(3000), fromResume: z.boolean().describe('False when the resume has none and you wrote it from its facts.') }).optional();
  const dates = { start: line(40), end: line(40) };
  tool('save_resume_reading', z.object({
    name: line(), location: line(), headline: written, summary: written,
    linkedin: line(500), portfolio: line(500), github: line(500),
    skills: lines(100, 200), skillGroups: z.array(z.object({ name: z.string().max(100), skills: z.array(z.string().max(100)).max(100) })).max(12).optional(),
    languages: lines(60, 30),
    experience: z.array(z.object({ title: line(), company: line(), location: line(), ...dates, current: z.boolean().optional(), bullets: lines(1500, 40) })).max(40).optional(),
    education: z.array(z.object({ degree: line(), school: line(), location: line(), ...dates, grade: line(60) })).max(20).optional(),
    projects: z.array(z.object({ name: line(), role: line(), link: line(500), ...dates, bullets: lines(1500, 30) })).max(30).optional(),
    certifications: z.array(z.object({ name: line(), issuer: line(), date: line(40), link: line(500) })).max(40).optional(),
    preferredLocations: lines(100, 20), workMode: line(40), noticePeriod: line(60),
  }), write, async args => {
    let draft;
    try { draft = await saveClaudeReading(await getDb(), args, now()); }
    catch (err) { throw problem(err.message); }
    const found = ['name', 'email', 'phone', 'location', 'headline', 'summary'].filter(key => draft[key]);
    return {
      saved: 'A profile draft from the resume.',
      found: { fields: found, skills: draft.skills.length, roles: draft.experience.length, education: draft.education.length, projects: draft.projects.length, totalExperience: draft.totalExperience },
      next: 'Tell the person the draft is ready to review in ObairGo (Onboarding step 2 shows it at once; then Review profile). It becomes the profile only after they save it there.',
    };
  });

  tool('get_profile', z.object({}), read, async () => {
    const { workspace } = await state();
    const p = workspace.profile;
    return {
      profileSaved: workspace.profileSaved, name: p.name, headline: p.headline, location: p.location, totalExperience: p.totalExperience,
      skills: p.skills, facts: resumeFacts(p),
      note: workspace.profileSaved ? 'Contact details and salary are left out on purpose; ObairGo adds the contact lines to files itself.' : 'The profile is not saved yet. Ask the person to complete it on the Profile page in ObairGo first.',
    };
  });

  tool('read_job_link', z.object({ url: z.string().min(8).max(2000).describe('The job post’s http or https address.') }), { readOnlyHint: true, openWorldHint: true }, async ({ url }) => {
    const page = await getPage(url);
    const host = new URL(page.finalUrl).hostname.replace(/^www\./, '');
    if (blockedStatus(page.status)) throw problem(`${host} does not let other apps open its job pages. Ask the person to open the post in their browser and paste the job description.`);
    if (page.status >= 400) throw problem(`The job page answered with an error (${page.status}). Check the link, or ask the person to paste the job description.`);
    if (page.type && !/html|xml|text\/plain/.test(page.type)) throw problem('This link opens a file, not a web page. Ask the person to paste the job description.');
    let kept;
    try { kept = normalizeJobUrl(url); } catch { kept = page.finalUrl; }
    const posting = findJobPosting(page.text);
    if (posting) {
      const job = jobFromPosting(posting, kept);
      if (job.role && job.description.length >= 200) return { found: 'The page’s standard job details', job, next: 'Show the person the title, company and location. If they want it saved, call add_job with these fields.' };
    }
    const text = htmlToText(page.text, { dropLayout: true });
    if (looksLikeLoginWall(page.finalUrl, text)) throw problem('This site shows a sign-in page instead of the job. Ask the person to paste the job description.');
    if (text.length < 200) throw problem('This page shows too little text; it may need a browser to load the job. Ask the person to paste the job description.');
    return {
      found: 'Page text (the page has no standard job details)', url: kept, title: pageTitle(page.text), text: text.slice(0, PAGE_TEXT_LIMIT),
      next: 'Read the job from this text. Copy facts exactly: title, company, location, salary, an email for applying, and the description word for word with its line breaks. Never guess. If this is not one job post, say so. If the person wants it saved, call add_job.',
    };
  });

  tool('add_job', z.object({
    role: z.string().min(1).max(160).describe('Job title as the post writes it.'),
    company: z.string().min(1).max(160),
    description: z.string().min(50).max(30000).describe('The full job description, copied from the post with its line breaks.'),
    location: z.string().max(160).optional(),
    work_mode: z.enum(['Remote', 'Hybrid', 'On-site']).optional().describe('Only when the post says so.'),
    salary: z.string().max(160).optional().describe('As the post writes it.'),
    url: z.string().max(2000).optional().describe('The link to the post.'),
    recruiter_email: z.string().max(254).optional().describe('An email the post gives for applying.'),
    tags: z.array(tagInput).max(10).optional().describe('Extra tags. Country and Location are set from the location by ObairGo.'),
  }), { ...write, idempotentHint: false }, async input => {
    const { db, workspace } = await state();
    let url = '';
    try { url = normalizeJobUrl(input.url || ''); } catch { throw problem('The job link is not a valid http or https address.'); }
    const same = url && workspace.jobs.find(j => { try { return normalizeJobUrl(j.url) === url; } catch { return false; } });
    if (same) return { alreadySaved: true, id: same.id, role: same.role, company: same.company, next: 'This job is already in ObairGo; use this id.' };
    const at = now().toISOString();
    const result = addWorkspaceJob(workspace, { role: input.role, company: input.company, description: input.description, location: input.location || '', workMode: input.work_mode || '', salary: input.salary || '', url, email: input.recruiter_email || '', source: 'claude' }, randomUUID(), at);
    if (result.error) throw problem(result.error);
    // The web app's form defaults the work mode to Remote; a job from Claude keeps what the post says, or a guess from its text.
    const job = { ...result.job, workMode: input.work_mode || guessWorkMode(input.location || '', input.description.slice(0, 2000)) || '' };
    const next = applyTags({ ...result.state, jobs: [job, ...result.state.jobs.slice(1)] }, job.id, input.tags || []);
    await save(db, workspace, next);
    const saved = next.jobs.find(j => j.id === job.id);
    const others = jobsAtCompany(next, job.company).filter(j => j.id !== job.id);
    return { saved: true, id: job.id, role: job.role, company: job.company, tags: tagLabels(next, saved.tags), otherJobsAtThisCompany: others.length ? others.map(j => `${j.role} (${j.stage})`) : undefined, next: 'To see how well the profile matches, call get_analysis_brief with this id.' };
  });

  tool('get_analysis_brief', z.object({ job_id: jobId }), read, async ({ job_id }) => {
    const { workspace } = await state();
    const job = findJob(workspace, job_id);
    if (job.description.trim().length < 50) throw problem('This job has no description yet. Ask the person to add it on the job page in ObairGo.');
    return { rules: analysisRules, jobPost: analysisPrompt(job), next: 'List the keywords following these rules exactly, then call save_job_analysis with this job_id.' };
  });

  tool('save_job_analysis', z.object({
    job_id: jobId,
    keywords: z.array(z.object({
      term: z.string().min(1).max(60),
      aliases: z.array(z.string().max(60)).max(6).optional(),
      importance: z.enum(['high', 'medium', 'low']),
    })).min(1).max(25).describe('At most 25 hard skills, tools, methods, domain words and certifications, most important first.'),
    experience: z.object({ min_years: z.number().min(0).max(50).optional(), max_years: z.number().min(0).max(50).optional(), text: z.string().max(200).optional() }).optional(),
    degree: z.object({ level: z.enum(['', 'diploma', 'bachelor', 'master', 'doctorate']).optional(), field: z.string().max(120).optional(), text: z.string().max(200).optional() }).optional(),
    recruiter_email: z.string().max(254).optional(),
  }), { ...write, idempotentHint: true }, async ({ job_id, keywords, experience = {}, degree = {}, recruiter_email }) => {
    const { db, workspace } = await state();
    findJob(workspace, job_id);
    const at = now();
    const analysis = sanitizeAnalysis({ keywords, experience: { min: experience.min_years, max: experience.max_years, text: experience.text }, degree, recruiterEmail: recruiter_email, at: at.toISOString(), model: 'Claude', costUsd: null });
    if (!analysis?.keywords.length) throw problem('No keywords to save.');
    const next = setJobAnalysis(workspace, job_id, analysis, at.toISOString(), { by: 'claude' });
    await save(db, workspace, next);
    const view = jobView(next, findJob(next, job_id), at);
    return { saved: true, match: view.match, recruiterEmailInPost: view.recruiterEmailInPost, next: 'Tell the person the match and the missing keywords, most important first. Ask which ones they really have; confirm_keywords counts them for this job.' };
  });

  tool('confirm_keywords', z.object({
    job_id: jobId,
    terms: z.array(z.string().min(1).max(60)).min(1).max(25).describe('Keywords from the analysis.'),
    have: z.boolean().optional().describe('false takes a confirmation back. Default true.'),
  }), { ...write, idempotentHint: true }, async ({ job_id, terms, have = true }) => {
    const { db, workspace } = await state();
    const job = findJob(workspace, job_id);
    if (!job.analysis) throw problem('Analyze the job first (get_analysis_brief, then save_job_analysis).');
    const known = new Map(job.analysis.keywords.flatMap(k => [k.term, ...k.aliases].map(name => [normalizeText(name), k.term])));
    const matched = [...new Set(terms.map(t => known.get(normalizeText(t))).filter(Boolean))];
    const unknown = terms.filter(t => !known.has(normalizeText(t)));
    if (!matched.length) throw problem(`None of these are keywords of this job: ${unknown.join(', ')}. Use the terms from get_job.`);
    const next = matched.reduce((s, term) => setKeywordConfirmed(s, job_id, term, have), workspace);
    await save(db, workspace, next);
    return { saved: true, confirmed: findJob(next, job_id).confirmed, notKeywords: unknown.length ? unknown : undefined, match: matchView(findJob(next, job_id), next.profile, now()) };
  });

  tool('get_writing_brief', z.object({
    job_id: jobId,
    which: z.array(z.enum(['resume', 'cover_letter', 'email'])).min(1).max(3).optional().describe('Default: all three.'),
    tone: z.enum(tones).optional(),
    length: z.enum(lengths).optional().describe('Resume length. Default: one page up to about five years of experience, otherwise two pages.'),
  }), read, async ({ job_id, which, tone, length }) => {
    const { workspace } = await state();
    const job = findJob(workspace, job_id);
    const profile = workspace.profile;
    if (!workspace.profileSaved || (!profile.experience.length && !profile.skills.length && !profile.education.length)) throw problem('The ObairGo profile has no experience, skills or education yet. Ask the person to complete their profile in ObairGo first; files are written only from its facts.');
    const kinds = ['resume', 'letter', 'email'].filter(kind => !which || which.some(w => kindOf[w] === kind));
    const years = profileYears(profile, now());
    const chosenLength = length || (years !== null && years > 5 ? 'Two pages' : 'One page');
    const chosenTone = tone || tones[0];
    const task = documentsPrompt({ job, facts: resumeFacts(profile), keywords: job.analysis?.keywords || [], confirmed: job.confirmed, which: kinds, tone: chosenTone, length: chosenLength });
    return {
      rules: documentsRules, task, tone: chosenTone, length: chosenLength,
      next: `Write ${kinds.map(k => typeOf[k]).join(', ')} following the rules and the resume format exactly. Do not write the name, contact lines or signature; ObairGo adds them. Then call save_documents with job_id${kinds.includes('resume') ? ', resume' : ''}${kinds.includes('letter') ? ', cover_letter' : ''}${kinds.includes('email') ? ', email_subject and email_body' : ''}.`,
    };
  });

  tool('save_documents', z.object({
    job_id: jobId,
    resume: z.string().max(55000).optional().describe('The resume body in ObairGo’s format, starting with SUMMARY. No name or contact lines.'),
    cover_letter: z.string().max(20000).optional().describe('The letter from "Dear …" to "Sincerely,". No name or signature.'),
    email_subject: z.string().max(300).optional(),
    email_body: z.string().max(10000).optional().describe('Ends with "Best regards,". No name.'),
  }), { ...write, idempotentHint: false }, async ({ job_id, resume, cover_letter, email_subject, email_body }) => {
    const { db, workspace } = await state();
    const job = findJob(workspace, job_id);
    const p = workspace.profile;
    const documents = {};
    if (resume?.trim()) documents.resume = { text: assembleResume(p, resume) };
    if (cover_letter?.trim()) documents.letter = { text: assembleLetter(p, cover_letter) };
    if (email_body?.trim()) documents.email = { text: assembleEmail(p, email_body), subject: email_subject?.trim() || `Application for ${job.role}` };
    const kinds = Object.keys(documents);
    if (!kinds.length) throw problem('Nothing to save: send resume, cover_letter or email_body.');
    const regenerated = kinds.every(kind => filesFor(workspace, job).some(d => d.type === typeOf[kind]));
    const { state: next, ids } = saveGeneratedDocuments(workspace, job_id, documents, { at: now().toISOString(), makeId: randomUUID, regenerated, by: 'claude' });
    if (!Object.keys(ids).length) throw problem('ObairGo can hold 200 files. Ask the person to remove old files first.');
    await save(db, workspace, next);
    const saved = next.documents.filter(d => Object.values(ids).includes(d.id));
    const tailored = documents.resume ? documentMatch(job, documents.resume.text) : null;
    return {
      saved: saved.map(d => ({ id: d.id, type: d.type, version: d.version })),
      match: { profile: findJob(next, job_id).match, tailoredResume: tailored?.percent ?? null },
      next: 'The files are in ObairGo under this job. The person can edit them there and download PDF or DOCX, or you can call export_document.',
    };
  });

  tool('set_job_stage', z.object({ job_id: jobId, stage: z.enum(stages) }), { ...write, idempotentHint: true }, async ({ job_id, stage }) => {
    const { db, workspace } = await state();
    const job = findJob(workspace, job_id);
    if (job.stage === stage) return { saved: false, stage, note: `The job is already in ${stage}.` };
    const next = changeStage(workspace, job_id, stage, now().toISOString());
    await save(db, workspace, next);
    return { saved: true, stage };
  });

  tool('list_tags', z.object({}), read, async () => {
    const { workspace } = await state();
    const usage = tagUsage(workspace);
    return { groups: workspace.tagGroups.map(g => ({ name: g.name, builtIn: g.id === 'country' || g.id === 'location', onePerJob: g.id === 'country' || g.id === 'location', tags: g.values.map(v => ({ name: v.name, jobs: usage.get(v.id)?.jobs || 0 })) })) };
  });

  tool('set_job_tags', z.object({
    job_id: jobId,
    add: z.array(tagInput).max(20).optional().describe('Tags to add. Country and Location replace the job’s current one.'),
    remove: z.array(tagInput).max(20).optional(),
  }), { ...write, idempotentHint: true }, async ({ job_id, add, remove }) => {
    const { db, workspace } = await state();
    findJob(workspace, job_id);
    if (!add?.length && !remove?.length) throw problem('Give tags to add or remove.');
    const next = applyTags(workspace, job_id, add || [], remove || []);
    await save(db, workspace, next);
    return { saved: true, tags: tagLabels(next, next.jobs.find(j => j.id === job_id).tags) };
  });

  tool('export_document', z.object({
    document_id: z.string().min(1).max(100).describe('A file id from get_job.'),
    format: z.enum(['pdf', 'docx']),
  }), { ...write, idempotentHint: false }, async ({ document_id, format }) => {
    const { workspace } = await state();
    const doc = workspace.documents.find(d => d.id === document_id);
    if (!doc || !documentTypes.includes(doc.type)) throw problem(`ObairGo has no file with the id "${document_id}". get_job lists a job’s files.`);
    if (doc.type === 'Email draft') throw problem('Email drafts are not exported as files. The person opens them in their mail app from ObairGo.');
    const job = findJob(workspace, doc.jobId);
    const { exportDocument } = await import('./document-export.js');
    const names = exportNames({ type: doc.type, text: doc.text, profileName: workspace.profile.name, role: job.role, company: job.company, format });
    const file = await freePath(downloadsDir, names.fileName);
    await writeFile(file, await exportDocument({ text: doc.text, format, title: names.title }), { flag: 'wx' });
    return { saved: file };
  });

  for (const prompt of claudePrompts) {
    server.registerPrompt(prompt.name, { title: prompt.title, description: prompt.description, argsSchema: z.object({ job: z.string().min(1).max(2000).describe(prompt.argument) }) }, ({ job }) => ({
      messages: [{ role: 'user', content: { type: 'text', text: promptText(prompt.name, job) } }],
    }));
  }

  return server;
}

// "Name.pdf", or "Name (2).pdf" when the Downloads folder already has one.
async function freePath(dir, fileName) {
  const ext = path.extname(fileName); const base = fileName.slice(0, -ext.length);
  for (let n = 1; n < 100; n += 1) {
    const candidate = path.join(dir, n === 1 ? fileName : `${base} (${n})${ext}`);
    try { await stat(candidate); } catch (err) { if (err.code === 'ENOENT') return candidate; throw err; }
  }
  throw problem('The Downloads folder already has 99 files with this name.');
}
