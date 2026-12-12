import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { openTestDb } from './helpers/mongo.mjs';
import { applySync, importWorkspace, loadWorkspace } from '../src/lib/server/store.js';
import { addWorkspaceJob, changeStage, emptyWorkspace, markJobSeen, removeWorkspaceJob, sanitizeJob, workspaceDiff } from '../src/lib/workspace.js';

let handle;
before(async () => { handle = await openTestDb(); });
after(async () => { await handle?.close(); });
const at = '2026-12-04T10:00:00.000Z';
const input = { role: 'Engineer', company: 'Example', description: 'Build accessible apps.' };
const doc = (id, jobId) => ({ id, jobId, type: 'Email draft', text: 'Hello', subject: 'Hi', recipient: '', version: 1, versions: [{ version: 1, text: 'Hello', at }], updatedAt: at });

test('MongoDB keeps the workspace across saves, in the browser’s order, without secrets', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  assert.deepEqual(await loadWorkspace(db), { initialized: false, workspace: emptyWorkspace() });
  const empty = emptyWorkspace();
  let next = addWorkspaceJob(empty, input, 'a', at).state;
  next = addWorkspaceJob(next, { ...input, role: 'Designer' }, 'b', at).state;
  next = { ...next, onboarded: true, documents: [doc('b-email', 'b')], profile: { ...next.profile, name: 'Asha' }, profileSaved: true };
  const ops = workspaceDiff(empty, next);
  ops.upsertJobs[0] = { ...ops.upsertJobs[0], apiKey: 'secret-value' };
  await applySync(db, ops);
  const loaded = await loadWorkspace(db);
  assert.equal(loaded.initialized, true);
  assert.deepEqual(loaded.workspace.jobs.map(j => j.id), ['b', 'a']);
  assert.equal(loaded.workspace.profile.name, 'Asha');
  assert.ok(!JSON.stringify(await db.collection('jobs').find().toArray()).includes('secret-value'));

  const staged = changeStage(loaded.workspace, 'a', 'Interview', at);
  await applySync(db, workspaceDiff(loaded.workspace, staged));
  const removed = removeWorkspaceJob(staged, 'b');
  await applySync(db, workspaceDiff(staged, removed));
  const final = (await loadWorkspace(db)).workspace;
  assert.deepEqual(final.jobs.map(j => [j.id, j.stage]), [['a', 'Interview']]);
  assert.equal(await db.collection('documents').countDocuments(), 0);
});
test('documents for a job that does not exist are not saved', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const result = await applySync(handle.db, { upsertDocuments: [doc('orphan', 'missing')] });
  assert.equal(result.skipped, 1);
  assert.equal(await handle.db.collection('documents').countDocuments({ _id: 'orphan' }), 0);
});
test('browser data moves into an empty database once', async t => {
  const fresh = await openTestDb();
  if (!fresh) return t.skip('MongoDB is not running');
  try {
    const browser = { ...addWorkspaceJob(emptyWorkspace(), input, 'local', at).state, documents: [doc('local-email', 'local')], preferences: { theme: 'dark', accent: 'violet', motion: 'system' } };
    assert.equal(await importWorkspace(fresh.db, browser), true);
    assert.equal(await importWorkspace(fresh.db, browser), false);
    const { workspace } = await loadWorkspace(fresh.db);
    assert.deepEqual([workspace.jobs[0].id, workspace.documents[0].id, workspace.preferences.accent, workspace.onboarded], ['local', 'local-email', 'violet', true]);
  } finally { await fresh.close(); }
});

test('a newly added job is New until it is opened; older jobs are not (D112)', () => {
  const added = addWorkspaceJob(emptyWorkspace(), input, 'a', at).state;
  assert.equal(added.jobs[0].isNew, true);
  const opened = markJobSeen(added, 'a');
  assert.equal(opened.jobs[0].isNew, false);
  assert.equal(opened.jobs[0].updated, added.jobs[0].updated);
  assert.equal(markJobSeen(opened, 'a'), opened);
  assert.equal(sanitizeJob({ ...added.jobs[0], isNew: undefined }).isNew, false);
  assert.equal(sanitizeJob(added.jobs[0]).isNew, true);
});
