import test from 'node:test';
import assert from 'node:assert/strict';
import { autoProblem, describeModels, factIndex, priceOverrides, rankCandidates, resolvePrice } from '../src/lib/server/models.js';
import { fetchPriceList, trimPriceList } from '../src/lib/server/price-list.js';

// The copy of the public list that ships with ObairGo.
const index = factIndex(null);
const none = new Map();

test('prices come from the user first, then Anthropic, then the public list', () => {
  assert.equal(resolvePrice('anthropic', 'claude-sonnet-5-5', none, index).source, 'built-in');
  assert.equal(resolvePrice('anthropic', 'claude-haiku-4-5-20251001', none, index).source, 'built-in', 'a dated copy has the price of its model');
  const sol = resolvePrice('openai', 'gpt-6.2-sol', none, index);
  assert.deepEqual([sol.source, sol.price.input, sol.price.output], ['list', 2, 10]);
  const own = priceOverrides({ prices: { 'gpt-old': { input: 1, output: 2 } }, customPrices: [{ model: 'gpt-6.2-sol', input: 1, output: 4 }, { model: 'gpt-bad', input: -1, output: 1 }] });
  assert.deepEqual([...own.keys()], ['gpt-old', 'gpt-6.2-sol']);
  assert.deepEqual(resolvePrice('openai', 'gpt-6.2-sol', own, index), { price: { input: 1, output: 4 }, source: 'yours' });
  assert.deepEqual(resolvePrice('openai', 'gpt-unknown', none, index), { price: null, source: null });
  // A list fetched today wins over the copy that ships with ObairGo.
  const fresh = factIndex({ models: [{ provider: 'openai', id: 'gpt-6.2-sol', input: 1.5, output: 9 }] });
  assert.equal(resolvePrice('openai', 'gpt-6.2-sol', none, fresh).price.input, 1.5);
});

test('the list hides fine-tuned, non-text and dated copies; Automatic also skips small, retiring and special models', () => {
  const listed = ['gpt-6.2-sol', 'gpt-6.2-sol-2026-11-01', 'ft:gpt-6-luna:example::abc123', 'text-embedding-3-small', 'gpt-6-luna', 'gpt-5', 'gpt-6-cyber', 'gpt-unknown'];
  const by = Object.fromEntries(describeModels('openai', listed.map(id => ({ id })), none, index).map(m => [m.id, m]));
  assert.deepEqual(listed.map(id => by[id].hidden), [null, 'snapshot', 'fine-tuned', 'not-text', null, null, null, null]);
  assert.deepEqual([by['gpt-6.2-sol'].pdf, by['gpt-6.2-sol'].json, by['gpt-6.2-sol'].reasoning], [true, true, true]);
  assert.equal(autoProblem('write', by['gpt-6.2-sol']), null);
  assert.equal(autoProblem('parse', by['gpt-6-luna']), null);
  assert.equal(autoProblem('write', by['gpt-6-luna']), 'small');
  assert.equal(autoProblem('write', by['gpt-5']), 'retiring');
  assert.equal(autoProblem('write', by['gpt-6-cyber']), 'special');
  assert.equal(autoProblem('write', by['gpt-unknown']), 'no-price');
  assert.equal(autoProblem('write', by['gpt-6.2-sol-2026-11-01']), 'hidden');
  assert.equal(autoProblem('parse', { ...by['gpt-6.2-sol'], json: null }), 'abilities', 'reading needs PDF input and JSON output');
});

test('Automatic ranks by the cost of a usual request; ties go to the newer model, then provider order', () => {
  const anthropic = describeModels('anthropic', [{ id: 'claude-haiku-5-5', created: 5 }, { id: 'claude-sonnet-5-5', created: 5 }, { id: 'claude-opus-5-5', created: 5 }], none, index);
  const openai = describeModels('openai', [{ id: 'gpt-6.2-sol', created: 5 }, { id: 'gpt-6.1-terra', created: 4 }], none, index);
  const write = rankCandidates('write', [...openai, ...anthropic]);
  assert.deepEqual(write.map(m => m.id), ['claude-sonnet-5-5', 'gpt-6.2-sol', 'claude-opus-5-5']);
  assert.equal(write[0].cost, 0.038);
  assert.deepEqual(rankCandidates('parse', [...openai, ...anthropic]).map(m => m.id), ['claude-haiku-5-5', 'gpt-6.1-terra', 'claude-sonnet-5-5', 'gpt-6.2-sol', 'claude-opus-5-5']);
  const newer = { ...openai[0], created: 9 };
  assert.equal(rankCandidates('write', [anthropic[1], newer])[0].id, 'gpt-6.2-sol');
});

test('the public price list is trimmed to OpenAI and Anthropic, per million tokens, and odd values are dropped', async () => {
  const raw = {
    sample_spec: { litellm_provider: 'one of the providers', input_cost_per_token: 0 },
    'gpt-test-1': { litellm_provider: 'openai', mode: 'chat', input_cost_per_token: 0.000002, output_cost_per_token: 0.00001, cache_read_input_token_cost: 2e-7, input_cost_per_token_above_272k_tokens: 0.000004, output_cost_per_token_above_272k_tokens: 0.000015, max_output_tokens: 128000, supports_pdf_input: true, supports_response_schema: true, supports_reasoning: true, deprecation_date: '2027-01-01' },
    'openai/gpt-test-1': { litellm_provider: 'openai', input_cost_per_token: 1, output_cost_per_token: 1 },
    'gemini-test': { litellm_provider: 'gemini', input_cost_per_token: 1e-6, output_cost_per_token: 1e-6 },
    'claude-test<b>': { litellm_provider: 'anthropic', input_cost_per_token: 1e-6, output_cost_per_token: 1e-6 },
    'gpt-odd': { litellm_provider: 'openai', input_cost_per_token: 'free', output_cost_per_token: 1e-6, supports_pdf_input: 'yes', deprecation_date: 'soon', max_output_tokens: -1 },
    ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`claude-filler-${i}`, { litellm_provider: 'anthropic', input_cost_per_token: 1e-6, output_cost_per_token: 5e-6 }])),
  };
  const list = trimPriceList(raw, '2026-12-05');
  assert.equal(list.models.length, 11);
  assert.deepEqual(list.models.find(m => m.id === 'gpt-test-1'), { provider: 'openai', id: 'gpt-test-1', mode: 'chat', input: 2, output: 10, cacheRead: 0.2, longPrompt: { above: 272000, input: 4, output: 15 }, maxOutput: 128000, pdf: true, json: true, reasoning: true, deprecated: '2027-01-01' });
  assert.deepEqual(list.models.find(m => m.id === 'gpt-odd'), { provider: 'openai', id: 'gpt-odd' });
  assert.throws(() => trimPriceList({ 'gpt-a': { litellm_provider: 'openai' } }, 'x'), /too few/);
  assert.throws(() => trimPriceList([], 'x'), /expected format/);
  const fetched = await fetchPriceList({ now: new Date('2026-12-05T08:00:00Z'), fetchImpl: async () => new Response(JSON.stringify(raw)) });
  assert.deepEqual([fetched.checked, fetched.models.length], ['2026-12-05', 11]);
  await assert.rejects(fetchPriceList({ fetchImpl: async () => new Response('unavailable', { status: 503 }) }), /503/);
});
