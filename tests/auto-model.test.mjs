import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { openTestDb } from './helpers/mongo.mjs';

// "Automatic (cheapest)" end to end (D53–D62), with fake providers: nothing is sent anywhere.
process.env.OBAIRGO_SECRET_KEY = randomBytes(32).toString('base64');
const { aiStatus, connectProvider, refreshIfDue, runAiTask, taskProblem, updateAiChoices } = await import('../src/lib/server/ai.js');
const { ProviderError } = await import('../src/lib/server/ai-providers.js');
const { bundledModelList } = await import('../src/lib/server/model-list.js');

const keys = { anthropic: 'sk-ant-api-test-key-0000000000aaaa', openai: 'sk-proj-test-key-000000000000bbbb' };
const world = { anthropicCredit: true, tested: [], sent: [] };
const created = date => Date.parse(`2026-${date}T00:00:00Z`);
const noCredit = () => new ProviderError('Your Anthropic account has no API credit. Add credit in the Anthropic billing page.', 'billing');
function fakeProvider(provider, models) {
  return {
    async listModels() { return models; },
    async countTokens() { return 100; },
    async test(key, { model }) {
      world.tested.push(`${provider}/${model}`);
      if (provider === 'anthropic' && !world.anthropicCredit) throw noCredit();
      return { model, usage: { inputTokens: 8, outputTokens: 1, cacheWriteTokens: 0, cacheReadTokens: 0 } };
    },
    async generate(key, request) {
      world.sent.push(`${provider}/${request.model}`);
      if (provider === 'anthropic' && !world.anthropicCredit) throw noCredit();
      return { text: 'Done', model: request.model, truncated: false, usage: { inputTokens: 1000, outputTokens: 100, cacheWriteTokens: 0, cacheReadTokens: 0 } };
    },
  };
}
const adapters = {
  anthropic: fakeProvider('anthropic', [
    { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', effort: true, created: created('10-01') },
    { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', effort: true, created: created('10-01') },
  ]),
  openai: fakeProvider('openai', [
    { id: 'gpt-6.2-sol', created: created('11-01') },
    { id: 'gpt-6.2-sol-2026-11-01', created: created('11-01') },
    { id: 'gpt-6-luna', created: created('09-01') },
    { id: 'text-embedding-3-small', created: created('01-01') },
    { id: 'ft:gpt-6-luna:example::abc123', created: created('11-15') },
  ]),
};
const pick = (status, task) => [status.tasks[task].mode, status.tasks[task].choice?.provider, status.tasks[task].choice?.model];
const openaiModel = (status, id) => status.providers.find(p => p.id === 'openai').models.find(m => m.id === id);

let handle;
before(async () => { handle = await openTestDb(); });
after(async () => { await handle?.close(); });

test('Automatic picks and tests the cheapest model for each task; a tie keeps the current model', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  await connectProvider(db, 'anthropic', keys.anthropic, { adapters });
  let status = await aiStatus(db);
  assert.deepEqual(pick(status, 'parse'), ['auto', 'anthropic', 'claude-haiku-5-5']);
  assert.deepEqual(pick(status, 'write'), ['auto', 'anthropic', 'claude-sonnet-5-5'], 'writing skips the small tier');
  assert.ok(status.tasks.parse.choice.testedAt);
  assert.deepEqual(world.tested, ['anthropic/claude-haiku-5-5', 'anthropic/claude-sonnet-5-5']);
  assert.equal(await db.collection('usage').countDocuments({ task: 'check' }), 2, 'test requests are recorded');
  // OpenAI's GPT-6 Luna and GPT-6.2 Sol cost the same as Haiku and Sonnet here: nothing moves, nothing is tested.
  assert.deepEqual(await connectProvider(db, 'openai', keys.openai, { adapters }), { ok: true, models: 2 });
  status = await aiStatus(db);
  assert.deepEqual([pick(status, 'parse')[2], pick(status, 'write')[2]], ['claude-haiku-5-5', 'claude-sonnet-5-5']);
  assert.equal(world.tested.length, 2);
  const hidden = status.providers.find(p => p.id === 'openai').models.filter(m => m.hidden).map(m => `${m.id}: ${m.hidden}`).sort();
  assert.deepEqual(hidden, ['ft:gpt-6-luna:example::abc123: fine-tuned', 'gpt-6.2-sol-2026-11-01: snapshot', 'text-embedding-3-small: not-text']);
});

test('a price you set wins; a move to a cheaper model leaves a notice until dismissed', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  await assert.rejects(updateAiChoices(db, { price: { provider: 'openai', model: 'gpt-6.2-sol', input: -1, output: 4 } }, { adapters }), /between/);
  await updateAiChoices(db, { price: { provider: 'openai', model: 'gpt-6.2-sol', input: 1, output: 4 } }, { adapters });
  // Model ids contain dots, so prices are a list rather than fields.
  assert.deepEqual((await db.collection('providers').findOne({ _id: 'openai' })).customPrices, [{ model: 'gpt-6.2-sol', input: 1, output: 4 }]);
  let status = await aiStatus(db);
  assert.equal(openaiModel(status, 'gpt-6.2-sol').priceSource, 'yours');
  assert.deepEqual(pick(status, 'write'), ['auto', 'openai', 'gpt-6.2-sol']);
  assert.deepEqual([status.tasks.write.notice.from.model, status.tasks.write.notice.to.model], ['claude-sonnet-5-5', 'gpt-6.2-sol']);
  assert.equal(status.tasks.parse.notice, null);
  assert.equal(world.tested.at(-1), 'openai/gpt-6.2-sol');
  await updateAiChoices(db, { dismissNotice: 'write' }, { adapters });
  assert.equal((await aiStatus(db)).tasks.write.notice, null);
  await updateAiChoices(db, { price: { provider: 'openai', model: 'gpt-6.2-sol', input: null } }, { adapters });
  status = await aiStatus(db);
  assert.equal(openaiModel(status, 'gpt-6.2-sol').priceSource, 'list');
  assert.deepEqual([pick(status, 'write')[2], status.tasks.write.notice], ['gpt-6.2-sol', null]);
});

test('without credit at one provider Automatic moves to the other; a hand-picked model is never swapped', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  world.anthropicCredit = false;
  const result = await runAiTask(db, { task: 'parse', prompt: 'Read this resume' }, { adapters });
  assert.deepEqual([result.provider, result.model], ['openai', 'gpt-6-luna']);
  assert.deepEqual(world.sent, ['anthropic/claude-haiku-5-5', 'openai/gpt-6-luna']);
  let status = await aiStatus(db);
  assert.equal(status.providers.find(p => p.id === 'anthropic').blocked.code, 'billing');
  assert.deepEqual(pick(status, 'parse'), ['auto', 'openai', 'gpt-6-luna']);
  assert.equal(await taskProblem(db, 'parse'), null);
  await updateAiChoices(db, { taskModels: { write: { provider: 'anthropic', model: 'claude-sonnet-5-5' } } }, { adapters });
  await assert.rejects(runAiTask(db, { task: 'write', prompt: 'Write a cover letter' }, { adapters }), err => err.status === 502 && err.code === 'billing');
  status = await aiStatus(db);
  assert.deepEqual(pick(status, 'write'), ['manual', 'anthropic', 'claude-sonnet-5-5']);
  await updateAiChoices(db, { taskModels: { write: 'auto' } }, { adapters });
  assert.deepEqual(pick(await aiStatus(db), 'write'), ['auto', 'openai', 'gpt-6.2-sol']);
});

test('the daily check updates prices, clears credit problems and moves back to the cheaper model', async t => {
  if (!handle) return t.skip('MongoDB is not running');
  const { db } = handle;
  world.anthropicCredit = true;
  // Today's list says GPT-6 Luna costs more, so Haiku is the cheapest reader again.
  const fetchList = async () => ({ checked: '2026-12-06', models: bundledModelList.models.map(m => (m.id === 'gpt-6-luna' ? { ...m, input: 0.2, output: 1 } : m)) });
  assert.equal(await refreshIfDue(db, { adapters, fetchList }), true);
  const status = await aiStatus(db);
  assert.equal(status.priceList.checked, '2026-12-06');
  assert.equal(openaiModel(status, 'gpt-6-luna').price.input, 0.2);
  assert.equal(status.providers.find(p => p.id === 'anthropic').blocked, null);
  assert.deepEqual(pick(status, 'parse'), ['auto', 'anthropic', 'claude-haiku-5-5']);
  assert.deepEqual([status.tasks.parse.notice.from.model, status.tasks.parse.notice.to.model], ['gpt-6-luna', 'claude-haiku-5-5']);
  assert.equal(await refreshIfDue(db, { adapters, fetchList }), false, 'once a day');
});
