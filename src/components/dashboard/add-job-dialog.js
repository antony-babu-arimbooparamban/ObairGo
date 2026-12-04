'use client';

import { useState } from 'react';
import { Dialog } from '../ui/dialog';
import { Button } from '../ui/icon';
import { MAX_DRAFTS, validateDraft } from '@/lib/job-drafts';

export function AddJobDialog({ initialUrl = '', initialMethod = 'manual', existing, onSave, onClose }) {
  const [error, setError] = useState('');
  const [method, setMethod] = useState(['link','search','manual'].includes(initialMethod)?initialMethod:'manual');
  const [link, setLink] = useState(initialUrl);
  function submit(event) {
    event.preventDefault();
    if (existing.filter(job => job.localDraft).length >= MAX_DRAFTS) { setError('You have reached 100 local drafts.'); return; }
    const result = validateDraft(Object.fromEntries(new FormData(event.currentTarget)), existing);
    if (result.error) { setError(result.error); return; }
    onSave({ ...result.data, id: crypto.randomUUID(), localDraft: true, stage: 'Saved', match: null, files: 0, updated: 'Just now', createdAt: new Date().toISOString() });
  }
  return <Dialog title="Add a job" onClose={onClose} className="add-job-dialog" closeIcon="manual-imgIcon">
    <p className="muted">Keep every opportunity in your workspace.</p>
    <div className="entry-tabs" aria-label="Job entry method">{[['link','Paste link'],['search','Search jobs'],['manual','Enter manually']].map(([value,label])=><button key={value} type="button" aria-pressed={method===value} onClick={()=>setMethod(value)}>{label}</button>)}</div>
    {method==='link'&&<div className="entry-provider-state"><label>Job post URL<input type="url" value={link} onChange={e=>setLink(e.target.value)} placeholder="https://careers.company.example/job" maxLength={2048}/></label><p className="muted">Automatic link extraction needs a backend integration. Enter the details manually and keep this link with the job.</p><Button onClick={()=>setMethod('manual')}>Enter details manually</Button></div>}
    {method==='search'&&<div className="entry-provider-state"><h3>Search connected job boards</h3><p className="muted">Apify search is not connected yet. Set up your connector preferences, or add a job you found manually.</p><div className="inline-actions"><a className="button button-secondary" href="/connectors">Open Connectors</a><Button onClick={()=>setMethod('manual')}>Enter details manually</Button></div></div>}
    {method==='manual'&&<form onSubmit={submit}>
      <div className="form-grid">
        <label>Job title *<input name="role" placeholder="Frontend Engineer" required maxLength={160} autoFocus /></label>
        <label>Company *<input name="company" placeholder="Northwind" required maxLength={160} /></label>
        <label>Location<input name="location" placeholder="Kochi, India" maxLength={160} /></label>
        <label>Work mode<select name="workMode"><option>Remote</option><option>Hybrid</option><option>On-site</option></select></label>
        <label>Salary range (optional)<input name="salary" placeholder="₹28–36 LPA" maxLength={160} /></label>
        <label>Recruiter email (optional)<input type="email" name="email" placeholder="recruiter@company.example" maxLength={254} /></label>
        <label className="full-width">Original job URL (optional)<input type="url" name="url" placeholder="https://careers.company.example/job" defaultValue={link} maxLength={2048} /></label>
        <label className="full-width">Job description *<textarea name="description" rows={4} placeholder="Paste the full responsibilities, requirements and skills here." required maxLength={30000} /></label>
      </div>
      <p className="caption muted">Saved in this browser for now. AI analysis and MongoDB storage are not connected yet.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="dialog-actions"><Button type="submit" icon="manual-imgIcon1">Save job only</Button><Button type="button" variant="ai" icon="manual-imgIconSparkles" disabled title="An AI provider must be connected before analysis">Save &amp; analyze match</Button></div>
    </form>}
  </Dialog>;
}
