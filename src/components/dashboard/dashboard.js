'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useWorkspace } from '../workspace-provider';
import { addWorkspaceJob, weeklyActivity, workspaceStats } from '@/lib/workspace';
import { metrics, stages } from '@/lib/dashboard-data';
import { Button, Icon, StageBadge } from '../ui/icon';
import { AddJobDialog } from './add-job-dialog';
import { analyzeJob, useJobCosts } from '../jobs/job-tasks';

function PanelHeading({ title, subtitle, children }) {
  return <header className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{children}</header>;
}

export default function Dashboard() {
  const {state,update,ready,notify}=useWorkspace();
  const router=useRouter();
  const summary=workspaceStats(state);
  const loaded=ready;
  const currentPipeline=stages.map(stage=>({stage,count:summary.counts[stage]}));
  const currentMetrics=metrics.map((m,i)=>({...m,value:String([summary.applied,summary.responses,summary.counts.Interview,summary.average===null?'—':`${summary.average}%`,summary.files][i])}));
  const [adding, setAdding] = useState(false);
  const [url, setUrl] = useState('');
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState(false);
  const [greeting, setGreeting] = useState('Hello');
  // Time-dependent values are computed in the browser after loading, so server and client markup match.
  useEffect(() => { const hour = new Date().getHours(); setGreeting(hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'); }, []);
  const activity = ready ? weeklyActivity(state.jobs) : [];
  const peak = Math.max(1, ...activity.flatMap(item => [item.applied, item.responses]));
  const hasActivity = activity.some(item => item.applied || item.responses);
  const recentRef = useRef(null);
  const searchRef = useRef(null);
  const costs=useJobCosts();
  function saveDraft(draft,{analyze=false}={}) {
    const result=addWorkspaceJob(state,draft,draft.id,new Date().toISOString());
    if(result.error){notify(result.error);return;}
    update(result.state);
    setAdding(false);setUrl('');setFilter('All');
    if(analyze){analyzeJob({job:result.job,update,notify});router.push(`/jobs?job=${encodeURIComponent(result.job.id)}`);}
    else notify('Job saved.');
  }
  const jobs=state.jobs;
  const visible = jobs.filter(job => (filter === 'All' || job.stage === filter) && `${job.role} ${job.company} ${job.location}`.toLowerCase().includes(query.toLowerCase()));
  function showJobs(stage = 'All') { router.push(stage==='All'?'/jobs':`/jobs?stage=${encodeURIComponent(stage)}`); }
  function searchJobs() { router.push('/jobs?add=search'); }
  return <main id="main-content" className="dashboard" data-node-id="24:532">
    <header className="page-heading"><div><h1>{greeting}{state.profile.name.trim() ? `, ${state.profile.name.trim().split(/\s+/)[0]}` : ''}</h1><p>{summary.total ? `${summary.counts.Saved} saved jobs and ${summary.counts.Interview} interviews in your workspace.` : 'Add your first job to start tracking your applications.'}</p></div><div className="heading-actions"><Button icon="imgIcon4" onClick={searchJobs}>Search jobs</Button><Button icon="imgIcon5" variant="primary" onClick={() => setAdding(true)} disabled={!loaded}>Add job</Button></div></header>
    <section className="quick-add" aria-labelledby="quick-add-title"><span className="quick-add-icon"><Icon name="imgIconSparkles" size={22} /></span><div className="quick-add-copy"><h2 id="quick-add-title">Found a job? Paste the link.</h2><p>ObairGo reads the details from the page on this computer. You check them before anything is saved.</p></div><form className="quick-add-form" onSubmit={event => { event.preventDefault(); setAdding(true); }}><Icon name="imgIconLink" /><label className="sr-only" htmlFor="job-link">Job link</label><input id="job-link" type="url" value={url} onChange={event => setUrl(event.target.value)} placeholder="Paste a job post link" /><Button variant="ai" icon="imgIconSparkles1" type="submit" disabled={!loaded}>Add job</Button></form></section>
    <section className="metrics-grid" aria-label="Application statistics">{currentMetrics.map((metric, i) => <article className={`metric-card metric-${i}`} key={metric.label}><div className="metric-top"><span className="metric-icon"><Icon name={metric.icon} size={18} /></span></div><strong>{metric.value}</strong><span className="metric-label">{metric.label}</span></article>)}</section>
    <div className="analytics-grid"><section className="panel pipeline-panel"><PanelHeading title="Pipeline" subtitle="By stage, all time"><button className="panel-link" onClick={() => showJobs()}>Open Jobs <Icon name="imgIconChevronRight" size={14} /></button></PanelHeading><div className="pipeline-bars">{currentPipeline.map(item => <button className="pipeline-row" key={item.stage} onClick={() => showJobs(item.stage)} aria-label={`Show ${item.stage} jobs`}><StageBadge stage={item.stage} /><span className="bar-track"><span className={`bar-fill bar-${item.stage.toLowerCase()}`} style={{ width: `${(item.count) / Math.max(1,...currentPipeline.map(p=>p.count)) * 100}%` }} /></span><span>{item.count}</span></button>)}</div><div className="pipeline-tip"><Icon name="imgIconTrendingUp1" /><span>Response rate {summary.applied?Math.round(summary.responses/summary.applied*100):0}% across your current pipeline.</span></div></section>
    <section className="panel chart-panel"><PanelHeading title="Applications over time" subtitle="Last 8 weeks"><div className="chart-legend"><span><i />Applied</span><span><i />Responses</span></div></PanelHeading><div className="activity-chart" role="img" aria-label="Jobs marked as applied and jobs with a response in each of the last eight weeks. Exact values follow in an accessible table.">{activity.map(item => <div className="chart-column" key={item.week}><div className="chart-bars"><span title={`${item.applied} applied`} className="chart-bar chart-applied" style={{ height: `${Math.max(2, item.applied / peak * 144)}px` }} /><span title={`${item.responses} responses`} className="chart-bar chart-response" style={{ height: `${Math.max(2, item.responses / peak * 144)}px` }} /></div><span>{item.week}</span></div>)}{ready && !hasActivity && <p className="chart-empty">No applications in the last 8 weeks. Mark a job as Applied to see it here.</p>}</div><table className="sr-only"><caption>Applications and responses per week</caption><thead><tr><th>Week</th><th>Applied</th><th>Responses</th></tr></thead><tbody>{activity.map(row => <tr key={row.week}><td>{row.week}</td><td>{row.applied}</td><td>{row.responses}</td></tr>)}</tbody></table></section></div>
    <div className="details-grid"><section className="panel recent-panel" ref={recentRef}><PanelHeading title="Recent jobs" subtitle="Your tracked opportunities"><button className="panel-link" onClick={() => router.push('/jobs')}>View all <Icon name="imgIconChevronRight" size={14} /></button></PanelHeading>{search && <div className="job-search"><label className="sr-only" htmlFor="search-jobs">Search your jobs</label><input id="search-jobs" ref={searchRef} placeholder="Search by role or company" value={query} onChange={event => setQuery(event.target.value)} /><select aria-label="Filter jobs by stage" value={filter} onChange={event => setFilter(event.target.value)}><option>All</option>{stages.map(stage => <option key={stage}>{stage}</option>)}</select></div>}{filter !== 'All' && <button className="filter-reset text-button" onClick={() => setFilter('All')}>{filter} jobs · Clear filter</button>}{jobs.length > 0 && <div className="jobs-table-wrap"><table className="jobs-table"><thead><tr><th>Job</th><th>Stage</th><th>Match</th><th>Files</th><th>Updated</th></tr></thead><tbody>{visible.map(job => <tr key={job.id}><td><button className="job-title-button" onClick={() => router.push(`/jobs?job=${job.id}`)}><span className="company-avatar">{job.company[0]}</span><span><strong>{job.role}</strong><small>{job.company} · {job.location || job.workMode || 'Location not set'}</small></span></button></td><td><StageBadge stage={job.stage} /></td><td><span className="match-value">{job.match !== null && <Icon name={job.match >= 75 ? 'imgEllipse' : job.match >= 70 ? 'imgEllipse2' : 'imgEllipse1'} size={8} themed={false} />}{job.match === null ? 'Not analyzed' : `${job.match}%`}</span></td><td><span className="files-value"><Icon name="imgIconFile" size={14} />{state.documents.filter(d=>d.jobId===job.id).length || 'None yet'}</span></td><td className="updated-cell">{job.updated}</td></tr>)}</tbody></table></div>}{!jobs.length ? <div className="empty-state"><h3>No jobs yet</h3><p>Paste a job link or add the details yourself. Everything for that job stays together.</p><Button variant="primary" icon="imgIcon5" onClick={() => setAdding(true)} disabled={!loaded}>Add your first job</Button></div> : !visible.length && <div className="empty-state"><h3>No jobs found</h3><p>Try a different search or clear your filters.</p><Button onClick={() => { setQuery(''); setFilter('All'); }}>Clear filters</Button></div>}</section>
    <section className="panel skills-panel"><PanelHeading title="Skills you miss most" subtitle="Across your analyzed jobs" /><div className="empty-state skills-empty"><h3>No skill gaps yet</h3><p>Once your jobs are analyzed with AI, the skills they ask for most and your resume lacks appear here.</p></div></section></div>
    {adding && <AddJobDialog initialMethod={url?'link':'manual'} initialUrl={url} existing={jobs} costs={costs} onSave={saveDraft} onClose={() => setAdding(false)} />}

  </main>;
}
