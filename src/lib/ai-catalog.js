// Shared by the browser and the local server: providers, AI tasks and Anthropic's prices.
// Nothing here is secret.

export const providers = {
  anthropic: { id: 'anthropic', name: 'Anthropic', initial: 'A', keysUrl: 'https://console.anthropic.com/settings/keys', billingUrl: 'https://console.anthropic.com/settings/billing' },
  openai: { id: 'openai', name: 'OpenAI', initial: 'O', keysUrl: 'https://platform.openai.com/api-keys', billingUrl: 'https://platform.openai.com/settings/organization/billing' },
};
export const providerIds = Object.keys(providers);

// D19: each task group has its own model. By default each uses "Automatic (cheapest)" (D55, D58):
// reading takes the cheapest model that reads PDFs and returns JSON, writing the cheapest of the good-quality tier.
// The typical sizes rank models by the cost of one usual request.
export const aiTasks = [
  { id: 'parse', label: 'Reading and analysis', short: 'Reading', description: 'Resume parsing, reading job posts and keyword matching', effort: 'low', maxTokens: 16000, typicalInputTokens: 6000, typicalOutputTokens: 2000 },
  { id: 'write', label: 'Writing', short: 'Writing', description: 'Tailored resume, cover letter and email draft', effort: 'high', maxTokens: 32000, typicalInputTokens: 4000, typicalOutputTokens: 3000 },
];
export const taskIds = aiTasks.map(t => t.id);

// US dollars per million tokens, from Anthropic's price list (checked 2026-11-03). These come before the
// public list (D54). Cache reads and writes are estimated at 0.1x and 1.25x the input price unless listed.
export const pricesChecked = '2026-11-03';
export const anthropicPrices = {
  'claude-fable-5-2': { input: 8, output: 40, cacheRead: 0.2 },
  'claude-mythos-5-2': { input: 8, output: 40, cacheRead: 0.2 },
  'claude-fable-5-1': { input: 10, output: 50, cacheRead: 0.25 },
  'claude-mythos-5-1': { input: 10, output: 50, cacheRead: 0.25 },
  'claude-fable-5': { input: 10, output: 50 },
  'claude-mythos-5': { input: 10, output: 50 },
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2 },
  'claude-opus-5': { input: 5, output: 25 },
  'claude-opus-4-8': { input: 5, output: 25 },
  'claude-opus-4-7': { input: 5, output: 25 },
  'claude-opus-4-6': { input: 5, output: 25 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-sonnet-5': { input: 2, output: 10 },
  'claude-sonnet-4-6': { input: 3, output: 15 },
  // Prompts above 100K tokens cost $0.50 / $2.50.
  'claude-haiku-5-5': { input: 0.1, output: 0.5, longPrompt: { above: 100000, input: 0.5, output: 2.5 } },
  'claude-haiku-4-5': { input: 1, output: 5 },
};

// A price the user typed for a model (D40, D54): two numbers in dollars per million tokens.
export function validPrice(value) {
  if (value?.input === null || value?.input === '' || value?.output === null || value?.output === '') return null;
  const input = Number(value?.input); const output = Number(value?.output);
  return Number.isFinite(input) && Number.isFinite(output) && input >= 0 && output >= 0 && input <= 1000 && output <= 1000 ? { input, output } : null;
}

// Estimated cost in dollars, or null when the model has no known price.
export function estimateCostUsd(price, usage) {
  if (!price) return null;
  const input = usage.inputTokens || 0; const output = usage.outputTokens || 0;
  const cacheWrite = usage.cacheWriteTokens || 0; const cacheRead = usage.cacheReadTokens || 0;
  const long = price.longPrompt && input + cacheWrite + cacheRead > price.longPrompt.above ? price.longPrompt : null;
  const inRate = long ? long.input : price.input; const outRate = long ? long.output : price.output;
  const readRate = price.cacheRead ?? inRate * 0.1;
  const writeRate = price.cacheWrite ?? inRate * 1.25;
  return (input * inRate + output * outRate + cacheWrite * writeRate + cacheRead * readRate) / 1e6;
}

// D21: warn near the monthly limit, never block. 'none' means no limit is set.
export const warnAt = 0.8;
export function limitLevel(spentUsd, limitUsd) {
  if (!Number.isFinite(limitUsd) || limitUsd <= 0) return { level: 'none', percent: null };
  const percent = Math.round((spentUsd / limitUsd) * 100);
  return { level: spentUsd >= limitUsd ? 'over' : spentUsd >= limitUsd * warnAt ? 'near' : 'ok', percent };
}

export function monthKey(date = new Date()) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`; }

// Estimates are small (a resume costs about $0.002), so they keep three decimals.
export function formatEstimate(value) {
  if (!Number.isFinite(value)) return '';
  if (value < 0.001) return 'less than $0.001';
  return value < 0.01 ? `$${value.toFixed(3)}` : `$${value.toFixed(2)}`;
}

// A per-million-token price: "$0.10", "$2.00", "$0.075".
export function formatRate(value) {
  if (!Number.isFinite(value)) return '—';
  const three = value.toFixed(3);
  return `$${three.endsWith('0') ? value.toFixed(2) : three}`;
}

export function formatUsd(value) {
  if (!Number.isFinite(value)) return '—';
  if (value > 0 && value < 0.01) return '< $0.01';
  return `$${value.toFixed(2)}`;
}
