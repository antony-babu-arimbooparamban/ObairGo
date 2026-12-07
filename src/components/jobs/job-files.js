'use client';

import { Button, Icon } from '../ui/icon';
import { Card, EmptyState, LinkButton } from '../ui/page-parts';
import { DocumentCard, documentKind } from '../documents/document-card';
import { documentMatch } from '@/lib/job-match';
import { about, generateDocuments, isGenerating } from './job-tasks';
import { ClaudeButton, claudeWhy, keyCannotRun, useDoInClaude } from '../claude/do-in-claude';
import { claudeMessage } from '@/lib/claude-connector';

// "Files for this job" (D68): one request writes the resume, letter and email; each can be rewritten alone.
const order = ['ATS resume', 'Cover letter', 'Email draft'];

export function FilesCard({ job, docs, costs, running, state, update, notify }) {
  const writing = isGenerating(running, job.id);
  const all = costs?.generate?.all;
  const problem = !state.profileSaved ? 'Save your profile first. The AI writes only from your own facts.' : !all ? costs?.writingProblem || 'Connect an AI provider in Connectors to write documents.' : '';
  const run = which => generateDocuments({ job, which, update, notify });
  // No writing model (no API key, or a key that cannot run now): Claude writes them (D80, D84). Claude also needs the profile's facts.
  const inClaude = Boolean(costs) && !all && state.profileSaved;
  const claude = useDoInClaude(job.activity[0]?.at);
  const inClaudeText = `${claudeWhy(keyCannotRun(costs?.writingReason))} writes them: ObairGo copies a short message for this job; you paste it into Claude Desktop. The files appear here when Claude saves them.`;
  const resume = docs.find(d => d.type === 'ATS resume');
  const tailored = resume && job.analysis ? documentMatch(job, resume.text) : null;
  const sorted = [...docs].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  const writer = all?.name || 'your writing model';
  return <Card title="Files for this job" subtitle="ATS resume, cover letter and email draft" action={inClaude ? <ClaudeButton onClick={() => claude.start(claudeMessage('write', job))}>{docs.length ? 'Write all again in Claude' : 'Do this in Claude'}</ClaudeButton> : <Button variant="ai" icon="imgIconSparkles1" onClick={() => run(['resume', 'letter', 'email'])} disabled={Boolean(problem) || writing} title={problem || undefined}>{docs.length ? 'Write all again' : 'Generate documents'}{!problem && about(all) ? ` · ${about(all)}` : ''}</Button>}>
    {claude.panel}
    {writing && running.has(`generate:${job.id}`) ? <div className="writing-progress" aria-live="polite"><ol className="progress-steps">{order.map(type => <li key={type} className="active"><span className="spinner" aria-hidden="true" />{type}<small>Writing…</small></li>)}</ol><p className="caption muted">Usually 20–40 seconds. You can open other pages in ObairGo meanwhile; the files appear here when ready.</p></div>
      : <p className="caption muted">{inClaude ? inClaudeText : problem || `Written together by ${writer} from your profile${job.confirmed.length ? ` and the keywords you ticked (${job.confirmed.join(', ')})` : ''}. Each one can be regenerated on its own later.`}</p>}
    {tailored && job.match !== null && <div className="tailored-match"><p><strong>{job.match}%</strong> profile <Icon name="imgIconChevronRight" size={14} /> <strong className="ai-strong">{tailored.percent}%</strong> tailored resume</p><p className="caption muted">Checked on the resume’s own text with the same formula. Only real facts and the keywords you ticked are used.</p></div>}
    <div className="job-documents">{sorted.map(d => {
      const kind = documentKind(d.type);
      const preview = costs?.generate?.[kind];
      return <DocumentCard key={d.id} document={d} job={job} regenerate={inClaude ? { run: () => claude.start(claudeMessage('write', job, [kind])), busy: false, available: true, inClaude: true } : { run: () => run([kind]), busy: isGenerating(running, job.id, kind), available: !problem, problem, cost: about(preview) }} />;
    })}</div>
    {!docs.length && !writing && <EmptyState title="No files for this job yet" description="Your tailored resume, cover letter and email draft will stay here, with every version.">{!state.profileSaved ? <LinkButton href="/profile">Complete your profile</LinkButton> : !all && !inClaude && <LinkButton href="/connectors">Set up AI</LinkButton>}</EmptyState>}
  </Card>;
}
