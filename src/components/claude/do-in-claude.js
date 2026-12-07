'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api-client';
import { Button, Icon } from '../ui/icon';
import { LinkButton, Notice } from '../ui/page-parts';

// "Do this in Claude" (D80, D86): without an API key, ObairGo copies a short message for this job. The person pastes it
// into Claude Desktop themselves: ObairGo no longer opens a claude:// link, which only showed the browser's own popup.
// ObairGo never sends the message itself; Claude does the work through the ObairGo extension and the page updates.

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
    // Checked on load; checked again only when it was not connected.
    if (!connected.current && !(await check())) { setShown({ connect: true }); return false; }
    setShown({ message, copied: await copyText(message) });
    return true;
  }

  const panel = !shown ? null : shown.connect
    ? <Notice kind="ai" title="Connect ObairGo to Claude first" action={<LinkButton href="/connectors#claude" icon="claude-imgIconPlug">Go to Connectors</LinkButton>}>It takes about a minute, once. Then “Do this in Claude” works for every job.</Notice>
    : <div className="claude-handoff" role="status">
      <p className="claude-handoff-title">{shown.copied && <Icon name="connectors-imgIconCheck" themed={false}/>}{shown.copied ? 'Message copied. Paste it into a new chat in Claude Desktop.' : 'Copy this message and paste it into a new chat in Claude Desktop.'}</p>
      <p className="claude-message">{shown.message}</p>
      <div className="claude-actions">
        <Button type="button" variant={shown.copied ? 'secondary' : 'primary'} icon="claude-imgIconCopy" onClick={async () => setShown({ ...shown, copied: await copyText(shown.message) })}>{shown.copied ? 'Copied' : 'Copy'}</Button>
        <Button type="button" onClick={() => setShown(null)}>Close</Button>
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
