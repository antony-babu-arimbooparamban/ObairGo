'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWorkspace } from '../workspace-provider';
import { stages } from '@/lib/dashboard-data';
import { getOrganisation, listOrganisations, mergeOrganisations, renameOrganisation, separateCompany, setOrganisationNotes, ensureOrganisation } from '@/lib/organisations';
import { isBuiltIn } from '@/lib/tags';
import { formatWhen } from '@/lib/workspace';
import { Button, StageBadge } from '../ui/icon';
import { Card, EmptyState, LinkButton, PageHeading } from '../ui/page-parts';
import { Dialog } from '../ui/dialog';
import { TagEditor, TagFilter, TagList } from '../tags/tag-parts';
import '../tags/tags.css';

const lastActivity = jobs => jobs.flatMap(j => j.activity.map(a => a.at)).filter(Boolean).sort().at(-1) || '';
const bestMatch = jobs => { const m = jobs.map(j => j.match).filter(Number.isFinite); return m.length ? Math.max(...m) : null; };
const orgTagIds = (state, org) => [...new Set([...org.tags, ...org.jobs.flatMap(j => j.tags)])];

// The Organisations page (D104): one card per company, however its name was written.
export function OrganisationsList() {
  const { state } = useWorkspace();
  const [query, setQuery] = useState('');
  const [tag, setTag] = useState('');
  const [sort, setSort] = useState('jobs');
  const all = listOrganisations(state);
  const used = new Set(all.flatMap(o => orgTagIds(state, o)));
  const shown = all
    .filter(o => `${o.name} ${o.names.join(' ')} ${o.jobs.map(j => j.role).join(' ')}`.toLowerCase().includes(query.toLowerCase()))
    .filter(o => !tag || orgTagIds(state, o).includes(tag))
    .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : sort === 'recent' ? lastActivity(b.jobs).localeCompare(lastActivity(a.jobs)) : b.jobs.length - a.jobs.length || a.name.localeCompare(b.name));
  const multi = all.filter(o => o.jobs.length > 1).length;
  return <main id="main-content" className="workspace-page">
    <PageHeading title="Organisations" description="Every company you have saved a job at, with all its jobs and files in one place."><LinkButton href="/jobs" icon="imgIcon1">Open Jobs</LinkButton></PageHeading>
    {all.length > 0 && <div className="org-toolbar">
      <label className="sr-only" htmlFor="org-search">Search organisations</label>
      <input id="org-search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by company or role"/>
      <TagFilter groups={state.tagGroups} value={tag} onChange={setTag} used={used}/>
      <select aria-label="Sort organisations" value={sort} onChange={e => setSort(e.target.value)}><option value="jobs">Most jobs first</option><option value="recent">Recent activity</option><option value="name">Name A–Z</option></select>
    </div>}
    {all.length > 0 && <p className="caption muted">{all.length} organisations{multi ? ` · ${multi} with more than one job` : ''}</p>}
    <div className="org-grid">{shown.map(org => <OrgCard key={org.id} org={org} state={state}/>)}</div>
    {!all.length ? <EmptyState title="No organisations yet" description="Save a job and its company appears here. Apply to several jobs at one company and they are grouped together."><LinkButton href="/jobs?add=1">Add a job</LinkButton></EmptyState>
      : !shown.length && <EmptyState title="No organisations found" description="Try a different name or tag."><Button onClick={() => { setQuery(''); setTag(''); }}>Clear filters</Button></EmptyState>}
  </main>;
}

function OrgCard({ org, state }) {
  const counts = stages.map(s => [s, org.jobs.filter(j => j.stage === s).length]).filter(([, n]) => n);
  const best = bestMatch(org.jobs);
  const files = state.documents.filter(d => org.jobs.some(j => j.id === d.jobId)).length;
  return <Link href={`/organisations/${encodeURIComponent(org.id)}`} className="org-card">
    <div className="org-card-top"><span className="company-avatar">{org.name[0]?.toUpperCase() || '?'}</span><div><strong>{org.name}</strong><small>{org.jobs.length} job{org.jobs.length === 1 ? '' : 's'}{org.names.length > 1 ? ` · ${org.names.length} spellings` : ''}</small></div>{org.jobs.length > 1 && <span className="org-multi">{org.jobs.length} jobs</span>}</div>
    {counts.length > 0 && <div className="org-stages">{counts.map(([s, n]) => <span key={s} className="org-stage-count"><StageBadge stage={s}/>{n > 1 && <small> ×{n}</small>}</span>)}</div>}
    <TagList groups={state.tagGroups} ids={orgTagIds(state, org)} limit={4}/>
    <div className="org-meta"><span>Best match {best === null ? '—' : `${best}%`}</span><span>{files} file{files === 1 ? '' : 's'}</span></div>
  </Link>;
}

// One organisation (D105): its jobs and files, notes, tags, and the names it covers.
export function OrganisationDetail({ id }) {
  const { state, update, notify, ready } = useWorkspace();
  const router = useRouter();
  const [renaming, setRenaming] = useState(false);
  const [merging, setMerging] = useState(false);
  const org = getOrganisation(state, id);
  if (!org) return <main id="main-content" className="workspace-page">{ready ? <EmptyState title="Organisation not found" description="It may have been merged into another one, or its jobs were removed."><LinkButton href="/organisations">All organisations</LinkButton></EmptyState> : <p className="muted">Loading…</p>}</main>;
  const files = state.documents.filter(d => org.jobs.some(j => j.id === d.jobId));
  const others = listOrganisations(state).filter(o => o.id !== org.id);
  const extraKeys = org.keys.filter(k => k !== org.id);
  return <main id="main-content" className="workspace-page">
    <Link href="/organisations" className="text-button">← All organisations</Link>
    <PageHeading title={org.name} description={`${org.jobs.length} job${org.jobs.length === 1 ? '' : 's'} · ${files.length} file${files.length === 1 ? '' : 's'}${org.names.length > 1 ? ` · saved as ${org.names.join(', ')}` : ''}`}>
      <Button onClick={() => setRenaming(true)} disabled={!ready}>Rename</Button>
      <Button onClick={() => setMerging(true)} disabled={!ready || !others.length}>Merge another</Button>
      <LinkButton href="/jobs?add=1" variant="primary">Add job</LinkButton>
    </PageHeading>
    <div className="org-detail-grid">
      <div>
        <Card title="Jobs here" subtitle="Open a job to see its match and files.">
          {org.jobs.length ? <div className="jobs-table-wrap"><table className="org-jobs"><thead><tr><th>Job</th><th>Stage</th><th>Match</th><th>Tags</th><th>Updated</th></tr></thead><tbody>
            {org.jobs.map(j => <tr key={j.id}><td><Link href={`/jobs?job=${encodeURIComponent(j.id)}`}>{j.role}</Link><br/><small className="muted">{j.company}{j.location ? ` · ${j.location}` : ''}</small></td><td><StageBadge stage={j.stage}/></td><td>{j.match === null ? '—' : `${j.match}%`}</td><td><TagList groups={state.tagGroups} ids={j.tags} limit={3}/></td><td><small className="muted">{formatWhen(j.activity[0]?.at || '')}</small></td></tr>)}
          </tbody></table></div> : <p className="caption muted">No jobs saved here now. Notes and tags stay.</p>}
        </Card>
        <Card title="Files" subtitle="Resumes, cover letters and emails made for jobs here.">
          {files.length ? <ul className="org-files">{files.map(d => { const job = org.jobs.find(j => j.id === d.jobId); return <li key={d.id}><Link href={`/documents/${d.id}`}><span><strong>{d.type}</strong> · {job?.role}</span><small className="muted">v{d.version}</small></Link></li>; })}</ul> : <p className="caption muted">No files yet.</p>}
        </Card>
      </div>
      <div>
        <Card title="Notes" subtitle="Contacts, interview tips, anything to remember. Saved as you type.">
          <label className="sr-only" htmlFor="org-notes">Notes about {org.name}</label>
          <textarea id="org-notes" className="org-notes" value={org.notes} maxLength={5000} disabled={!ready} placeholder="Spoke to the hiring manager on…" onChange={e => update(s => setOrganisationNotes(s, org.id, e.target.value))}/>
        </Card>
        <Card title="Organisation tags" subtitle="These count for every job here when you filter.">
          <OrgTags org={org}/>
        </Card>
        <Card title="Company names" subtitle="Jobs saved under any of these names are grouped here.">
          <div className="org-names">{org.names.length ? org.names.map(n => <span key={n} className="tag-chip tag-slate">{n}</span>) : <span className="muted caption">No jobs yet.</span>}</div>
          {extraKeys.length > 0 && <><p className="caption muted">Merged in:</p><div className="org-names">{extraKeys.map(k => <span key={k} className="tag-chip tag-slate">{k}<button type="button" className="tag-chip-remove" aria-label={`Separate ${k}`} title="Separate again" onClick={() => { update(s => separateCompany(s, org.id, k)); notify(`${k} is its own organisation again.`); }}>×</button></span>)}</div></>}
        </Card>
      </div>
    </div>
    {renaming && <RenameDialog org={org} onClose={() => setRenaming(false)} onSave={name => { let problem = ''; update(s => { const r = renameOrganisation(s, org.id, name); if (r.error) { problem = r.error; return s; } return r.state; }); if (problem) notify(problem); else { setRenaming(false); notify('Organisation renamed. Jobs keep the company name they were saved with.'); } }}/>}
    {merging && <MergeDialog org={org} others={others} onClose={() => setMerging(false)} onMerge={sourceId => { let problem = ''; update(s => { const r = mergeOrganisations(s, org.id, sourceId); if (r.error) { problem = r.error; return s; } return r.state; }); if (problem) notify(problem); else { setMerging(false); notify('Merged. Their jobs, notes and tags are now here.'); router.replace(`/organisations/${encodeURIComponent(org.id)}`); } }}/>}
  </main>;
}

function OrgTags({ org }) {
  const { state, update, notify } = useWorkspace();
  // The record is created on the first tag, so tags have somewhere to live.
  const withRecord = change => update(s => change(ensureOrganisation(s, org.id)));
  return <TagEditor state={state} update={withRecord} notify={notify} kind="organisations" id={org.id} groupFilter={g => !isBuiltIn(g.id)}/>;
}

function RenameDialog({ org, onSave, onClose }) {
  const [name, setName] = useState(org.name);
  return <Dialog title="Rename organisation" onClose={onClose}><form onSubmit={e => { e.preventDefault(); onSave(name); }}>
    <div className="form-grid"><label className="full-width">Name<input value={name} onChange={e => setName(e.target.value)} maxLength={160} required autoFocus/></label></div>
    <p className="caption muted">Only the name shown here changes. Each job keeps the company name it was saved with.</p>
    <div className="dialog-actions"><Button type="submit" variant="primary">Save</Button><Button type="button" onClick={onClose}>Cancel</Button></div>
  </form></Dialog>;
}

function MergeDialog({ org, others, onMerge, onClose }) {
  const [source, setSource] = useState(others[0]?.id || '');
  const picked = others.find(o => o.id === source);
  return <Dialog title={`Merge into ${org.name}`} onClose={onClose}><form onSubmit={e => { e.preventDefault(); onMerge(source); }}>
    <p className="muted">Use this when one company was saved under names ObairGo did not match, such as “TCS” and “Tata Consultancy Services”.</p>
    <div className="form-grid"><label className="full-width">Organisation to merge in<select value={source} onChange={e => setSource(e.target.value)}>{others.map(o => <option key={o.id} value={o.id}>{o.name} · {o.jobs.length} job{o.jobs.length === 1 ? '' : 's'}</option>)}</select></label></div>
    {picked && <p className="caption muted">{picked.jobs.length} job{picked.jobs.length === 1 ? '' : 's'}, notes and tags move to {org.name}. You can separate it again later.</p>}
    <div className="dialog-actions"><Button type="submit" variant="primary" disabled={!source}>Merge</Button><Button type="button" onClick={onClose}>Cancel</Button></div>
  </form></Dialog>;
}

