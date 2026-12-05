import { aiTasks, defaultModels, estimateCostUsd, limitLevel, monthKey, priceFor, providerIds, providers, taskIds, validPrice } from '../ai-catalog.js';
import { adapters as defaultAdapters, ProviderError } from './ai-providers.js';
import { HttpError } from './http.js';
import { decryptSecret, encryptSecret, getSecretKey, keyHint } from './secret.js';

const AI = 'ai';
const isProvider = id => providerIds.includes(id);

async function aiSettings(db) { return (await db.collection('settings').findOne({ _id: AI })) || {}; }
async function providerRecords(db) { return new Map((await db.collection('providers').find().toArray()).map(p => [p._id, p])); }

// The model each task uses: the user's choice when it is still available, otherwise the Anthropic default (D38).
export function resolveTaskModel(task, settings, records) {
  const chosen = settings.taskModels?.[task];
  const usable = (provider, model) => { const record = records.get(provider); return record?.key && record.models?.some(m => m.id === model); };
  if (chosen && usable(chosen.provider, chosen.model)) return { provider: chosen.provider, model: chosen.model, source: 'chosen' };
  const fallback = defaultModels.anthropic[task];
  if (usable('anthropic', fallback)) return { provider: 'anthropic', model: fallback, source: 'default' };
  return null;
}

// Provider status for the browser. The key itself never leaves the server, only its last four characters.
export async function aiStatus(db) {
  const [settings, records] = await Promise.all([aiSettings(db), providerRecords(db)]);
  return {
    providers: providerIds.map(id => {
      const record = records.get(id) || {};
      return { id, connected: Boolean(record.key), keyHint: record.keyHint || '', checkedAt: record.checkedAt || null, error: record.error || '', models: (record.models || []).map(({ id: modelId, name }) => ({ id: modelId, name })) };
    }),
    taskModels: Object.fromEntries(taskIds.map(task => [task, resolveTaskModel(task, settings, records)])),
    prices: { openai: records.get('openai')?.prices || {} },
  };
}

function cleanKey(value) {
  const key = typeof value === 'string' ? value.trim() : '';
  if (key.length < 20 || key.length > 400 || /\s/.test(key)) throw new HttpError(400, 'Paste the whole API key, without spaces.');
  return key;
}

// Tests a key by listing its models (no tokens are used). A new key is saved, encrypted, only after it works.
export async function connectProvider(db, id, apiKey, { adapters = defaultAdapters, now = new Date() } = {}) {
  if (!isProvider(id)) throw new HttpError(404, 'Unknown AI provider.');
  const col = db.collection('providers');
  const secret = await getSecretKey();
  let key;
  if (apiKey !== undefined && apiKey !== null && apiKey !== '') key = cleanKey(apiKey);
  else {
    const record = await col.findOne({ _id: id });
    if (!record?.key) throw new HttpError(400, `Paste your ${providers[id].name} API key first.`);
    key = decryptSecret(record.key, secret, id);
  }
  try {
    const models = (await adapters[id].listModels(key)).slice(0, 500);
    if (!models.length) throw new ProviderError(`${providers[id].name} returned no models for this key.`);
    const update = { models, checkedAt: now, error: '' };
    if (apiKey) Object.assign(update, { key: encryptSecret(key, secret, id), keyHint: keyHint(key), savedAt: now });
    await col.updateOne({ _id: id }, { $set: update }, { upsert: true });
    return { ok: true, models: models.length };
  } catch (err) {
    if (!(err instanceof ProviderError)) throw err;
    // A failed new key is not saved. A saved key that stops working keeps its error for the Connectors page.
    if (!apiKey) await col.updateOne({ _id: id }, { $set: { error: err.message, checkedAt: now } });
    throw new HttpError(400, err.message, err.code);
  }
}

export async function disconnectProvider(db, id) {
  if (!isProvider(id)) throw new HttpError(404, 'Unknown AI provider.');
  await db.collection('providers').updateOne({ _id: id }, { $unset: { key: '', keyHint: '', models: '', error: '', checkedAt: '' } });
  // Task choices for this provider fall back to the defaults.
  const unset = Object.fromEntries(taskIds.map(task => [`taskModels.${task}`, '']));
  const settings = await aiSettings(db);
  const stale = Object.keys(unset).filter(path => settings.taskModels?.[path.split('.')[1]]?.provider === id);
  if (stale.length) await db.collection('settings').updateOne({ _id: AI }, { $unset: Object.fromEntries(stale.map(path => [path, ''])) });
}

// Saves task model choices and OpenAI prices (D19, D40).
export async function updateAiChoices(db, body) {
  const records = await providerRecords(db);
  if (body?.taskModels && typeof body.taskModels === 'object') {
    const set = {}; const unset = {};
    for (const task of taskIds) {
      if (!(task in body.taskModels)) continue;
      const choice = body.taskModels[task];
      if (choice === null) { unset[`taskModels.${task}`] = ''; continue; }
      if (!isProvider(choice?.provider) || typeof choice.model !== 'string' || !records.get(choice.provider)?.models?.some(m => m.id === choice.model)) throw new HttpError(400, 'Choose a model from a connected provider.');
      set[`taskModels.${task}`] = { provider: choice.provider, model: choice.model };
    }
    const update = { ...(Object.keys(set).length ? { $set: set } : {}), ...(Object.keys(unset).length ? { $unset: unset } : {}) };
    if (Object.keys(update).length) await db.collection('settings').updateOne({ _id: AI }, update, { upsert: true });
  }
  if (body?.price && typeof body.price === 'object') {
    const { model } = body.price;
    if (typeof model !== 'string' || !records.get('openai')?.models?.some(m => m.id === model)) throw new HttpError(400, 'Choose an OpenAI model from your list.');
    const price = body.price.input === null ? null : validPrice(body.price);
    if (body.price.input !== null && !price) throw new HttpError(400, 'Enter prices between $0 and $1,000 per million tokens.');
    await db.collection('providers').updateOne({ _id: 'openai' }, price ? { $set: { [`prices.${model}`]: price } } : { $unset: { [`prices.${model}`]: '' } });
  }
}

// D21/D41: the monthly limit is optional and only warns.
export async function setMonthlyLimit(db, value) {
  if (value === null) { await db.collection('settings').updateOne({ _id: AI }, { $unset: { monthlyLimitUsd: '' } }, { upsert: true }); return; }
  const limit = Number(value);
  if (!Number.isFinite(limit) || limit <= 0 || limit > 100000) throw new HttpError(400, 'Enter a monthly limit between $0.01 and $100,000, or clear it.');
  await db.collection('settings').updateOne({ _id: AI }, { $set: { monthlyLimitUsd: Math.round(limit * 100) / 100 } }, { upsert: true });
}

export async function usageSummary(db, now = new Date()) {
  const month = monthKey(now);
  const [settings, rows] = await Promise.all([aiSettings(db), db.collection('usage').find({ month }).toArray()]);
  const byTask = Object.fromEntries(taskIds.map(task => [task, { calls: 0, inputTokens: 0, outputTokens: 0, costUsd: 0, unpriced: 0 }]));
  const total = { calls: 0, inputTokens: 0, outputTokens: 0, costUsd: 0, unpriced: 0 };
  for (const row of rows) {
    for (const bucket of [total, byTask[row.task]].filter(Boolean)) {
      bucket.calls += 1; bucket.inputTokens += row.inputTokens + row.cacheWriteTokens + row.cacheReadTokens; bucket.outputTokens += row.outputTokens;
      if (Number.isFinite(row.costUsd)) bucket.costUsd += row.costUsd; else bucket.unpriced += 1;
    }
  }
  const limitUsd = Number.isFinite(settings.monthlyLimitUsd) ? settings.monthlyLimitUsd : null;
  return { month, ...total, byTask, limitUsd, ...limitLevel(total.costUsd, limitUsd) };
}

async function taskContext(db, task) {
  const config = aiTasks.find(t => t.id === task);
  if (!config) throw new HttpError(400, 'Unknown AI task.');
  const [settings, records] = await Promise.all([aiSettings(db), providerRecords(db)]);
  const choice = resolveTaskModel(task, settings, records);
  if (!choice) throw new HttpError(400, `Connect an AI provider and choose a model for ${config.label.toLowerCase()} in Connectors.`, 'no-model');
  const record = records.get(choice.provider);
  const apiKey = decryptSecret(record.key, await getSecretKey(), choice.provider);
  const info = record.models.find(m => m.id === choice.model) || {};
  return { config, choice, apiKey, info, price: priceFor(choice.provider, choice.model, record.prices), effort: info.effort === true ? config.effort : undefined };
}

// D21: an estimate shown before generating. Output size is the task's usual length, so it is approximate.
export async function estimateTask(db, { task, system = '', prompt }, { adapters = defaultAdapters } = {}) {
  const { config, choice, apiKey, price } = await taskContext(db, task);
  const inputTokens = await adapters[choice.provider].countTokens(apiKey, { model: choice.model, system, prompt });
  const costUsd = estimateCostUsd(price, { inputTokens, outputTokens: config.typicalOutputTokens });
  const summary = await usageSummary(db);
  return { ...choice, inputTokens, outputTokens: config.typicalOutputTokens, costUsd, ...limitLevel(summary.costUsd + (costUsd || 0), summary.limitUsd) };
}

// The ways to send one request, best first. A PDF goes to the model itself when it can read files (D48);
// otherwise `textPrompt` (the extracted text) is sent. The last way asks for JSON without the schema: a model can
// reject a schema even when it lists JSON support, and a rejected request (400) is not billed.
export function requestPlan({ prompt, file, textPrompt, schema }, info = {}) {
  const json = schema && info.json !== false ? schema : null;
  const plan = [];
  if (file && info.pdf !== false) plan.push({ file, prompt, schema: json });
  if (file && textPrompt) plan.push({ file: null, prompt: textPrompt, schema: json });
  if (!file) plan.push({ file: null, prompt, schema: json });
  if (json && plan.length) plan.push({ ...plan[plan.length - 1], schema: null });
  return plan;
}

// Runs one AI task and records its usage. Generation is never blocked by the limit (D21).
export async function runAiTask(db, { task, system = '', prompt, jobId = null, file = null, textPrompt = null, schema = null }, { adapters = defaultAdapters, now = new Date() } = {}) {
  if (typeof prompt !== 'string' || !prompt.trim()) throw new HttpError(400, 'Nothing to send to the AI.');
  const { config, choice, apiKey, price, effort, info } = await taskContext(db, task);
  const plan = requestPlan({ prompt, file, textPrompt, schema }, info);
  if (!plan.length) throw new HttpError(400, 'The model chosen for reading cannot open PDF files, and this PDF has no text to send instead. Choose a Claude model for reading in Connectors, or upload a DOCX.', 'no-pdf');
  let result; let used;
  for (const [i, attempt] of plan.entries()) {
    try { result = await adapters[choice.provider].generate(apiKey, { model: choice.model, system, prompt: attempt.prompt, maxTokens: config.maxTokens, effort, file: attempt.file, schema: attempt.schema }); used = attempt; break; }
    catch (err) {
      // A rejected request (400) is not billed, so the next way is tried.
      if (err instanceof ProviderError && err.code === 'bad-request' && i < plan.length - 1) continue;
      if (err instanceof ProviderError) throw new HttpError(502, err.message, err.code);
      throw err;
    }
  }
  // Fallbacks can serve the request with another model; its price is used when known.
  const servedPrice = priceFor(choice.provider, result.model, (await providerRecords(db)).get(choice.provider)?.prices) || price;
  const costUsd = estimateCostUsd(servedPrice, result.usage);
  await db.collection('usage').insertOne({ at: now, month: monthKey(now), task, provider: choice.provider, model: result.model, requestedModel: choice.model, jobId, ...result.usage, costUsd });
  const summary = await usageSummary(db, now);
  return { text: result.text, truncated: result.truncated, model: result.model, usedFile: Boolean(used.file), usage: result.usage, costUsd, limit: { level: summary.level, percent: summary.percent, spentUsd: summary.costUsd, limitUsd: summary.limitUsd } };
}

// For "costs about $X" before anything is sent (D46): the task's model and the cost of a usual request.
export async function taskPreview(db, task, { inputTokens, outputTokens }) {
  const [settings, records] = await Promise.all([aiSettings(db), providerRecords(db)]);
  const choice = resolveTaskModel(task, settings, records);
  if (!choice) return null;
  const record = records.get(choice.provider);
  const name = record.models.find(m => m.id === choice.model)?.name || choice.model;
  return { provider: choice.provider, model: choice.model, name, costUsd: estimateCostUsd(priceFor(choice.provider, choice.model, record.prices), { inputTokens, outputTokens }) };
}
