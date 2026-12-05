import { aiTasks, estimateCostUsd, limitLevel, monthKey, providerIds, providers, taskIds, validPrice } from '../ai-catalog.js';
import { adapters as defaultAdapters, ProviderError } from './ai-providers.js';
import { HttpError } from './http.js';
import { bundledModelList } from './model-list.js';
import { describeModels, factIndex, priceOverrides, rankCandidates } from './models.js';
import { fetchPriceList } from './price-list.js';
import { decryptSecret, encryptSecret, getSecretKey, keyHint } from './secret.js';

// AI providers, the model for each task, usage and limits.
// Each task runs on "Automatic (cheapest)" unless the user picks a model (D58). Automatic tests a model with a
// tiny request before using it (D60), moves to the other provider when an account has no credit or lacks a
// permission (D56), and moves to a cheaper model when one appears, with a notice (D59).

const AI = 'ai';
const PRICE_LIST = 'price-list';
const DAY = 24 * 60 * 60 * 1000;
// Errors that belong to the account, not to one model.
const ACCOUNT_CODES = new Set(['billing', 'permission', 'auth']);
export const isAccountProblem = code => ACCOUNT_CODES.has(code);
const isProvider = id => providerIds.includes(id);
const keyOf = choice => `${choice.provider}/${choice.model}`;

async function aiSettings(db) { return (await db.collection('settings').findOne({ _id: AI })) || {}; }
async function providerRecords(db) { return new Map((await db.collection('providers').find().toArray()).map(p => [p._id, p])); }

// Everything a decision needs, read once.
async function loadState(db) {
  const [settings, records, list] = await Promise.all([aiSettings(db), providerRecords(db), db.collection('settings').findOne({ _id: PRICE_LIST })]);
  const index = factIndex(list);
  const models = new Map(providerIds.map(id => {
    const record = records.get(id);
    return [id, record?.key ? describeModels(id, record.models || [], priceOverrides(record), index) : []];
  }));
  return { settings, records, list, models };
}

const findModel = (state, provider, model) => state.models.get(provider)?.find(m => m.id === model) || null;
const isBlocked = (state, provider) => Boolean(state.records.get(provider)?.blocked);
const hasFailed = (state, provider, model) => (state.records.get(provider)?.failed || []).some(f => f.model === model);

function candidatesFor(state, task) {
  const pool = providerIds.filter(id => !isBlocked(state, id)).flatMap(id => state.models.get(id).filter(m => !hasFailed(state, id, m.id)));
  return rankCandidates(task, pool);
}

const choiceOf = (m, extra) => ({ provider: m.provider, model: m.id, name: m.name, price: m.price, ...extra });

// The model a task uses now, without sending anything. A hand-picked model is used while the key lists it.
// Automatic uses its tested choice while that is still a candidate; otherwise the cheapest candidate, untested.
function resolveChoice(state, task) {
  const manual = state.settings.taskModels?.[task];
  const picked = manual && findModel(state, manual.provider, manual.model);
  if (picked) return choiceOf(picked, { mode: 'manual' });
  const candidates = candidatesFor(state, task);
  const auto = state.settings.auto?.[task];
  const kept = auto && candidates.find(c => c.provider === auto.provider && c.id === auto.model);
  if (kept) return choiceOf(kept, { mode: 'auto', tested: true, testedAt: auto.testedAt || null });
  return candidates[0] ? choiceOf(candidates[0], { mode: 'auto', tested: false }) : null;
}

// Why a task has no model, in words the user can act on.
function noModelProblem(state, task) {
  const label = aiTasks.find(t => t.id === task).label.toLowerCase();
  const connected = providerIds.filter(id => state.records.get(id)?.key);
  if (!connected.length) return { reason: 'none', message: 'Connect an AI provider in Connectors.' };
  const blocked = connected.filter(id => isBlocked(state, id));
  if (blocked.length === connected.length) return { reason: 'blocked', message: `No AI model can run right now. ${blocked.map(id => state.records.get(id).blocked.message).join(' ')}` };
  return { reason: 'unsuitable', message: `No connected model can do ${label} automatically. Choose a model for ${label} in Connectors, or set a price for one.` };
}

async function recordUsage(db, { task, provider, model, requestedModel, jobId = null, usage, price, now }) {
  const costUsd = estimateCostUsd(price, usage);
  await db.collection('usage').insertOne({ at: now, month: monthKey(now), task, provider, model, requestedModel, jobId, ...usage, costUsd });
  return costUsd;
}

async function blockProvider(db, provider, err, now) {
  await db.collection('providers').updateOne({ _id: provider }, { $set: { blocked: { code: err.code, message: err.message, at: now } } });
}
async function markFailed(db, provider, model, err, now) {
  await db.collection('providers').updateOne({ _id: provider }, { $push: { failed: { $each: [{ model, code: err.code, message: err.message, at: now }], $slice: -50 } } });
}

// D60: a few tokens to check the key, the credit and the model. Returns the provider's error, or null when it works.
// A 400 here is not held against the model: the real request has its own fallbacks.
async function testModel(db, state, candidate, { adapters, now }) {
  const adapter = adapters[candidate.provider];
  if (typeof adapter?.test !== 'function') return null;
  const apiKey = decryptSecret(state.records.get(candidate.provider).key, await getSecretKey(), candidate.provider);
  try {
    const result = await adapter.test(apiKey, { model: candidate.id, reasoning: candidate.reasoning });
    await recordUsage(db, { task: 'check', provider: candidate.provider, model: result.model || candidate.id, requestedModel: candidate.id, usage: result.usage, price: candidate.price, now });
    return null;
  } catch (err) {
    if (!(err instanceof ProviderError)) throw err;
    if (err.code === 'bad-request') { console.warn(`[ObairGo] Test request for ${candidate.id} was refused (400); the model is used anyway.`); return null; }
    return err;
  }
}

// Picks and tests the cheapest working model for a task, and saves it. With `notify`, a move to a cheaper
// model leaves a notice for the Connectors page (D59). Connection and rate-limit errors are thrown: try later.
async function chooseAutomatic(db, task, { adapters, now, notify = false }) {
  const state = await loadState(db);
  const current = state.settings.auto?.[task] || null;
  const ranked = candidatesFor(state, task);
  const currentModel = current && ranked.find(c => c.provider === current.provider && c.id === current.model);
  // At the same cost the current model stays, so a tie does not cause a test request and a switch.
  const candidates = currentModel ? [...ranked].sort((a, b) => a.cost - b.cost || (b === currentModel) - (a === currentModel)) : ranked;
  // Models already chosen by Automatic are known to work.
  const working = new Set(taskIds.map(t => state.settings.auto?.[t]).filter(Boolean).map(keyOf));
  const blocked = new Set();
  for (const candidate of candidates) {
    const key = `${candidate.provider}/${candidate.id}`;
    if (blocked.has(candidate.provider)) continue;
    if (!working.has(key)) {
      const error = await testModel(db, state, candidate, { adapters, now });
      if (error && ACCOUNT_CODES.has(error.code)) { blocked.add(candidate.provider); await blockProvider(db, candidate.provider, error, now); continue; }
      if (error && error.code === 'model') { await markFailed(db, candidate.provider, candidate.id, error, now); continue; }
      if (error) throw error;
    }
    const same = current && keyOf(current) === key;
    const next = { provider: candidate.provider, model: candidate.id, testedAt: same ? current.testedAt || now : now };
    const set = { [`auto.${task}`]: next };
    if (notify && currentModel && !same && candidate.cost < currentModel.cost) {
      set[`notices.${task}`] = { from: { provider: current.provider, model: current.model, name: currentModel.name }, to: { provider: candidate.provider, model: candidate.id, name: candidate.name }, at: now };
    }
    await db.collection('settings').updateOne({ _id: AI }, { $set: set }, { upsert: true });
    return next;
  }
  await db.collection('settings').updateOne({ _id: AI }, { $unset: { [`auto.${task}`]: '' } }, { upsert: true });
  return null;
}

// Re-runs Automatic for every task without a hand-picked model. Problems are logged, not thrown.
async function refreshAutomatic(db, { adapters, now, notify }) {
  const settings = await aiSettings(db);
  for (const task of taskIds) {
    if (settings.taskModels?.[task]) continue;
    try { await chooseAutomatic(db, task, { adapters, now, notify }); }
    catch (err) { if (!(err instanceof ProviderError)) throw err; console.warn(`[ObairGo] Automatic model choice for ${task} postponed: ${err.message}`); }
  }
}

async function listAllModels(adapter, apiKey) { return (await adapter.listModels(apiKey)).slice(0, 500); }

// Provider status for the browser. The key itself never leaves the server, only its last four characters.
export async function aiStatus(db) {
  const state = await loadState(db);
  const publicModel = m => ({ id: m.id, name: m.name, price: m.price ? { input: m.price.input, output: m.price.output } : null, priceSource: m.priceSource, pdf: m.pdf, json: m.json, hidden: m.hidden });
  return {
    providers: providerIds.map(id => {
      const record = state.records.get(id) || {};
      const blocked = record.blocked ? { code: record.blocked.code, message: record.blocked.message, at: record.blocked.at } : null;
      return { id, connected: Boolean(record.key), keyHint: record.keyHint || '', checkedAt: record.checkedAt || null, error: record.error || '', blocked, models: state.models.get(id).map(publicModel) };
    }),
    tasks: Object.fromEntries(taskIds.map(task => {
      const choice = resolveChoice(state, task);
      const automatic = choice?.mode === 'auto' ? choice : candidatesFor(state, task)[0] || null;
      const brief = c => c && { provider: c.provider, model: c.model ?? c.id, name: c.name, price: c.price ? { input: c.price.input, output: c.price.output } : null };
      return [task, {
        mode: choice?.mode || 'auto',
        choice: choice ? { ...brief(choice), testedAt: choice.testedAt || null } : null,
        automatic: brief(automatic),
        notice: state.settings.notices?.[task] || null,
        problem: choice ? null : noModelProblem(state, task).message,
      }];
    })),
    priceList: { checked: state.list?.checked || bundledModelList.checked },
  };
}

function cleanKey(value) {
  const key = typeof value === 'string' ? value.trim() : '';
  if (key.length < 20 || key.length > 400 || /\s/.test(key)) throw new HttpError(400, 'Paste the whole API key, without spaces.');
  return key;
}

// Tests a key by listing its models (no tokens are used). A new key is saved, encrypted, only after it works.
// Then Automatic looks again, since this provider may now be the cheapest (a tiny test request, D60).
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
  let models;
  try {
    models = await listAllModels(adapters[id], key);
    if (!models.length) throw new ProviderError(`${providers[id].name} returned no models for this key.`);
  } catch (err) {
    if (!(err instanceof ProviderError)) throw err;
    // A failed new key is not saved. A saved key that stops working keeps its error for the Connectors page.
    if (!apiKey) await col.updateOne({ _id: id }, { $set: { error: err.message, checkedAt: now } });
    throw new HttpError(400, err.message, err.code);
  }
  const update = { models, checkedAt: now, error: '' };
  if (apiKey) Object.assign(update, { key: encryptSecret(key, secret, id), keyHint: keyHint(key), savedAt: now });
  // A new test clears earlier credit or permission problems; Automatic finds out again if they remain.
  await col.updateOne({ _id: id }, { $set: update, $unset: { blocked: '', failed: '' } }, { upsert: true });
  await refreshAutomatic(db, { adapters, now, notify: true });
  const visible = (await loadState(db)).models.get(id).filter(m => !m.hidden).length;
  return { ok: true, models: visible };
}

export async function disconnectProvider(db, id, { adapters = defaultAdapters, now = new Date() } = {}) {
  if (!isProvider(id)) throw new HttpError(404, 'Unknown AI provider.');
  await db.collection('providers').updateOne({ _id: id }, { $unset: { key: '', keyHint: '', models: '', error: '', checkedAt: '', blocked: '', failed: '' } });
  // Hand-picked models of this provider go back to Automatic, which chooses again from what is left.
  const settings = await aiSettings(db);
  const stale = taskIds.filter(task => settings.taskModels?.[task]?.provider === id || settings.auto?.[task]?.provider === id);
  if (stale.length) {
    const unset = Object.fromEntries(stale.flatMap(task => [[`taskModels.${task}`, ''], [`auto.${task}`, ''], [`notices.${task}`, '']]));
    await db.collection('settings').updateOne({ _id: AI }, { $unset: unset });
    await refreshAutomatic(db, { adapters, now, notify: false });
  }
}

// Saves task choices ('auto' or { provider, model }), the user's own prices and dismissed notices (D54, D58, D59).
export async function updateAiChoices(db, body, { adapters = defaultAdapters, now = new Date() } = {}) {
  const records = await providerRecords(db);
  const listed = (provider, model) => isProvider(provider) && typeof model === 'string' && Boolean(records.get(provider)?.key) && records.get(provider).models?.some(m => m.id === model);
  const settingsCol = db.collection('settings');
  let rechoose = [];
  if (body?.taskModels && typeof body.taskModels === 'object') {
    const set = {}; const unset = {};
    for (const task of taskIds) {
      if (!(task in body.taskModels)) continue;
      const choice = body.taskModels[task];
      unset[`notices.${task}`] = '';
      if (choice === 'auto' || choice === null) { unset[`taskModels.${task}`] = ''; rechoose.push(task); continue; }
      if (!listed(choice?.provider, choice?.model)) throw new HttpError(400, 'Choose a model from a connected provider.');
      set[`taskModels.${task}`] = { provider: choice.provider, model: choice.model };
    }
    const update = { ...(Object.keys(set).length ? { $set: set } : {}), ...(Object.keys(unset).length ? { $unset: unset } : {}) };
    if (Object.keys(update).length) await settingsCol.updateOne({ _id: AI }, update, { upsert: true });
  }
  if (body?.price && typeof body.price === 'object') {
    const { model } = body.price;
    const provider = body.price.provider ?? 'openai';
    if (!listed(provider, model)) throw new HttpError(400, 'Choose a model from your list.');
    const remove = body.price.input === null;
    const price = remove ? null : validPrice(body.price);
    if (!remove && !price) throw new HttpError(400, 'Enter prices between $0 and $1,000 per million tokens.');
    // Prices are kept as a list: model ids contain dots, which MongoDB field names cannot.
    const record = records.get(provider);
    const others = [...priceOverrides(record)].filter(([id]) => id !== model).map(([id, p]) => ({ model: id, input: p.input, output: p.output }));
    await db.collection('providers').updateOne({ _id: provider }, { $set: { customPrices: price ? [...others, { model, ...price }].slice(-500) : others }, $unset: { prices: '' } });
    // A new price can change which model is cheapest.
    rechoose = taskIds;
  }
  if (typeof body?.dismissNotice === 'string' && taskIds.includes(body.dismissNotice)) {
    await settingsCol.updateOne({ _id: AI }, { $unset: { [`notices.${body.dismissNotice}`]: '' } });
  }
  const settings = await aiSettings(db);
  for (const task of rechoose) {
    if (settings.taskModels?.[task]) continue;
    try { await chooseAutomatic(db, task, { adapters, now, notify: Boolean(body?.price) }); }
    catch (err) { if (!(err instanceof ProviderError)) throw err; console.warn(`[ObairGo] Automatic model choice for ${task} postponed: ${err.message}`); }
  }
}

// D59: once a day, fetch the public price list and each provider's model list, then let Automatic look again.
// Credit and permission problems are cleared so they are checked again.
let refreshing = null;
export function refreshAi(db, options = {}) {
  if (!refreshing) refreshing = runRefresh(db, options).finally(() => { refreshing = null; });
  return refreshing;
}
async function runRefresh(db, { adapters = defaultAdapters, now = new Date(), fetchList = fetchPriceList } = {}) {
  const stored = await db.collection('settings').findOne({ _id: PRICE_LIST });
  if (fetchList && (!stored?.fetchedAt || now - stored.fetchedAt >= DAY)) {
    try { await db.collection('settings').updateOne({ _id: PRICE_LIST }, { $set: { ...(await fetchList({ now })), fetchedAt: now } }, { upsert: true }); }
    catch (err) { console.warn(`[ObairGo] Could not update the model price list: ${err.message}`); }
  }
  const col = db.collection('providers');
  for (const [id, record] of await providerRecords(db)) {
    if (!record.key || !isProvider(id)) continue;
    try {
      const models = await listAllModels(adapters[id], decryptSecret(record.key, await getSecretKey(), id));
      await col.updateOne({ _id: id }, { $set: { models, checkedAt: now, error: '' }, $unset: { blocked: '', failed: '' } });
    } catch (err) {
      if (!(err instanceof ProviderError)) throw err;
      await col.updateOne({ _id: id }, { $set: { error: err.message, checkedAt: now, ...(ACCOUNT_CODES.has(err.code) ? { blocked: { code: err.code, message: err.message, at: now } } : {}) } });
    }
  }
  await refreshAutomatic(db, { adapters, now, notify: true });
  await db.collection('settings').updateOne({ _id: AI }, { $set: { refreshedAt: now } }, { upsert: true });
}

export async function refreshIfDue(db, options = {}) {
  const now = options.now || new Date();
  const settings = await aiSettings(db);
  if (settings.refreshedAt && now - settings.refreshedAt < DAY) return false;
  await refreshAi(db, { ...options, now });
  return true;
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

// The model, key and settings for one request. An untested Automatic choice is tested first.
async function taskContext(db, task, { adapters, now }) {
  const config = aiTasks.find(t => t.id === task);
  if (!config) throw new HttpError(400, 'Unknown AI task.');
  let state = await loadState(db);
  let choice = resolveChoice(state, task);
  if (choice?.mode === 'auto' && !choice.tested) {
    try { await chooseAutomatic(db, task, { adapters, now }); }
    catch (err) { if (err instanceof ProviderError) throw new HttpError(502, err.message, err.code); throw err; }
    state = await loadState(db);
    choice = resolveChoice(state, task);
  }
  if (!choice) throw new HttpError(400, noModelProblem(state, task).message.replace('Connect an AI provider in Connectors.', `Connect an AI provider and choose a model for ${config.label.toLowerCase()} in Connectors.`), 'no-model');
  const info = findModel(state, choice.provider, choice.model);
  const apiKey = decryptSecret(state.records.get(choice.provider).key, await getSecretKey(), choice.provider);
  // Effort goes only to models that take it: Anthropic's effort, OpenAI's reasoning effort.
  const effort = info.effort || info.reasoning ? config.effort : undefined;
  const maxTokens = Math.min(config.maxTokens, info.maxOutput || config.maxTokens);
  return { config, state, choice, info, apiKey, price: choice.price, effort, maxTokens };
}

// D21: an estimate shown before generating. Output size is the task's usual length, so it is approximate.
export async function estimateTask(db, { task, system = '', prompt }, { adapters = defaultAdapters, now = new Date() } = {}) {
  const { config, choice, apiKey, price } = await taskContext(db, task, { adapters, now });
  const inputTokens = await adapters[choice.provider].countTokens(apiKey, { model: choice.model, system, prompt });
  const costUsd = estimateCostUsd(price, { inputTokens, outputTokens: config.typicalOutputTokens });
  const summary = await usageSummary(db);
  return { provider: choice.provider, model: choice.model, mode: choice.mode, inputTokens, outputTokens: config.typicalOutputTokens, costUsd, ...limitLevel(summary.costUsd + (costUsd || 0), summary.limitUsd) };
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

async function runPlan(adapters, ctx, request) {
  const plan = requestPlan(request, ctx.info);
  if (!plan.length) throw new HttpError(400, 'The model chosen for reading cannot open PDF files, and this PDF has no text to send instead. Choose a model that reads PDFs in Connectors, or upload a DOCX.', 'no-pdf');
  for (const [i, attempt] of plan.entries()) {
    try {
      const result = await adapters[ctx.choice.provider].generate(ctx.apiKey, { model: ctx.choice.model, system: request.system, prompt: attempt.prompt, maxTokens: ctx.maxTokens, effort: ctx.effort, file: attempt.file, schema: attempt.schema });
      return { result, used: attempt };
    } catch (err) {
      // A rejected request (400) is not billed, so the next way is tried.
      if (err instanceof ProviderError && err.code === 'bad-request' && i < plan.length - 1) continue;
      throw err;
    }
  }
  throw new HttpError(500, 'No request was sent.');
}

// Runs one AI task and records its usage. Generation is never blocked by the limit (D21).
// On Automatic, an account problem (no credit, missing permission) or a missing model moves the task to the
// next working model, also at the other provider (D56). A hand-picked model is never swapped.
export async function runAiTask(db, { task, system = '', prompt, jobId = null, file = null, textPrompt = null, schema = null }, { adapters = defaultAdapters, now = new Date() } = {}) {
  if (typeof prompt !== 'string' || !prompt.trim()) throw new HttpError(400, 'Nothing to send to the AI.');
  let ctx = await taskContext(db, task, { adapters, now });
  let outcome;
  for (let round = 0; !outcome; round += 1) {
    try { outcome = await runPlan(adapters, ctx, { prompt, file, textPrompt, schema, system }); }
    catch (err) {
      if (!(err instanceof ProviderError)) throw err;
      const movable = ctx.choice.mode === 'auto' && (ACCOUNT_CODES.has(err.code) || err.code === 'model') && round < 3;
      if (!movable) throw new HttpError(502, err.message, err.code);
      if (ACCOUNT_CODES.has(err.code)) await blockProvider(db, ctx.choice.provider, err, now);
      else await markFailed(db, ctx.choice.provider, ctx.choice.model, err, now);
      try { ctx = await taskContext(db, task, { adapters, now }); }
      catch (next) { if (next instanceof HttpError && next.code === 'no-model') throw new HttpError(502, err.message, err.code); throw next; }
    }
  }
  const { result, used } = outcome;
  // Fallbacks can serve the request with another model; its price is used when known.
  const served = findModel(ctx.state, ctx.choice.provider, result.model);
  const costUsd = await recordUsage(db, { task, provider: ctx.choice.provider, model: result.model, requestedModel: ctx.choice.model, jobId, usage: result.usage, price: served?.price || ctx.price, now });
  const summary = await usageSummary(db, now);
  return { text: result.text, truncated: result.truncated, model: result.model, provider: ctx.choice.provider, usedFile: Boolean(used.file), usage: result.usage, costUsd, limit: { level: summary.level, percent: summary.percent, spentUsd: summary.costUsd, limitUsd: summary.limitUsd } };
}

// For "costs about $X" before anything is sent (D46): the task's model and the cost of a usual request.
// Nothing is sent; null when no model can do the task.
export async function taskPreview(db, task, { inputTokens, outputTokens }) {
  const state = await loadState(db);
  const choice = resolveChoice(state, task);
  if (!choice) return null;
  return { provider: choice.provider, model: choice.model, name: choice.name, mode: choice.mode, costUsd: estimateCostUsd(choice.price, { inputTokens, outputTokens }) };
}

// Why a task cannot run: 'none' (no provider), 'blocked' (no credit or permission) or 'unsuitable'.
export async function taskProblem(db, task) {
  const state = await loadState(db);
  return resolveChoice(state, task) ? null : noModelProblem(state, task);
}

// D59: started once per server (instrumentation-node.js). Checks every hour whether the daily refresh is due.
export function startBackgroundRefresh(getDb, { everyMs = 60 * 60 * 1000, firstAfterMs = 20_000 } = {}) {
  if (globalThis.__obairgoAiRefresh) return;
  let lastWarning = '';
  const tick = async () => {
    try { await refreshIfDue(await getDb()); lastWarning = ''; }
    catch (err) {
      // MongoDB may simply not be running yet; say so once, not every hour.
      if (err.message !== lastWarning) console.warn(`[ObairGo] Daily model check skipped: ${err.message}`);
      lastWarning = err.message;
    }
  };
  globalThis.__obairgoAiRefresh = setInterval(tick, everyMs);
  globalThis.__obairgoAiRefresh.unref?.();
  setTimeout(tick, firstAfterMs).unref?.();
}
