import { normalizeJobUrl } from '../job-drafts.js';
import { profileYears, sanitizeAnalysis } from '../job-match.js';
import { sanitizeProfile, toList } from '../profile.js';
import { runAiTask, taskPreview, taskProblem } from './ai.js';
import { HttpError } from './http.js';
import { blockedStatus, fetchPublicPage, findEmail, findJobPosting, guessWorkMode, htmlToText, jobFromPosting, looksLikeLoginWall, pageTitle } from './job-fetch.js';
import { analysisPrompt, analysisSchema, analysisSystem, documentKinds, documentsPrompt, documentsSchema, documentsSystem, jobPagePrompt, jobPageSchema, jobPageSystem, lengths, tones } from './job-prompts.js';
import { readJsonAnswer } from './resume-prompt.js';
import { assembleEmail, assembleLetter, assembleResume, resumeFacts } from './application-text.js';

export { assembleEmail, assembleLetter, assembleResume, headerLines, resumeFacts } from './application-text.js';

// Jobs on the server (D63–D73). Nothing here stores a job: the browser owns jobs and saves them through
// /api/workspace. These functions read a link, ask the AI and return what the browser merges in.

// Usual request sizes, for "about $X" before anything is sent (D64, D68).
export const typicalSizes = {
  page: { inputTokens: 6000, outputTokens: 1500 },
  analyze: { inputTokens: 2500, outputTokens: 1000 },
  all: { inputTokens: 5000, outputTokens: 3500 },
  resume: { inputTokens: 4500, outputTokens: 2000 },
  letter: { inputTokens: 4500, outputTokens: 800 },
  email: { inputTokens: 4500, outputTokens: 350 },
};
const MAX_PAGE_TEXT = 40_000;
const clip = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const validEmail = value => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value || '') ? value : '');

// What each job action costs with the models chosen now. Nothing is sent.
export async function jobCosts(db) {
  const [page, analyze, all, resume, letter, email] = await Promise.all([
    taskPreview(db, 'parse', typicalSizes.page), taskPreview(db, 'parse', typicalSizes.analyze),
    ...['all', 'resume', 'letter', 'email'].map(kind => taskPreview(db, 'write', typicalSizes[kind])),
  ]);
  const [reading, writing] = await Promise.all([page ? null : taskProblem(db, 'parse'), all ? null : taskProblem(db, 'write')]);
  return { page, analyze, generate: all ? { all, resume, letter, email } : null, readingProblem: reading?.message || null, writingProblem: writing?.message || null,
    // 'none' (no API key), 'blocked' (no credit or permission) or 'unsuitable': the UI says why Claude does the work (D84).
    readingReason: reading?.reason || null, writingReason: writing?.reason || null };
}

function cleanJob(raw, { needDescription = true } = {}) {
  const job = { id: clip(raw?.id, 100) || null, role: clip(raw?.role, 160), company: clip(raw?.company, 160), description: clip(raw?.description, 30000) };
  if (!job.role || !job.company) throw new HttpError(400, 'Add the job title and company first.', 'bad-job');
  if (needDescription && job.description.length < 50) throw new HttpError(400, 'Add the job description first. The AI reads it to find the keywords.', 'no-description');
  return job;
}

// ---- Reading a job link (D63) ----

function blockedMessage(url) {
  const host = new URL(url).hostname.replace(/^www\./, '');
  const site = /(^|\.)linkedin\.com$/.test(host) ? 'LinkedIn' : host;
  return `${site} does not let other apps open its job pages. Open the post in your browser, copy the job description and paste it here.`;
}

export async function readJobLink(db, url, { adapters, now = new Date(), getPage = fetchPublicPage } = {}) {
  const page = await getPage(url);
  if (blockedStatus(page.status)) throw new HttpError(422, blockedMessage(page.finalUrl), 'blocked');
  if (page.status >= 400) throw new HttpError(422, `The job page answered with an error (${page.status}). Check the link, or paste the job description.`, 'needs-paste');
  if (page.type && !/html|xml|text\/plain/.test(page.type)) throw new HttpError(422, 'This link opens a file, not a web page. Paste the job description instead.', 'needs-paste');
  let kept;
  try { kept = normalizeJobUrl(url); } catch { kept = page.finalUrl; }
  // Standard job details (schema.org JobPosting) are read for free.
  const posting = findJobPosting(page.text);
  if (posting) {
    const job = jobFromPosting(posting, kept);
    if (job.role && job.description.length >= 200) return { job, source: 'details', costUsd: 0 };
  }
  const text = htmlToText(page.text, { dropLayout: true });
  if (looksLikeLoginWall(page.finalUrl, text)) throw new HttpError(422, 'This site shows a sign-in page instead of the job. Open the post in your browser, copy the job description and paste it here.', 'blocked');
  if (text.length < 200) throw new HttpError(422, 'This page shows too little text to read; it may need a browser to load the job. Paste the job description instead.', 'needs-paste');
  if (!(await taskPreview(db, 'parse', typicalSizes.page))) {
    const problem = await taskProblem(db, 'parse');
    const why = problem && problem.reason !== 'none' ? problem.message : 'This page has no standard job details, so the AI reads it. Connect an AI provider in Connectors,';
    throw new HttpError(400, `${why.replace(/\.$/, '')} or paste the job description.`, 'no-model');
  }
  const result = await runAiTask(db, { task: 'parse', system: jobPageSystem, prompt: jobPagePrompt({ url: page.finalUrl, title: pageTitle(page.text), text: text.slice(0, MAX_PAGE_TEXT) }), schema: jobPageSchema }, { adapters, now });
  const answer = readJsonAnswer(result.text);
  if (!answer) throw new HttpError(502, 'The AI did not return the job details. Try again, or paste the job description.', 'bad-answer');
  const description = clip(answer.description, 30000);
  if (answer.isJobPost === false || !clip(answer.role, 160) || description.length < 50) throw new HttpError(422, 'This page does not look like one job post. Paste the job description instead.', 'not-a-job');
  const location = clip(answer.location, 160);
  const job = {
    role: clip(answer.role, 160), company: clip(answer.company, 160), location,
    workMode: ['Remote', 'Hybrid', 'On-site'].includes(answer.workMode) ? answer.workMode : guessWorkMode(location, description.slice(0, 2000)),
    salary: clip(answer.salary, 160), email: validEmail(clip(answer.recruiterEmail, 254)) || findEmail(description), description, url: kept,
  };
  return { job, source: 'ai', costUsd: result.costUsd, model: result.model, limit: result.limit };
}

// ---- Keywords (D65, D66) ----

export async function analyzeJob(db, raw, { adapters, now = new Date() } = {}) {
  const job = cleanJob(raw);
  const result = await runAiTask(db, { task: 'parse', system: analysisSystem, prompt: analysisPrompt(job), schema: analysisSchema, jobId: job.id }, { adapters, now });
  const answer = readJsonAnswer(result.text);
  const analysis = answer && sanitizeAnalysis({ ...answer, at: now.toISOString(), model: result.model, costUsd: result.costUsd });
  if (!analysis?.keywords.length) throw new HttpError(502, result.truncated ? 'The job post was too long for one answer. Shorten the description, then try again.' : 'The AI found no keywords in this job post. Check the description, then try again.', 'bad-answer');
  return { analysis, costUsd: result.costUsd, model: result.model, limit: result.limit };
}

// ---- Application files (D68–D70) ----

export async function generateDocuments(db, body, { adapters, now = new Date() } = {}) {
  const asked = Array.isArray(body?.which) ? body.which.filter(kind => documentKinds.includes(kind)) : [];
  const which = asked.length ? documentKinds.filter(kind => asked.includes(kind)) : documentKinds;
  const job = cleanJob(body?.job);
  const record = await db.collection('profile').findOne({ _id: 'me' });
  const profile = sanitizeProfile(record);
  const facts = resumeFacts(profile);
  if (!profile.experience.length && !profile.skills.length && !profile.education.length) throw new HttpError(400, 'Add your experience, skills or education in Profile first. The AI writes only from your own facts.', 'no-facts');
  const analysis = sanitizeAnalysis(body?.job?.analysis);
  const keywords = analysis?.keywords || [];
  const confirmed = toList(body?.job?.confirmed, 30, 60);
  const tone = tones.includes(body?.tone) ? body.tone : tones[0];
  const years = profileYears(profile, now);
  // D69: one page up to about five years of experience, two pages at most.
  const length = lengths.includes(body?.length) ? body.length : years !== null && years > 5 ? 'Two pages' : 'One page';
  const result = await runAiTask(db, { task: 'write', system: documentsSystem, prompt: documentsPrompt({ job, facts, keywords, confirmed, which, tone, length }), schema: documentsSchema(which), jobId: job.id }, { adapters, now });
  const answer = readJsonAnswer(result.text);
  const documents = {};
  if (answer && which.includes('resume') && clip(answer.resume, 60000)) documents.resume = { text: assembleResume(profile, clip(answer.resume, 55000)) };
  if (answer && which.includes('letter') && clip(answer.coverLetter, 20000)) documents.letter = { text: assembleLetter(profile, clip(answer.coverLetter, 20000)) };
  if (answer && which.includes('email') && clip(answer.email?.body, 10000)) documents.email = { text: assembleEmail(profile, clip(answer.email.body, 10000)), subject: clip(answer.email.subject, 300) || `Application for ${job.role}` };
  const missing = which.filter(kind => !documents[kind]);
  if (missing.length === which.length) throw new HttpError(502, result.truncated ? 'The answer was cut off before it finished. Try again, or choose a shorter length.' : 'The AI did not return the documents. Try again, or choose another writing model in Connectors.', 'bad-answer');
  return { documents, missing, tone, length, costUsd: result.costUsd, model: result.model, limit: result.limit };
}
