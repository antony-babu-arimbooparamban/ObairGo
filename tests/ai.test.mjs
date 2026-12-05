import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { openTestDb } from './helpers/mongo.mjs';

// A fixed secret key for this test run, so nothing is written to .env.local.
process.env.OBAIRGO_SECRET_KEY = randomBytes(32).toString('base64');
const { aiStatus, connectProvider, disconnectProvider, estimateTask, runAiTask, setMonthlyLimit, updateAiChoices, usageSummary } = await import('../src/lib/server/ai.js');
const { ProviderError } = await import('../src/lib/server/ai-providers.js');

const goodKey = 'sk-ant-api-test-key-0000000000abcd';
const calls = [];
const fake = {
  anthropic: {
    async listModels(key) { if (key !== goodKey) throw new ProviderError('Anthropic rejected this API key.', 'auth'); return [{ id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', effort: true }, { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', effort: true }, { id: 'claude-haiku-4-5', name: 'Claude Haiku 4.5', effort: false }]; },
    async countTokens() { return 10_000; },
    async generate(key, request) { calls.push({ key, ...request }); return { text: 'Done', model: request.model, truncated: false, usage: { inputTokens: 1_000_000, outputTokens: 100_000, cacheWriteTokens: 0, cacheReadTokens: 0 } }; },
  },
};
let handle;
before(async () => { handle = await openTestDb(); });
after(async () => { await handle?.close(); });

test('a key is saved encrypted only after it works, and is never returned', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  await assert.rejects(connectProvider(db, 'anthropic', 'sk-ant-wrong-key-000000000000', { adapters: fake }), /rejected/);
  assert.equal(await db.collection('providers').countDocuments({ key: { $exists: true } }), 0);
  await assert.rejects(connectProvider(db, 'anthropic', 'short', { adapters: fake }), /whole API key/);
  assert.deepEqual(await connectProvider(db, 'anthropic', goodKey, { adapters: fake }), { ok: true, models: 3 });
  const raw = JSON.stringify(await db.collection('providers').findOne({ _id: 'anthropic' }));
  assert.ok(!raw.includes(goodKey) && raw.includes('"fp"'));
  const status = await aiStatus(db);
  assert.ok(!JSON.stringify(status).includes(goodKey));
  assert.equal(status.providers[0].keyHint, '••••abcd');
  // Automatic: the cheapest model that reads PDFs and returns JSON; for writing, the cheapest of the good tier.
  assert.deepEqual([status.tasks.parse.mode, status.tasks.parse.choice.model], ['auto', 'claude-haiku-5-5']);
  assert.deepEqual([status.tasks.write.mode, status.tasks.write.choice.model], ['auto', 'claude-opus-5-5']);
  assert.deepEqual(await connectProvider(db, 'anthropic', undefined, { adapters: fake }), { ok: true, models: 3 });
});
test('each task uses its own model; effort is sent only where the model supports it', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  await assert.rejects(updateAiChoices(db, { taskModels: { parse: { provider: 'openai', model: 'gpt-x' } } }), /connected provider/);
  await updateAiChoices(db, { taskModels: { parse: { provider: 'anthropic', model: 'claude-haiku-4-5' } } });
  assert.equal((await aiStatus(db)).tasks.parse.mode, 'manual');
  await runAiTask(db, { task: 'parse', prompt: 'Read this resume' }, { adapters: fake });
  await runAiTask(db, { task: 'write', prompt: 'Write a cover letter' }, { adapters: fake });
  assert.deepEqual(calls.map(c => [c.model, c.effort, c.key === goodKey]), [['claude-haiku-4-5', undefined, true], ['claude-opus-5-5', 'high', true]]);
  await updateAiChoices(db, { taskModels: { parse: null } });
  const status = await aiStatus(db);
  assert.deepEqual([status.tasks.parse.mode, status.tasks.parse.choice.model], ['auto', 'claude-haiku-5-5']);
});
test('usage is recorded per task with an estimated cost; the limit warns but never blocks', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  let summary = await usageSummary(db);
  assert.equal(summary.calls, 2);
  assert.equal(summary.byTask.write.costUsd, 6);
  assert.equal(summary.level, 'none');
  await setMonthlyLimit(db, 9);
  summary = await usageSummary(db);
  assert.deepEqual([summary.level, summary.limitUsd], ['near', 9]);
  const result = await runAiTask(db, { task: 'write', prompt: 'Another letter' }, { adapters: fake });
  assert.equal(result.text, 'Done');
  assert.equal(result.limit.level, 'over');
  const estimate = await estimateTask(db, { task: 'parse', prompt: 'Resume text' }, { adapters: fake });
  assert.equal(estimate.model, 'claude-haiku-5-5');
  assert.equal(estimate.inputTokens, 10_000);
  await assert.rejects(setMonthlyLimit(db, -5), /between/);
  await setMonthlyLimit(db, null);
  assert.equal((await usageSummary(db)).limitUsd, null);
});
test('removing a key disconnects the provider and its task choices', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  await updateAiChoices(db, { taskModels: { write: { provider: 'anthropic', model: 'claude-haiku-5-5' } } });
  await disconnectProvider(db, 'anthropic');
  const status = await aiStatus(db);
  assert.deepEqual([status.providers[0].connected, status.tasks.write.choice], [false, null]);
  await assert.rejects(runAiTask(db, { task: 'write', prompt: 'x' }, { adapters: fake }), /Connect an AI provider/);
});

test('a key without the needed permissions says which OpenAI permissions to set', async () => {
  const { default: OpenAI } = await import('openai');
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const { friendlyError } = await import('../src/lib/server/ai-providers.js');
  const denied = sdk => sdk.APIError.generate(403, { error: { message: 'Missing scopes' } }, 'Missing scopes', new Headers());
  const openai = friendlyError(OpenAI, 'openai', denied(OpenAI));
  assert.equal(openai.code, 'permission');
  assert.match(openai.message, /Models: Read and Responses: Write/);
  const anthropic = friendlyError(Anthropic, 'anthropic', denied(Anthropic));
  assert.equal(anthropic.code, 'permission');
  assert.match(anthropic.message, /Anthropic console/);
});

test('a rejected request (400) shows the provider\'s reason and is logged', async t => {
  const logged = t.mock.method(console, 'error', () => {});
  const { default: OpenAI } = await import('openai');
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const { friendlyError } = await import('../src/lib/server/ai-providers.js');
  const anthropic = friendlyError(Anthropic, 'anthropic', Anthropic.APIError.generate(400, { type: 'error', error: { type: 'invalid_request_error', message: 'output_config.effort: not supported\n for this model' } }, 'bad', new Headers()));
  assert.equal(anthropic.code, 'bad-request');
  assert.equal(anthropic.message, 'Anthropic could not process this request with the chosen model (400): output_config.effort: not supported for this model');
  const openai = friendlyError(OpenAI, 'openai', OpenAI.APIError.generate(400, { error: { message: 'Invalid schema for response_format.' } }, 'bad', new Headers()));
  assert.match(openai.message, /\(400\): Invalid schema for response_format\.$/);
  const plain = friendlyError(Anthropic, 'anthropic', Anthropic.APIError.generate(400, undefined, 'bad', new Headers()));
  assert.equal(plain.message, 'Anthropic could not process this request with the chosen model (400).');
  assert.equal(logged.mock.callCount(), 3);
  const broke = friendlyError(Anthropic, 'anthropic', Anthropic.APIError.generate(400, { type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API. Please go to Plans & Billing to upgrade or purchase credits.' } }, 'bad', new Headers()));
  assert.equal(broke.code, 'billing', 'no credit is not retried as a bad request');
  assert.match(broke.message, /no API credit/);
});

test('every request with a schema ends with one try without it', async () => {
  const { requestPlan } = await import('../src/lib/server/ai.js');
  const file = { name: 'cv.pdf', data: 'JVBERi0=' };
  const schema = { type: 'object' };
  const fileOnly = requestPlan({ prompt: 'read', file, textPrompt: null, schema }, { pdf: true, json: true });
  assert.deepEqual(fileOnly.map(way => [Boolean(way.file), Boolean(way.schema)]), [[true, true], [true, false]]);
  const withText = requestPlan({ prompt: 'read', file, textPrompt: 'text', schema }, { pdf: true, json: true });
  assert.deepEqual(withText.map(way => [Boolean(way.file), Boolean(way.schema)]), [[true, true], [false, true], [false, false]]);
  assert.equal(requestPlan({ prompt: 'read', file, textPrompt: 'text', schema }, { pdf: true, json: false }).every(way => !way.schema), true);
});
