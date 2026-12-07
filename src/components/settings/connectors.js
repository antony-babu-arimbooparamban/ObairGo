'use client';

import { useCallback, useEffect, useState } from 'react';
import { useWorkspace } from '../workspace-provider';
import { safeServerUrl } from '@/lib/workspace';
import { exportWorkspace } from '@/lib/client-files';
import { api } from '@/lib/api-client';
import { aiTasks, formatRate, formatUsd, providers } from '@/lib/ai-catalog';
import { Button, Icon } from '../ui/icon';
import { Card, LinkButton, Notice } from '../ui/page-parts';
import { Dialog } from '../ui/dialog';
import { ClaudeCard } from './claude-card';

// Provider status, task models and usage come from the local server. API keys never come back to the browser.
export function useAi(enabled = true) {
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
  const blocked = connected && status.blocked;
  const state = !connected ? ['Not connected', ''] : status.error ? ['Needs attention', 'status-error'] : blocked ? [blocked.code === 'billing' ? 'No API credit' : 'Needs attention', 'status-warn'] : ['Connected', 'status-ok'];
  return <section className="panel provider-card">
    <header><span className={`provider-initial provider-${provider.id}`}>{initial}</span><div><h3>{name}</h3><small>{connected ? `Key ${status.keyHint} · ${status.models.filter(m => !m.hidden).length} models` : `${name} API key`}</small></div><span className={`connection-status ${state[1]}`}>{state[0]}</span></header>
    <form className="provider-form" onSubmit={e => { e.preventDefault(); if (key.trim()) connect(key.trim()); }}>
      <label>{connected ? 'Replace API key' : 'API key'}<div className="key-input"><Icon name="connectors-imgIconKey" size={16} themed={false}/><input aria-label={`${name} API key`} type={visible ? 'text' : 'password'} autoComplete="off" spellCheck={false} placeholder={connected ? 'Paste a new key to replace it' : 'Paste your API key'} value={key} onChange={e => setKey(e.target.value)}/><button type="button" className="text-button" onClick={() => setVisible(v => !v)} aria-label={`${visible ? 'Hide' : 'Show'} ${name} key`}><Icon name="connectors-imgIconEye" size={16} themed={false}/></button></div></label>
      {(status?.error || status?.blocked) && !message && <p className={status.error ? 'form-error' : 'form-error form-warning'} role="alert">{status.error || status.blocked.message}</p>}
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

const rate = price => `${formatRate(price.input)} / ${formatRate(price.output)}`;
const modelLabel = m => `${m.name} — ${m.price ? rate(m.price) : 'price unknown'}`;
const priceWords = price => price ? `${formatRate(price.input)} input · ${formatRate(price.output)} output per million tokens` : 'price unknown';
const dateText = value => value ? new Date(value).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
// Cheapest first; models without a price at the end.
const byPrice = (a, b) => (a.price ? 0 : 1) - (b.price ? 0 : 1) || (a.price && b.price ? a.price.input + a.price.output - b.price.input - b.price.output : 0) || a.name.localeCompare(b.name);

// What each account problem means for the user (D56).
const blockedTitle = { billing: name => `${name} has no API credit`, permission: name => `This ${name} key is missing a permission`, auth: name => `${name} rejected the saved key` };

function AiProblems({ ai }) {
  const connected = ai.providers.filter(p => p.connected);
  const working = connected.filter(p => !p.blocked);
  return connected.filter(p => p.blocked).map(p => {
    const name = providers[p.id].name;
    const others = working.map(o => providers[o.id].name).join(' and ');
    const title = (blockedTitle[p.blocked.code] || (n => `${n} cannot be used right now`))(name);
    // With no other working key, Claude Desktop still works with the person's Claude plan (D84).
    const body = others ? `Automatic uses ${others} until this is fixed. ObairGo checks again tomorrow, or when you test the key.` : `${p.blocked.message} Meanwhile, ObairGo works in Claude Desktop with your Claude plan: see “Use ObairGo in Claude”.`;
    const link = p.blocked.code === 'billing' ? providers[p.id].billingUrl : providers[p.id].keysUrl;
    return <div className={`notice ${others ? 'notice-warning' : 'notice-danger'}`} key={p.id} role="status"><div><strong>{title}</strong><p>{body}</p><a className="notice-link" href={link} target="_blank" rel="noopener noreferrer">{p.blocked.code === 'billing' ? `${name} billing` : `${name} API keys`} <Icon name="connectors-imgIconExternal" size={12} themed={false}/></a></div></div>;
  });
}

function PriceEditor({ ai, setAi }) {
  const models = ai.providers.filter(p => p.connected).flatMap(p => p.models.filter(m => !m.hidden).map(m => ({ ...m, provider: p.id })).sort(byPrice));
  const [value, setValue] = useState(() => { const unknown = models.find(m => !m.price) || models[0]; return unknown ? `${unknown.provider}:${unknown.id}` : ''; });
  const split = value.indexOf(':');
  const model = models.find(m => m.provider === value.slice(0, split) && m.id === value.slice(split + 1));
  const own = model?.priceSource === 'yours';
  const [input, setInput] = useState(''); const [output, setOutput] = useState(''); const [error, setError] = useState(''); const [saved, setSaved] = useState('');
  useEffect(() => { setInput(own ? model.price.input : ''); setOutput(own ? model.price.output : ''); setSaved(''); }, [value, own, model?.price?.input, model?.price?.output]);
  if (!models.length) return null;
  async function send(price) {
    try { setAi(await api('/api/ai', { method: 'PATCH', body: { price: { provider: model.provider, model: model.id, ...price } } })); setError(''); setSaved(price.input === null ? 'List price restored.' : 'Price saved.'); }
    catch (err) { setError(err.message); }
  }
  return <form className="price-editor" onSubmit={e => { e.preventDefault(); send({ input: Number(input), output: Number(output) }); }}>
    <label>Model<select value={value} onChange={e => setValue(e.target.value)}>{ai.providers.filter(p => p.connected).map(p => <optgroup key={p.id} label={providers[p.id].name}>{models.filter(m => m.provider === p.id).map(m => <option key={m.id} value={`${p.id}:${m.id}`}>{modelLabel(m)}</option>)}</optgroup>)}</select></label>
    <div className="price-inputs">
      <label>Input, $ per million tokens<input type="number" min="0" max="1000" step="any" inputMode="decimal" required value={input} placeholder={model?.price ? String(model.price.input) : ''} onChange={e => setInput(e.target.value)}/></label>
      <label>Output, $ per million tokens<input type="number" min="0" max="1000" step="any" inputMode="decimal" required value={output} placeholder={model?.price ? String(model.price.output) : ''} onChange={e => setOutput(e.target.value)}/></label>
    </div>
    <div className="inline-actions"><Button type="submit">Save price</Button>{own && <button type="button" className="text-button" onClick={() => send({ input: null })}>Use list price</button>}</div>
    {error && <p className="form-error" role="alert">{error}</p>}
    {saved && <p className="form-success" role="status">{saved}</p>}
    <p className="caption muted">Your price is used for estimates and for Automatic. {own ? 'This model uses your price.' : model?.price ? `List price: ${rate(model.price)}.` : 'List price: unknown.'}</p>
  </form>;
}

function TaskModels({ ai, setAi }) {
  const [showAll, setShowAll] = useState(false);
  const [busy, setBusy] = useState('');
  const [pricing, setPricing] = useState(false);
  const [error, setError] = useState('');
  if (!ai) return null;
  const connected = ai.providers.filter(p => p.connected && p.models.length);
  async function patch(body, task = '') {
    setBusy(task);
    try { setAi(await api('/api/ai', { method: 'PATCH', body })); setError(''); }
    catch (err) { setError(err.message); }
    finally { setBusy(''); }
  }
  function choose(task, value) {
    if (value === 'auto') return patch({ taskModels: { [task]: 'auto' } }, task);
    const split = value.indexOf(':');
    return patch({ taskModels: { [task]: { provider: value.slice(0, split), model: value.slice(split + 1) } } }, task);
  }
  const showAllBox = connected.length ? <label className="check-row"><input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)}/>Show all models</label> : null;
  return <Card title="Models for each task" subtitle="Automatic uses the cheapest model that does each task well. You can pick any model yourself." action={showAllBox}>
    {aiTasks.map(task => { const notice = ai.tasks[task.id]?.notice; return notice ? <Notice key={task.id} title={`${task.short} now uses ${notice.to.name}`} action={<button type="button" className="text-button" onClick={() => patch({ dismissNotice: task.id })}>Dismiss</button>}>It costs less than {notice.from.name} for the same work and passed a test request. To keep {notice.from.name}, choose it below.</Notice> : null; })}
    <AiProblems ai={ai}/>
    <div className="task-models">{aiTasks.map(task => {
      const status = ai.tasks[task.id];
      const choice = status?.choice;
      const manual = status?.mode === 'manual';
      const value = manual && choice ? `${choice.provider}:${choice.model}` : 'auto';
      return <div className="task-model-row" key={task.id}>
        <div className="task-model-copy"><strong>{task.label}</strong><small>{task.description}</small></div>
        <div className="task-model-field">
          <label>Model for {task.label.toLowerCase()}
            <select value={connected.length ? value : ''} disabled={!connected.length || busy === task.id} onChange={e => choose(task.id, e.target.value)}>
              {!connected.length && <option value="">Connect a provider first</option>}
              {connected.length > 0 && <option value="auto">Automatic (cheapest){status?.automatic ? ` — now ${status.automatic.name}` : ''}</option>}
              {connected.map(p => <optgroup key={p.id} label={p.blocked ? `${providers[p.id].name} (${p.blocked.code === 'billing' ? 'no API credit' : 'needs attention'})` : providers[p.id].name}>{p.models.filter(m => showAll || !m.hidden || (manual && choice?.provider === p.id && choice.model === m.id)).sort(byPrice).map(m => <option key={m.id} value={`${p.id}:${m.id}`}>{modelLabel(m)}</option>)}</optgroup>)}
            </select>
          </label>
          {busy === task.id
            ? <p className="task-model-meta caption muted"><span className="spinner" aria-hidden="true"/>{value === 'auto' ? 'Testing the cheapest model with a tiny request…' : 'Saving…'}</p>
            : choice
              ? <p className="task-model-meta caption muted"><span className={`connection-status ${manual ? '' : 'status-ok'}`}>{manual ? 'Chosen by you' : 'Automatic'}</span><span>{providers[choice.provider].name} · {priceWords(choice.price)}{!manual && task.id === 'parse' ? ' · reads PDFs, returns JSON' : ''}{!manual && choice.testedAt ? ` · tested ${dateText(choice.testedAt)}` : ''}</span>{manual && <button type="button" className="text-button" onClick={() => choose(task.id, 'auto')}>Use Automatic</button>}</p>
              : connected.length > 0 && status?.problem ? <p className="form-error" role="alert">{status.problem}</p> : null}
        </div>
      </div>;
    })}</div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="task-models-footer">
      <p className="caption muted">Prices are built in and updated once a day from LiteLLM’s public price list (last checked {dateText(`${ai.priceList.checked}T12:00:00`)}). The list can be wrong, so you can set your own price for any model. Automatic never picks a model without a price.</p>
      {connected.length > 0 && <button type="button" className="text-button" aria-expanded={pricing} onClick={() => setPricing(v => !v)}>{pricing ? 'Close price editor' : 'Set a price for a model'}</button>}
      {pricing && <PriceEditor ai={ai} setAi={setAi}/>}
    </div>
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
  const { state, ready, update, notify } = useWorkspace();
  const ai = useAi();
  const [adding, setAdding] = useState(false); const [error, setError] = useState(''); const [removing, setRemoving] = useState(null);
  function saveServer(e) { e.preventDefault(); const form = new FormData(e.currentTarget); const name = String(form.get('name') || '').trim(); const url = safeServerUrl(form.get('url')); if (!name || !url) { setError('Use a name and an HTTPS endpoint without credentials, query parameters or a fragment.'); return; } if (state.servers.length >= 20) { setError('A maximum of 20 server definitions can be saved.'); return; } if (state.servers.some(s => s.url === url)) { setError('This endpoint is already saved.'); return; } update(s => ({ ...s, servers: [...s.servers, { id: crypto.randomUUID(), name, url }] })); setAdding(false); setError(''); notify('Server definition saved. No token was stored and no connection was made.'); }
  const summary = [
    { id: 'providers', label: 'Connected providers', value: ai.ai ? `${ai.ai.providers.filter(p => p.connected).length} / ${ai.ai.providers.length}` : '—' },
    { id: 'usage', label: 'Est. spend this month', value: ai.usage ? formatUsd(ai.usage.costUsd) : '—' },
    { id: 'servers', label: 'Saved MCP servers', value: ready ? state.servers.length : '—' },
  ];
  return <main id="main-content" className="connector-page">
    <header className="connector-overview">
      <div className="connector-intro">
        <div><h1>Connectors</h1>
        <p>Choose how AI works in your workspace. Connect a provider, manage models and track usage.</p></div>
        <a href="#claude"><Icon name="claude-imgIconPlug" size={16}/>Manage Claude Desktop <span aria-hidden="true">↓</span></a>
      </div>
      <dl className="connector-summary">{summary.map(({ id, label, value }) =>
        <div key={id}><dt><a href={`#${id}`}>{label}<span aria-hidden="true">↘</span></a></dt><dd>{value}</dd></div>
      )}</dl>
    </header>
    <section id="providers" className="connector-providers" aria-labelledby="providers-heading">
      <header><h2 id="providers-heading">AI providers</h2><p>Add an API key to run tasks directly in ObairGo. Your provider bills for usage.</p></header>
      {ai.error && <p className="form-error" role="alert">{ai.error} <button type="button" className="text-button" onClick={ai.refresh}>Retry</button></p>}
      <ProviderCards ai={ai}/>
    </section>
    <ClaudeCard/>
    <TaskModels ai={ai.ai} setAi={ai.setAi}/>
    <div id="usage"><UsageCard usage={ai.usage} setUsage={ai.setUsage}/>{!ai.usage && <p className="caption muted">{ai.error ? 'Usage is unavailable.' : 'Loading usage…'}</p>}</div>
    <div className="connector-storage"><div id="servers">
    <Card title="MCP servers" subtitle="Save endpoints for the job search services you use." action={<Button onClick={() => setAdding(true)}>Add MCP server</Button>}><div className="server-list">{state.servers.length ? state.servers.map(server => <article className="server-row" key={server.id}><Icon name="connectors-imgIconServer" size={24} themed={false}/><div><strong>{server.name}</strong><small>{server.url}</small></div><span className="connection-status">Not connected</span><Button onClick={() => notify('Connection testing requires the local MCP integration. No request was made.')}>Test connection</Button><button className="text-button" onClick={() => setRemoving(server)}>Remove</button></article>) : <p className="muted">No MCP servers saved. Add an Apify MCP endpoint or another server to prepare job search.</p>}</div><div className="inline-actions"><LinkButton href="/jobs?add=1">Try a job search</LinkButton><Button onClick={() => notify('Each server requires a secure server-side token store before tool access can be enabled.')}>Manage access</Button></div><p className="caption muted">External search services may have their own pricing. Never expose a token in a job URL.</p></Card>
    </div><DatabaseCard/></div>
    {adding && <Dialog title="Connect an MCP server" onClose={() => setAdding(false)}><form className="stack-form" onSubmit={saveServer}><label>Server name<input name="name" required maxLength={160} placeholder="My job search server"/></label><label>Server endpoint<input type="url" name="url" required placeholder="https://your-server.example/mcp"/></label><label>Authentication<select disabled><option>Bearer token · secure storage pending</option></select></label><label>Token<input type="password" autoComplete="off" placeholder="Not stored in this preview"/></label><p className="caption muted">Only the name and endpoint are saved. The token is discarded when this dialog closes.</p>{error && <p className="form-error" role="alert">{error}</p>}<Button type="submit" variant="primary">Save server definition</Button></form></Dialog>}
    {removing && <Dialog title="Remove server definition?" onClose={() => setRemoving(null)}><p>{removing.name} will be removed from your workspace. Other jobs and files are unaffected.</p><div className="dialog-actions"><Button variant="danger" onClick={() => { update(s => ({ ...s, servers: s.servers.filter(x => x.id !== removing.id) })); setRemoving(null); }}>Remove server</Button><Button onClick={() => setRemoving(null)}>Keep server</Button></div></Dialog>}
  </main>;
}
