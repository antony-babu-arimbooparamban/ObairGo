import { createHash } from 'node:crypto';
import { GridFSBucket } from 'mongodb';
import mammoth from 'mammoth';
import { aiTasks } from '../ai-catalog.js';
import { profileFromParsed, sanitizeProfile } from '../profile.js';
import { isAccountProblem, runAiTask, taskPreview, taskProblem } from './ai.js';
import { HttpError } from './http.js';
import { readJsonAnswer, resumeClaudeRules, resumePrompt, resumeSchema, resumeSystem, resumeTextPrompt } from './resume-prompt.js';

// One master resume (D24, D51). The file is kept in GridFS (D42); the record `resume/master` holds its
// details, the extracted text, the reading status and the profile draft the AI produced.
const MASTER = 'master';
const BUCKET = 'resumeFiles';
export const MAX_RESUME_BYTES = 10 * 1024 * 1024;
const MAX_PAGES = 20;
const READING_TIMEOUT_MS = 5 * 60 * 1000;
// A usual two-page resume sent as a PDF: page images plus text plus the instructions.
export const typicalParse = { inputTokens: 6000, outputTokens: aiTasks.find(t => t.id === 'parse').typicalOutputTokens };
export const typicalRewrite = { inputTokens: 1500, outputTokens: 400 };

const bucket = db => new GridFSBucket(db, { bucketName: BUCKET });

export function detectType(name, bytes) {
  const lower = String(name || '').toLowerCase();
  if (bytes.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  if (lower.endsWith('.docx') && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return 'docx';
  throw new HttpError(400, 'Choose a PDF or DOCX resume.', 'file-type');
}

async function pdfText(bytes) {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, disableFontFace: true, useSystemFonts: false, verbosity: 0 });
  const doc = await task.promise;
  try {
    const pages = doc.numPages;
    if (pages > MAX_PAGES) throw new HttpError(400, `This PDF has ${pages} pages. Upload a resume of up to ${MAX_PAGES} pages.`, 'too-many-pages');
    const parts = [];
    for (let n = 1; n <= pages; n++) {
      const content = await (await doc.getPage(n)).getTextContent();
      parts.push(content.items.map(item => `${item.str}${item.hasEOL ? '\n' : ' '}`).join('').replace(/[ \t]+\n/g, '\n').trim());
    }
    return { text: parts.join('\n\n').trim(), pages };
  } finally { await task.destroy(); }
}

// Text for search, matching and models that cannot open PDFs. A scanned PDF gives no text; the AI still reads its pages (D48).
export async function extractText(type, bytes) {
  if (type === 'docx') {
    try { return { text: (await mammoth.extractRawText({ buffer: bytes })).value.replace(/\n{3,}/g, '\n\n').trim(), pages: null }; }
    catch { throw new HttpError(400, 'This DOCX file could not be opened. Save it again from Word or Google Docs, or upload a PDF.', 'unreadable'); }
  }
  try { return await pdfText(bytes); }
  catch (err) {
    if (err instanceof HttpError) throw err;
    if (err?.name === 'PasswordException') throw new HttpError(400, 'This PDF is password protected. Upload a copy without a password.', 'unreadable');
    // The AI can still read the PDF itself, so the upload goes on without text; the log shows why (an old Node, for example).
    console.error(`[ObairGo] Could not read text from this PDF: ${err?.message || err}`);
    return { text: '', pages: null };
  }
}

const words = text => (text.match(/\S+/g) || []).length;

// What the browser sees: no extracted text and no draft.
export function publicResume(doc) {
  if (!doc) return null;
  const parse = doc.parse || {};
  return {
    name: doc.name, size: doc.size, type: doc.type, pages: doc.pages ?? null, words: doc.words ?? 0, hasText: Boolean(doc.text), uploadedAt: doc.uploadedAt,
    parse: { status: parse.status || 'pending', model: parse.model || '', by: parse.by || '', costUsd: Number.isFinite(parse.costUsd) ? parse.costUsd : null, at: parse.at || null, error: parse.error || '', code: parse.code || '', usedFile: parse.usedFile === true },
    draft: doc.draft ? (doc.draftState || 'pending') : null,
  };
}

export async function getResume(db) { return db.collection('resume').findOne({ _id: MASTER }); }

// Upload (D51): the same file is never stored or read twice; a new file replaces the old one.
export async function saveResumeFile(db, { name, bytes }, now = new Date()) {
  if (!bytes?.length) throw new HttpError(400, 'This file is empty. Choose your resume again.', 'empty');
  if (bytes.length > MAX_RESUME_BYTES) throw new HttpError(413, 'Choose a resume up to 10 MB.', 'too-large');
  const cleanName = String(name || 'resume').replace(/[\\/\u0000-\u001f]/g, '').slice(-200) || 'resume';
  const type = detectType(cleanName, bytes);
  const hash = createHash('sha256').update(bytes).digest('hex');
  const existing = await getResume(db);
  if (existing?.hash === hash && existing.fileId) return { resume: existing, reused: true };
  const { text, pages } = await extractText(type, bytes);
  const fileId = await new Promise((resolve, reject) => {
    const upload = bucket(db).openUploadStream(cleanName, { metadata: { hash, type } });
    upload.once('error', reject).once('finish', () => resolve(upload.id));
    upload.end(bytes);
  });
  const record = { _id: MASTER, name: cleanName, size: bytes.length, type, hash, fileId, pages, words: words(text), text: text.slice(0, 200000), uploadedAt: now, parse: { status: 'pending' }, draft: null, draftState: null };
  await db.collection('resume').replaceOne({ _id: MASTER }, record, { upsert: true });
  if (existing?.fileId) await bucket(db).delete(existing.fileId).catch(() => {});
  return { resume: record, reused: false };
}

async function readFile(db, fileId) {
  const chunks = [];
  for await (const chunk of bucket(db).openDownloadStream(fileId)) chunks.push(chunk);
  return Buffer.concat(chunks);
}

// Reads the resume with the reading model (D22, D38, D46, D48). Returns the draft; a draft that exists is reused.
export async function parseResume(db, { adapters, now = new Date() } = {}) {
  const col = db.collection('resume');
  const doc = await getResume(db);
  if (!doc) throw new HttpError(404, 'Upload your resume first.', 'no-resume');
  if (doc.draft && doc.parse?.status === 'ready') return { resume: doc, draft: doc.draft, reused: true };
  const preview = await taskPreview(db, 'parse', typicalParse);
  if (!preview) {
    // No provider, or every connected account has no credit or lacks a permission (D56).
    const problem = await taskProblem(db, 'parse');
    await col.updateOne({ _id: MASTER }, { $set: { parse: { status: 'no-ai', at: now } } });
    if (problem && problem.reason !== 'none') throw new HttpError(400, `${problem.message} You can enter your details by hand meanwhile.`, 'ai-unavailable');
    throw new HttpError(400, 'Connect an AI provider in Connectors to read your resume. You can enter your details by hand meanwhile.', 'no-model');
  }
  // Only one reading at a time; a reading that never finished is retried after five minutes.
  const claimed = await col.findOneAndUpdate(
    { _id: MASTER, hash: doc.hash, $or: [{ 'parse.status': { $ne: 'reading' } }, { 'parse.startedAt': { $lt: new Date(now.getTime() - READING_TIMEOUT_MS) } }] },
    { $set: { parse: { status: 'reading', startedAt: now, model: preview.model } } },
  );
  if (!claimed) throw new HttpError(409, 'ObairGo is already reading this resume. Wait a moment.', 'busy');
  try {
    const file = doc.type === 'pdf' ? { name: doc.name, data: (await readFile(db, doc.fileId)).toString('base64') } : null;
    const textPrompt = doc.text ? resumeTextPrompt(doc.text) : null;
    if (!file && !textPrompt) throw new HttpError(400, 'No text could be read from this file. Upload a PDF or a DOCX with text.', 'no-text');
    const result = await runAiTask(db, { task: 'parse', system: resumeSystem, prompt: file ? resumePrompt : textPrompt, file, textPrompt: file ? textPrompt : null, schema: resumeSchema }, { adapters, now });
    const parsed = readJsonAnswer(result.text);
    if (!parsed) throw new HttpError(502, result.truncated ? 'The resume was too long for one answer. Try again, or upload a shorter resume.' : 'The AI did not return a readable profile. Try again, or choose another model for reading in Connectors.', 'bad-answer');
    const draft = profileFromParsed(parsed, now);
    const parse = { status: 'ready', model: result.model, costUsd: result.costUsd, at: now, usedFile: result.usedFile };
    await col.updateOne({ _id: MASTER, hash: doc.hash }, { $set: { parse, draft, draftState: null } });
    return { resume: { ...doc, parse, draft, draftState: null }, draft, reused: false, costUsd: result.costUsd, limit: result.limit };
  } catch (err) {
    // A rejected request keeps the provider's reason, so the person can see what to change.
    const failure = err instanceof HttpError && err.code === 'bad-request'
      ? new HttpError(502, `${err.message} Choose another model for reading in Connectors, or upload a DOCX.`, 'bad-request')
      : err;
    if (!(failure instanceof HttpError)) console.error('[ObairGo] Resume reading failed:', err);
    const message = failure instanceof HttpError ? failure.message : 'Reading failed on the local server.';
    // No credit or a missing permission is about the account, not this resume: Claude can read it instead (D84).
    const status = isAccountProblem(failure?.code) ? 'no-ai' : 'failed';
    await col.updateOne({ _id: MASTER, hash: doc.hash }, { $set: { parse: { status, at: now, error: message, code: failure?.code || '' } } });
    throw failure;
  }
}

// Contact lines stay on this computer when Claude reads the resume (D82): email addresses and phone numbers are
// replaced in the text Claude gets, and ObairGo keeps the first of each to fill in the draft itself.
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)*\.[A-Z]{2,}/gi;
const PHONE = /(?<![\w/])\+?\(?\d[\d\s().-]{6,}\d(?![\w/])/g;
const yearsOnly = value => (value.match(/\d+/g) || []).every(group => /^(19|20)\d\d$/.test(group));
export function hideContacts(text) {
  let email = ''; let phone = '';
  const hidden = String(text || '')
    .replace(EMAIL, found => { email ||= found; return '[email hidden]'; })
    .replace(PHONE, found => {
      const digits = found.replace(/\D/g, '');
      // A phone number has 10 to 15 digits; date ranges such as "2019 - 2023" are left alone.
      if (digits.length < 10 || digits.length > 15 || yearsOnly(found)) return found;
      phone ||= found.trim();
      return '[phone hidden]';
    });
  return { text: hidden, email, phone };
}

const CLAUDE_READER = 'Claude in Claude Desktop';

// What read_resume gives Claude: the resume text without contact lines, and the reading rules.
export async function resumeForClaude(db) {
  const doc = await getResume(db);
  if (!doc) throw new HttpError(404, 'No resume is uploaded yet. Ask the person to upload it in ObairGo (Onboarding step 2 or Profile).', 'no-resume');
  if (!doc.text) throw new HttpError(400, 'No text could be read from this file (it may be a scanned PDF). Ask the person to upload a PDF or DOCX with text, or to enter their details by hand.', 'no-text');
  return { file: doc.name, pages: doc.pages ?? null, rules: resumeClaudeRules, text: hideContacts(doc.text).text };
}

// Saves what Claude read as the profile draft, the same way an API reading does; the person reviews it in ObairGo.
export async function saveClaudeReading(db, parsed, now = new Date()) {
  const doc = await getResume(db);
  if (!doc) throw new HttpError(404, 'No resume is uploaded yet.', 'no-resume');
  const { email, phone } = hideContacts(doc.text);
  const draft = profileFromParsed({ ...parsed, email, phone }, now);
  const parse = { status: 'ready', model: CLAUDE_READER, by: 'claude', costUsd: null, at: now, usedFile: false };
  await db.collection('resume').updateOne({ _id: MASTER, hash: doc.hash }, { $set: { parse, draft, draftState: null } });
  return draft;
}

// The draft is offered once: 'applied' when the user saves the profile with it, 'dismissed' when they keep theirs (D47).
export async function settleDraft(db, action) {
  if (!['applied', 'dismissed'].includes(action)) throw new HttpError(400, 'Unknown action.');
  const res = await db.collection('resume').updateOne({ _id: MASTER, draft: { $ne: null } }, { $set: { draftState: action } });
  if (!res.matchedCount) throw new HttpError(404, 'There is no resume draft to update.', 'no-draft');
}

// Everything the upload and profile pages need: the resume, a pending draft, and what reading and rewriting cost.
export async function resumeView(db) {
  const [doc, reading, writing] = await Promise.all([getResume(db), taskPreview(db, 'parse', typicalParse), taskPreview(db, 'write', typicalRewrite)]);
  // Connected but unable to read (no credit, missing permission): say why instead of "connect AI".
  const problem = reading ? null : await taskProblem(db, 'parse');
  return { resume: publicResume(doc), draft: doc?.draft && !doc.draftState ? sanitizeProfile(doc.draft) : null, reading, writing, readingProblem: problem && problem.reason !== 'none' ? problem.message : null };
}
