import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { providers } from '../ai-catalog.js';

// One adapter per provider (D18). Each lists the models a key can use (D39), runs one request, and sends a
// tiny test request before Automatic uses a model (D60).
// Adding a provider means adding an adapter here and an entry in ai-catalog.js.

export class ProviderError extends Error {
  constructor(message, code = 'provider-error') { super(message); this.code = code; }
}

// Anthropic re-runs a declined request on its recommended model for these (server-side fallbacks).
const fallbackModels = new Set(['claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5']);

// Turns SDK errors into messages a person can act on. Connection errors are checked first:
// in both SDKs APIConnectionError is a subclass of APIError.
// The error text from the response body: Anthropic sends { error: { message } }, OpenAI's SDK keeps { message }.
function providerReason(err) {
  const body = err?.error;
  const text = body?.error?.message || body?.message;
  if (typeof text !== 'string') return '';
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 300 ? `${clean.slice(0, 297)}...` : clean;
}

export function friendlyError(sdk, providerId, err) {
  const name = providers[providerId].name;
  if (err instanceof ProviderError) return err;
  if (err instanceof sdk.APIConnectionError) return new ProviderError(`Could not reach ${name}. Check your internet connection and try again.`, 'connection');
  if (err instanceof sdk.AuthenticationError) return new ProviderError(`${name} rejected this API key. Check that you copied the whole key.`, 'auth');
  // Anthropic answers an empty credit balance with a 400 ("Your credit balance is too low ..."), not a 402.
  const noCredit = (sdk.PaymentRequiredError && err instanceof sdk.PaymentRequiredError) || err?.code === 'insufficient_quota'
    || (err instanceof sdk.BadRequestError && /credit balance is too low/i.test(providerReason(err)));
  if (noCredit) return new ProviderError(`Your ${name} account has no API credit. Add credit in the ${name} billing page. API usage is billed separately from ChatGPT Plus, Claude Pro and other chat plans.`, 'billing');
  if (err instanceof sdk.BadRequestError) {
    // The provider's own reason (for example an unsupported setting) is what the person needs to fix it.
    const reason = providerReason(err);
    console.error(`[ObairGo] ${name} rejected a request (400)${err.requestID ? ` [${err.requestID}]` : ''}: ${reason || err.message}`);
    return new ProviderError(`${name} could not process this request with the chosen model (400)${reason ? `: ${reason}` : '.'}`, 'bad-request');
  }
  // OpenAI "Restricted" keys can lack the permissions ObairGo uses: listing models (key test) and the Responses API (reading and writing).
  if (err instanceof sdk.PermissionDeniedError) return new ProviderError(providerId === 'openai'
    ? 'This OpenAI key does not have the permissions ObairGo needs. In the OpenAI dashboard, edit the key (or create a new one) and set Permissions to All, or to Restricted with Models: Read and Responses: Write.'
    : `This ${name} key is not allowed to do this. Check the key's permissions in the ${name} console.`, 'permission');
  if (err instanceof sdk.NotFoundError) return new ProviderError(`${name} does not offer this model to your key. Choose another model in Connectors.`, 'model');
  if (err instanceof sdk.RateLimitError) return new ProviderError(`${name} rate limit reached. Wait a minute and try again.`, 'rate-limit');
  if (err instanceof sdk.APIError) return new ProviderError(`${name} returned an error${err.status ? ` (${err.status})` : ''}. Try again in a moment.`, 'api');
  return new ProviderError(`${name} request failed: ${err?.message || 'unknown error'}`);
}

export const anthropicAdapter = {
  async listModels(apiKey) {
    const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 20_000 });
    try {
      const models = [];
      for await (const model of client.models.list()) {
        const caps = model.capabilities;
        models.push({
          id: model.id, name: model.display_name || model.id, created: Date.parse(model.created_at) || 0,
          maxOutput: Number.isInteger(model.max_tokens) ? model.max_tokens : null,
          effort: caps?.effort?.supported === true, pdf: caps ? caps.pdf_input?.supported === true : null, json: caps ? caps.structured_outputs?.supported === true : null,
        });
      }
      return models;
    } catch (err) { throw friendlyError(Anthropic, 'anthropic', err); }
  },
  async countTokens(apiKey, { model, system, prompt }) {
    const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 20_000 });
    try { return (await client.messages.countTokens({ model, system, messages: [{ role: 'user', content: prompt }] })).input_tokens; }
    catch (err) { throw friendlyError(Anthropic, 'anthropic', err); }
  },
  // A few tokens to check the key, the credit and the model before Automatic uses it (D60).
  async test(apiKey, { model }) {
    const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 30_000 });
    try {
      const message = await client.messages.create({ model, max_tokens: 8, messages: [{ role: 'user', content: 'Reply with OK.' }] });
      return { model: message.model, usage: { inputTokens: message.usage?.input_tokens || 0, outputTokens: message.usage?.output_tokens || 0, cacheWriteTokens: 0, cacheReadTokens: 0 } };
    } catch (err) { throw friendlyError(Anthropic, 'anthropic', err); }
  },
  // `file` is a PDF ({ name, data: base64 }) read by the model itself (D48); `schema` asks for JSON in that shape.
  async generate(apiKey, { model, system, prompt, maxTokens, effort, file, schema }) {
    const client = new Anthropic({ apiKey, maxRetries: 2 });
    // Thinking is left to the model's default (adaptive on current models); effort is sent only where the model supports it.
    const content = file ? [{ type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: file.data }, title: file.name }, { type: 'text', text: prompt }] : prompt;
    const outputConfig = { ...(effort ? { effort } : {}), ...(schema ? { format: { type: 'json_schema', schema } } : {}) };
    const body = { model, max_tokens: maxTokens, system, messages: [{ role: 'user', content }], ...(Object.keys(outputConfig).length ? { output_config: outputConfig } : {}) };
    try {
      // Streaming avoids HTTP timeouts on long writing tasks.
      const message = fallbackModels.has(model)
        ? await client.beta.messages.stream({ ...body, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' }).finalMessage()
        : await client.messages.stream(body).finalMessage();
      if (message.stop_reason === 'refusal') throw new ProviderError('The model declined this request. Edit the content and try again.', 'refusal');
      const usage = message.usage || {};
      return {
        text: message.content.filter(block => block.type === 'text').map(block => block.text).join(''),
        model: message.model,
        truncated: message.stop_reason === 'max_tokens',
        usage: { inputTokens: usage.input_tokens || 0, outputTokens: usage.output_tokens || 0, cacheWriteTokens: usage.cache_creation_input_tokens || 0, cacheReadTokens: usage.cache_read_input_tokens || 0 },
      };
    } catch (err) { throw friendlyError(Anthropic, 'anthropic', err); }
  },
};

const usageOf = usage => ({ inputTokens: (usage?.input_tokens || 0) - (usage?.input_tokens_details?.cached_tokens || 0), outputTokens: usage?.output_tokens || 0, cacheWriteTokens: 0, cacheReadTokens: usage?.input_tokens_details?.cached_tokens || 0 });

export const openaiAdapter = {
  async listModels(apiKey) {
    const client = new OpenAI({ apiKey, maxRetries: 1, timeout: 20_000 });
    try {
      const models = [];
      // OpenAI lists every model, including speech and image ones; models.js decides what the list shows (D57).
      // What a model can read and return comes from the public price list (D54); null means "try, then fall back".
      for await (const model of client.models.list()) models.push({ id: model.id, name: model.id, created: (Number(model.created) || 0) * 1000, effort: false, pdf: null, json: null });
      return models.sort((a, b) => a.id.localeCompare(b.id));
    } catch (err) { throw friendlyError(OpenAI, 'openai', err); }
  },
  // 16 output tokens is the smallest request the Responses API takes (D60).
  async test(apiKey, { model, reasoning }) {
    const client = new OpenAI({ apiKey, maxRetries: 1, timeout: 30_000 });
    try {
      const response = await client.responses.create({ model, input: 'Reply with OK.', max_output_tokens: 16, ...(reasoning ? { reasoning: { effort: 'low' } } : {}) });
      return { model: response.model || model, usage: usageOf(response.usage) };
    } catch (err) { throw friendlyError(OpenAI, 'openai', err); }
  },
  // OpenAI has no token counting endpoint; about four characters per token is a usual estimate.
  async countTokens(_apiKey, { system, prompt }) { return Math.ceil(((system || '').length + prompt.length) / 4); },
  // `effort` is sent as reasoning effort to models that reason (from the public list), like Anthropic's effort.
  async generate(apiKey, { model, system, prompt, maxTokens, effort, file, schema }) {
    const client = new OpenAI({ apiKey, maxRetries: 2 });
    const input = file ? [{ role: 'user', content: [{ type: 'input_file', filename: file.name, file_data: `data:application/pdf;base64,${file.data}` }, { type: 'input_text', text: prompt }] }] : prompt;
    try {
      const response = await client.responses.create({ model, instructions: system, input, max_output_tokens: maxTokens, ...(effort ? { reasoning: { effort } } : {}), ...(schema ? { text: { format: { type: 'json_schema', name: 'result', schema, strict: true } } } : {}) });
      return {
        text: response.output_text || '',
        model: response.model || model,
        truncated: response.status === 'incomplete',
        usage: usageOf(response.usage),
      };
    } catch (err) { throw friendlyError(OpenAI, 'openai', err); }
  },
};

export const adapters = { anthropic: anthropicAdapter, openai: openaiAdapter };
