'use client';

import Link from 'next/link';
import './connect.css';
import { useCallback, useRef, useState } from 'react';
import { hasValue } from '@/lib/profile';
import { useRouter } from 'next/navigation';
import { useWorkspace } from '../workspace-provider';
import { PublicHeader } from '../ui/public-header';
import { Brand, Button, Icon } from '../ui/icon';
import { Card, LinkButton, Notice, SourceBadge } from '../ui/page-parts';
import { ProviderCards, useAi } from '../settings/connectors';
import { ClaudeCard } from '../settings/claude-card';
import ProfileForm from '../profile/profile-form';
import { ClaudeReadBox, CostNote, ReadingSteps, resumeMeta, useResumeInClaude, useResumeReader, useResumeView } from '../profile/resume-reader';

const sourceLabel = { resume: 'From resume', ai: 'AI suggestion' };

// Step 2 (D46, D48): reading starts as soon as a file is added; the cost is shown before that.
function UploadStep() {
  const { state, ready, notify } = useWorkspace(); const router = useRouter(); const inputRef = useRef(null);
  const { view, setView, reload } = useResumeView();
  const [drag, setDrag] = useState(false);
  const reader = useResumeReader({ onRead: result => { setView(v => ({ ...v, draft: result.draft })); reload(); }, onFail: reload });
  const resume = state.resume; const draft = view?.draft || null;
  // No API reading available: Claude can read the uploaded resume instead (D82).
  const claude = useResumeInClaude({ resume, reload, onDone: () => notify('Claude read your resume. Check the fields, then review your profile.') });
  const inClaude = Boolean(view) && !view.reading && Boolean(resume?.hasText) && !draft && !reader.busy;
  const preview = draft || (state.profileSaved ? state.profile : null);
  const needsYou = preview ? ['noticePeriod', 'currentCtc', 'expectedCtc', 'name', 'email'].filter(k => !hasValue(preview, k)).length : 0;
  const choose = file => { if (file && ready && !reader.busy) reader.read(file); };
  const status = reader.phase === 'uploading' ? 'Uploading…' : reader.phase === 'reading' ? 'Reading your resume…' : draft ? 'Ready for review' : claude.waiting ? 'Waiting for Claude…' : '';
  return <><div className="setup-upload-layout"><section>
    <span className="overline">Step 2 of 3</span><h1>Upload your resume</h1>
    <p>Your AI reads the whole resume, fills your profile and marks every value with where it came from. Reading starts as soon as you add the file.</p>
    <div className={`resume-dropzone ${drag ? 'dragging' : ''}`} onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={e => { e.preventDefault(); setDrag(false); choose(e.dataTransfer.files[0]); }}>
      <Icon name="onboarding-upload-imgIconUpload" size={36}/><h2>Drop your resume here</h2><p>PDF or DOCX, up to 10 MB</p>
      <input ref={inputRef} type="file" accept=".pdf,.docx" className="sr-only" aria-label="Choose resume" onChange={e => { choose(e.target.files[0]); e.target.value = ''; }}/>
      <Button onClick={() => inputRef.current.click()} disabled={!ready || reader.busy}>Browse files</Button>
    </div>
    {reader.error && reader.phase !== 'no-ai' && <p className="form-error" role="alert">{reader.error}</p>}
    {resume && <div className="resume-file"><Icon name="onboarding-upload-imgIconFile" size={20} themed={false}/><div><strong>{resume.name}</strong><span className="caption muted">{resumeMeta(resume)}</span></div><span className="connection-status status-ok">Uploaded</span><button type="button" className="text-button" onClick={() => inputRef.current.click()} disabled={reader.busy}>Replace</button></div>}
    {inClaude ? <ClaudeReadBox claude={claude} problem={view.readingProblem}/> : <CostNote reading={view?.reading} problem={view?.readingProblem} connectHref="/onboarding/connect"/>}
  </section>
  <Card className="reading-panel">
    <ReadingSteps resume={resume} phase={reader.phase} draft={preview} reading={view?.reading} needsYou={needsYou} waitingForClaude={claude.waiting}/>
    {resume?.parse?.status === 'failed' && !reader.busy && <Notice title="Your resume could not be read" action={<Button onClick={() => reader.parse()}>Try again</Button>}>{resume.parse.error}</Notice>}
    {preview ? <div className="live-preview"><h3>Live preview</h3>{[['name', 'Full name'], ['headline', 'Headline'], ['noticePeriod', 'Notice period']].map(([key, label]) => { const source = sourceLabel[preview.sources?.[key]] || (hasValue(preview, key) ? 'Added by you' : 'Needs you'); return <div key={key} className={`profile-field ${source === 'Needs you' ? 'needs-input' : ''} ${source === 'AI suggestion' ? 'ai-input' : ''}`}><span>{label}<SourceBadge source={source}/></span><output>{preview[key] || (key === 'noticePeriod' ? 'Add your notice period' : '—')}</output></div>; })}</div>
      : <p className="caption muted">{resume ? 'Your details appear here once the resume is read.' : 'No resume yet. You can also continue and enter your details by hand.'}</p>}
  </Card></div>
  <footer className="setup-action-bar"><LinkButton href="/onboarding/connect">Back</LinkButton><div className="inline-actions"><span className="caption muted" role="status">{status}</span><Button variant="primary" disabled={!ready || reader.busy} onClick={() => router.push('/onboarding/review')}>{resume || draft ? 'Review profile' : 'Enter details manually'}</Button></div></footer></>;
}

// Step 1 (D81, Figma 21:397 and 101:6770): two ways to connect the AI, as tabs. Either one, or neither, leads on.
const connectTabs = [
  { id: 'mcp', label: 'MCP connectors', icon: 'claude-imgIconPlug', detail: 'Use your Claude Desktop plan' },
  { id: 'keys', label: 'API keys', icon: 'connectors-imgIconKey', detail: 'Use OpenAI or Anthropic' },
];

function ConnectTabs({ tab, onChange }) {
  // Arrow keys move between the tabs, as in any tab list.
  const keyDown = event => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = connectTabs[(connectTabs.findIndex(t => t.id === tab) + step + connectTabs.length) % connectTabs.length];
    onChange(next.id);
    document.getElementById(`connect-tab-${next.id}`)?.focus();
  };
  return <div className="connect-methods" role="tablist" aria-label="How to connect your AI" onKeyDown={keyDown}>
    {connectTabs.map(t => <button key={t.id} type="button" role="tab" id={`connect-tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`connect-panel-${t.id}`} tabIndex={tab === t.id ? 0 : -1} className="connect-method" aria-label={t.label} onClick={() => onChange(t.id)}>
      <span className="tab-icon" style={{ '--mask': `url(/figma/${t.icon}.svg)` }} aria-hidden="true"/><span className="method-indicator" aria-hidden="true"/><strong>{t.label}</strong><small>{t.detail}</small>
    </button>)}
  </div>;
}

function ConnectStep() {
  const ai = useAi();
  const [claude, setClaude] = useState(null);
  const [chosen, setChosen] = useState(null);
  const onClaude = useCallback(status => setClaude(status), []);
  const keys = ai.ai ? ai.ai.providers.filter(p => p.connected).length : 0;
  // The way already set up opens first; otherwise MCP connectors.
  const tab = chosen || (keys && claude && !claude.connected ? 'keys' : 'mcp');
  const status = tab === 'mcp'
    ? claude?.connected ? (claude.running ? 'Claude Desktop is connected' : 'ObairGo is installed in Claude Desktop') : 'Not connected yet · you can connect later'
    : keys ? `${keys} provider${keys === 1 ? '' : 's'} connected` : 'No key yet · you can add one later';
  return <div className="connect-workbench">
    <section className="connect-intro">
      <div className="connect-step-label"><span aria-hidden="true"/>Step 1 of 3</div>
      <h1>Connect <br/>your <em>AI.</em></h1>
      <p>Bring your AI into ObairGo to read your resume, match jobs and draft applications.</p>
      <div className="connect-art" aria-hidden="true">
        <div className="connect-stack"><i/><i/><i/><div className="connect-chip"><img src="/figma/imgMark.svg" alt=""/></div></div>
      </div>
      <div className="connect-privacy"><Icon name="onboarding-connect-imgIconShield" size={20}/><div><strong>Local workspace</strong><p>Your profile, jobs and files are stored on this computer.</p></div></div>
    </section>
    <section className="connect-settings" aria-labelledby="connect-method-title">
      <h2 id="connect-method-title">Choose a connection</h2>
      <p className="connect-description">You can change your connection later in Connectors.</p>
      <ConnectTabs tab={tab} onChange={setChosen}/>
      {connectTabs.map(t => <div key={t.id} role="tabpanel" id={`connect-panel-${t.id}`} aria-labelledby={`connect-tab-${t.id}`} hidden={tab !== t.id} className="setup-tab-panel">
        {t.id === 'mcp' ? <ClaudeCard compact onStatus={onClaude}/> : <>
          <p className="connect-provider-note">Run AI tasks directly in ObairGo. Your provider bills for usage, and ObairGo shows the estimated cost first.</p>
          {ai.error && <p role="alert" className="form-error">{ai.error}</p>}
          <ProviderCards ai={ai}/>
        </>}
      </div>)}
      <footer className="connect-navigation">
        <Link href="/onboarding" className="connect-back"><span aria-hidden="true">←</span> Back</Link>
        <div><span role="status">{status}</span><LinkButton href="/onboarding/upload" variant="primary">Continue <span aria-hidden="true">→</span></LinkButton></div>
      </footer>
    </section>
  </div>;
}

function SetupHeader({step=0}) {return <header className="setup-header"><Link href="/"><Brand/></Link>{step>0&&<nav aria-label="Setup steps">{[['Connect AI','/onboarding/connect'],['Upload resume','/onboarding/upload'],['Review profile','/onboarding/review']].map(([name,href],i)=><Link key={href} href={href} className={step===i+1?'current':''} aria-current={step===i+1?'step':undefined}><b>{i+1}</b>{name}</Link>)}</nav>}<Link href="/#install">Setup guide</Link></header>;}

const welcomeSteps = [
  ['Connect your AI', 'Use Claude Desktop or add an OpenAI or Anthropic API key.', 'welcome-imgIconKey'],
  ['Upload your resume', 'Start from a PDF or DOCX, or enter your details by hand.', 'welcome-imgIconUpload'],
  ['Review your profile', 'Check the details and choose what goes into your applications.', 'welcome-imgIconUser'],
];

function WelcomeStep() {
  const { update, ready } = useWorkspace();
  const router = useRouter();
  function skipSetup() {
    update(state => ({ ...state, onboarded: true }));
    router.push('/dashboard');
  }
  return <main id="main-content" className="setup-page welcome-page">
    <PublicHeader welcome/>
    <div className="welcome-spread">
      <section className="welcome-cover">
        <p className="folio-kicker">Workspace setup</p>
        <h1>Let’s get your <em>first application</em> ready.</h1>
        <div className="welcome-local"><Icon name="onboarding-connect-imgIconShield" size={22}/><div><strong>Your local workspace</strong><p>Your jobs, profile and files stay on this computer.</p></div></div>
      </section>
      <section className="welcome-list">
        <h2>Set up in three steps</h2>
        <ol>{welcomeSteps.map(([title, description, icon], i) => <li key={title}>
          <span className="welcome-step-icon"><Icon name={icon} size={20}/></span>
          <div><small>Step {i + 1}</small><h3>{title}</h3><p>{description}</p></div>
        </li>)}</ol>
        <div className="welcome-actions"><LinkButton href="/onboarding/connect" variant="primary">Get started <span aria-hidden="true">→</span></LinkButton>
          <button type="button" className="text-button" disabled={!ready} onClick={skipSetup}>Skip setup for now</button>
        </div>
      </section>
    </div>
  </main>;
}

export default function Onboarding({ step = 'welcome' }) {
  if (step === 'welcome') return <WelcomeStep/>;
  if (step === 'review') return <div className="setup-page"><SetupHeader step={3}/><ProfileForm onboarding/></div>;
  return <main id="main-content" className={step === 'connect' ? 'setup-page connect-page' : 'setup-page'}>
    <SetupHeader step={step === 'connect' ? 1 : 2}/>
    {step === 'connect' ? <ConnectStep/> : <UploadStep/>}
  </main>;
}
