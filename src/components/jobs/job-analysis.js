'use client';

import { useState } from 'react';
import { Button } from '../ui/icon';
import { Card, Notice } from '../ui/page-parts';
import { importanceLabels, importanceWeights, matchLevel } from '@/lib/job-match';
import { addProfileSkill, keepKeywordForJob, setJobTarget, setKeywordConfirmed } from '@/lib/workspace';
import { about } from './job-tasks';
import { ClaudeButton, claudeWhy, keyCannotRun, useDoInClaude } from '../claude/do-in-claude';
import { claudeMessage } from '@/lib/claude-connector';

// The job's match (D65–D67): the ring and target, the keyword table with where each keyword was found,
// the experience and degree checks, and the asked-once question after "I have this".

const when = at => { const time = Date.parse(at); return Number.isNaN(time) ? '' : new Date(time).toLocaleDateString('en', { day: 'numeric', month: 'short' }); };

export function MatchCard({ job, match, analyzing, costs, onAnalyze, update }) {
  const preview = costs?.analyze;
  const analyzed = Boolean(job.analysis);
  // No reading model (no API key, or a key that cannot run now): Claude does it (D80, D84).
  const inClaude = Boolean(costs) && !preview;
  const claude = useDoInClaude(job.analysis?.at);
  const gap = analyzed && match?.percent !== null ? job.target - match.percent : null;
  return <Card title="Resume match" className="match-card">
    <div className={`match-ring match-${matchLevel(job.match).level}`} title={matchLevel(job.match).label} style={{ '--score': `${job.match ?? 100}%` }}><strong>{job.match === null ? '—' : `${job.match}%`}</strong><small>match</small></div>
    <div>
      <label className="target-field">Target<input type="number" min={50} max={100} step={5} value={job.target} aria-label="Target match for this job" onChange={e => update(s => setJobTarget(s, job.id, e.target.value))} />%</label>
      {analyzing ? <p className="reading-state" role="status"><span className="spinner" aria-hidden="true" />Reading keywords from the job post…</p>
        : !analyzed ? inClaude ? <ClaudeButton onClick={() => claude.start(claudeMessage('analyze', job))}/> : <Button variant="ai" icon="imgIconSparkles1" onClick={onAnalyze} disabled={!preview} title={preview ? undefined : costs?.readingProblem || 'Connect an AI provider in Connectors to analyze jobs.'}>Analyze{about(preview) ? ` · ${about(preview)}` : ''}</Button>
          : gap !== null && <span className={gap <= 0 ? 'keyword-chip matched' : 'ai-label'}>{gap <= 0 ? 'At or above your target' : `${gap}% below your target`}</span>}
      <p className="caption muted">{!analyzed && inClaude ? `${claudeWhy(keyCannotRun(costs?.readingReason))} does it: ObairGo copies a short message for this job; you paste it into Claude Desktop. The match appears here when Claude saves it.` : !analyzed ? `${preview?.name || 'Your reading model'} lists the job’s keywords; ObairGo checks your profile for them. Checking again after you edit your profile is free.` : `Checked against your profile as it is now. Keywords read ${when(job.analysis.at)}${job.analysis.model ? ` by ${job.analysis.model}` : ''}.`}</p>
      {analyzed && !analyzing && preview && <button type="button" className="text-button" onClick={onAnalyze}>Read keywords again · {about(preview)}</button>}
      {analyzed && inClaude && <button type="button" className="text-button" onClick={() => claude.start(claudeMessage('analyze', job))}>Read keywords again in Claude</button>}
      {claude.panel}
    </div>
  </Card>;
}

export function KeywordSummary({ job, match }) {
  const found = match ? match.results.filter(r => r.found && !r.confirmed).length : null;
  const missing = match ? match.results.filter(r => !r.found).length : null;
  return <Card title="ATS keywords"><dl className="compact-facts">
    <div><dt>Matched</dt><dd>{found === null ? '—' : `${found} of ${match.results.length}`}</dd></div>
    <div><dt>Missing</dt><dd>{missing === null ? '—' : missing}</dd></div>
    <div><dt>Confirmed by you</dt><dd>{job.confirmed.length}</dd></div>
  </dl></Card>;
}

function whereText(result) {
  if (result.where.length) return result.where.join(', ');
  if (result.confirmed) return 'You have it (ticked for this job)';
  return result.aliases.length ? `Not found · also looked for ${result.aliases.slice(0, 3).map(a => `“${a}”`).join(', ')}` : 'Not found';
}

const checkMark = ok => (ok === true ? '✓' : ok === false ? '✕' : '?');

export function KeywordsCard({ job, match, analyzing, profileSaved, profileSkills, update, notify }) {
  const [asking, setAsking] = useState('');
  if (analyzing && !job.analysis) return <Card title="Resume match" subtitle="Only confirm skills you really have."><ol className="progress-steps" aria-live="polite"><li className="active"><span className="spinner" aria-hidden="true" />Reading keywords from the job post…</li><li>Checking your profile</li></ol></Card>;
  if (!job.analysis || !match) return <Card title="Resume match" subtitle="Only confirm skills you really have. Confirming a skill does not generate a new document."><Notice title="This job has not been analyzed yet">Analyze it to list the job’s keywords and see where your profile shows them.</Notice></Card>;
  function toggle(result, yes) {
    update(s => setKeywordConfirmed(s, job.id, result.term, yes));
    const known = profileSkills.some(s => s.toLowerCase() === result.term.toLowerCase());
    if (yes && profileSaved && !known && !job.jobOnly.includes(result.term)) setAsking(result.term);
    else if (!yes && asking === result.term) setAsking('');
  }
  const weights = Object.entries(importanceWeights).map(([k, w]) => `${importanceLabels[k]} ${w}`).join(' · ');
  return <Card title="Resume match" subtitle="Keywords from the job post and where your profile shows them. Tick only skills you really have.">
    <div className="table-scroll"><table className="keyword-table">
      <thead><tr><th scope="col">Keyword</th><th scope="col">Importance</th><th scope="col">In your profile</th><th scope="col">Have it</th></tr></thead>
      <tbody>{match.results.map(r => <tr key={r.term}>
        <td><span className={`keyword-chip ${r.confirmed ? 'confirmed' : r.found ? 'matched' : 'missing'}`}>{r.confirmed ? '' : r.found ? '✓ ' : '✕ '}{r.term}</span></td>
        <td>{importanceLabels[r.importance]}</td>
        <td className={r.found ? '' : 'muted'}>{whereText(r)}</td>
        <td><input type="checkbox" checked={r.found} disabled={r.found && !r.confirmed} aria-label={`I have ${r.term}`} title={r.found && !r.confirmed ? 'Found in your profile' : undefined} onChange={e => toggle(r, e.target.checked)} /></td>
      </tr>)}</tbody>
    </table></div>
    <p className="caption muted formula">Match = weight found ÷ total weight ({weights}) = {match.found} ÷ {match.total} = {match.percent}%</p>
    {asking && <div className="notice notice-brand ask-once" role="status"><div><strong>Add {asking} to your profile skills too?</strong><p>It counts for this job now. In your profile, it also counts for every other job and appears in their resumes.</p></div><div className="inline-actions">{profileSaved && <Button onClick={() => { update(s => addProfileSkill(s, asking)); notify(`${asking} added to your profile skills.`); setAsking(''); }}>Add to profile</Button>}<button type="button" className="text-button" onClick={() => { update(s => keepKeywordForJob(s, job.id, asking)); setAsking(''); }}>This job only</button></div></div>}
    {(match.experience || match.degree) && <div className="job-checks"><h3>Experience and degree <span className="caption muted">· shown, not in the %</span></h3><ul>
      {match.experience && <li><span className={`check-mark check-${match.experience.ok}`} aria-hidden="true">{checkMark(match.experience.ok)}</span><div><strong>Experience</strong><p className="muted">Job asks {match.experience.required} · {match.experience.have ? `You have about ${match.experience.have} (from your profile)` : 'Add your roles’ dates to your profile to check this'}</p></div></li>}
      {match.degree && <li><span className={`check-mark check-${match.degree.ok}`} aria-hidden="true">{checkMark(match.degree.ok)}</span><div><strong>Degree</strong><p className="muted">Job asks {match.degree.required} · {match.degree.have ? `You have a ${match.degree.have.toLowerCase()}` : 'No degree level found in your profile'}</p></div></li>}
    </ul></div>}
  </Card>;
}
