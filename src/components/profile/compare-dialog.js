'use client';

import { useState } from 'react';
import { formatEstimate } from '@/lib/ai-catalog';
import { Button } from '../ui/icon';
import { Dialog } from '../ui/dialog';

// D47: a new resume when a profile exists. "Keep mine" is chosen for every section until the user picks "Use new".
export function CompareDialog({ rows, costUsd, onApply, onCancel }) {
  const changed = rows.filter(r => r.change);
  const same = rows.filter(r => !r.change);
  const [useNew, setUseNew] = useState([]);
  const pick = (key, value) => setUseNew(list => (value ? [...new Set([...list, key])] : list.filter(k => k !== key)));
  return <Dialog title="Your new resume is different" onClose={onCancel} className="compare-dialog">
    <p>Choose what to keep for each section. Your edits stay unless you pick the new version.</p>
    <ul className="compare-rows">{changed.map(row => <li key={row.key} className="compare-row">
      <div><strong>{row.label}</strong><p>{row.change}</p></div>
      <div className="segmented" role="group" aria-label={`${row.label}: keep yours or use the new resume`}>
        <button type="button" aria-pressed={!useNew.includes(row.key)} onClick={() => pick(row.key, false)}>Keep mine</button>
        <button type="button" aria-pressed={useNew.includes(row.key)} onClick={() => pick(row.key, true)}>Use new</button>
      </div>
    </li>)}</ul>
    {same.length > 0 && <p className="caption muted">No changes in {same.map(r => r.label.toLowerCase()).join(', ')}.</p>}
    <div className="dialog-actions"><Button variant="primary" onClick={() => onApply(useNew)}>Apply choices</Button><Button variant="ghost" onClick={onCancel}>Cancel</Button></div>
    <p className="caption muted">{Number.isFinite(costUsd) ? `Reading the new resume cost about ${formatEstimate(costUsd)}. ` : ''}Your saved profile does not change until you save it.</p>
  </Dialog>;
}
