// D54: prices and model facts (PDF input, JSON output, output limit, retirement date) from LiteLLM's
// public price list (MIT licence, https://github.com/BerriAI/litellm). The list is someone else's and can be
// wrong, so a price the user sets always wins, and Anthropic's own prices (ai-catalog.js) come before it.
// Only OpenAI and Anthropic entries are kept. Nothing about the user is sent when the list is fetched.

export const PRICE_LIST_URL = 'https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json';
export const PRICE_LIST_SOURCE = { name: 'LiteLLM', url: 'https://github.com/BerriAI/litellm', license: 'MIT' };

const MAX_BYTES = 30 * 1024 * 1024;
const PROVIDERS = new Set(['openai', 'anthropic']);
const MODEL_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/;

// Dollars per token in the list; ObairGo keeps dollars per million tokens, rounded to six decimals.
function perMillion(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return undefined;
  const million = value * 1e6;
  return million <= 10_000 ? Math.round(million * 1e6) / 1e6 : undefined;
}

// Turns the raw list into the small shape ObairGo stores. Values of the wrong type are dropped.
export function trimPriceList(raw, checked) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('The price list is not in the expected format.');
  const models = [];
  for (const [id, entry] of Object.entries(raw)) {
    // Ids with a "/" are routing aliases ("openai/…"); the plain id is listed too.
    if (!entry || typeof entry !== 'object' || !PROVIDERS.has(entry.litellm_provider) || !MODEL_ID.test(id)) continue;
    const row = { provider: entry.litellm_provider, id };
    if (typeof entry.mode === 'string' && entry.mode.length <= 40) row.mode = entry.mode;
    const input = perMillion(entry.input_cost_per_token);
    const output = perMillion(entry.output_cost_per_token);
    if (input !== undefined && output !== undefined) {
      Object.assign(row, { input, output });
      const cacheRead = perMillion(entry.cache_read_input_token_cost);
      const cacheWrite = perMillion(entry.cache_creation_input_token_cost);
      if (cacheRead !== undefined) row.cacheRead = cacheRead;
      if (cacheWrite !== undefined) row.cacheWrite = cacheWrite;
      // Some models cost more above a prompt size ("..._above_272k_tokens"); the lowest step is kept.
      for (const key of Object.keys(entry)) {
        const step = /^input_cost_per_token_above_(\d{1,4})k_tokens$/.exec(key);
        if (!step) continue;
        const longInput = perMillion(entry[key]);
        const longOutput = perMillion(entry[`output_cost_per_token_above_${step[1]}k_tokens`]);
        const above = Number(step[1]) * 1000;
        if (longInput !== undefined && longOutput !== undefined && (!row.longPrompt || above < row.longPrompt.above)) row.longPrompt = { above, input: longInput, output: longOutput };
      }
    }
    if (Number.isInteger(entry.max_output_tokens) && entry.max_output_tokens > 0 && entry.max_output_tokens <= 10_000_000) row.maxOutput = entry.max_output_tokens;
    if (typeof entry.supports_pdf_input === 'boolean') row.pdf = entry.supports_pdf_input;
    if (typeof entry.supports_response_schema === 'boolean') row.json = entry.supports_response_schema;
    if (typeof entry.supports_reasoning === 'boolean') row.reasoning = entry.supports_reasoning;
    if (typeof entry.deprecation_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(entry.deprecation_date)) row.deprecated = entry.deprecation_date;
    models.push(row);
  }
  if (models.length < 10) throw new Error('The price list has too few OpenAI and Anthropic models.');
  models.sort((a, b) => a.provider.localeCompare(b.provider) || a.id.localeCompare(b.id));
  return { checked, models };
}

// Downloads the list (about 5 MB) and keeps the OpenAI and Anthropic part.
export async function fetchPriceList({ now = new Date(), fetchImpl = fetch, url = PRICE_LIST_URL } = {}) {
  const response = await fetchImpl(url, { signal: AbortSignal.timeout(30_000), headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`The price list answered ${response.status}.`);
  if (Number(response.headers.get('content-length')) > MAX_BYTES) throw new Error('The price list is larger than expected.');
  const text = await response.text();
  if (text.length > MAX_BYTES) throw new Error('The price list is larger than expected.');
  return trimPriceList(JSON.parse(text), now.toISOString().slice(0, 10));
}
