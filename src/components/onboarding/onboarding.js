'use client';

import Link from 'next/link';
import { useCallback, useRef, useState } from 'react';
import { hasValue } from '@/lib/profile';
import { useRouter } from 'next/navigation';
import { useWorkspace } from '../workspace-provider';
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
  { id: 'mcp', label: 'MCP connectors', icon: 'claude-imgIconPlug', badge: 'No API key', note: 'Use ObairGo inside Claude Desktop with your Claude plan. Claude does the AI work; ObairGo keeps your data here.' },
  { id: 'keys', label: 'API keys', icon: 'connectors-imgIconKey', badge: '', note: 'ObairGo runs each AI step itself with your key. You pay OpenAI or Anthropic for what you use; ObairGo shows the cost first.' },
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
  return <div className="setup-tabs" role="tablist" aria-label="How to connect your AI" onKeyDown={keyDown}>
    {connectTabs.map(t => <button key={t.id} type="button" role="tab" id={`connect-tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`connect-panel-${t.id}`} tabIndex={tab === t.id ? 0 : -1} className="setup-tab" onClick={() => onChange(t.id)}>
      <span className="tab-icon" style={{ '--mask': `url(/figma/${t.icon}.svg)` }} aria-hidden="true"/>{t.label}{t.badge && <span className="ai-label">{t.badge}</span>}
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
  return <><div className="setup-connect-layout"><section><span className="overline">Step 1 of 3</span><h1>Connect your AI</h1>
    <p>ObairGo uses AI to read your resume, match jobs and write your files. Choose how: connect Claude Desktop with the MCP connector, no API key needed, or add your own OpenAI or Anthropic API key. You can change it later in Connectors.</p>
    <Card title="Which one should I pick?"><p>MCP connectors, if you use Claude Desktop: your Claude plan does the work and you ask in a Claude chat. API keys, if you want one-click buttons in ObairGo: you pay OpenAI or Anthropic for what you use.</p></Card>
    <Notice title="Your data stays on this computer">Your profile, jobs and files stay in MongoDB on this computer. API keys are encrypted and sent only to the provider you choose.</Notice></section>
    <div className="setup-connect-panel">
      <ConnectTabs tab={tab} onChange={setChosen}/>
      {connectTabs.map(t => <div key={t.id} role="tabpanel" id={`connect-panel-${t.id}`} aria-labelledby={`connect-tab-${t.id}`} hidden={tab !== t.id} className="setup-tab-panel">
        <p className="caption muted">{t.note}</p>
        {t.id === 'mcp' ? <ClaudeCard compact onStatus={onClaude}/> : <ProviderCards ai={ai}/>}
      </div>)}
    </div></div>
    <footer className="setup-action-bar"><LinkButton href="/onboarding">Back</LinkButton><div className="inline-actions"><span className="caption muted" role="status">{status}</span><LinkButton href="/onboarding/upload" variant="primary">Continue</LinkButton></div></footer></>;
}

function SetupHeader({step=0}) {return <header className="setup-header"><Link href="/"><Brand/></Link>{step>0&&<nav aria-label="Setup steps">{[['Connect AI','/onboarding/connect'],['Upload resume','/onboarding/upload'],['Review profile','/onboarding/review']].map(([name,href],i)=><Link key={href} href={href} className={step===i+1?'current':''} aria-current={step===i+1?'step':undefined}><b>{i+1}</b>{name}</Link>)}</nav>}<Link href="/#install">Setup guide</Link></header>;}

export default function Onboarding({step='welcome'}) {
  const {update,ready}=useWorkspace();const router=useRouter();
  if(step==='review')return <div className="setup-page"><SetupHeader step={3}/><ProfileForm onboarding/></div>;
  return <main id="main-content" className="setup-page"><SetupHeader step={step==='connect'?1:step==='upload'?2:0}/>{step==='welcome'?<section className="welcome-content"><div className="welcome-glow"><img src="/figma/welcome-imgGlow1.svg" alt=""/></div><span className="hero-eyebrow"><Icon name="welcome-imgIconSparkles" size={14}/>Welcome to ObairGo</span><h1>Let’s get your <span>first application</span> ready.</h1><p>Three quick steps. Everything starts on this computer.</p><div className="welcome-steps">{[['Connect your AI','Claude Desktop (MCP connector) or an OpenAI or Anthropic API key.','welcome-imgIconKey'],['Upload your resume','PDF or DOCX. Review each field.','welcome-imgIconUpload'],['Review your profile','Check the details and make it sound like you.','welcome-imgIconUser']].map(([title,desc,icon],i)=><Card key={title} title={title}><Icon name={icon} size={24}/><p>{desc}</p><span className="caption muted">Step {i+1}</span></Card>)}</div><LinkButton href="/onboarding/connect" variant="primary">Get started</LinkButton><p className="caption muted">Single-user and local. No account or sign-in.</p><button type="button" className="text-button" disabled={!ready} onClick={()=>{update(s=>({...s,onboarded:true}));router.push('/dashboard');}}>Skip setup for now</button></section>:step==='connect'?<ConnectStep/>:<UploadStep/>}</main>;
}
