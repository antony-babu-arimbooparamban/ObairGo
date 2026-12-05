import test from 'node:test';
import assert from 'node:assert/strict';
import { anthropicPrices, estimateCostUsd, formatRate, limitLevel, monthKey, validPrice } from '../src/lib/ai-catalog.js';
import { addWorkspaceJob, changeStage, emptyWorkspace, hasWorkspaceData, workspaceDiff } from '../src/lib/workspace.js';
import { localMongoTarget } from '../src/lib/server/db.js';
import { guard } from '../src/lib/server/http.js';

test('cost estimates use per-million prices, the long-prompt rate and the cache prices', () => {
  const opus = anthropicPrices['claude-opus-5-5'];
  assert.equal(estimateCostUsd(opus, { inputTokens: 1_000_000, outputTokens: 100_000 }), 6);
  const haiku = anthropicPrices['claude-haiku-5-5'];
  assert.equal(estimateCostUsd(haiku, { inputTokens: 10_000, outputTokens: 2_000 }), 0.002);
  assert.equal(estimateCostUsd(haiku, { inputTokens: 200_000, outputTokens: 0 }), 0.1);
  assert.equal(estimateCostUsd({ input: 2, output: 10, cacheWrite: 3 }, { cacheWriteTokens: 1_000_000 }), 3);
  assert.equal(estimateCostUsd(null, { inputTokens: 5 }), null);
  assert.equal(validPrice({ input: -1, output: 2 }), null);
  assert.equal(validPrice({ input: null, output: 2 }), null, 'an empty box is not a free model');
  assert.deepEqual(validPrice({ input: '1', output: 4 }), { input: 1, output: 4 });
  assert.deepEqual([formatRate(0.1), formatRate(2), formatRate(0.075), formatRate(undefined)], ['$0.10', '$2.00', '$0.075', '—']);
});
test('the monthly limit only warns: ok below 80%, near from 80%, over at the limit, none without a limit', () => {
  assert.deepEqual(limitLevel(1, null), { level: 'none', percent: null });
  assert.deepEqual(limitLevel(3.9, 5), { level: 'ok', percent: 78 });
  assert.deepEqual(limitLevel(4, 5), { level: 'near', percent: 80 });
  assert.deepEqual(limitLevel(6, 5), { level: 'over', percent: 120 });
  assert.equal(monthKey(new Date(2026, 11, 4)), '2026-12');
});
test('the browser sends only what changed since the last save', () => {
  const at = '2026-12-04T10:00:00.000Z';
  const input = { role: 'Engineer', company: 'Example', description: 'Build things.' };
  let base = addWorkspaceJob(emptyWorkspace(), input, 'a', at).state;
  base = addWorkspaceJob(base, { ...input, role: 'Designer' }, 'b', at).state;
  assert.equal(workspaceDiff(base, base), null);
  const staged = changeStage(base, 'a', 'Applied', at);
  const ops = workspaceDiff(base, staged);
  assert.deepEqual(Object.keys(ops), ['upsertJobs']);
  assert.deepEqual(ops.upsertJobs.map(j => j.id), ['a']);
  const removed = { ...base, jobs: base.jobs.filter(j => j.id !== 'b'), preferences: { ...base.preferences, theme: 'dark' } };
  assert.deepEqual(workspaceDiff(base, removed), { deleteJobIds: ['b'], jobOrder: ['a'], settings: { preferences: removed.preferences } });
  assert.equal(hasWorkspaceData(emptyWorkspace()), false);
  assert.equal(hasWorkspaceData(removed), true);
});
test('only a MongoDB on this computer is accepted', () => {
  assert.equal(localMongoTarget('mongodb://127.0.0.1:27017/obairgo').dbName, 'obairgo');
  assert.equal(localMongoTarget('mongodb://user:pass@localhost/obairgo').display, 'mongodb://localhost/obairgo');
  assert.equal(localMongoTarget('mongodb://db.example.com/obairgo'), null);
  assert.equal(localMongoTarget('mongodb+srv://cluster.example.net/obairgo'), null);
  assert.equal(localMongoTarget('mongodb://127.0.0.1:27017/'), null);
});
test('the API refuses other hosts, other websites and non-JSON writes', () => {
  const req = (headers) => new Request('http://127.0.0.1:3000/api/workspace', { method: 'POST', headers });
  assert.equal(guard(req({ host: '127.0.0.1:3000', origin: 'http://127.0.0.1:3000', 'content-type': 'application/json' }), true), null);
  assert.equal(guard(req({ host: '127.0.0.1:3000' }), false), null);
  assert.equal(guard(req({ host: 'evil.example:3000' }), false).status, 403);
  assert.equal(guard(req({ host: '127.0.0.1:3000', origin: 'https://evil.example' }), false).status, 403);
  assert.equal(guard(req({ host: '127.0.0.1:3000', origin: 'null' }), false).status, 403);
  assert.equal(guard(req({ host: '127.0.0.1:3000', 'content-type': 'text/plain' }), true).status, 415);
});
