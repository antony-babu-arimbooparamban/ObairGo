'use client';

import { useEffect, useState } from 'react';
import { weeklyActivity } from '@/lib/workspace';
import { chartAxis, funnel, matchSpread, stageColors, stages } from '@/lib/dashboard-data';
import { Icon, StageBadge } from '../ui/icon';

// Dashboard cards in the Skote style (D86). Every number comes from the workspace; nothing is sample data.

export function PanelHeading({ title, subtitle, children }) {
  return <header className="panel-heading"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{children}</header>;
}

const percent = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);

// Pipeline: a donut by stage, the stage list and Applied → Interview → Offer.
export function PipelineCard({ counts, total, applied, onStage, onOpen }) {
  const radius = 54; const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const segments = stages.map(stage => {
    const length = total ? (counts[stage] / total) * circumference : 0;
    const segment = { stage, length, offset }; offset += length; return segment;
  });
  return <section className="panel pipeline-card">
    <PanelHeading title="Pipeline" subtitle="Every job by stage"><button className="panel-link" onClick={onOpen}>Open Jobs <Icon name="imgIconChevronRight" size={14} /></button></PanelHeading>
    <div className="pipeline-body">
      <div className="donut" role="img" aria-label={`${total} jobs: ${stages.map(s => `${counts[s]} ${s}`).join(', ')}`}>
        <svg viewBox="0 0 140 140" aria-hidden="true">
          <circle cx="70" cy="70" r={radius} className="donut-track" />
          {segments.filter(s => s.length > 0).map(s => <circle key={s.stage} cx="70" cy="70" r={radius} stroke={stageColors[s.stage]}
            strokeDasharray={`${Math.max(0, s.length - (total > counts[s.stage] ? 2 : 0))} ${circumference}`} strokeDashoffset={-s.offset} />)}
        </svg>
        <span><strong>{total}</strong><small>{total === 1 ? 'job' : 'jobs'}</small></span>
      </div>
      <ul className="stage-list">{stages.map(stage => <li key={stage}>
        <button type="button" onClick={() => onStage(stage)} aria-label={`Show ${stage} jobs`}>
          <i style={{ background: stageColors[stage] }} /><span>{stage}</span><b>{counts[stage]}</b><small>{percent(counts[stage], total)}%</small>
        </button>
      </li>)}</ul>
    </div>
    <ol className="funnel" aria-label="From applied to offer">{funnel(counts, applied).map(step => <li key={step.label}>
      <small>{step.label}</small><strong>{step.count}</strong>{step.rate !== null && <span className="funnel-rate">{step.rate}%</span>}
    </li>)}</ol>
  </section>;
}

// Applications and responses per week, with a scale, totals and an 8 / 12 week switch.
export function ActivityCard({ jobs, ready }) {
  const [weeks, setWeeks] = useState(8);
  const rows = ready ? weeklyActivity(jobs, new Date(), weeks) : [];
  const peak = Math.max(0, ...rows.flatMap(r => [r.applied, r.responses]));
  const axis = chartAxis(peak);
  const applied = rows.reduce((sum, r) => sum + r.applied, 0);
  const responses = rows.reduce((sum, r) => sum + r.responses, 0);
  return <section className="panel activity-card">
    <PanelHeading title="Applications over time" subtitle={`Last ${weeks} weeks`}>
      <div className="range-switch" role="group" aria-label="Period">{[8, 12].map(n => <button key={n} type="button" aria-pressed={weeks === n} onClick={() => setWeeks(n)}>{n} weeks</button>)}</div>
    </PanelHeading>
    <dl className="chart-totals">
      <div><dt><i className="key-applied" />Applied</dt><dd>{applied}</dd></div>
      <div><dt><i className="key-response" />Responses</dt><dd>{responses}</dd></div>
      <div><dt>Response rate</dt><dd>{percent(responses, applied)}%</dd></div>
    </dl>
    <div className="bar-chart" role="img" aria-label={`Jobs marked as applied and jobs with a response in each of the last ${weeks} weeks. Exact values follow in a table.`}>
      <div className="bar-axis" aria-hidden="true">{axis.ticks.map(t => <span key={t}>{t}</span>)}</div>
      <div className="bar-plot">
        <div className="bar-grid" aria-hidden="true">{axis.ticks.map(t => <i key={t} className={t ? 'grid-line' : 'grid-line grid-zero'} style={{ bottom: `${(t / axis.max) * 100}%` }} />)}</div>
        {rows.map(r => <div className="bar-group" key={r.week}>
          <div className="bar-pair">
            <span className="bar bar-applied" style={{ height: `${(r.applied / axis.max) * 100}%` }} title={`${r.week}: ${r.applied} applied`} />
            <span className="bar bar-response" style={{ height: `${(r.responses / axis.max) * 100}%` }} title={`${r.week}: ${r.responses} responses`} />
          </div>
          <small>{r.week}</small>
        </div>)}
        {ready && !applied && !responses && <p className="chart-empty">No applications in the last {weeks} weeks. Mark a job as Applied to see it here.</p>}
      </div>
    </div>
    <table className="sr-only"><caption>Applications and responses per week</caption><thead><tr><th>Week</th><th>Applied</th><th>Responses</th></tr></thead><tbody>{rows.map(r => <tr key={r.week}><td>{r.week}</td><td>{r.applied}</td><td>{r.responses}</td></tr>)}</tbody></table>
  </section>;
}

// Match: the average against the target, and how many jobs fall in each band.
export function MatchCard({ jobs, average, target, onOpen }) {
  const spread = matchSpread(jobs);
  const analyzed = spread.reduce((sum, b) => sum + b.count, 0);
  const peak = Math.max(1, ...spread.map(b => b.count));
  const atTarget = jobs.filter(j => Number.isFinite(j.match) && j.match >= (j.target || target)).length;
  return <section className="panel match-overview">
    <PanelHeading title="Resume match" subtitle={`${analyzed} analyzed ${analyzed === 1 ? 'job' : 'jobs'}`}><button className="panel-link" onClick={onOpen}>Open Jobs <Icon name="imgIconChevronRight" size={14} /></button></PanelHeading>
    <div className="match-overview-top">
      <div className="match-ring" style={{ '--score': `${average ?? 0}%` }}><strong>{average === null ? '—' : `${average}%`}</strong><small>average</small></div>
      <div className="match-target">
        <p><strong>{atTarget}</strong> of {analyzed} at or above your target</p>
        <span className="meter"><span style={{ width: `${percent(atTarget, analyzed)}%` }} /></span>
        <small>Target {target}% · set per job on the Jobs page</small>
      </div>
    </div>
    <ul className="band-list">{spread.map(b => <li key={b.label}>
      <span>{b.label}</span><span className="band-track"><span className={`band-fill band-${b.tone}`} style={{ width: `${(b.count / peak) * 100}%` }} /></span><b>{b.count}</b>
    </li>)}</ul>
    {!analyzed && <p className="caption">Analyze a job to see how well your resume fits it.</p>}
  </section>;
}

// The keywords jobs ask for that the profile lacks.
export function SkillsCard({ gaps, analyzedCount, onOpen }) {
  const peak = Math.max(1, ...gaps.map(g => g.jobs));
  return <section className="panel skills-card">
    <PanelHeading title="Skills you miss most" subtitle={`Across ${analyzedCount} analyzed ${analyzedCount === 1 ? 'job' : 'jobs'}`}><button className="panel-link" onClick={onOpen}>Profile <Icon name="imgIconChevronRight" size={14} /></button></PanelHeading>
    {gaps.length ? <ul className="gap-list">{gaps.map(g => <li key={g.term}>
      <div><span>{g.term}</span>{g.high > 0 && <em>High priority</em>}<small>{g.jobs} {g.jobs === 1 ? 'job' : 'jobs'}</small></div>
      <span className="band-track"><span className="band-fill band-poor" style={{ width: `${(g.jobs / peak) * 100}%` }} /></span>
    </li>)}</ul>
      : <div className="empty-state skills-empty"><h3>{analyzedCount ? 'No skill gaps' : 'No skill gaps yet'}</h3><p>{analyzedCount ? 'Your profile covers every keyword your analyzed jobs ask for.' : 'Once your jobs are analyzed, the skills they ask for and your profile lacks appear here.'}</p></div>}
    {gaps.length > 0 && <p className="caption">Only add a skill to your profile if you really have it.</p>}
  </section>;
}

// Application files by kind.
export function FilesCard({ breakdown, total, onOpen }) {
  const icons = { 'ATS resume': 'imgIconFile', 'Cover letter': 'imgIconMail', 'Email draft': 'imgIconSend' };
  return <section className="panel files-card">
    <PanelHeading title="Application files" subtitle={`${total} ${total === 1 ? 'file' : 'files'} in your library`}><button className="panel-link" onClick={onOpen}>Applications <Icon name="imgIconChevronRight" size={14} /></button></PanelHeading>
    <ul className="file-kinds">{breakdown.types.map(t => <li key={t.type}>
      <span className="file-kind-icon"><Icon name={icons[t.type]} size={16} /></span>
      <div><span>{t.type}</span><span className="band-track"><span className="band-fill band-good" style={{ width: `${percent(t.count, total)}%` }} /></span></div>
      <b>{t.count}</b>
    </li>)}</ul>
    <dl className="file-writers">
      <div><dt>Written in Claude</dt><dd>{breakdown.claude}</dd></div>
      <div><dt>Written by AI</dt><dd>{breakdown.ai}</dd></div>
      <div><dt>Your edits only</dt><dd>{Math.max(0, total - breakdown.claude - breakdown.ai)}</dd></div>
    </dl>
  </section>;
}

function timeAgo(at, now) {
  const minutes = Math.round((now - Date.parse(at)) / 6e4);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60); if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24); if (days < 7) return `${days} d ago`;
  return new Date(at).toLocaleDateString('en', { month: 'short', day: 'numeric' });
}

// The latest events across all jobs (Skote activity timeline).
export function ActivityFeed({ items, onOpen }) {
  const [now, setNow] = useState(null);
  useEffect(() => { setNow(Date.now()); const t = setInterval(() => setNow(Date.now()), 6e4); return () => clearInterval(t); }, []);
  const stageOf = text => (/^Marked as (\w+)$/.exec(text) || [])[1];
  return <section className="panel activity-feed">
    <PanelHeading title="Recent activity" subtitle="Across all your jobs" />
    {items.length ? <ol className="timeline">{items.map((item, i) => <li key={`${item.jobId}-${item.at}-${i}`}>
      <span className="timeline-marker" style={stageOf(item.text) ? { borderColor: stageColors[stageOf(item.text)] } : undefined} aria-hidden="true" />
      <div>
        <button type="button" className="timeline-title" onClick={() => onOpen(item.jobId)}>{stageOf(item.text) && stages.includes(stageOf(item.text)) ? <StageBadge stage={stageOf(item.text)} /> : null}<span>{stageOf(item.text) ? '' : item.text}</span></button>
        <small>{item.role} · {item.company}</small>
      </div>
      <time dateTime={item.at}>{now ? timeAgo(item.at, now) : ''}</time>
    </li>)}</ol> : <div className="empty-state"><h3>Nothing yet</h3><p>Saving, analyzing and applying to jobs shows up here.</p></div>}
  </section>;
}

