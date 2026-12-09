import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import JSZip from 'jszip';
import { openTestDb } from './helpers/mongo.mjs';
import { claudeMessage, claudeTools } from '../src/lib/claude-connector.js';
import { buildExtension } from '../src/lib/server/mcp-extension.js';
import { createObairgoServer } from '../src/lib/server/mcp-server.js';
import { readMcpStatus, recordMcpStart } from '../src/lib/server/mcp-status.js';
import { hideContacts, resumeView } from '../src/lib/server/resume.js';
import { applySync, loadWorkspace, workspaceRevision } from '../src/lib/server/store.js';
import { emptyWorkspace, workspaceDiff } from '../src/lib/workspace.js';

// ObairGo in Claude (D74–D80): Claude's side is played by an MCP client in memory. Fictional data, fake web pages,
// a throw-away database and a temporary Downloads folder; nothing is sent anywhere.
const profile = {
  ...emptyWorkspace().profile,
  name: 'Riya Example', email: 'riya@example.com', phone: '+91 90000 00000', location: 'Kochi', headline: 'Frontend Engineer',
  summary: 'Builds accessible web apps.', totalExperience: '4 years 2 months', currentCtc: '18 LPA', expectedCtc: '24 LPA',
  skills: ['React', 'TypeScript', 'CSS'],
  experience: [{ id: 'e1', title: 'Frontend Engineer', company: 'Example Studio', location: 'Kochi', start: '01/2023', end: '', current: true, bullets: ['Built a design system in React'] }],
  education: [{ id: 'd1', degree: 'B.Sc Computer Science', school: 'Example University', location: '', start: '2016', end: '2019', grade: '' }],
};
const description = `About the role\n${'Northwind builds tools for small shops. '.repeat(6)}\n• 3+ years with React and TypeScript\n• GraphQL APIs\n• Storybook is a plus`;
const postingPage = `<html><head><title>Frontend Engineer</title><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'JobPosting', title: 'Frontend Engineer', hiringOrganization: { '@type': 'Organization', name: 'Northwind' }, jobLocation: { '@type': 'Place', address: { addressLocality: 'Kochi', addressCountry: 'IN' } }, description: `<p>${description.replace(/\n/g, '</p><p>')}</p>` })}</script></head><body>…</body></html>`;
const pages = {
  'https://careers.northwind.example/jobs/frontend': postingPage,
  'https://jobs.example/signin': '<html><body><h1>Sign in to continue</h1><p>Sign in or join now to see this job. Email Password Forgot password?</p></body></html>',
};
const getPage = async url => ({ status: 200, type: 'text/html; charset=utf-8', text: pages[url.split('?')[0]] || '<html></html>', finalUrl: url });

let handle; let client; let downloads; let clock = new Date('2026-12-05T10:00:00.000Z');
const call = async (name, args = {}) => {
  const result = await client.callTool({ name, arguments: args });
  const text = result.content?.[0]?.text || '';
  return { error: result.isError === true, text, data: result.isError ? null : JSON.parse(text) };
};

before(async () => {
  handle = await openTestDb();
  if (!handle) return;
  downloads = await mkdtemp(path.join(os.tmpdir(), 'obairgo-downloads-'));
  const base = { ...emptyWorkspace(), jobs: [], documents: [] };
  await applySync(handle.db, workspaceDiff(base, { ...base, profile, profileSaved: true, onboarded: true }));
  const server = createObairgoServer({ getDb: async () => handle.db, now: () => clock, getPage, downloadsDir: downloads, version: '0.1.0' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  client = new Client({ name: 'test-client', version: '1.0.0' });
  await client.connect(clientSide);
});
after(async () => { await client?.close(); await handle?.close(); if (downloads) await rm(downloads, { recursive: true, force: true }); });

test('Claude sees every tool, marked read-only or not, and the two prompts', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(x => x.name).sort(), claudeTools.map(x => x.name).sort());
  const readOnly = Object.fromEntries(tools.map(x => [x.name, x.annotations?.readOnlyHint === true]));
  assert.deepEqual(Object.keys(readOnly).filter(n => readOnly[n]).sort(), ['get_analysis_brief', 'get_job', 'get_profile', 'get_writing_brief', 'list_jobs', 'list_tags', 'read_job_link', 'read_resume']);
  const { prompts } = await client.listPrompts();
  assert.deepEqual(prompts.map(p => p.name).sort(), ['analyze_job', 'write_application']);
  const prompt = await client.getPrompt({ name: 'analyze_job', arguments: { job: 'Frontend Engineer at Northwind' } });
  assert.match(prompt.messages[0].content.text, /get_analysis_brief[\s\S]*save_job_analysis/);
});

test('a job link is read and saved; contact details and salary never reach Claude', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const link = await call('read_job_link', { url: 'https://careers.northwind.example/jobs/frontend?utm_source=x' });
  assert.equal(link.data.job.role, 'Frontend Engineer');
  assert.equal(link.data.job.company, 'Northwind');
  const wall = await call('read_job_link', { url: 'https://jobs.example/signin' });
  assert.equal(wall.error, true);
  assert.match(wall.text, /paste the job description/);

  const added = await call('add_job', { role: link.data.job.role, company: link.data.job.company, description: link.data.job.description, location: link.data.job.location, url: link.data.job.url });
  assert.equal(added.data.saved, true);
  const again = await call('add_job', { role: 'Frontend Engineer', company: 'Northwind', description: description, url: 'https://careers.northwind.example/jobs/frontend' });
  assert.deepEqual([again.data.alreadySaved, again.data.id], [true, added.data.id]);
  const { workspace } = await loadWorkspace(handle.db);
  assert.deepEqual([workspace.jobs.length, workspace.jobs[0].source, workspace.jobs[0].activity[0].text], [1, 'claude', 'Job added in Claude']);
  assert.notEqual(workspace.jobs[0].workMode, 'Remote', 'a job from Claude does not get the form’s Remote default');
  const { revision, changedBy } = await workspaceRevision(handle.db);
  assert.deepEqual([revision, changedBy], [2, 'claude'], 'the web app sees that Claude changed something');

  const me = await call('get_profile');
  assert.match(me.data.facts, /Example Studio/);
  assert.doesNotMatch(JSON.stringify(me.data), /riya@example\.com|90000|18 LPA|24 LPA/);
  const missing = await call('get_job', { job_id: 'nope' });
  assert.equal(missing.error, true);
  assert.match(missing.text, /list_jobs/);
});

test('Claude reads and sets tags; jobs at one company show as one organisation (D101–D106)', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const [first] = (await call('list_jobs')).data.jobs;
  assert.deepEqual(first.tags, ['Country: India', 'Location: Kochi'], 'Country and Location come from "Kochi, IN"');
  const second = await call('add_job', { role: 'Platform Engineer', company: 'Northwind Inc.', description, location: 'Remote (India)', tags: [{ group: 'country', value: 'UAE' }] });
  assert.deepEqual(second.data.tags, ['Country: United Arab Emirates'], 'a Country given by Claude replaces the one from the location');
  assert.deepEqual(second.data.otherJobsAtThisCompany, ['Frontend Engineer (Saved)']);
  const unknown = await call('set_job_tags', { job_id: second.data.id, add: [{ group: 'Priority', value: 'High' }] });
  assert.equal(unknown.error, true);
  assert.match(unknown.text, /Tags page/);
  const badCountry = await call('set_job_tags', { job_id: second.data.id, add: [{ group: 'Country', value: 'Atlantis' }] });
  assert.equal(badCountry.error, true);
  const tagged = await call('set_job_tags', { job_id: second.data.id, add: [{ group: 'Location', value: 'Dubai' }], remove: [{ group: 'Country', value: 'united arab emirates' }] });
  assert.deepEqual(tagged.data.tags, ['Location: Dubai']);
  const byTag = await call('list_jobs', { tag: 'Dubai' });
  assert.deepEqual(byTag.data.jobs.map(j => j.id), [second.data.id]);
  const job = await call('get_job', { job_id: first.id });
  assert.equal(job.data.organisation.name, 'Northwind');
  assert.deepEqual(job.data.organisation.otherJobsHere.map(j => j.role), ['Platform Engineer']);
  const tags = await call('list_tags');
  assert.deepEqual(tags.data.groups.map(g => g.name), ['Country', 'Location']);
  assert.equal(tags.data.groups[1].tags.find(x => x.name === 'Dubai').jobs, 1);
  // The rest of the tests expect one job.
  const { workspace } = await loadWorkspace(handle.db);
  await applySync(handle.db, workspaceDiff(workspace, { ...workspace, jobs: workspace.jobs.filter(j => j.id !== second.data.id) }));
});

test('Claude follows ObairGo’s analysis rules; ObairGo works out the match', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const [{ id }] = (await call('list_jobs')).data.jobs;
  const brief = await call('get_analysis_brief', { job_id: id });
  assert.match(brief.data.rules, /at most 25 hard skills/);
  assert.match(brief.data.jobPost, /GraphQL APIs/);
  clock = new Date('2026-12-05T10:05:00.000Z');
  const saved = await call('save_job_analysis', { job_id: id, keywords: [
    { term: 'React', aliases: ['React.js'], importance: 'high' },
    { term: 'TypeScript', importance: 'high' },
    { term: 'GraphQL', importance: 'medium' },
    { term: 'Storybook', importance: 'low' },
  ], experience: { min_years: 3, text: '3+ years' }, recruiter_email: 'hiring@northwind.example' });
  // High 3 + High 3 found of 3 + 3 + 2 + 1.
  assert.equal(saved.data.match.percent, 67);
  assert.deepEqual(saved.data.match.missing.map(m => m.term), ['GraphQL', 'Storybook']);
  assert.equal(saved.data.match.experience.ok, true);
  const confirmed = await call('confirm_keywords', { job_id: id, terms: ['graphql', 'Kubernetes'] });
  assert.deepEqual([confirmed.data.confirmed, confirmed.data.notKeywords, confirmed.data.match.percent], [['GraphQL'], ['Kubernetes'], 89]);
  const job = (await loadWorkspace(handle.db)).workspace.jobs[0];
  assert.deepEqual([job.match, job.analysis.model, job.analysis.recruiterEmail, job.email], [89, 'Claude', 'hiring@northwind.example', '']);
  assert.match(job.activity.find(a => a.text.startsWith('Job analyzed')).text, /^Job analyzed in Claude · 67% match$/);
});

test('files are written from the profile’s facts, saved as versions and exported to Downloads', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const [{ id }] = (await call('list_jobs')).data.jobs;
  const brief = await call('get_writing_brief', { job_id: id, which: ['resume', 'cover_letter'] });
  assert.match(brief.data.rules, /Honesty comes first/);
  assert.match(brief.data.task, /The candidate confirmed: GraphQL/);
  assert.doesNotMatch(brief.data.task, /riya@example\.com|LPA/);
  assert.equal(brief.data.length, 'One page');

  const saved = await call('save_documents', { job_id: id,
    resume: 'SUMMARY\nFrontend engineer who builds accessible apps.\n\nSKILLS\nFrontend: React, TypeScript, GraphQL\n\nEXPERIENCE\nFrontend Engineer, Example Studio | 01/2023 – Present | Kochi\n• Built a design system in React',
    cover_letter: 'Dear Hiring Team at Northwind,\n\nI build accessible apps.\n\nSincerely,', email_subject: 'Frontend Engineer application', email_body: 'Hello,\n\nMy resume and cover letter are attached.\n\nBest regards,' });
  assert.deepEqual(saved.data.saved.map(d => [d.type, d.version]), [['ATS resume', 1], ['Cover letter', 1], ['Email draft', 1]]);
  assert.equal(saved.data.match.tailoredResume, 89);
  const { workspace } = await loadWorkspace(handle.db);
  const resume = workspace.documents.find(d => d.type === 'ATS resume');
  assert.match(resume.text, /^Riya Example\nFrontend Engineer\nKochi \| riya@example\.com/);
  assert.deepEqual([resume.by, resume.versions[0].by], ['claude', 'claude']);
  assert.match(workspace.documents.find(d => d.type === 'Cover letter').text, /Sincerely,\nRiya Example$/);
  assert.equal(workspace.jobs[0].activity[0].text, 'Resume, cover letter and email written in Claude');

  const rewrite = await call('save_documents', { job_id: id, cover_letter: 'Dear Hiring Team at Northwind,\n\nA second try.' });
  assert.deepEqual(rewrite.data.saved.map(d => [d.type, d.version]), [['Cover letter', 2]]);

  const pdf = await call('export_document', { document_id: resume.id, format: 'pdf' });
  assert.equal(path.basename(pdf.data.saved), 'Riya Example – Frontend Engineer – Northwind.pdf');
  assert.equal((await readFile(pdf.data.saved)).subarray(0, 5).toString(), '%PDF-');
  const second = await call('export_document', { document_id: resume.id, format: 'pdf' });
  assert.equal(path.basename(second.data.saved), 'Riya Example – Frontend Engineer – Northwind (2).pdf');
  assert.equal((await readdir(downloads)).length, 2);
  const email = workspace.documents.find(d => d.type === 'Email draft');
  assert.equal((await call('export_document', { document_id: email.id, format: 'docx' })).error, true);

  assert.deepEqual((await call('set_job_stage', { job_id: id, stage: 'Applied' })).data, { saved: true, stage: 'Applied' });
  assert.equal((await loadWorkspace(handle.db)).workspace.jobs[0].stage, 'Applied');
});

test('the Connectors card sees when Claude started ObairGo and what it did last', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const start = new Date('2026-12-05T10:00:00.000Z');
  await recordMcpStart(handle.db, { client: { name: 'claude-ai', version: '1.4.0' }, version: '0.1.0', now: start });
  await new Promise(resolve => setTimeout(resolve, 50)); // tool use is recorded after the reply
  const status = await readMcpStatus(handle.db, new Date('2026-12-05T10:01:00.000Z'));
  assert.deepEqual([status.connected, status.running, status.client.name, status.lastTool], [true, true, 'claude-ai', 'set_job_stage']);
  assert.equal((await readMcpStatus(handle.db, new Date('2026-12-05T11:00:00.000Z'))).running, false);
});

test('email addresses and phone numbers are hidden from Claude; dates and years are not (D82)', () => {
  const { text, email, phone } = hideContacts('Riya Example\nriya@example.com | +91 90000 00000 | (555) 010-0199\nExample Studio 2019 - 2023, 01/2020 - 03/2023\nB.Sc 2015 - 2019 2019 - 2023');
  assert.equal(email, 'riya@example.com');
  assert.equal(phone, '+91 90000 00000');
  assert.equal(text, 'Riya Example\n[email hidden] | [phone hidden] | [phone hidden]\nExample Studio 2019 - 2023, 01/2020 - 03/2023\nB.Sc 2015 - 2019 2019 - 2023');
});

test('Claude reads the uploaded resume without the contact lines and saves a draft to review (D82)', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const resumes = handle.db.collection('resume');
  assert.match((await call('read_resume')).text, /No resume is uploaded yet/);
  await resumes.insertOne({ _id: 'master', name: 'riya-example.pdf', size: 2048, type: 'pdf', hash: 'h1', pages: 1, words: 30, uploadedAt: clock,
    text: 'Riya Example\nriya@example.com · +91 90000 00000\nFrontend Engineer, Example Studio, 01/2023 - Present\n• Built a design system in React\nSkills: React, TypeScript', parse: { status: 'no-ai' }, draft: null, draftState: null });
  try {
    const read = await call('read_resume');
    assert.equal(read.error, false);
    assert.doesNotMatch(read.text, /riya@example\.com|90000/);
    assert.match(read.data.text, /\[email hidden\] · \[phone hidden\]/);
    assert.match(read.data.rules, /Copy facts exactly[\s\S]*Leave out date of birth[\s\S]*save_resume_reading/);
    const saved = await call('save_resume_reading', {
      name: 'Riya Example', headline: { value: 'Frontend Engineer', fromResume: true }, summary: { value: 'Frontend engineer who builds design systems in React.', fromResume: false },
      skills: ['React', 'TypeScript'], experience: [{ title: 'Frontend Engineer', company: 'Example Studio', start: '01/2023', end: 'Present', current: true, bullets: ['Built a design system in React'] }],
    });
    assert.equal(saved.error, false);
    assert.deepEqual(saved.data.found.fields, ['name', 'email', 'phone', 'headline', 'summary']);
    const doc = await resumes.findOne({ _id: 'master' });
    assert.equal(doc.parse.status, 'ready');
    assert.equal(doc.parse.by, 'claude');
    assert.equal(doc.draft.email, 'riya@example.com');
    assert.equal(doc.draft.phone, '+91 90000 00000');
    assert.equal(doc.draft.sources.name, 'resume');
    assert.equal(doc.draft.sources.summary, 'ai');
    const view = await resumeView(handle.db);
    assert.equal(view.resume.parse.by, 'claude');
    assert.equal(view.draft.experience[0].company, 'Example Studio');
    assert.equal(view.resume.text, undefined);
  } finally { await resumes.deleteOne({ _id: 'master' }); }
});

test('"Do this in Claude" copies a short message naming the job (D80)', () => {
  const job = { id: 'j1', role: 'Frontend Engineer', company: 'Northwind' };
  assert.equal(claudeMessage('analyze', job), 'Use ObairGo to analyze my job “Frontend Engineer at Northwind” (ObairGo job id j1) and save the analysis.');
  assert.match(claudeMessage('write', job), /write my ATS resume, cover letter and email/);
  assert.match(claudeMessage('write', job, ['letter']), /rewrite my cover letter .* as a new version\.$/);
  assert.match(claudeMessage('resume'), /read my uploaded resume and fill my profile/);
});

test('"Connect ObairGo to Claude" downloads an extension that starts ObairGo from this folder (D79)', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const zip = await JSZip.loadAsync(await buildExtension({ version: '0.1.0' }));
  assert.deepEqual(Object.keys(zip.files).filter(name => !zip.files[name].dir).sort(), ['icon.png', 'manifest.json', 'server/index.mjs']);
  const manifest = JSON.parse(await zip.file('manifest.json').async('string'));
  assert.equal(manifest.manifest_version, '0.3');
  assert.deepEqual([manifest.name, manifest.version, manifest.author.name, manifest.server.type, manifest.server.entry_point], ['obairgo', '0.1.0', 'ObairGo', 'node', 'server/index.mjs']);
  assert.equal(manifest.server.mcp_config.command, process.execPath);
  assert.deepEqual(manifest.server.mcp_config.args, ['${__dirname}/server/index.mjs']);
  assert.equal(manifest.server.mcp_config.env.OBAIRGO_DIR, process.cwd());
  assert.deepEqual(manifest.tools.map(tool => tool.name), claudeTools.map(tool => tool.name));
  assert.match(manifest.prompts[0].text, /analyze this job: \$\{arguments\.job\}/);

  // Run it the way Claude Desktop does: unpacked in its own folder, started with the manifest's command.
  const dir = await mkdtemp(path.join(os.tmpdir(), 'obairgo-extension-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, 'server'));
  await writeFile(path.join(dir, 'server', 'index.mjs'), await zip.file('server/index.mjs').async('string'));
  const stdio = new Client({ name: 'claude-ai', version: '9.9.9' });
  await stdio.connect(new StdioClientTransport({
    command: manifest.server.mcp_config.command,
    args: manifest.server.mcp_config.args.map(arg => arg.replace('${__dirname}', dir)),
    env: { ...manifest.server.mcp_config.env, PATH: process.env.PATH, HOME: os.homedir(), MONGODB_URI: `mongodb://127.0.0.1:27017/${handle.db.databaseName}` },
    stderr: 'ignore',
  }));
  try {
    assert.equal((await stdio.listTools()).tools.length, claudeTools.length);
    const prompt = await stdio.getPrompt({ name: 'write_application', arguments: { job: 'Frontend Engineer at Northwind' } });
    assert.match(prompt.messages[0].content.text, /^Use ObairGo to write my ATS resume, cover letter and email for this job: Frontend Engineer at Northwind/);
    let status;
    for (let i = 0; i < 40 && status?.client?.version !== '9.9.9'; i += 1) {
      await new Promise(resolve => setTimeout(resolve, 50));
      status = await readMcpStatus(handle.db);
    }
    assert.deepEqual([status.running, status.client.name, status.client.version], [true, 'claude-ai', '9.9.9']);
  } finally { await stdio.close(); }
});
