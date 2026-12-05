'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api-client';
import { Button, Icon } from '../ui/icon';
import { LinkButton, Notice } from '../ui/page-parts';

// "Do this in Claude" (D80): without an API key, ObairGo copies a short message for this job and opens Claude Desktop.
// ObairGo never sends the message itself; Claude does the work through the ObairGo extension and the page updates.
const OPEN_CLAUDE = 'claude://';

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

// `resetKey` hides the panel when it changes, for example when Claude saved the result.
export function useDoInClaude(resetKey) {
  const [shown, setShown] = useState(null);
  const connected = useRef(null);
  const check = useCallback(() => api('/api/mcp').then(status => { connected.current = status.connected; return status.connected; }).catch(() => false), []);
  useEffect(() => { check(); }, [check]);
  useEffect(() => { setShown(null); }, [resetKey]);

  // Returns true when the message went to Claude (copied, or shown to copy), false when Claude is not connected yet.
  async function start(message) {
    // Checked on load, so the click can open Claude at once; checked again only when it was not connected.
    if (!connected.current && !(await check())) { setShown({ connect: true }); return false; }
    const copied = await copyText(message);
    setShown({ message, copied });
    if (copied) window.location.href = OPEN_CLAUDE;
    return true;
  }

  const panel = !shown ? null : shown.connect
    ? <Notice kind="ai" title="Connect ObairGo to Claude first" action={<LinkButton href="/connectors#claude" icon="claude-imgIconPlug">Go to Connectors</LinkButton>}>It takes about a minute, once. Then “Do this in Claude” works for every job.</Notice>
    : <div className="claude-handoff" role="status">
      <p className="claude-handoff-title">{shown.copied && <Icon name="connectors-imgIconCheck" themed={false}/>}{shown.copied ? 'Message copied. Paste it into a new chat in Claude.' : 'Copy this message into a new chat in Claude.'}</p>
      <p className="claude-message">{shown.message}</p>
      <div className="claude-actions">
        <a className="button button-secondary" href={OPEN_CLAUDE}><Icon name="claude-imgIconExternal" themed={false}/>Open Claude</a>
        <button type="button" className="text-button icon-text-button" onClick={async () => setShown({ ...shown, copied: await copyText(shown.message) })}><Icon name="claude-imgIconCopy" themed={false}/>Copy again</button>
        <button type="button" className="text-button" onClick={() => setShown(null)}>Close</button>
      </div>
    </div>;
  return { start, panel };
}

// Why Claude does the work here (D84): no API key at all, or a saved key that cannot run now (no credit, a missing
// permission). Pass true for the second; the words start a sentence such as "… so Claude reads it".
export const claudeWhy = keyCannotRun => keyCannotRun ? 'Your API key can’t run right now, so Claude' : 'No API key here, so Claude';
// A job cost's reason other than 'none' means a key is saved but cannot do the task.
export const keyCannotRun = reason => Boolean(reason) && reason !== 'none';

export function ClaudeButton({ onClick, children = 'Do this in Claude', ...props }) {
  return <Button variant="ai" icon="imgIconSparkles" onClick={onClick} {...props}>{children}</Button>;
}
