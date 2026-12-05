import { MAX_DOCUMENTS, MAX_JOBS, emptyWorkspace, hydrateWorkspace, sanitizeDocument, sanitizeJob, sanitizeProfile, sanitizeSetting, settingKeys } from '../workspace.js';
import { HttpError } from './http.js';
import { getResume, publicResume } from './resume.js';

// Collections: settings (_id 'workspace' and 'ai'), profile (_id 'me'), jobs and documents (one record each, _id = id),
// providers (one record per AI provider), usage (one record per AI call) and resume (_id 'master', file in GridFS).
const WORKSPACE = 'workspace';
const toRecord = ({ id, ...rest }) => ({ _id: id, ...rest });
const fromRecord = ({ _id, ...rest }) => ({ id: _id, ...rest });
const ordered = (items, order = []) => { const rank = new Map(order.map((id, i) => [id, i])); return [...items].sort((a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9)); };
const idList = (value, max) => Array.isArray(value) ? [...new Set(value.filter(id => typeof id === 'string' && id && id.length <= 100))].slice(0, max) : [];

// The workspace as the browser uses it. `initialized` is false until the first save or import.
// `revision` counts saves, so the browser sees when Claude (through the MCP connector) changed something (D80).
export async function loadWorkspace(db) {
  const [settings, profile, jobs, documents, resume] = await Promise.all([
    db.collection('settings').findOne({ _id: WORKSPACE }),
    db.collection('profile').findOne({ _id: 'me' }),
    db.collection('jobs').find().toArray(),
    db.collection('documents').find().toArray(),
    getResume(db),
  ]);
  if (!settings) return { initialized: false, workspace: { ...emptyWorkspace(), resume: publicResume(resume) } };
  const raw = {
    version: 2,
    jobs: ordered(jobs.map(fromRecord), settings.jobOrder),
    documents: ordered(documents.map(fromRecord), settings.documentOrder),
    profile: profile ? fromRecord(profile) : {},
    ...Object.fromEntries(settingKeys.map(key => [key, settings[key]])),
  };
  return { initialized: true, revision: settings.revision || 0, workspace: { ...hydrateWorkspace(raw), resume: publicResume(resume) } };
}

// The save counter and who saved last: 'browser' or 'claude'.
export async function workspaceRevision(db) {
  const settings = await db.collection('settings').findOne({ _id: WORKSPACE }, { projection: { revision: 1, changedBy: 1, updatedAt: 1 } });
  return { revision: settings?.revision || 0, changedBy: settings?.changedBy || '', updatedAt: settings?.updatedAt || null };
}

// Applies the changes from workspaceDiff. Every value is sanitized again here.
// `by` says who saved: the browser, or Claude through the MCP connector.
export async function applySync(db, ops, now = new Date(), { by = 'browser' } = {}) {
  if (!ops || typeof ops !== 'object' || Array.isArray(ops)) throw new HttpError(400, 'Nothing to save.');
  const jobsCol = db.collection('jobs'); const docsCol = db.collection('documents');
  const upsertJobs = Array.isArray(ops.upsertJobs) ? ops.upsertJobs.slice(0, MAX_JOBS).map(sanitizeJob).filter(Boolean) : [];
  const deleteJobIds = idList(ops.deleteJobIds, MAX_JOBS);
  const upsertDocs = Array.isArray(ops.upsertDocuments) ? ops.upsertDocuments.slice(0, MAX_DOCUMENTS).map(sanitizeDocument).filter(Boolean) : [];
  const deleteDocIds = idList(ops.deleteDocumentIds, MAX_DOCUMENTS);

  if (upsertJobs.length) {
    const ids = upsertJobs.map(j => j.id);
    const existing = await jobsCol.countDocuments({ _id: { $in: ids } });
    const deleting = deleteJobIds.length ? await jobsCol.countDocuments({ _id: { $in: deleteJobIds } }) : 0;
    if ((await jobsCol.countDocuments()) - deleting + ids.length - existing > MAX_JOBS) throw new HttpError(400, `A workspace can hold ${MAX_JOBS} jobs.`);
  }
  if (deleteJobIds.length) {
    await jobsCol.deleteMany({ _id: { $in: deleteJobIds } });
    await docsCol.deleteMany({ jobId: { $in: deleteJobIds } });
  }
  if (upsertJobs.length) await jobsCol.bulkWrite(upsertJobs.map(job => ({ replaceOne: { filter: { _id: job.id }, replacement: toRecord(job), upsert: true } })));
  if (deleteDocIds.length) await docsCol.deleteMany({ _id: { $in: deleteDocIds } });

  // A document is kept only while its job exists.
  let skipped = 0;
  if (upsertDocs.length) {
    const jobIds = new Set((await jobsCol.find({ _id: { $in: [...new Set(upsertDocs.map(d => d.jobId))] } }, { projection: { _id: 1 } }).toArray()).map(j => j._id));
    const docs = upsertDocs.filter(d => jobIds.has(d.jobId)); skipped = upsertDocs.length - docs.length;
    const ids = docs.map(d => d.id);
    const existing = ids.length ? await docsCol.countDocuments({ _id: { $in: ids } }) : 0;
    if ((await docsCol.countDocuments()) + ids.length - existing > MAX_DOCUMENTS) throw new HttpError(400, `A workspace can hold ${MAX_DOCUMENTS} documents.`);
    if (docs.length) await docsCol.bulkWrite(docs.map(doc => ({ replaceOne: { filter: { _id: doc.id }, replacement: toRecord(doc), upsert: true } })));
  }

  if (ops.profile !== undefined) await db.collection('profile').replaceOne({ _id: 'me' }, { _id: 'me', ...sanitizeProfile(ops.profile) }, { upsert: true });

  const set = { updatedAt: now, changedBy: by === 'claude' ? 'claude' : 'browser' };
  if (ops.settings && typeof ops.settings === 'object') for (const key of settingKeys) if (key in ops.settings) set[key] = sanitizeSetting(key, ops.settings[key]);
  if (ops.jobOrder !== undefined) set.jobOrder = idList(ops.jobOrder, MAX_JOBS);
  if (ops.documentOrder !== undefined) set.documentOrder = idList(ops.documentOrder, MAX_DOCUMENTS);
  const defaults = Object.fromEntries(Object.entries({ version: 2, ...emptySettings(), createdAt: now }).filter(([key]) => !(key in set)));
  const record = await db.collection('settings').findOneAndUpdate({ _id: WORKSPACE }, { $set: set, $setOnInsert: defaults, $inc: { revision: 1 } }, { upsert: true, returnDocument: 'after', projection: { revision: 1 } });
  return { saved: true, skipped, revision: record?.revision || 0 };
}

function emptySettings() {
  const empty = emptyWorkspace();
  return { ...Object.fromEntries(settingKeys.map(key => [key, empty[key]])), jobOrder: [], documentOrder: [] };
}

// D37: the browser's earlier data moves into an empty database once. Returns false when the database already has a workspace.
export async function importWorkspace(db, raw, now = new Date()) {
  if (await db.collection('settings').findOne({ _id: WORKSPACE }, { projection: { _id: 1 } })) return false;
  const workspace = hydrateWorkspace(raw);
  const jobs = workspace.jobs.map(toRecord); const documents = workspace.documents.map(toRecord);
  if (jobs.length) await db.collection('jobs').bulkWrite(jobs.map(job => ({ replaceOne: { filter: { _id: job._id }, replacement: job, upsert: true } })));
  if (documents.length) await db.collection('documents').bulkWrite(documents.map(doc => ({ replaceOne: { filter: { _id: doc._id }, replacement: doc, upsert: true } })));
  if (workspace.profileSaved) await db.collection('profile').replaceOne({ _id: 'me' }, { _id: 'me', ...workspace.profile }, { upsert: true });
  // The settings record is written last: it marks the database as set up.
  try {
    await db.collection('settings').insertOne({ _id: WORKSPACE, version: 2, ...Object.fromEntries(settingKeys.map(key => [key, workspace[key]])), jobOrder: workspace.jobs.map(j => j.id), documentOrder: workspace.documents.map(d => d.id), createdAt: now, updatedAt: now, importedFromBrowser: now });
  } catch (err) { if (err?.code === 11000) return false; throw err; }
  return true;
}
