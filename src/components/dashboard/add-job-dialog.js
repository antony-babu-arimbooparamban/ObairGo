'use client';

import { useEffect, useRef, useState } from 'react';
import { Dialog } from '../ui/dialog';
import { Button, Icon } from '../ui/icon';
import { MAX_DRAFTS, validateDraft } from '@/lib/job-drafts';
import { api } from '@/lib/api-client';
import { formatEstimate } from '@/lib/ai-catalog';
import { about } from '../jobs/job-tasks';
import { ClaudeSearch } from '../jobs/claude-search';
import { jobsAtCompany, organisationIdFor } from '@/lib/organisations';
import '../tags/tags.css';

const wordCount = text => (String(text || '').trim() ? String(text).trim().split(/\s+/).length : 0);

// The job form for every way of adding a job: typed in, checked after reading a link, or a pasted description (D63).
function JobForm({ initial = {}, source, analyzeCost, analyzeProblem, existing, workspace, onSave, focus = 'role', emailFound = false }) {
  const [error, setError] = useState('');
  const [company, setCompany] = useState(initial.company || '');
  // D106: a heads-up when the company already has jobs in the workspace.
  const already = workspace && company.trim() ? jobsAtCompany(workspace, company) : [];
  function submit(event) {
    event.preventDefault();
    if (existing.filter(job => job.localDraft).length >= MAX_DRAFTS) { setError('You have reached 100 local drafts.'); return; }
    const result = validateDraft(Object.fromEntries(new FormData(event.currentTarget)), existing);
    if (result.error) { setError(result.error); return; }
    const analyze = event.nativeEvent.submitter?.value === 'analyze';
    onSave({ ...result.data, id: crypto.randomUUID(), source }, { analyze });
  }
  const canAnalyze = Boolean(analyzeCost);
  return <form onSubmit={submit}>
    <div className="form-grid">
      <label>Job title *<input name="role" placeholder="Frontend Engineer" required maxLength={160} defaultValue={initial.role} autoFocus={focus === 'role'} /></label>
      <label>Company *<input name="company" placeholder="Northwind" required maxLength={160} value={company} onChange={e => setCompany(e.target.value)} />{already.length > 0 && <span className="company-warning" role="status">You already have {already.length} job{already.length === 1 ? '' : 's'} at {already[0].company}: {already.slice(0, 3).map(j => `${j.role} (${j.stage})`).join(', ')}{already.length > 3 ? '…' : ''}. <a href={`/organisations/${encodeURIComponent(organisationIdFor(workspace, company))}`} target="_blank" rel="noopener">See organisation</a></span>}</label>
      <label>Location<input name="location" placeholder="Kochi, India" maxLength={160} defaultValue={initial.location} /></label>
      <label>Work mode<select name="workMode" defaultValue={initial.workMode || 'Remote'}><option>Remote</option><option>Hybrid</option><option>On-site</option></select></label>
      <label>Salary range (optional)<input name="salary" placeholder="₹28–36 LPA" maxLength={160} defaultValue={initial.salary} /></label>
      <label>Recruiter email (optional)<input type="email" name="email" placeholder="recruiter@company.example" maxLength={254} defaultValue={initial.email} />{emailFound && <small className="field-note">Found in the post. Check it before you send anything.</small>}</label>
      <label className="full-width">Original job URL (optional)<input type="url" name="url" placeholder="https://careers.company.example/job" defaultValue={initial.url} maxLength={2048} /></label>
      <label className="full-width">Job description *<textarea name="description" rows={focus === 'description' ? 7 : 5} placeholder="Paste the full responsibilities, requirements and skills here." required maxLength={30000} defaultValue={initial.description} autoFocus={focus === 'description'} /></label>
    </div>
    <p className="caption muted">Saved in your local database. “Save &amp; analyze” sends the job post, not your profile, to your AI provider.</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="dialog-actions"><Button type="submit" value="save" icon="manual-imgIcon1">Save job only</Button><Button type="submit" value="analyze" variant="ai" icon="manual-imgIconSparkles" disabled={!canAnalyze} title={canAnalyze ? undefined : analyzeProblem || 'Connect an AI provider in Connectors to analyze jobs.'}>Save &amp; analyze{canAnalyze && about(analyzeCost) ? ` · ${about(analyzeCost)}` : ''}</Button></div>
  </form>;
}

export function AddJobDialog({ initialUrl = '', initialMethod = 'manual', existing, workspace, costs, onSave, onClose }) {
  const [method, setMethod] = useState(['link','search','manual'].includes(initialMethod)?initialMethod:'manual');
  const [link, setLink] = useState(initialUrl);
  // idle → reading → review, or paste when the site cannot be read.
  const [phase, setPhase] = useState('idle');
  const [read, setRead] = useState(null);
  const [problem, setProblem] = useState('');
  const analyzeCost = costs?.analyze || null;
  const analyzeProblem = costs?.readingProblem || '';
  const formProps = { existing, workspace, onSave, analyzeCost, analyzeProblem };

  async function readLink(event) {
    event?.preventDefault();
    setProblem(''); setPhase('reading');
    try {
      const result = await api('/api/jobs/fetch', { method: 'POST', body: { url: link } });
      setRead(result); setPhase('review');
    } catch (err) {
      if (['blocked', 'needs-paste', 'not-a-job', 'no-model', 'too-large'].includes(err.code)) { setProblem(err.message); setPhase('paste'); }
      else { setProblem(err.message); setPhase('idle'); }
    }
  }
  // A link pasted on the dashboard is read straight away.
  const started = useRef(false);
  useEffect(() => { if (!started.current && method === 'link' && initialUrl) { started.current = true; readLink(); } }); // eslint-disable-line react-hooks/exhaustive-deps
  const job = read?.job;
  const readingCost = costs?.page;

  return <Dialog title="Add a job" onClose={onClose} className="add-job-dialog" closeIcon="manual-imgIcon">
    <p className="muted">Keep every opportunity in your workspace.</p>
    <div className="entry-tabs" aria-label="Job entry method">{[['link','Paste link'],['search','Search jobs'],['manual','Enter manually']].map(([value,label])=><button key={value} type="button" aria-pressed={method===value} onClick={()=>setMethod(value)}>{label}</button>)}</div>
    {method==='link'&&<div className="entry-provider-state">
      {(phase==='idle'||phase==='reading')&&<form className="link-reader" onSubmit={readLink}>
        <label>Job post URL<input type="url" value={link} onChange={e=>setLink(e.target.value)} placeholder="https://careers.company.example/job" maxLength={2048} required autoFocus disabled={phase==='reading'}/></label>
        {phase==='reading'?<p className="reading-state" role="status"><span className="spinner" aria-hidden="true"/>Reading the job post…</p>:<Button type="submit" variant="primary">Read job</Button>}
        {problem&&<p className="form-error" role="alert">{problem}</p>}
        <p className="caption muted">Nothing is saved until you check the details. Reading is free when the page includes standard job details; otherwise {readingCost?`your reading model, ${readingCost.name}, reads it (${about(readingCost)})`:'an AI provider reads it, once you connect one in Connectors'}.</p>
      </form>}
      {phase==='review'&&job&&<>
        <div className="job-review">
          <div className="job-review-heading"><span className="company-avatar large">{(job.company||job.role||'?')[0]}</span><div><h3>{job.role}</h3><p className="muted">{[job.company,job.location,job.workMode,job.salary].filter(Boolean).join(' · ')}</p></div></div>
          {read.source==='details'?<span className="keyword-chip matched"><Icon name="connectors-imgIconCheck" size={12}/>From the page’s job data · free</span>:<span className="ai-label">Read by {read.model}{Number.isFinite(read.costUsd)?` · ${formatEstimate(read.costUsd)}`:''}</span>}
          <ul className="review-checks"><li>Full description, {wordCount(job.description)} words</li>{job.email&&<li>Recruiter email: {job.email} (confirm before sending)</li>}{!job.company&&<li className="needs-you">Add the company name below</li>}</ul>
          {read.source==='ai'&&<p className="caption muted">The page had no standard job data, so your reading model took the details from its text. Check them before saving.</p>}
        </div>
        <JobForm key="review" initial={job} source={read.source} emailFound={Boolean(job.email)} {...formProps}/>
        <button type="button" className="text-button" onClick={()=>{setPhase('idle');setRead(null);}}>Read another link</button>
      </>}
      {phase==='paste'&&<>
        <div className="notice notice-warning" role="alert"><div><strong>{problem}</strong><p>Paste the job description instead. The link stays with the job.</p></div></div>
        <JobForm key="paste" initial={{ url: link }} source="paste" focus="description" {...formProps}/>
        <button type="button" className="text-button" onClick={()=>{setPhase('idle');setProblem('');}}>Try another link</button>
      </>}
    </div>}
    {method==='search'&&<ClaudeSearch profileLocation={workspace?.profile?.location||''}/>}
    {method==='manual'&&<JobForm key="manual" initial={{ url: link }} source="manual" {...formProps}/>}
  </Dialog>;
}
