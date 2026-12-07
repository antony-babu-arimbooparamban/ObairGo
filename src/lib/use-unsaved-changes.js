'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/icon';

// Warns before unsaved edits are lost (D86: ObairGo's own dialog, not the browser's confirm box).
// Returns the dialog to render; it is null until the person clicks a link away from the page.
// Closing or reloading the tab can only be warned about by the browser itself, so that stays the browser's prompt.
export function useUnsavedChanges(dirty) {
  const router = useRouter();
  const [pending, setPending] = useState(null);
  const leaving = useRef(false);
  useEffect(() => {
    if (!dirty) return;
    const unload = e => { if (leaving.current) return; e.preventDefault(); e.returnValue = ''; };
    const navigate = e => {
      const a = e.target.closest?.('a[href]');
      if (!a || a.target === '_blank' || a.hasAttribute('download') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const url = new URL(a.href, location.href);
      if (url.pathname === location.pathname && url.search === location.search) return;
      e.preventDefault(); e.stopPropagation();
      setPending(url);
    };
    window.addEventListener('beforeunload', unload); document.addEventListener('click', navigate, true);
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', navigate, true); };
  }, [dirty]);

  function leave() {
    const url = pending; setPending(null); leaving.current = true;
    if (url.origin === location.origin) router.push(url.pathname + url.search + url.hash);
    else window.location.href = url.href;
  }

  return pending && <Dialog title="Leave without saving?" className="confirm-dialog" onClose={() => setPending(null)}>
    <p>You have changes on this page that are not saved yet. If you leave now, they are lost.</p>
    <div className="dialog-actions">
      <Button type="button" variant="primary" onClick={() => setPending(null)}>Stay and keep editing</Button>
      <Button type="button" variant="danger" onClick={leave}>Leave without saving</Button>
    </div>
  </Dialog>;
}
