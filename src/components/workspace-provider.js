'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { DRAFTS_KEY } from '@/lib/job-drafts';
import { WORKSPACE_KEY, emptyWorkspace, hydrateWorkspace } from '@/lib/workspace';

const Context = createContext(null);
export function WorkspaceProvider({ children }) {
  const [state, setState] = useState(emptyWorkspace);
  const current = useRef(state);
  const [ready, setReady] = useState(false);
  const [notice, notify] = useState('');
  useEffect(() => {
    try { const loaded = hydrateWorkspace(localStorage.getItem(WORKSPACE_KEY), localStorage.getItem(DRAFTS_KEY)); current.current = loaded; setState(loaded); }
    catch { notify('Browser storage is unavailable. Changes will last for this session only.'); }
    setReady(true);
  }, []);
  function update(updater) {
    const next = typeof updater === 'function' ? updater(current.current) : updater;
    current.current = next; setState(next);
    try { localStorage.setItem(WORKSPACE_KEY, JSON.stringify(next)); }
    catch { notify('Changes are kept for this session. Browser storage is full or unavailable. Export a backup to keep a copy.'); return false; }
    return true;
  }
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const sync = () => {
      const p = state.preferences;
      document.documentElement.dataset.theme = p.theme === 'system' ? media.matches ? 'dark' : 'light' : p.theme;
      document.documentElement.dataset.accent = p.accent;
      document.documentElement.dataset.motion = p.motion;
    };
    sync(); media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, [state.preferences]);
  return <Context.Provider value={{ state, update, ready, notice, notify }}>{children}{notice && <div className="toast" role="status"><span>{notice}</span><button className="text-button" onClick={() => notify('')} aria-label="Dismiss notification">Dismiss</button></div>}</Context.Provider>;
}
export function useWorkspace() { const value = useContext(Context); if (!value) throw new Error('WorkspaceProvider is required'); return value; }
