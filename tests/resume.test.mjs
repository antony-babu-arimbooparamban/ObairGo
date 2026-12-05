import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { openTestDb } from './helpers/mongo.mjs';
import { makeDocx, makePdf } from './helpers/files.mjs';

process.env.OBAIRGO_SECRET_KEY = randomBytes(32).toString('base64');
const { connectProvider } = await import('../src/lib/server/ai.js');
const { ProviderError } = await import('../src/lib/server/ai-providers.js');
const { parseResume, resumeView, saveResumeFile, settleDraft } = await import('../src/lib/server/resume.js');
const { rewriteSummary } = await import('../src/lib/server/profile-ai.js');
const { loadWorkspace } = await import('../src/lib/server/store.js');
const { jobCosts } = await import('../src/lib/server/jobs.js');

// Fictional resume. The fake provider answers like a model would, without any network call.
const lines = ['Anjali Menon', 'anjali@portfolio.example', 'Frontend Engineer, Northbank Studio, 06/2022 - Present', 'Skills: React, CSS, Jest'];
const answer = {
  name: 'Anjali Menon', email: 'anjali@portfolio.example', phone: '', location: 'Kochi, Kerala',
  headline: { value: 'Frontend engineer', fromResume: false }, summary: { value: '', fromResume: true },
  linkedin: '', portfolio: '', github: '', skills: ['React', 'CSS', 'Jest'], skillGroups: [{ name: 'Frontend', skills: ['React', 'CSS'] }], languages: [],
  experience: [{ title: 'Frontend Engineer', company: 'Northbank Studio', location: '', start: '06/2022', end: 'Present', current: true, bullets: [] }],
  education: [], projects: [], certifications: [], preferredLocations: [], workMode: '', noticePeriod: '',
};
const goodKey = 'sk-ant-api-test-key-0000000000abcd';
const calls = [];
let rejectFiles = false;
let noCredit = false;
const fake = {
  anthropic: {
    async listModels() { return [{ id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', effort: true, pdf: true, json: true }, { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', effort: true, pdf: true, json: true }]; },
    async countTokens() { return 1000; },
    async generate(key, request) {
      calls.push(request);
      if (noCredit) throw new ProviderError('Your Anthropic account has no API credit. Add credit in the Anthropic billing page.', 'billing');
      if (rejectFiles && request.file) throw new ProviderError('Anthropic could not process this request with the chosen model (400).', 'bad-request');
      const text = request.system.includes('professional summary') ? 'Frontend engineer who builds accessible React interfaces.' : JSON.stringify(answer);
      return { text, model: request.model, truncated: false, usage: { inputTokens: 6000, outputTokens: 2000, cacheWriteTokens: 0, cacheReadTokens: 0 } };
    },
  },
};
let handle;
before(async () => { handle = await openTestDb(); });
after(async () => { await handle?.close(); });

test('a resume is stored once, replaced by a new file, and never shows its text to the browser', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  await assert.rejects(saveResumeFile(db, { name: 'resume.txt', bytes: Buffer.from('plain text') }), /PDF or DOCX/);
  await assert.rejects(saveResumeFile(db, { name: 'resume.pdf', bytes: Buffer.alloc(0) }), /empty/);
  const pdf = makePdf(lines);
  const first = await saveResumeFile(db, { name: 'Anjali_Menon_Resume.pdf', bytes: pdf });
  assert.equal(first.reused, false);
  assert.equal(first.resume.type, 'pdf');
  assert.equal(first.resume.pages, 1);
  assert.match(first.resume.text, /Northbank Studio/);
  assert.equal((await saveResumeFile(db, { name: 'copy.pdf', bytes: pdf })).reused, true);
  const docx = await saveResumeFile(db, { name: 'Anjali_Menon_Resume.docx', bytes: makeDocx(lines) });
  assert.equal(docx.resume.type, 'docx');
  assert.match(docx.resume.text, /Skills: React, CSS, Jest/);
  assert.equal(await db.collection('resumeFiles.files').countDocuments(), 1, 'one master resume (D24)');
  const { workspace } = await loadWorkspace(db);
  assert.equal(workspace.resume.name, 'Anjali_Menon_Resume.docx');
  assert.ok(!JSON.stringify(workspace).includes('Northbank'));
});

test('without an AI provider the resume is kept and reading explains what to do', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  await assert.rejects(parseResume(db, { adapters: fake }), err => err.code === 'no-model');
  assert.equal((await db.collection('resume').findOne()).parse.status, 'no-ai');
});

test('a PDF goes to the reading model as a file with the JSON schema; the draft is paid for once', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  await connectProvider(db, 'anthropic', goodKey, { adapters: fake });
  await saveResumeFile(db, { name: 'Anjali_Menon_Resume.pdf', bytes: makePdf(lines) });
  calls.length = 0;
  const result = await parseResume(db, { adapters: fake });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].model, 'claude-haiku-5-5');
  assert.equal(calls[0].effort, 'low');
  assert.ok(calls[0].file?.data && calls[0].schema?.properties?.experience);
  assert.equal(result.draft.sources.headline, 'ai');
  assert.equal(result.draft.experience[0].company, 'Northbank Studio');
  assert.ok(result.costUsd > 0);
  assert.equal(await db.collection('usage').countDocuments({ task: 'parse' }), 1);
  const again = await parseResume(db, { adapters: fake });
  assert.equal(again.reused, true);
  assert.equal(calls.length, 1, 'the same resume is not read twice (D51)');
  const view = await resumeView(db);
  assert.equal(view.draft.name, 'Anjali Menon');
  assert.equal(view.reading.model, 'claude-haiku-5-5');
  assert.equal(view.writing.model, 'claude-opus-5-5');
  assert.ok(view.reading.costUsd > 0 && view.reading.costUsd < 0.01);
  await settleDraft(db, 'applied');
  assert.equal((await resumeView(db)).draft, null);
  assert.equal((await resumeView(db)).resume.draft, 'applied');
});

test('when the model will not take the file, the extracted text is sent instead (D48)', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  await saveResumeFile(db, { name: 'Anjali_Menon_Resume_v2.pdf', bytes: makePdf([...lines, 'Projects: Component library']) });
  rejectFiles = true; calls.length = 0;
  try {
    const result = await parseResume(db, { adapters: fake });
    assert.equal(calls.length, 2);
    assert.ok(calls[0].file && !calls[1].file);
    assert.match(calls[1].prompt, /<resume>[\s\S]*Component library[\s\S]*<\/resume>/);
    assert.equal(result.resume.parse.usedFile, false);
  } finally { rejectFiles = false; }
});

test('the summary rewrite uses the writing model and sends no contact details or CTC', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  calls.length = 0;
  const result = await rewriteSummary(db, { name: 'Anjali Menon', email: 'anjali@portfolio.example', currentCtc: '9 LPA', skills: ['React'], experience: [{ title: 'Frontend Engineer', company: 'Northbank Studio' }] }, { adapters: fake });
  assert.equal(result.summary, 'Frontend engineer who builds accessible React interfaces.');
  assert.equal(calls[0].model, 'claude-opus-5-5');
  assert.ok(!/anjali@|9 LPA/.test(calls[0].prompt));
  await assert.rejects(rewriteSummary(db, { name: 'Anjali Menon' }, { adapters: fake }), /experience or skills/);
});

test('a key with no API credit stops the reading as "no AI", not as a failed resume, so Claude can read it (D84)', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  await saveResumeFile(db, { name: 'Anjali_Menon_Resume_v3.pdf', bytes: makePdf([...lines, 'Projects: Design tokens']) });
  noCredit = true;
  try {
    await assert.rejects(parseResume(db, { adapters: fake }), err => err.code === 'billing' && /no API credit/.test(err.message));
    const record = await db.collection('resume').findOne();
    assert.equal(record.parse.status, 'no-ai', 'the resume itself is fine');
    assert.equal(record.parse.code, 'billing');
    const view = await resumeView(db);
    assert.equal(view.reading, null);
    assert.match(view.readingProblem, /^No AI model can run right now\. Your Anthropic account has no API credit/);
    await assert.rejects(parseResume(db, { adapters: fake }), err => err.code === 'ai-unavailable', 'the next try does not call the provider again');
    const costs = await jobCosts(db);
    assert.deepEqual([costs.analyze, costs.generate, costs.readingReason, costs.writingReason], [null, null, 'blocked', 'blocked'], 'the job pages offer Claude and say why');
  } finally { noCredit = false; }
});
