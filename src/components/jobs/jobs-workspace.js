'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWorkspace } from '../workspace-provider';
import { addWorkspaceJob, changeStage, markJobSeen, formatWhen, removeWorkspaceJob, settleRecruiterEmail, workspaceStats } from '@/lib/workspace';
import { jobMatch, matchLevel } from '@/lib/job-match';
import { stages } from '@/lib/dashboard-data';
import { Button, Icon, NewBadge, StageBadge } from '../ui/icon';
import { Card, EmptyState, LinkButton } from '../ui/page-parts';
import { Dialog } from '../ui/dialog';
import { AddJobDialog } from '../dashboard/add-job-dialog';
import { analyzeJob, useJobCosts, useRunning } from './job-tasks';
import { KeywordSummary, KeywordsCard, MatchCard } from './job-analysis';
import { FilesCard } from './job-files';
import { PENDING_JOB_LINK } from '../home/hero-job-link';
import { TagEditor, TagFilter, TagList } from '../tags/tag-parts';
import { jobTagIds, jobsAtCompany, organisationIdFor } from '@/lib/organisations';
import { tagIndex } from '@/lib/tags';

// The job's link without https:// and www., so it reads cleanly under the company line.
const shortUrl = url => url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
const sourceLabels = { manual: 'Manual entry', details: 'Job link · the page’s job data', ai: 'Job link · read by AI', paste: 'Job link · pasted description', link: 'Job link', claude: 'Added in Claude' };

export default function JobsWorkspace({ initialId = '', initialStage = 'All', initialAdd = false, initialMethod = 'manual', initialTag = '' }) {
  const { state, update, ready, notify }=useWorkspace();
  const router=useRouter();
  const [selected,setSelected]=useState(initialId);
  const [query,setQuery]=useState('');
  const [filter,setFilter]=useState(stages.includes(initialStage)?initialStage:'All');
  const [adding,setAdding]=useState(initialAdd);
  // Tag filter (D103): a job's own tags and its organisation's.
  const [tag,setTag]=useState(initialTag);
  const index=tagIndex(state.tagGroups);
  const tagText=j=>jobTagIds(state,j).map(id=>index.get(id)?.value.name||'').join(' ');
  // A link pasted on Home (D88) waits in sessionStorage until the Add a job dialog closes.
  const [pendingLink,setPendingLink]=useState(initialMethod==='link'?null:'');
  useEffect(()=>{ if(initialMethod==='link') setPendingLink(sessionStorage.getItem(PENDING_JOB_LINK)||''); },[initialMethod]);
  const closeAdding=()=>{ sessionStorage.removeItem(PENDING_JOB_LINK); setAdding(false); };
  const [removing,setRemoving]=useState(false);
  const [mobileDetail,setMobileDetail]=useState(Boolean(initialId));
  const stats=workspaceStats(state);
  const jobs=state.jobs.filter(j=>(filter==='All'||j.stage===filter)&&(!tag||jobTagIds(state,j).includes(tag))&&`${j.role} ${j.company} ${j.location} ${tagText(j)}`.toLowerCase().includes(query.toLowerCase()));
  const usedTags=new Set(state.jobs.flatMap(j=>jobTagIds(state,j)));
  const sameCompany=job=>jobsAtCompany(state,job.company);
  const job=jobs.find(j=>j.id===selected)||jobs[0];
  const docs=job?state.documents.filter(d=>d.jobId===job.id):[];
  // Opening a new job (a click or a ?job= link) clears its New flag; the badge stays while it is open (D112).
  const [openedNew,setOpenedNew]=useState('');
  const showNew=j=>j.isNew||openedNew===j.id;
  useEffect(()=>{
    if(job&&job.isNew&&selected===job.id){ setOpenedNew(job.id); update(s=>markJobSeen(s,job.id)); }
    else if(job?.id!==openedNew) setOpenedNew('');
  },[job?.id,job?.isNew,selected]); // eslint-disable-line react-hooks/exhaustive-deps
  const costs=useJobCosts();
  const running=useRunning();
  const match=job?jobMatch(job,state.profile):null;
  const analyzing=Boolean(job&&running.has(`analyze:${job.id}`));
  const analyze=target=>analyzeJob({job:target,update,notify});
  function choose(id){setSelected(id);setMobileDetail(true);router.replace(`/jobs?job=${encodeURIComponent(id)}`,{scroll:false});}
  function save(input,{analyze:andAnalyze=false}={}){const result=addWorkspaceJob(state,input,input.id,new Date().toISOString());if(result.error){notify(result.error);return;}update(result.state);setAdding(false);setFilter('All');setQuery('');setTag('');setSelected(result.job.id);setMobileDetail(true);if(andAnalyze)analyze(result.job);else notify('Job saved.');}
  const suggested=job?.analysis?.recruiterEmail&&!job.analysis.emailHandled&&job.analysis.recruiterEmail!==job.email?job.analysis.recruiterEmail:'';
  return <main id="main-content" className={`jobs-page ${mobileDetail?'show-job-detail':''}`}>
    <header className="jobs-header"><div><h1>Jobs</h1><p className="muted">From links, Apify search and manual entries</p></div><div className="jobs-summary">{[['Tracked',stats.total],['Saved',stats.counts.Saved],['Applied',stats.counts.Applied],['Interviews',stats.counts.Interview],['Offer',stats.counts.Offer],['Avg match',stats.average===null?'—':`${stats.average}%`]].map(([label,value])=><div key={label}><strong>{value}</strong><small>{label}</small></div>)}</div><Button icon="imgIcon5" variant="primary" onClick={()=>setAdding(true)} disabled={!ready}>Add job</Button></header>
    <div className="jobs-layout"><aside className="job-history" aria-label="Job history"><label className="sr-only" htmlFor="jobs-search">Search your jobs</label><div className="history-search"><input id="jobs-search" placeholder="Search your jobs" value={query} onChange={e=>setQuery(e.target.value)}/><Icon name="jobs-list-imgIconFilter" size={16}/></div><div className="filter-chips" aria-label="Job stage filters">{['All','Saved','Applied','Interview','Offer','Rejected'].map(stage=><button key={stage} className={filter===stage?'selected':''} aria-pressed={filter===stage} onClick={()=>setFilter(stage)}>{stage}{stage==='All'?` ${state.jobs.length}`:''}</button>)}</div>{usedTags.size>0&&<TagFilter className="history-tag-filter" groups={state.tagGroups} value={tag} onChange={setTag} used={usedTags} label="Filter jobs by tag"/>}<p className="overline history-label">Your saved jobs</p>{jobs.map(j=><button key={j.id} className={`history-job ${job?.id===j.id?'selected':''}`} onClick={()=>choose(j.id)}><span className="company-avatar">{j.company[0]}</span><span className="history-copy"><strong title={j.role}>{j.role}</strong><small>{j.company} · {j.location||j.workMode}</small><span className="history-meta">{showNew(j)&&<NewBadge/>}<StageBadge stage={j.stage}/>{j.tags.length>0&&<TagList groups={state.tagGroups} ids={j.tags} limit={2}/>}</span></span><span className={`small-score match-${matchLevel(j.match).level}`} title={matchLevel(j.match).label} style={{'--score':`${j.match??0}%`}}>{j.match===null?'—':j.match}</span></button>)}{!jobs.length&&(state.jobs.length?<EmptyState title="No jobs found" description="Try a different role, company or stage."><Button onClick={()=>{setQuery('');setFilter('All');setTag('');}}>Clear filters</Button></EmptyState>:<p className="caption muted">No jobs saved yet.</p>)}</aside>
    {job?<article className="job-detail" key={job.id}><button className="text-button mobile-back" onClick={()=>setMobileDetail(false)}>← All jobs</button><header className="job-detail-heading"><span className="company-avatar large">{job.company[0]}</span><div><h2>{job.role}{showNew(job)&&<> <NewBadge/></>}</h2><p className="muted">{job.company} · {job.location||job.workMode} {job.salary&&`· ${job.salary}`}</p>{job.url&&<a className="job-link caption" href={job.url} title={job.url} rel="noopener noreferrer" target="_blank">{shortUrl(job.url)}</a>}<span className="caption muted">{analyzing?'Analyzing…':job.analysis?`Analyzed · target ${job.target}%`:'Not analyzed yet'}</span></div><div className="job-heading-side"><div className="job-heading-actions">{job.url&&<a className="button button-secondary" href={job.url} rel="noopener noreferrer" target="_blank">Job post</a>}<Button onClick={()=>setRemoving(true)} aria-label="Remove job">Remove</Button></div><div className="job-heading-tags" aria-label="Job tags">{job.tags.length>0?<TagList groups={state.tagGroups} ids={job.tags}/>:<span className="caption muted">No tags</span>}<a className="text-button" href="#job-tags">{job.tags.length?'Edit tags':'Add tags'}</a></div></div></header>
    <div className="stage-selector"><span>Application stage</span><select aria-label="Application stage" value={job.stage} onChange={e=>update(s=>changeStage(s,job.id,e.target.value,new Date().toISOString()))}>{stages.map(s=><option key={s}>{s}</option>)}</select><StageBadge stage={job.stage}/></div>
    <div id="job-tags" className="anchor-target"><Card title="Tags" subtitle="Country and Location come from the job’s location. Manage every group on the Tags page." action={<LinkButton href={`/organisations/${encodeURIComponent(organisationIdFor(state,job.company))}`}>{sameCompany(job).length>1?`${sameCompany(job).length} jobs at ${job.company}`:'Organisation'}</LinkButton>}><TagEditor state={state} update={update} notify={notify} kind="jobs" id={job.id}/></Card></div>
    <div className="job-overview"><MatchCard job={job} match={match} analyzing={analyzing} costs={costs} onAnalyze={()=>analyze(job)} update={update}/><KeywordSummary job={job} match={match}/><Card title="Recruiter"><p className="recruiter-email">{job.email||'No recruiter email yet'}</p>{suggested?<><p className="caption muted">Found in the job post: <strong>{suggested}</strong>. Use it only if it is right.</p><div className="inline-actions"><Button onClick={()=>update(s=>settleRecruiterEmail(s,job.id,true,new Date().toISOString()))}>Use this address</Button><button type="button" className="text-button" onClick={()=>update(s=>settleRecruiterEmail(s,job.id,false))}>Not this one</button></div></>:<><p className="caption muted">{job.email?'Confirm the address before sending.':'Add an address in your email draft, or use the apply link.'}</p><div className="inline-actions"><Button onClick={async()=>{try{await navigator.clipboard.writeText(job.email);notify('Recruiter address copied.');}catch{notify('Copy is unavailable. Select and copy the displayed address.');}}} disabled={!job.email}>Copy</Button>{docs.find(d=>d.type==='Email draft')&&<LinkButton href={`/documents/${docs.find(d=>d.type==='Email draft').id}`}>Open email draft</LinkButton>}</div></>}</Card></div>
    <KeywordsCard job={job} match={match} analyzing={analyzing} profileSaved={state.profileSaved} profileSkills={state.profile.skills} update={update} notify={notify}/>
    <div className="job-files-section"><FilesCard job={job} docs={docs} costs={costs} running={running} state={state} update={update} notify={notify}/></div>
    <Card title="Job description" subtitle={job.source==='details'||job.source==='ai'?'Read from the job page. Check it against the original post.':'Provided by you.'}><div className="job-description-layout"><div className="job-description">{job.description}</div><dl className="job-facts">{[['Location',job.location||job.workMode||'Not provided'],['Salary',job.salary||'Not provided'],['Source',sourceLabels[job.source]||'Manual entry']].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div></Card>
    <Card title="Activity"><ol className="activity-list">{job.activity.map((item,i)=><li key={`${item.at}-${i}`}><span className="timeline-dot"/><div><strong>{item.text}</strong><small>{formatWhen(item.at)}</small></div></li>)}</ol></Card></article>:<EmptyState title="Your next opportunity starts here" description="Add a job to keep its details, files and status together."><Button variant="primary" onClick={()=>setAdding(true)}>Add your first job</Button></EmptyState>}</div>
    {adding&&pendingLink!==null&&<AddJobDialog workspace={state} initialMethod={initialMethod==='link'&&!pendingLink?'manual':initialMethod} initialUrl={pendingLink} existing={state.jobs} costs={costs} onSave={(...a)=>{sessionStorage.removeItem(PENDING_JOB_LINK);save(...a);}} onClose={closeAdding}/>}
    {removing&&job&&<Dialog title="Remove this job and its files?" onClose={()=>setRemoving(false)}><p>This removes {job.role} at {job.company}, its saved documents and version history from your workspace. Export a backup first if you need a copy.</p><div className="dialog-actions"><Button variant="danger" onClick={()=>{update(s=>removeWorkspaceJob(s,job.id));setRemoving(false);setSelected('');setMobileDetail(false);notify('Job and related documents removed.');}}>Remove job</Button><Button onClick={()=>setRemoving(false)}>Keep job</Button></div></Dialog>}
  </main>;
}
