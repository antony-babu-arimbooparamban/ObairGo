import { aiTasks, anthropicPrices, estimateCostUsd, providerIds, validPrice } from '../ai-catalog.js';
import { bundledModelList } from './model-list.js';

// What ObairGo knows about each model a key can use (D53–D62): its price, what it can do, whether the list
// shows it (D57) and whether Automatic may pick it for a task (D55). Pure functions, no database.

// Dated copies of a model: "-2025-08-07", "-20251001", "-0613".
const SNAPSHOT = /-(\d{4}-\d{2}-\d{2}|\d{8}|\d{4})$/;
export const baseModelId = id => id.replace(SNAPSHOT, '');

// Models that do not write text, or need tools ObairGo does not offer. Used when the public list does not say.
const NOT_TEXT = /(embedding|tts|whisper|dall-e|moderation|transcri|audio|realtime|image|sora|search|deep-research|computer-use|instruct|babbage|davinci|container)/i;
// Special-purpose or moving targets that Automatic leaves alone (the user can still choose them).
const SPECIAL = /(codex|cyber|healthcare|law|rosalind|daybreak|preview|latest|-pro(-|$)|exp)/i;
// Writing uses the good-quality tier (D55), Sonnet and GPT Sol class and up: not the small models (Haiku, mini,
// nano, GPT Luna and Terra), not older generations.
const SMALL = /(haiku|mini|nano|luna|terra|lite|flash)/i;
const LEGACY = /^(gpt-3\.5|gpt-4(-|$)|gpt-4-turbo|claude-(2|3|instant)|o1)/i;

// Facts from the public list: the copy fetched today wins over the copy that ships with ObairGo.
export function factIndex(onlineList) {
  const index = new Map();
  for (const list of [bundledModelList, onlineList]) for (const row of list?.models || []) index.set(`${row.provider}/${row.id}`, row);
  return index;
}
const listFacts = (index, provider, id) => index.get(`${provider}/${id}`) || index.get(`${provider}/${baseModelId(id)}`) || null;

function listPrice(row) {
  const price = { input: row.input, output: row.output };
  for (const key of ['cacheRead', 'cacheWrite', 'longPrompt']) if (row[key] !== undefined) price[key] = row[key];
  return price;
}

// Price order (D54): the user's own price, Anthropic's published price, then the public list.
export function resolvePrice(provider, id, overrides, index) {
  const own = overrides.get(id);
  if (own) return { price: own, source: 'yours' };
  if (provider === 'anthropic') {
    const official = anthropicPrices[id] || anthropicPrices[baseModelId(id)];
    if (official) return { price: official, source: 'built-in' };
  }
  const row = listFacts(index, provider, id);
  if (row && Number.isFinite(row.input) && Number.isFinite(row.output)) return { price: listPrice(row), source: 'list' };
  return { price: null, source: null };
}

// The user's prices: `customPrices` entries, plus flat entries kept from the earlier `prices` object.
export function priceOverrides(record) {
  const map = new Map();
  for (const [model, value] of Object.entries(record?.prices || {})) { const price = validPrice(value); if (price) map.set(model, price); }
  for (const row of record?.customPrices || []) { const price = validPrice(row); if (price && typeof row.model === 'string') map.set(row.model, price); }
  return map;
}

// One provider's models as the app uses them. `models` is what the provider's API listed.
export function describeModels(provider, models, overrides, index) {
  const ids = new Set(models.map(m => m.id));
  return models.map(m => {
    const row = listFacts(index, provider, m.id) || {};
    const { price, source } = resolvePrice(provider, m.id, overrides, index);
    const base = baseModelId(m.id);
    let hidden = null;
    if (m.id.startsWith('ft:')) hidden = 'fine-tuned';
    else if ((row.mode && !['chat', 'responses'].includes(row.mode)) || NOT_TEXT.test(m.id)) hidden = 'not-text';
    else if (base !== m.id && ids.has(base)) hidden = 'snapshot';
    return {
      provider, id: m.id, name: m.name || m.id, created: Number(m.created) || 0,
      // Anthropic says what each model supports; for OpenAI the public list does.
      effort: m.effort === true, reasoning: provider === 'openai' && row.reasoning === true,
      pdf: typeof m.pdf === 'boolean' ? m.pdf : row.pdf ?? null,
      json: typeof m.json === 'boolean' ? m.json : row.json ?? null,
      maxOutput: Number(m.maxOutput) || row.maxOutput || null,
      price, priceSource: source, deprecated: row.deprecated || null, hidden,
    };
  });
}

// Why Automatic does not pick a model for a task, or null when it may.
export function autoProblem(taskId, m) {
  if (m.hidden) return 'hidden';
  if (!m.price) return 'no-price';
  if (m.deprecated) return 'retiring';
  if (SPECIAL.test(m.id)) return 'special';
  if (taskId === 'parse' && (m.pdf !== true || m.json !== true)) return 'abilities';
  if (taskId === 'write' && (SMALL.test(m.id) || LEGACY.test(m.id))) return 'small';
  return null;
}

// The cost of one usual request for the task, used to rank models.
export function typicalCost(taskId, price) {
  const task = aiTasks.find(t => t.id === taskId);
  return estimateCostUsd(price, { inputTokens: task.typicalInputTokens, outputTokens: task.typicalOutputTokens });
}

// Models Automatic may use for a task, cheapest first. Ties go to the newer model, then provider order.
export function rankCandidates(taskId, models) {
  return models.filter(m => !autoProblem(taskId, m))
    .map(m => ({ ...m, cost: typicalCost(taskId, m.price) }))
    .sort((a, b) => a.cost - b.cost || b.created - a.created || providerIds.indexOf(a.provider) - providerIds.indexOf(b.provider) || a.id.localeCompare(b.id));
}
