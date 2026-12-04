'use client';

import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../workspace-provider';
import { safeServerUrl } from '@/lib/workspace';
import { exportWorkspace } from '@/lib/client-files';
import { api } from '@/lib/api-client';
import { aiTasks, defaultModels, formatUsd, priceFor, providers, pricesChecked } from '@/lib/ai-catalog';
import { Button, Icon } from '../ui/icon';
import { Card, LinkButton, Notice, PageHeading } from '../ui/page-parts';
import { Dialog } from '../ui/dialog';

// Provider status, task models and usage come from the local server. API keys never come back to the browser.
function useAi(enabled = true) {
  const [ai, setAi] = useState(null);
  const [usage, setUsage] = useState(null);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try { const [status, summary] = await Promise.all([api('/api/ai'), api('/api/ai/usage')]); setAi(status); setUsage(summary); setError(''); }
    catch (err) { setError(err.message); }
  }, []);
  useEffect(() => { if (enabled) refresh(); }, [enabled, refresh]);
  return { ai, setAi, usage, setUsage, error, refresh };
}

function ProviderCard({ provider, status, onStatus }) {
  const { notify } = useWorkspace();
  const [key, setKey] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [removing, setRemoving] = useState(false);
  const { name, initial, keysUrl } = provider;
  const connected = status?.connected;
  async function connect(apiKey) {
    setBusy(true); setMessage(null);
    try {
      const result = await api(`/api/ai/providers/${provider.id}`, { method: 'POST', body: apiKey ? { apiKey } : {} });
      onStatus(result.status); setKey(''); setVisible(false);
      setMessage({ kind: 'success', text: `${apiKey ? 'Saved and connected' : 'Connection works'}. ${result.models} models available.` });
    } catch (err) { setMessage({ kind: 'error', text: err.message }); if (!apiKey) onStatus(null); }
    finally { setBusy(false); }
  }
  async function remove() {
    setRemoving(false);
    try { const result = await api(`/api/ai/providers/${provider.id}`, { method: 'DELETE' }); onStatus(result.status); setMessage(null); notify(`${name} key removed from this computer.`); }
    catch (err) { setMessage({ kind: 'error', text: err.message }); }
  }
  const state = !connected ? ['Not connected', ''] : status.error ? ['Needs attention', 'status-error'] : ['Connected', 'status-ok'];
  return <section className="panel provider-card">
    <header><span className={`provider-initial provider-${provider.id}`}>{initial}</span><div><h3>{name}</h3><small>{connected ? `Key ${status.keyHint} · ${status.models.length} models` : `${name} API key`}</small></div><span className={`connection-status ${state[1]}`}>{state[0]}</span></header>
    <form className="provider-form" onSubmit={e => { e.preventDefault(); if (key.trim()) connect(key.trim()); }}>
      <label>{connected ? 'Replace API key' : 'API key'}<div className="key-input"><Icon name="connectors-imgIconKey" size={16} themed={false}/><input aria-label={`${name} API key`} type={visible ? 'text' : 'password'} autoComplete="off" spellCheck={false} placeholder={connected ? 'Paste a new key to replace it' : 'Paste your API key'} value={key} onChange={e => setKey(e.target.value)}/><button type="button" className="text-button" onClick={() => setVisible(v => !v)} aria-label={`${visible ? 'Hide' : 'Show'} ${name} key`}><Icon name="connectors-imgIconEye" size={16} themed={false}/></button></div></label>
      {status?.error && !message && <p className="form-error" role="alert">{status.error}</p>}
      {message && <p className={message.kind === 'error' ? 'form-error' : 'form-success'} role={message.kind === 'error' ? 'alert' : 'status'}>{message.text}</p>}
      <p className="caption muted">Encrypted and saved in MongoDB on this computer. ObairGo never shows the key again.</p>
      <footer><a href={keysUrl} target="_blank" rel="noopener noreferrer">Get an API key <Icon name="connectors-imgIconExternal" size={12} themed={false}/></a><div className="provider-actions">{connected && <button type="button" className="text-button" onClick={() => setRemoving(true)}>Remove key</button>}{key.trim() || !connected ? <Button type="submit" variant="primary" disabled={busy || !key.trim() || !status}>{busy ? 'Testing…' : 'Save and test'}</Button> : <Button type="button" onClick={() => connect()} disabled={busy}>{busy ? 'Testing…' : 'Test connection'}</Button>}</div></footer>
    </form>
    {removing && <Dialog title={`Remove the ${name} key?`} onClose={() => setRemoving(false)}><p>The encrypted key is deleted from this computer. Tasks that use {name} stop until you add a key again.</p><div className="dialog-actions"><Button variant="danger" onClick={remove}>Remove key</Button><Button onClick={() => setRemoving(false)}>Keep key</Button></div></Dialog>}
  </section>;
}

export function ProviderCards({ ai: shared }) {
  const own = useAi(!shared);
  const { ai, setAi, refresh } = shared || own;
  const onStatus = status => status ? setAi(status) : refresh();
  return <div className="provider-grid">
    {(shared ? null : own.error) && <p className="form-error" role="alert">{own.error}</p>}
    {Object.values(providers).map(provider => <ProviderCard key={provider.id} provider={provider} status={ai?.providers.find(p => p.id === provider.id)} onStatus={onStatus}/>)}
  </div>;
}

function priceText(choice, ai) {
  const price = priceFor(choice.provider, choice.model, ai.prices[choice.provider]);
  if (price) return `${formatUsd(price.input)} input · ${formatUsd(price.output)} output per million tokens`;
  return choice.provider === 'anthropic' ? 'Price not in ObairGo’s list yet. Usage shows tokens only.' : 'No price entered. Usage shows tokens only.';
}

function OpenAiPrice({ model, ai, onStatus }) {
  const saved = ai.prices.openai?.[model];
  const [input, setInput] = useState(saved?.input ?? '');
  const [output, setOutput] = useState(saved?.output ?? '');
  const [error, setError] = useState('');
  useEffect(() => { setInput(saved?.input ?? ''); setOutput(saved?.output ?? ''); }, [model, saved?.input, saved?.output]);
  async function save(e) {
    e.preventDefault();
    try { onStatus(await api('/api/ai', { method: 'PATCH', body: { price: { model, input: Number(input), output: Number(output) } } })); setError(''); }
    catch (err) { setError(err.message); }
  }
  return <form className="price-form" onSubmit={save}>
    <label>Input, $ per million tokens<input type="number" min="0" step="any" inputMode="decimal" required value={input} onChange={e => setInput(e.target.value)}/></label>
    <label>Output, $ per million tokens<input type="number" min="0" step="any" inputMode="decimal" required value={output} onChange={e => setOutput(e.target.value)}/></label>
    <Button type="submit">Save price</Button>
    {error && <p className="form-error" role="alert">{error}</p>}
  </form>;
}

function TaskModels({ ai, setAi }) {
  const [error, setError] = useState('');
  if (!ai) return null;
  const connected = ai.providers.filter(p => p.connected && p.models.length);
  async function choose(task, value) {
    const split = value.indexOf(':');
    try { setAi(await api('/api/ai', { method: 'PATCH', body: { taskModels: { [task]: { provider: value.slice(0, split), model: value.slice(split + 1) } } } })); setError(''); }
    catch (err) { setError(err.message); }
  }
  return <Card title="Models for each task" subtitle="Reading uses a fast, low-cost model. Writing uses the strongest model. You can change either.">
    <div className="task-models">{aiTasks.map(task => {
      const choice = ai.taskModels[task.id];
      return <div className="task-model-row" key={task.id}>
        <div className="task-model-copy"><strong>{task.label}</strong><small>{task.description}</small></div>
        <label>Model for {task.label.toLowerCase()}
          <select value={choice ? `${choice.provider}:${choice.model}` : ''} disabled={!connected.length} onChange={e => choose(task.id, e.target.value)}>
            {!choice && <option value="">{connected.length ? 'Choose a model' : 'Connect a provider first'}</option>}
            {connected.map(p => <optgroup key={p.id} label={providers[p.id].name}>{p.models.map(m => <option key={m.id} value={`${p.id}:${m.id}`}>{m.name}{defaultModels[p.id]?.[task.id] === m.id ? ' (recommended)' : ''}</option>)}</optgroup>)}
          </select>
        </label>
        {choice && <p className="caption muted">{priceText(choice, ai)}</p>}
        {choice?.provider === 'openai' && <OpenAiPrice model={choice.model} ai={ai} onStatus={setAi}/>}
      </div>;
    })}</div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <p className="caption muted">Anthropic prices are built in (checked {pricesChecked}). OpenAI does not publish prices through its API, so enter the price from OpenAI’s pricing page.</p>
  </Card>;
}

const numberFormat = new Intl.NumberFormat('en');
function UsageCard({ usage, setUsage }) {
  const [limit, setLimit] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { setLimit(usage?.limitUsd ?? ''); }, [usage?.limitUsd]);
  if (!usage) return null;
  async function save(value) {
    try { setUsage(await api('/api/ai/usage', { method: 'PUT', body: { limitUsd: value } })); setError(''); }
    catch (err) { setError(err.message); }
  }
  const month = new Date(`${usage.month}-01T12:00:00`).toLocaleDateString('en', { month: 'long', year: 'numeric' });
  return <Card title="Usage and limits" subtitle={`${month} · estimated from ObairGo’s own requests`}>
    <div className="usage-summary">
      <div><span className="caption muted">Estimated spend</span><strong>{formatUsd(usage.costUsd)}{usage.limitUsd ? <small> of {formatUsd(usage.limitUsd)}</small> : null}</strong></div>
      <div><span className="caption muted">Requests</span><strong>{numberFormat.format(usage.calls)}</strong></div>
      <div><span className="caption muted">Tokens</span><strong>{numberFormat.format(usage.inputTokens + usage.outputTokens)}</strong></div>
    </div>
    {usage.limitUsd ? <div className={`usage-meter usage-${usage.level}`} role="meter" aria-label="Monthly limit used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, usage.percent)}><span style={{ width: `${Math.min(100, usage.percent)}%` }}/></div> : null}
    {usage.level === 'near' && <Notice title={`${usage.percent}% of your monthly limit used`} kind="ai">ObairGo keeps working. Consider the cost before long writing tasks.</Notice>}
    {usage.level === 'over' && <Notice title="Over your monthly limit" kind="ai">ObairGo keeps working; the limit is a reminder. Check your provider’s billing page.</Notice>}
    {usage.unpriced > 0 && <p className="caption muted">{usage.unpriced} request{usage.unpriced === 1 ? '' : 's'} used a model without a price and {usage.unpriced === 1 ? 'is' : 'are'} not in the total.</p>}
    <form className="limit-form" onSubmit={e => { e.preventDefault(); save(limit === '' ? null : Number(limit)); }}>
      <label>Monthly limit in US dollars<input type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="No limit" value={limit} onChange={e => setLimit(e.target.value)}/></label>
      <Button type="submit">Save limit</Button>
      {usage.limitUsd ? <button type="button" className="text-button" onClick={() => save(null)}>Remove limit</button> : null}
    </form>
    {error && <p className="form-error" role="alert">{error}</p>}
    <table className="usage-table"><caption className="sr-only">Usage by task this month</caption><thead><tr><th scope="col">Task</th><th scope="col">Requests</th><th scope="col">Tokens</th><th scope="col">Estimated cost</th></tr></thead><tbody>{aiTasks.map(task => { const row = usage.byTask[task.id]; return <tr key={task.id}><th scope="row">{task.label}</th><td>{numberFormat.format(row.calls)}</td><td>{numberFormat.format(row.inputTokens + row.outputTokens)}</td><td>{formatUsd(row.costUsd)}</td></tr>; })}</tbody></table>
    <p className="caption muted">Free, Plus and Pro chat plans from OpenAI and Anthropic do not include API use. API requests are billed to your API account, so set a spending limit in the provider’s billing page as well. Amounts here are estimates; your provider’s bill is final.</p>
  </Card>;
}

function DatabaseCard() {
  const { state } = useWorkspace();
  const [health, setHealth] = useState(null);
  const [checking, setChecking] = useState(false);
  const check = useCallback(async () => {
    setChecking(true);
    try { setHealth((await api('/api/health')).database); } catch (err) { setHealth({ status: 'unavailable', message: err.message }); }
    finally { setChecking(false); }
  }, []);
  useEffect(() => { check(); }, [check]);
  const connected = health?.status === 'connected';
  return <Card title="Local database" subtitle="Your profile, jobs and documents are saved in MongoDB on this computer.">
    <div className="database-controls"><div className="database-uri"><span className="caption muted">MongoDB connection</span><code>{health?.uri || '…'}</code></div><span className={`connection-status ${health ? connected ? 'status-ok' : 'status-error' : ''}`}>{!health ? 'Checking' : connected ? 'Connected' : 'Not reachable'}</span><Button type="button" onClick={check} disabled={checking}>{checking ? 'Testing…' : 'Test connection'}</Button></div>
    {health?.message && <p className="form-error" role="alert">{health.message}</p>}
    <p className="caption muted">To use another local database, set MONGODB_URI in .env.local and restart ObairGo.</p>
    <div className="inline-actions"><Button type="button" onClick={() => exportWorkspace(state)}>Export backup</Button></div>
    <p className="caption muted">Backups contain personal documents. Save them in a private location.</p>
  </Card>;
}

export default function Connectors() {
  const { state, update, notify } = useWorkspace();
  const ai = useAi();
  const [adding, setAdding] = useState(false); const [error, setError] = useState(''); const [removing, setRemoving] = useState(null);
  function saveServer(e) { e.preventDefault(); const form = new FormData(e.currentTarget); const name = String(form.get('name') || '').trim(); const url = safeServerUrl(form.get('url')); if (!name || !url) { setError('Use a name and an HTTPS endpoint without credentials, query parameters or a fragment.'); return; } if (state.servers.length >= 20) { setError('A maximum of 20 server definitions can be saved.'); return; } if (state.servers.some(s => s.url === url)) { setError('This endpoint is already saved.'); return; } update(s => ({ ...s, servers: [...s.servers, { id: crypto.randomUUID(), name, url }] })); setAdding(false); setError(''); notify('Server definition saved. No token was stored and no connection was made.'); }
  return <main id="main-content" className="workspace-page"><PageHeading title="Connectors" description="Connect the tools that power your applications. Your keys stay on this computer."><Button icon="imgIcon5" onClick={() => setAdding(true)}>Add connector</Button></PageHeading>
    <header><h2>AI providers</h2><p className="muted">Bring your own API key. API usage is billed by your provider.</p></header>
    {ai.error && <p className="form-error" role="alert">{ai.error}</p>}
    <ProviderCards ai={ai}/>
    <TaskModels ai={ai.ai} setAi={ai.setAi}/>
    <UsageCard usage={ai.usage} setUsage={ai.setUsage}/>
    <Card title="MCP servers" subtitle="Search job boards through the servers you choose." action={<Button onClick={() => setAdding(true)}>Add MCP server</Button>}><div className="server-list">{state.servers.length ? state.servers.map(server => <article className="server-row" key={server.id}><Icon name="connectors-imgIconServer" size={24} themed={false}/><div><strong>{server.name}</strong><small>{server.url}</small></div><span className="connection-status">Not connected</span><Button onClick={() => notify('Connection testing requires the local MCP integration. No request was made.')}>Test connection</Button><button className="text-button" onClick={() => setRemoving(server)}>Remove</button></article>) : <p className="muted">No MCP servers saved. Add an Apify MCP endpoint or another server to prepare job search.</p>}</div><div className="inline-actions"><LinkButton href="/jobs?add=1">Try a job search</LinkButton><Button onClick={() => notify('Each server requires a secure server-side token store before tool access can be enabled.')}>Manage access</Button></div><p className="caption muted">External search services may have their own pricing. Never expose a token in a job URL.</p></Card>
    <DatabaseCard/>
    {adding && <Dialog title="Connect an MCP server" onClose={() => setAdding(false)}><form className="stack-form" onSubmit={saveServer}><label>Server name<input name="name" required maxLength={160} placeholder="My job search server"/></label><label>Server endpoint<input type="url" name="url" required placeholder="https://your-server.example/mcp"/></label><label>Authentication<select disabled><option>Bearer token · secure storage pending</option></select></label><label>Token<input type="password" autoComplete="off" placeholder="Not stored in this preview"/></label><p className="caption muted">Only the name and endpoint are saved. The token is discarded when this dialog closes.</p>{error && <p className="form-error" role="alert">{error}</p>}<Button type="submit" variant="primary">Save server definition</Button></form></Dialog>}
    {removing && <Dialog title="Remove server definition?" onClose={() => setRemoving(null)}><p>{removing.name} will be removed from your workspace. Other jobs and files are unaffected.</p><div className="dialog-actions"><Button variant="danger" onClick={() => { update(s => ({ ...s, servers: s.servers.filter(x => x.id !== removing.id) })); setRemoving(null); }}>Remove server</Button><Button onClick={() => setRemoving(null)}>Keep server</Button></div></Dialog>}
  </main>;
}
