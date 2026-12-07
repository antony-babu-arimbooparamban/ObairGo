'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { EXTENSION_FILE, toolActions } from '@/lib/claude-connector';
import { api } from '@/lib/api-client';
import { useWorkspace } from '../workspace-provider';
import { Icon } from '../ui/icon';

const EXTENSION_URL = '/api/mcp/extension';
const CLAUDE_DOWNLOAD = 'https://claude.ai/download';
const APIFY_IN_CLAUDE = 'https://docs.apify.com/platform/integrations/mcp';

// Whether Claude Desktop has started ObairGo (D79). Polls while the page is visible, and on focus.
export function useClaudeStatus(poll = 0) {
  const [status, setStatus] = useState(null);
  const refresh = useCallback(async () => {
    try { setStatus(await api('/api/mcp')); }
    catch { setStatus(current => current || { connected: false, running: false }); }
  }, []);
  useEffect(() => {
    refresh();
    if (!poll) return undefined;
    const timer = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, poll);
    window.addEventListener('focus', refresh);
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [poll, refresh]);
  return status;
}

function whenText(value, now = new Date()) {
  const at = new Date(value);
  const minutes = Math.floor((now - at) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const time = at.toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' });
  if (at.toDateString() === now.toDateString()) return `today at ${time}`;
  return `${at.toLocaleDateString('en', { day: 'numeric', month: 'short' })} at ${time}`;
}

const appName = client => !client?.name || /claude/i.test(client.name) ? 'Claude Desktop' : client.name;
const steps = [
  ['Download the ObairGo extension', `One file, ${EXTENSION_FILE}, made for this computer.`],
  ['Open the file', 'Double-click it, or drag it into the Claude Desktop window. Claude shows ObairGo’s tools.'],
  ['Click Install in Claude', 'Then ask Claude, for example: “List my saved jobs in ObairGo.”'],
];

function ConnectedState({ status }) {
  const [removing, setRemoving] = useState(false);
  const name = appName(status.client);
  const used = status.lastUsedAt ? `Last used ${whenText(status.lastUsedAt)}` : '';
  return <div className="claude-status" role="status">
    <p className="claude-status-title"><span className={`connection-status ${status.running ? 'status-ok' : ''}`}>{status.running ? 'Connected' : 'Installed'}</span><strong>{status.running ? `${name} is using ObairGo` : `${name} is closed`}</strong></p>
    {status.running
      ? <p>{used ? `${used} · ${toolActions[status.lastTool] || 'used ObairGo'}.` : 'Ready. Ask Claude, for example: “List my saved jobs in ObairGo.”'}</p>
      : <p>ObairGo starts again when you open {name}.{used ? ` ${used}.` : ''}</p>}
    <p className="caption muted">{name} runs ObairGo from this folder, so ObairGo updates reach Claude without installing again. If you move the ObairGo folder, download the extension again.</p>
    <div className="claude-actions">
      <a className="button button-secondary" href={EXTENSION_URL} download={EXTENSION_FILE}><Icon name="jobs-files-imgIconDownload" themed={false}/>Download again</a>
      <button type="button" className="text-button" aria-expanded={removing} onClick={() => setRemoving(value => !value)}>How to remove it</button>
    </div>
    {removing && <p className="caption muted">In Claude Desktop, open Settings, then Extensions, choose ObairGo and click Uninstall. Your profile, jobs and files stay in ObairGo.</p>}
  </div>;
}

// "Use ObairGo in Claude" on Connectors (D74–D80, Figma 97:6728 and 97:6789) and in onboarding step 1 (D81, Figma 101:6949).
// `compact` leaves out the Apify row; `onStatus` hears every status the card reads.
export function ClaudeCard({ compact = false, onStatus }) {
  const { notify } = useWorkspace();
  const [downloaded, setDownloaded] = useState(false);
  // Checks every 3 seconds after the download, so the card turns Connected soon after Install.
  const status = useClaudeStatus(downloaded ? 3000 : 15000);
  const wasConnected = useRef(null);
  useEffect(() => {
    if (!status) return;
    if (wasConnected.current === false && status.connected) notify('ObairGo is connected to Claude.');
    wasConnected.current = status.connected;
  }, [status, notify]);
  useEffect(() => { if (status) onStatus?.(status); }, [status, onStatus]);
  const pill = !status ? ['Checking', ''] : !status.connected ? ['Not connected', ''] : status.running ? ['Connected', 'status-ok'] : ['Installed', ''];
  return <section className="panel claude-card" id="claude" aria-labelledby="claude-card-title">
    <header>
      <span className="claude-tile"><Icon name="jobs-match-imgIconSparkles" size={20} themed={false}/></span>
      <div><h2 id="claude-card-title">{compact ? 'Set up Claude Desktop' : 'Use ObairGo in Claude'}</h2><p>{compact ? 'Install the extension to work with ObairGo in a Claude chat.' : 'No API key needed. Claude does the AI work with your Claude plan; ObairGo keeps your profile, jobs and files on this computer.'}</p></div>
      <span className={`connection-status ${pill[1]}`}>{pill[0]}</span>
    </header>
    {status?.connected ? <ConnectedState status={status}/> : <>
      <ol className="claude-steps">{steps.map(([title, text], index) => <li key={title}><span className="claude-step-number" aria-hidden="true">{index + 1}</span><div><strong>{title}</strong><small>{text}</small></div></li>)}</ol>
      <div className="claude-actions">
        <a className="button button-primary" href={EXTENSION_URL} download={EXTENSION_FILE} onClick={() => setDownloaded(true)}><Icon name="claude-imgIconDownload" themed={false}/>Connect ObairGo to Claude</a>
        <a className="button button-ghost" href={CLAUDE_DOWNLOAD} target="_blank" rel="noopener noreferrer"><Icon name="claude-imgIconExternal" themed={false}/>Get Claude Desktop</a>
      </div>
      {downloaded && <p className="form-success" role="status">{EXTENSION_FILE} is in your Downloads folder. Open it, then click Install in Claude. This card changes to Connected when Claude starts ObairGo.</p>}
      {compact ? <details className="connect-details"><summary>Requirements and privacy</summary><p>Use the Claude Desktop app on this computer. Data Claude reads becomes part of your chat. Claude asks before saving changes unless you grant ongoing permission.</p></details> :
        <p className="caption muted">Needs the Claude Desktop app on this computer; claude.ai in a browser cannot reach it. What Claude reads through ObairGo becomes part of your Claude chat. Claude asks before ObairGo saves anything, unless you allow it always.</p>}
    </>}
    {!compact && <div className="claude-apify">
      <div><strong>Search job boards in Claude</strong><small>Add Apify’s own connector in Claude with your Apify account. Claude saves the jobs you pick into ObairGo.</small></div>
      <a className="button button-secondary" href={APIFY_IN_CLAUDE} target="_blank" rel="noopener noreferrer"><Icon name="claude-imgIconExternal" themed={false}/>Add Apify in Claude</a>
    </div>}
  </section>;
}
