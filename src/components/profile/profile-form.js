'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatEstimate } from '@/lib/ai-catalog';
import { api } from '@/lib/api-client';
import { compareProfiles, formatSkillGroups, hasValue, mergeProfile, parseSkillGroups, sanitizeProfile, totalExperience } from '@/lib/profile';
import { useUnsavedChanges } from '@/lib/use-unsaved-changes';
import { useWorkspace } from '../workspace-provider';
import { Button, Icon } from '../ui/icon';
import { Card, LinkButton, Notice, PageHeading, SourceBadge } from '../ui/page-parts';
import { CompareDialog } from './compare-dialog';
import { ChipField, EntryList } from './profile-parts';
import { ClaudeReadBox, resumeMeta, useResumeInClaude, useResumeReader, useResumeView } from './resume-reader';

const required = key => key === 'name' || key === 'email';
// Optional, but asked for when empty: application forms in India usually want them (D49).
const wanted = key => ['noticePeriod', 'currentCtc', 'expectedCtc'].includes(key);
const sourceLabel = { resume: 'From resume', ai: 'AI suggestion', user: 'Edited by you' };

export default function ProfileForm({ onboarding = false }) {
  const { state, update, adopt, ready, notify } = useWorkspace();
  const router = useRouter();
  const { view, reload } = useResumeView();
  const [form, setForm] = useState(state.profile);
  const [changed, setChanged] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null);
  const [fromDraft, setFromDraft] = useState(false);
  const [compare, setCompare] = useState(null);
  const [suggestion, setSuggestion] = useState(null);
  const [rewriting, setRewriting] = useState(false);
  const [groupsText, setGroupsText] = useState('');
  const typingGroups = useRef(false); const initialized = useRef(false); const fileRef = useRef(null); const formRef = useRef(form);
  formRef.current = form;
  const leaveDialog = useUnsavedChanges(changed);

  async function settle(action) {
    try { adopt({ resume: (await api('/api/resume/draft', { method: 'POST', body: { action } })).resume }); } catch { /* Offered again next time. */ }
  }
  // A new draft fills a profile that was never saved; a saved profile is compared section by section (D47).
  function offerDraft(draft, costUsd, mine = formRef.current) {
    if (!draft) return;
    if (!state.profileSaved) {
      setForm(f => ({ ...draft, currentCtc: f.currentCtc, expectedCtc: f.expectedCtc, reviewed: false }));
      setFromDraft(true); setChanged(true); return;
    }
    const rows = compareProfiles(mine, draft);
    if (!rows.some(r => r.change)) { settle('dismissed'); notify('Your new resume matches your profile. Nothing to change.'); return; }
    setCompare({ rows, draft, costUsd });
  }
  const reader = useResumeReader({ onRead: result => {
    reload();
    if (result.reused && result.resume.draft !== 'pending') { notify('This resume is already in your profile.'); return; }
    offerDraft(result.draft, result.costUsd);
  }, onFail: reload });

  // Without an API key Claude reads the resume (D82); its draft is offered like any other.
  const claude = useResumeInClaude({ resume: state.resume, reload, onDone: data => { notify('Claude read your resume.'); offerDraft(data.draft, null); } });

  useEffect(() => {
    if (!ready || !view || initialized.current) return;
    initialized.current = true;
    setForm(state.profile);
    // The form state has not caught up with the loaded profile yet, so compare with the profile itself.
    if (view.draft) offerDraft(view.draft, view.resume?.parse?.costUsd, state.profile);
    // offerDraft runs once, with the loaded workspace.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, view, state.profile]);
  useEffect(() => { if (!typingGroups.current) setGroupsText(formatSkillGroups(form.skillGroups)); }, [form.skillGroups]);

  function edit(key, value) { setForm(f => ({ ...f, [key]: value, sources: { ...f.sources, [key]: 'user' } })); setChanged(true); }
  function editEntries(kind, entries) {
    setForm(f => {
      if (JSON.stringify(entries) === JSON.stringify(f[kind])) return f;
      const next = { ...f, [kind]: entries, sources: { ...f.sources, [kind]: 'user' } };
      // Total experience follows the roles' dates until the user types their own.
      if (kind === 'experience' && f.sources.totalExperience !== 'user') next.totalExperience = totalExperience(entries);
      return next;
    });
    setChanged(true);
  }

  async function rewrite() {
    setRewriting(true); setSuggestion(null);
    try { const result = await api('/api/profile/summary', { method: 'POST', body: { profile: form } }); setSuggestion(result); notify(`Summary written for about ${formatEstimate(result.costUsd) || 'an unknown cost'}. Nothing changes until you choose.`); }
    catch (err) { notify(err.message); }
    finally { setRewriting(false); }
  }

  function save(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) { setError('Add your name and email before saving.'); return; }
    if (!form.reviewed) { setError('Confirm that you have reviewed the profile before saving.'); return; }
    const profile = sanitizeProfile(form);
    update(s => ({ ...s, profile, profileSaved: true, onboarded: true }));
    setForm(profile); setChanged(false); setError(''); setEditing(null);
    if (fromDraft) { setFromDraft(false); settle('applied'); }
    notify('Profile saved.');
    if (onboarding) router.push('/dashboard');
  }

  const badgeText = key => sourceLabel[form.sources[key]] || (hasValue(form, key) ? 'Added by you' : required(key) || wanted(key) ? 'Needs you' : null);
  const badge = key => { const text = badgeText(key); return text && <SourceBadge source={text}/>; };
  const field = (key, label, { full = false, placeholder, inputMode } = {}) => {
    const text = badgeText(key);
    return <label className={`profile-field ${full ? 'full-width' : ''} ${text === 'Needs you' ? 'needs-input' : ''} ${form.sources[key] === 'ai' ? 'ai-input' : ''}`} key={key}>
      <span>{label}{text && <SourceBadge source={text}/>}</span>
      <input type={key === 'email' ? 'email' : 'text'} inputMode={inputMode} value={form[key]} onChange={e => edit(key, e.target.value)} placeholder={placeholder ?? (required(key) ? 'Required' : 'Optional')} maxLength={500} required={required(key)}/>
    </label>;
  };
  const entryBadge = kind => sourceLabel[form.sources[kind]] || (form[kind].length ? 'Added by you' : null);

  const sources = Object.values(form.sources);
  const fromResume = sources.filter(s => s === 'resume').length;
  const aiCount = sources.filter(s => s === 'ai').length;
  const needsYou = ['name', 'email', 'noticePeriod', 'currentCtc', 'expectedCtc'].filter(k => !hasValue(form, k)).length;
  const resume = state.resume; const parse = resume?.parse;
  const writing = view?.writing;

  return <main id="main-content" className={onboarding ? 'workspace-page' : 'workspace-page profile-studio'}>{leaveDialog}<form onSubmit={save}>
    {onboarding ? <PageHeading title="Make sure it sounds like you" description="Review your details before saving your profile.">
      <LinkButton href="/appearance">Appearance</LinkButton><Button type="submit" variant="primary" disabled={!ready}>Save &amp; open Dashboard</Button>
    </PageHeading> : <header className="profile-mast">
      <div><h1>Your profile</h1><p>The experience, skills and preferences behind your applications.</p></div>
      <Button type="submit" variant="primary" disabled={!ready}>Save profile</Button>
      <nav aria-label="Profile sections"><a href="#profile-details">Personal details</a><a href="#profile-career">Experience</a><a href="#profile-preferences">Preferences</a><a href="#profile-resume">Source resume</a></nav>
    </header>}
    {reader.busy ? <Notice title="Reading your resume…">Your AI is reading the file. This usually takes less than a minute.</Notice>
      : aiCount > 0 && (!state.profileSaved || fromDraft) ? <Notice title={`${aiCount} AI suggestion${aiCount === 1 ? ' is' : 's are'} ready for review`}>Approve or change the headline, summary and skill groups the AI suggested. Everything else came from your resume.</Notice>
      : parse?.status === 'failed' ? <Notice title="Your resume could not be read" action={<Button type="button" onClick={() => reader.parse()}>Try again</Button>}>{parse.error || reader.error}</Notice>
      : !state.profileSaved && !fromResume ? <Notice title="Add your details">Upload your resume to fill this in automatically, or enter your details by hand. Only your name and email are required.</Notice>
      : <Notice title={state.profileSaved ? 'Your reviewed profile' : 'Check your details'}>Every application starts from this profile, so keep it accurate.</Notice>}
    <div className="profile-layout"><div className="profile-form-column" id="profile-details">
      <Card title="Personal details" subtitle="Contact and professional identity."><div className="profile-fields">
        {field('name', 'Full name')}{field('email', 'Email')}{field('phone', 'Phone', { inputMode: 'tel' })}{field('location', 'Location')}{field('headline', 'Headline', { full: true })}
      </div></Card>

      <Card title="Professional summary" action={badge('summary')} className={form.sources.summary === 'ai' ? 'ai-block' : ''}>
        <label className="profile-field full-width"><span className="sr-only">Summary</span><textarea rows={4} value={form.summary} onChange={e => edit('summary', e.target.value)} placeholder="Optional" maxLength={5000}/></label>
        <div className="inline-actions"><Button type="button" variant="ai" onClick={rewrite} disabled={!writing || rewriting || reader.busy}>{rewriting ? 'Writing…' : 'Rewrite with AI'}</Button></div>
        {suggestion && <div className="ai-suggestion" role="region" aria-label="Suggested summary">
          <header><strong>Suggested summary</strong><SourceBadge source="AI suggestion"/></header>
          <p>{suggestion.summary}</p>
          <div className="inline-actions"><Button type="button" variant="primary" onClick={() => { setForm(f => ({ ...f, summary: suggestion.summary, sources: { ...f.sources, summary: 'ai' } })); setChanged(true); setSuggestion(null); }}>Use this</Button><Button type="button" onClick={() => setSuggestion(null)}>Keep mine</Button></div>
        </div>}
        <p className="caption ai-caption">{writing ? `Rewrite uses ${writing.name} and costs about ${formatEstimate(writing.costUsd) || 'an amount set by your provider'}. Nothing changes until you choose.` : 'Connect an AI provider in Connectors to use Rewrite with AI.'}</p>
      </Card>

      <Card title="Skills" subtitle="Only include skills you can support with real experience.">
        <ChipField label="Skills" values={form.skills} onChange={v => edit('skills', v)} badge={badge('skills')} placeholder="Add a skill, or several separated by commas" addLabel="Add skill"/>
        <label className={`profile-field full-width ${form.sources.skillGroups === 'ai' ? 'ai-input' : ''}`}><span>Skill groups{badge('skillGroups')}</span>
          <textarea rows={3} value={groupsText} onFocus={() => { typingGroups.current = true; }} onBlur={() => { typingGroups.current = false; setGroupsText(formatSkillGroups(form.skillGroups)); }} onChange={e => { setGroupsText(e.target.value); edit('skillGroups', parseSkillGroups(e.target.value)); }} placeholder="One group per line, for example Frontend: React, CSS" maxLength={5000}/></label>
      </Card>

      <Card id="profile-career" title="Experience" subtitle="Roles and achievements from your resume." action={form.experience.length > 0 && entryBadge('experience') && <SourceBadge source={entryBadge('experience')}/>}>
        <EntryList kind="experience" entries={form.experience} onChange={v => editEntries('experience', v)} editing={editing} setEditing={setEditing}/>
      </Card>

      <Card title="Education and projects" subtitle="Keep the details that support your next role.">
        <h3 className="entry-heading">Education{form.education.length > 0 && entryBadge('education') && <SourceBadge source={entryBadge('education')}/>}</h3>
        <EntryList kind="education" entries={form.education} onChange={v => editEntries('education', v)} editing={editing} setEditing={setEditing}/>
        <h3 className="entry-heading">Projects{form.projects.length > 0 && entryBadge('projects') && <SourceBadge source={entryBadge('projects')}/>}</h3>
        <EntryList kind="projects" entries={form.projects} onChange={v => editEntries('projects', v)} editing={editing} setEditing={setEditing}/>
      </Card>

      <Card title="Languages, certifications and links" subtitle="Optional fields can stay empty.">
        <ChipField label="Languages" values={form.languages} onChange={v => edit('languages', v)} badge={badge('languages')} placeholder="Add a language you speak" addLabel="Add language"/>
        <h3 className="entry-heading">Certifications{form.certifications.length > 0 && entryBadge('certifications') && <SourceBadge source={entryBadge('certifications')}/>}</h3>
        <EntryList kind="certifications" entries={form.certifications} onChange={v => editEntries('certifications', v)} editing={editing} setEditing={setEditing}/>
        <div className="profile-fields">{field('portfolio', 'Portfolio', { inputMode: 'url' })}{field('github', 'GitHub', { inputMode: 'url' })}{field('linkedin', 'LinkedIn', { inputMode: 'url' })}</div>
      </Card>

      <Card id="profile-preferences" title="Job preferences" subtitle="Used for job search and application forms. CTC never appears in a generated resume.">
        <div className="profile-fields">
          {field('totalExperience', 'Total experience', { placeholder: 'For example, 4 years' })}{field('noticePeriod', 'Notice period', { placeholder: 'For example, 30 days' })}
          {field('currentCtc', 'Current CTC', { placeholder: 'For example, 8 LPA' })}{field('expectedCtc', 'Expected CTC', { placeholder: 'For example, 12 LPA' })}
          {field('workMode', 'Preferred work mode', { placeholder: 'Remote, hybrid or office' })}
        </div>
        <ChipField label="Preferred locations" values={form.preferredLocations} onChange={v => edit('preferredLocations', v)} badge={badge('preferredLocations')} placeholder="Add a city" addLabel="Add city"/>
      </Card>
    </div>

    <aside className="profile-review">
      <Card id="profile-resume" title="Your source resume">
        <div className="resume-file-label"><Icon name="profile-imgIconFile" size={28} themed={false}/><strong>{resume?.name || 'No resume yet'}</strong></div>
        <p className="muted caption">{resume ? `${resumeMeta(resume)}${parse?.status === 'ready' && parse.model ? ` · read by ${view?.reading?.model === parse.model ? view.reading.name : parse.model}` : parse?.status === 'no-ai' ? ' · not read yet' : ''}` : 'Upload a PDF or DOCX to fill your profile automatically.'}</p>
        <input ref={fileRef} type="file" accept=".pdf,.docx" className="sr-only" aria-label="Choose resume" onChange={e => { reader.read(e.target.files[0]); e.target.value = ''; }}/>
        <Button type="button" onClick={() => fileRef.current.click()} disabled={reader.busy || !ready}>{reader.busy ? 'Reading your resume…' : resume ? 'Replace resume' : 'Upload resume'}</Button>
        {reader.error && reader.phase !== 'no-ai' && <p className="form-error" role="alert">{reader.error}</p>}
        {view && !view.reading && resume?.hasText && !view.draft && parse?.status !== 'ready' && !reader.busy ? <ClaudeReadBox claude={claude} problem={view.readingProblem}/> : parse?.status === 'no-ai' && <LinkButton href="/connectors">Connect AI</LinkButton>}
        <p className="caption muted">A new file shows what changed. Your edits stay unless you choose the new version.</p>
      </Card>
      <Card title="Profile review">
        <dl className="profile-source-counts">
          {[['From resume', fromResume], ['AI suggestion', aiCount], ['Needs you', needsYou]].map(([label, count]) => <div key={label}><dt><SourceBadge source={label}/></dt><dd>{count}</dd></div>)}
        </dl>
        <p className="caption muted">Check suggested wording against your experience before saving.</p>
        <Button type="button" variant="ai" disabled={!aiCount} onClick={() => document.querySelector('.ai-input, .ai-block')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>Review AI suggestions</Button>
      </Card>
      <Card title="Review confirmation">
        <label className="checkbox-label"><input type="checkbox" checked={form.reviewed} onChange={e => { setForm(f => ({ ...f, reviewed: e.target.checked })); setChanged(true); }}/>I have reviewed the profile and the AI suggestions</label>
        <p className="caption muted">Optional fields can stay empty. Save once the profile represents you accurately.</p>
      </Card>
    </aside></div>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="save-bar"><span className="muted">{changed ? 'Unsaved changes' : 'Profile details'}</span><Button type="submit" variant="primary" disabled={!ready}>Save profile</Button></div>
  </form>
  {compare && <CompareDialog rows={compare.rows} costUsd={compare.costUsd} onCancel={() => { setCompare(null); settle('dismissed'); }} onApply={useNew => { setCompare(null); if (!useNew.length) { settle('dismissed'); return; } setForm(f => mergeProfile(f, compare.draft, useNew)); setFromDraft(true); setChanged(true); }}/>}
  </main>;
}
