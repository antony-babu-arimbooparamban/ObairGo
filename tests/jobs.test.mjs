import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { openTestDb } from './helpers/mongo.mjs';

// Jobs on the server (D63–D72) with a fake AI provider and fake web pages: nothing is sent anywhere.
process.env.OBAIRGO_SECRET_KEY = randomBytes(32).toString('base64');
const { connectProvider } = await import('../src/lib/server/ai.js');
const { checkJobUrl, findEmail, findJobPosting, htmlToText, isPublicAddress, jobFromPosting, looksLikeLoginWall, publicLookup } = await import('../src/lib/server/job-fetch.js');
const { analyzeJob, generateDocuments, jobCosts, readJobLink } = await import('../src/lib/server/jobs.js');
const { exportDocument } = await import('../src/lib/server/document-export.js');
const { extractText } = await import('../src/lib/server/resume.js');

const sent = [];
let answers = [];
const adapters = {
  anthropic: {
    async listModels() { return [{ id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', effort: true, created: 1 }, { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', effort: true, created: 1 }]; },
    async countTokens() { return 100; },
    async test(key, { model }) { return { model, usage: { inputTokens: 8, outputTokens: 1, cacheWriteTokens: 0, cacheReadTokens: 0 } }; },
    async generate(key, request) {
      sent.push(request);
      return { text: JSON.stringify(answers.shift()), model: request.model, truncated: false, usage: { inputTokens: 2000, outputTokens: 500, cacheWriteTokens: 0, cacheReadTokens: 0 } };
    },
  },
  openai: { async listModels() { return []; }, async countTokens() { return 0; }, async test() { throw new Error('unused'); }, async generate() { throw new Error('unused'); } },
};

const description = `About the role\n${'Northwind builds tools for small shops. '.repeat(6)}\n• 3+ years with React and TypeScript\n• GraphQL APIs\nApply: hiring@northwind.example`;
const postingPage = `<html><head><title>Frontend Engineer</title><script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': [{ '@type': 'Organization', name: 'Northwind' }, { '@type': 'JobPosting', title: 'Frontend Engineer', hiringOrganization: { '@type': 'Organization', name: 'Northwind' }, jobLocation: { '@type': 'Place', address: { addressLocality: 'Kochi', addressRegion: 'Kerala', addressCountry: 'IN' } }, baseSalary: { '@type': 'MonetaryAmount', currency: 'INR', value: { minValue: 2800000, maxValue: 3600000, unitText: 'YEAR' } }, description: `<p>${description.replace(/\n/g, '</p><p>')}</p>` }] })}</script></head><body>…</body></html>`;
const page = (text, status = 200, finalUrl = 'https://careers.northwind.example/jobs/frontend') => async () => ({ status, type: 'text/html; charset=utf-8', text, finalUrl });

let handle;
before(async () => { handle = await openTestDb(); });
after(async () => { await handle?.close(); });

test('only public web addresses are opened', async () => {
  for (const address of ['127.0.0.1', '10.1.2.3', '192.168.1.10', '172.20.0.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1', '[::1]']) assert.equal(isPublicAddress(address), false, address);
  for (const address of ['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111']) assert.equal(isPublicAddress(address), true, address);
  for (const url of ['http://localhost/job', 'http://127.0.0.1/job', 'http://[::1]/job', 'http://169.254.169.254/latest', 'http://intranet/job', 'http://printer.local/', 'file:///etc/passwd', 'ftp://example.com/job', 'https://user:pass@example.com/job', 'https://example.com:8080/job', 'not a link']) {
    assert.throws(() => checkJobUrl(url), err => err.status === 400, url);
  }
  assert.equal(checkJobUrl('https://careers.northwind.example/jobs/1#apply').toString(), 'https://careers.northwind.example/jobs/1');
  // The connection's own name lookup refuses a name that points to this computer.
  const refused = await new Promise(resolve => publicLookup('localhost', {}, err => resolve(err?.code)));
  assert.equal(refused, 'EPRIVATE');
});

test('standard job details are read from the page without the AI', () => {
  const posting = findJobPosting(postingPage);
  const job = jobFromPosting(posting, 'https://careers.northwind.example/jobs/frontend');
  assert.deepEqual([job.role, job.company, job.location, job.salary, job.workMode, job.email], ['Frontend Engineer', 'Northwind', 'Kochi, Kerala, IN', '₹28,00,000–36,00,000 a year', 'On-site', 'hiring@northwind.example']);
  assert.match(job.description, /• 3\+ years with React and TypeScript/);
  assert.equal(jobFromPosting({ title: 'Engineer', jobLocationType: 'TELECOMMUTE', description: 'x' }, '').workMode, 'Remote');
  assert.equal(htmlToText('<ul><li>One &amp; two</li><li>Three</li></ul><script>alert(1)</script>'), '• One & two\n• Three');
  assert.equal(findEmail('Write to noreply@x.example or jobs@northwind.example'), 'jobs@northwind.example');
  assert.equal(looksLikeLoginWall('https://www.linkedin.com/authwall?x=1', 'Sign in'), true);
  assert.equal(looksLikeLoginWall('https://example.com/job', 'Sign in to save this job. Responsibilities: build things.'), false);
});

test('a link: free with job details, blocked sites ask for a paste, other pages are read by the AI', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  const url = 'https://careers.northwind.example/jobs/frontend?utm_source=x';
  const free = await readJobLink(db, url, { adapters, getPage: page(postingPage) });
  assert.deepEqual([free.source, free.costUsd, free.job.url], ['details', 0, 'https://careers.northwind.example/jobs/frontend']);
  assert.equal(sent.length, 0);
  await assert.rejects(readJobLink(db, 'https://www.linkedin.com/jobs/view/1', { adapters, getPage: page('', 999, 'https://www.linkedin.com/jobs/view/1') }), err => err.code === 'blocked' && /LinkedIn/.test(err.message));
  await assert.rejects(readJobLink(db, url, { adapters, getPage: page('<p>Sign in to continue</p>', 200, 'https://example.com/login') }), err => err.code === 'blocked');
  const plain = `<html><head><title>Careers</title></head><body><nav>Home Jobs</nav><main><h1>QA Engineer</h1><p>${'Test the checkout. '.repeat(20)}</p></main></body></html>`;
  // Without a provider, a page with no job details cannot be read.
  await assert.rejects(readJobLink(db, url, { adapters, getPage: page(plain) }), err => err.code === 'no-model');
  await connectProvider(db, 'anthropic', 'sk-ant-api-test-key-0000000000aaaa', { adapters });
  const costs = await jobCosts(db);
  assert.equal(costs.page.model, 'claude-haiku-5-5');
  assert.equal(costs.generate.all.model, 'claude-sonnet-5-5');
  answers = [{ isJobPost: true, role: 'QA Engineer', company: 'Example Shop', location: 'Remote, India', workMode: '', salary: '', recruiterEmail: '', description: 'Test the checkout. '.repeat(20).trim() }];
  const read = await readJobLink(db, url, { adapters, getPage: page(plain) });
  assert.deepEqual([read.source, read.job.role, read.job.workMode, read.model], ['ai', 'QA Engineer', 'Remote', 'claude-haiku-5-5']);
  assert.ok(Number.isFinite(read.costUsd) && read.costUsd > 0);
  assert.doesNotMatch(sent[0].prompt, /<nav>|Home Jobs/, 'menus are removed before the page is sent');
  answers = [{ isJobPost: false, role: '', company: '', location: '', workMode: '', salary: '', recruiterEmail: '', description: '' }];
  await assert.rejects(readJobLink(db, url, { adapters, getPage: page(plain) }), err => err.code === 'not-a-job');
});

test('analysis sends only the job post and returns cleaned keywords', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  sent.length = 0;
  answers = [{ keywords: [{ term: 'React', aliases: ['ReactJS'], importance: 'high' }, { term: 'GraphQL', aliases: [], importance: 'medium' }], experience: { minYears: '3', maxYears: '', text: '3+ years' }, degree: { level: '', field: '', text: '' }, recruiterEmail: 'hiring@northwind.example' }];
  const { analysis, costUsd } = await analyzeJob(db, { id: 'job-1', role: 'Frontend Engineer', company: 'Northwind', description }, { adapters, now: new Date('2026-12-05T10:00:00Z') });
  assert.deepEqual(analysis.keywords.map(k => k.term), ['React', 'GraphQL']);
  assert.deepEqual([analysis.experience.min, analysis.recruiterEmail, analysis.model, analysis.at], [3, 'hiring@northwind.example', 'claude-haiku-5-5', '2026-12-05T10:00:00.000Z']);
  assert.ok(costUsd > 0);
  assert.equal(sent[0].model, 'claude-haiku-5-5');
  assert.ok(sent[0].schema, 'asks for JSON with a schema');
  assert.equal((await db.collection('usage').findOne({ task: 'parse', jobId: 'job-1' })).model, 'claude-haiku-5-5');
  await assert.rejects(analyzeJob(db, { role: 'X', company: 'Y', description: 'short' }, { adapters }), err => err.code === 'no-description');
});

test('documents are written from profile facts; contact details and CTC are never sent', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  const job = { id: 'job-1', role: 'Frontend Engineer', company: 'Northwind', description, analysis: { keywords: [{ term: 'React', aliases: [], importance: 'high' }, { term: 'GraphQL', aliases: [], importance: 'medium' }] }, confirmed: ['GraphQL'] };
  await assert.rejects(generateDocuments(db, { job }, { adapters }), err => err.code === 'no-facts');
  await db.collection('profile').replaceOne({ _id: 'me' }, { _id: 'me', name: 'Riya Example', email: 'riya@example.com', phone: '+91 90000 00000', location: 'Kochi, India', headline: 'Frontend Engineer', currentCtc: '18 LPA', expectedCtc: '28 LPA', totalExperience: '4 years', skills: ['React', 'TypeScript'], experience: [{ title: 'Frontend Engineer', company: 'Example Studio', location: 'Kochi', start: '01/2023', current: true, bullets: ['Built a design system'] }] }, { upsert: true });
  sent.length = 0;
  answers = [{ resume: 'Riya Example\nriya@example.com\n\nSUMMARY\nFrontend engineer.\n\nEXPERIENCE\nFrontend Engineer, Example Studio | 01/2023 – Present | Kochi\n• Built a design system in React', coverLetter: 'Dear Hiring Team at Northwind,\n\nI build interfaces.\n\nSincerely,', email: { subject: 'Frontend Engineer application', body: 'Hello,\n\nMy resume and cover letter are attached.\n\nBest regards,' } }];
  const result = await generateDocuments(db, { job, tone: 'Concise' }, { adapters, now: new Date('2026-12-05') });
  const request = sent[0];
  assert.equal(request.model, 'claude-sonnet-5-5');
  for (const secret of ['riya@example.com', '+91 90000', '18 LPA', '28 LPA', 'Riya Example']) assert.equal(request.prompt.includes(secret), false, `${secret} is not sent`);
  assert.match(request.prompt, /The candidate confirmed: GraphQL/);
  assert.match(request.prompt, /Tone: Concise/);
  assert.match(request.prompt, /length: One page/, 'four years: one page (D69)');
  assert.deepEqual(Object.keys(request.schema.properties), ['resume', 'coverLetter', 'email']);
  assert.equal(result.documents.resume.text.split('\n').slice(0, 4).join('\n'), 'Riya Example\nFrontend Engineer\nKochi, India | riya@example.com | +91 90000 00000\n', 'the header comes from the profile, not the AI');
  assert.match(result.documents.resume.text, /\n\nSUMMARY\nFrontend engineer\./);
  assert.match(result.documents.letter.text, /I build interfaces\.\n\nSincerely,\nRiya Example$/);
  assert.match(result.documents.email.text, /Best regards,\nRiya Example\n\+91 90000 00000$/);
  assert.equal(result.documents.email.subject, 'Frontend Engineer application');
  // One file again: only its part of the schema is asked for.
  answers = [{ coverLetter: 'Dear Hiring Team at Northwind,\n\nA new letter.' }];
  const one = await generateDocuments(db, { job, which: ['letter'] }, { adapters });
  assert.deepEqual(Object.keys(sent[1].schema.properties), ['coverLetter']);
  assert.deepEqual(Object.keys(one.documents), ['letter']);
});

test('DOCX and PDF files keep the resume text in reading order (D72)', async () => {
  const text = 'Riya Example\nFrontend Engineer\nKochi | riya@example.com\n\nSUMMARY\nBuilds accessible apps for Łódź and ₹ prices.\n\nEXPERIENCE\nFrontend Engineer, Example Studio | Jan 2023 – Present | Kochi\n• Built a design system';
  const pdf = await exportDocument({ text, format: 'pdf', title: 'Riya Example – Frontend Engineer – Northwind' });
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  const pdfText = (await extractText('pdf', pdf)).text.replace(/\s+/g, ' ');
  for (const part of ['Riya Example', 'SUMMARY', 'Frontend Engineer, Example Studio', 'Built a design system']) assert.ok(pdfText.includes(part), part);
  // Letters outside basic Latin come from the second part of the font. This simple reader puts a space where the font
  // changes; readers that use glyph positions (as applicant tracking systems do) keep the word whole.
  assert.ok(pdfText.replace(/ /g, '').includes('Łódźand₹prices'));
  assert.ok(pdfText.indexOf('SUMMARY') < pdfText.indexOf('EXPERIENCE'));
  const docx = await exportDocument({ text, format: 'docx', title: 'x' });
  const docxText = (await extractText('docx', docx)).text;
  assert.match(docxText, /Riya Example[\s\S]*SUMMARY[\s\S]*Łódź[\s\S]*EXPERIENCE[\s\S]*Built a design system/);
  await assert.rejects(exportDocument({ text: ' ', format: 'pdf' }), err => err.code === 'empty');
  await assert.rejects(exportDocument({ text, format: 'odt' }), err => err.code === 'bad-format');
});
