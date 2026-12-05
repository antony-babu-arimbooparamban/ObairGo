'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { DRAFTS_KEY } from '@/lib/job-drafts';
import { WORKSPACE_KEY, emptyWorkspace, hasWorkspaceData, hydrateWorkspace, sanitizePreferences, workspaceDiff } from '@/lib/workspace';
import { api } from '@/lib/api-client';
import { refreshMatches } from '@/lib/job-match';
import { DatabaseSetup } from './database-setup';

// Only the theme choice is cached in the browser, so the first paint uses it. Everything else lives in MongoDB (D35).
const PREFERENCES_KEY = 'obairgo.preferences';

function readBrowserWorkspace() {
  try { const raw = localStorage.getItem(WORKSPACE_KEY); const legacy = localStorage.getItem(DRAFTS_KEY); return raw === null && legacy === null ? null : hydrateWorkspace(raw, legacy); }
  catch { return null; }
}
function clearBrowserWorkspace() { try { localStorage.removeItem(WORKSPACE_KEY); localStorage.removeItem(DRAFTS_KEY); } catch { /* Nothing to clear. */ } }

const Context = createContext(null);
export function WorkspaceProvider({ children }) {
  const [state, setState] = useState(emptyWorkspace);
  const current = useRef(state);
  const saved = useRef(null); // The workspace as the database last confirmed it.
  const [status, setStatus] = useState({ db: 'loading', message: '' });
  const [saving, setSaving] = useState('saved');
  const [cachedPreferences, setCachedPreferences] = useState(null);
  const [notice, notify] = useState('');
  const timer = useRef(null); const busy = useRef(false); const failures = useRef(0); const flushRef = useRef(null);
  const pathname = usePathname();
  const ready = status.db === 'ok';
  // pending → saving → saved (or failed). Also set on <html data-saving> for the browser check.
  const mark = value => { setSaving(value); document.documentElement.dataset.saving = value; };

  const load = useCallback(async () => {
    setStatus(s => ({ ...s, db: s.db === 'ok' ? 'ok' : 'loading' }));
    try {
      let { initialized, workspace } = await api('/api/workspace');
      if (!initialized) {
        // D37: data an earlier version kept in this browser moves into the empty database once.
        const browser = readBrowserWorkspace();
        if (browser && hasWorkspaceData(browser)) {
          try { await api('/api/workspace/import', { method: 'POST', body: { workspace: browser } }); clearBrowserWorkspace(); notify('Your earlier workspace moved from this browser into the local database.'); }
          catch (err) { if (err.status !== 409) throw err; }
          ({ workspace } = await api('/api/workspace'));
        } else if (browser) clearBrowserWorkspace();
      }
      current.current = workspace; saved.current = workspace; setState(workspace);
      setStatus({ db: 'ok', message: '' }); mark('saved');
      // Stored match percents follow the profile as it is now (a profile changed elsewhere, or older data).
      const fresh = refreshMatches(workspace);
      if (fresh !== workspace) update(fresh);
    } catch (err) {
      setStatus({ db: err.status === 503 ? 'unavailable' : 'error', message: err.message });
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  // Saves what changed since the last confirmed save. Failed saves stay on the page and are retried.
  flushRef.current = async () => {
    clearTimeout(timer.current); timer.current = null;
    if (busy.current || !saved.current) return;
    const target = current.current;
    const ops = workspaceDiff(saved.current, target);
    if (!ops) { mark('saved'); return; }
    busy.current = true; mark('saving');
    try {
      await api('/api/workspace', { method: 'POST', body: ops });
      saved.current = target;
      if (failures.current) notify('All changes are saved to the local database.');
      failures.current = 0; mark(current.current === target ? 'saved' : 'pending');
    } catch (err) {
      failures.current += 1; mark('failed');
      if (failures.current === 1) notify(`Not saved yet. ${err.message} Keep this page open; ObairGo will try again.`);
    } finally { busy.current = false; }
    if (current.current !== saved.current) timer.current = setTimeout(() => flushRef.current(), failures.current ? Math.min(30000, 2000 * 2 ** (failures.current - 1)) : 0);
  };

  function update(updater) {
    let next = typeof updater === 'function' ? updater(current.current) : updater;
    // Saved job analyses are checked again, for free, whenever the profile changes (D73).
    if (next.profile !== current.current.profile) next = refreshMatches(next);
    current.current = next; setState(next);
    if (saved.current && next !== saved.current) mark('pending');
    if (!timer.current && !busy.current) timer.current = setTimeout(() => flushRef.current(), 150);
    return true;
  }

  // Values the server owns (the resume) change the page without being sent back.
  function adopt(patch) {
    const inSync = current.current === saved.current;
    const next = { ...current.current, ...patch };
    current.current = next; setState(next);
    if (saved.current) saved.current = inSync ? next : { ...saved.current, ...patch };
  }

  useEffect(() => {
    if (saving === 'saved') return undefined;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saving]);

  // Changes not saved yet when the page closes are sent with keepalive, which outlives the page.
  useEffect(() => {
    const send = () => {
      if (!saved.current || current.current === saved.current) return;
      const ops = workspaceDiff(saved.current, current.current);
      const body = ops && JSON.stringify(ops);
      if (body && body.length < 60000) fetch('/api/workspace', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body }).catch(() => {});
    };
    window.addEventListener('pagehide', send);
    return () => window.removeEventListener('pagehide', send);
  }, []);

  useEffect(() => { try { const cached = JSON.parse(localStorage.getItem(PREFERENCES_KEY)); if (cached) setCachedPreferences(sanitizePreferences(cached)); } catch { /* No cached theme. */ } }, []);
  const preferences = ready ? state.preferences : cachedPreferences || state.preferences;
  useEffect(() => {
    if (ready) try { localStorage.setItem(PREFERENCES_KEY, JSON.stringify(state.preferences)); } catch { /* The theme cache is optional. */ }
  }, [ready, state.preferences]);
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => {
      document.documentElement.dataset.theme = preferences.theme === 'system' ? media.matches ? 'dark' : 'light' : preferences.theme;
      document.documentElement.dataset.accent = preferences.accent;
      document.documentElement.dataset.motion = preferences.motion;
    };
    sync(); media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [preferences]);

  // The home page works without the database; every workspace page needs it.
  const blocked = (status.db === 'unavailable' || status.db === 'error') && pathname !== '/';
  return <Context.Provider value={{ state, update, adopt, ready, notice, notify, saving, database: status, retry: load }}>
    {blocked ? <DatabaseSetup status={status} onRetry={load}/> : children}
    {notice && <div className="toast" role="status"><span>{notice}</span><button className="text-button" onClick={() => notify('')} aria-label="Dismiss notification">Dismiss</button></div>}
  </Context.Provider>;
}
export function useWorkspace() { const value = useContext(Context); if (!value) throw new Error('WorkspaceProvider is required'); return value; }
