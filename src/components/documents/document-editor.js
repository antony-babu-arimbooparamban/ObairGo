'use client';
import { flushSync } from 'react-dom';

import { useEffect, useRef, useState } from 'react';
import { useWorkspace } from '../workspace-provider';
import { formatWhen, saveDocumentVersion } from '@/lib/workspace';
import { downloadText, mailDraftUrl } from '@/lib/client-files';
import { documentMatch, profileYears } from '@/lib/job-match';
import { parseResumeText } from '@/lib/resume-format';
import { about, generateDocuments, isGenerating, useJobCosts, useRunning } from '../jobs/job-tasks';
import { documentKind, exportFile } from './document-card';
import { useUnsavedChanges } from '@/lib/use-unsaved-changes';
import { Button, Icon } from '../ui/icon';
import { Card, EmptyState, LinkButton, Notice, PageHeading } from '../ui/page-parts';
import { Dialog } from '../ui/dialog';
import { ClaudeButton, claudeWhy, keyCannotRun, useDoInClaude } from '../claude/do-in-claude';
import { claudeMessage, writerLabels } from '@/lib/claude-connector';

// The preview follows the same rules as the DOCX and PDF files (D71): header lines, CAPITAL headings,
// "•" bullets, and "Title | dates | place" entries with the dates on the right.
function Paper({ text, email, recipient, subject }) {
  if (email) return <div className="document-paper print-surface"><div className="print-email-header"><p>To: {recipient}</p><p>Subject: {subject}</p></div>{text.split('\n').map((line,i)=><p key={i}>{line||'\u00a0'}</p>)}</div>;
  const { header, blocks } = parseResumeText(text);
  return <div className="document-paper print-surface resume-paper">
    {header.name&&<h2>{header.name}</h2>}{header.title&&<p className="paper-title">{header.title}</p>}{header.contact&&<p className="paper-contact">{header.contact}</p>}
    {blocks.map((b,i)=>b.type==='heading'?<h3 key={i}>{b.text}</h3>:b.type==='entry'?<p key={i} className={`paper-entry ${b.spaced?'spaced':''}`}><strong>{b.title}</strong>{b.right&&<span>{b.right}</span>}</p>:b.type==='bullet'?<p key={i} className="paper-bullet">{b.text}</p>:<p key={i} className={b.spaced?'spaced':''}>{b.text}</p>)}
  </div>;
}

function EditorBody({ doc, job, initialHistory }) {
  const {state,update,notify}=useWorkspace();
  const [content,setContent]=useState(doc.text);const [recipient,setRecipient]=useState(doc.recipient||job.email||'');const [subject,setSubject]=useState(doc.subject||'');
  const [editing,setEditing]=useState(false);const [history,setHistory]=useState(initialHistory);const [tone,setTone]=useState('Clear and professional');const [length,setLength]=useState(()=>(profileYears(state.profile)??0)>5?'Two pages':'One page');
  const saved=state.documents.find(d=>d.id===doc.id)||doc;
  const isEmail=doc.type==='Email draft';
  // The recipient and subject belong to the email; a resume or letter is unsaved only when its text changed.
  const dirty=content!==saved.text||(isEmail&&(recipient!==saved.recipient||subject!==saved.subject));
  const leaveDialog=useUnsavedChanges(dirty);
  // A version saved elsewhere (Claude, another tab) replaces the text shown, unless it has edits not saved yet.
  const shown=useRef(saved);
  useEffect(()=>{
    const before=shown.current;shown.current=saved;
    if(before.version===saved.version||content!==before.text)return;
    setContent(saved.text);
    if(isEmail){if(subject===(before.subject||''))setSubject(saved.subject||'');if(recipient===(before.recipient||job.email||''))setRecipient(saved.recipient||job.email||'');}
  },[saved]);// eslint-disable-line react-hooks/exhaustive-deps
  const related=state.documents.filter(d=>d.jobId===job.id);
  function save(){if(!content.trim()){notify('Add document text before saving a version.');return;}const ok=update(s=>saveDocumentVersion(s,doc.id,{text:content,recipient,subject},new Date().toISOString()));if(ok)notify('New version saved.');}
  const costs=useJobCosts();const running=useRunning();
  const kind=documentKind(doc.type);
  const writing=isGenerating(running,job.id,kind);
  const preview=costs?.generate?.[kind];
  const problem=!state.profileSaved?'Save your profile first. The AI writes only from your own facts.':!costs?.generate?costs?.writingProblem||'Connect an AI provider in Connectors to write documents.':'';
  // No writing model (no API key): Claude rewrites it (D80).
  const inClaude=Boolean(costs)&&!costs.generate&&state.profileSaved;
  const claude=useDoInClaude(saved.version);
  // A rewrite is a new version; edits not saved yet would be replaced, so they are kept as a version first.
  const keepEdits=()=>{if(dirty&&content.trim())update(s=>saveDocumentVersion(s,doc.id,{text:content,recipient,subject},new Date().toISOString()));};
  function rewriteInClaude(){keepEdits();claude.start(claudeMessage('write',job,[kind]));}
  async function regenerate(){
    keepEdits();
    const result=await generateDocuments({job,which:[kind],tone,length,update,notify});
    const text=result?.documents?.[kind];
    if(text){setContent(text.text);if(text.subject)setSubject(text.subject);}
  }
  const tailored=kind==='resume'&&job.analysis?documentMatch(job,content):null;
  const exportAs=format=>exportFile({document:{...doc,text:content},job,profileName:state.profile.name,format,notify});
  const mail=mailDraftUrl(recipient,subject,content);
  return <main id="main-content" className="workspace-page document-studio">{leaveDialog}<PageHeading title={isEmail?'Your recruiter email':doc.type==='Cover letter'?`A letter for ${job.company}`:`${job.role} · ${job.company}`} description={isEmail?'A short introduction with your application files ready to attach.':'Review every claim before you use this application.'}><LinkButton href={`/jobs?job=${job.id}`}>Back to job</LinkButton><Button variant="primary" onClick={save}>Save {isEmail?'draft':'version'}</Button></PageHeading><div className="document-tabs">{related.map(d=><LinkButton key={d.id} href={`/documents/${d.id}`} variant={d.id===doc.id?'primary':'secondary'}>{d.type}{d.id===doc.id?` · v${saved.version}`:''}</LinkButton>)}<Button onClick={()=>setHistory(true)}>Version history</Button></div>{doc.type==='ATS resume'&&(tailored?<Notice kind="ai" title={`This resume matches ${tailored.percent}% of the job’s keywords${job.match!==null?` (your profile: ${job.match}%)`:''}`}>Checked on the text below as you edit, for free. A match estimate, not a hiring guarantee.</Notice>:<Notice kind="ai" title="A match estimate, not a hiring guarantee">Analyze the job on its page to see how this resume matches its keywords.</Notice>)}<div className={`editor-layout ${isEmail?'email-layout':''}`}><div className="editor-primary">{isEmail?<Card title="Email composer"><label>To<input type="email" aria-label="Email recipient" value={recipient} onChange={e=>setRecipient(e.target.value)} placeholder="Enter a recruiter address"/></label><p className="caption muted">Confirm the recipient before opening your mail app.</p><label>Subject<input value={subject} onChange={e=>setSubject(e.target.value)} aria-label="Email subject"/></label><label>Message<textarea rows={16} value={content} onChange={e=>setContent(e.target.value)} aria-label="Email message" maxLength={60000}/></label><div className="inline-actions">{inClaude?<ClaudeButton onClick={rewriteInClaude}>Rewrite in Claude</ClaudeButton>:<Button variant="ai" onClick={regenerate} disabled={writing||Boolean(problem)} title={problem||undefined}>{writing?'Writing…':`Regenerate draft${about(preview)?` · ${about(preview)}`:''}`}</Button>}<Button onClick={async()=>{try{await navigator.clipboard.writeText(content);notify('Email text copied.');}catch{notify('Copy is unavailable. Select and copy the message directly.');}}}>Copy email text</Button></div>{claude.panel}<div className="email-print-preview"><Paper text={content} email recipient={recipient} subject={subject}/></div></Card>:<><div className="editing-toolbar"><Button onClick={()=>setEditing(v=>!v)}>{editing?'Preview':'Edit document'}</Button><Button onClick={()=>{setContent(saved.text);setRecipient(saved.recipient);setSubject(saved.subject);}}>Undo unsaved edits</Button><span className="caption muted">{dirty?'Unsaved changes':`Saved version${writerLabels[saved.by]?` · ${writerLabels[saved.by]}`:''}`}</span></div>{editing?<label className="document-edit-label"><span className="sr-only">Edit document text</span><textarea className="document-text-editor" rows={30} value={content} onChange={e=>setContent(e.target.value)} maxLength={60000}/></label>:<Paper text={content}/>}</>}</div><aside className="editor-controls">{isEmail?<><Card title="Application files">{related.filter(d=>d.type!=='Email draft').map(d=><div className="attachment-row" key={d.id}><Icon name="editor-email-imgIconFile" size={16} themed={false}/><span>{d.type} · v{d.version}</span><Button onClick={()=>exportFile({document:d,job,profileName:state.profile.name,format:'pdf',notify})}>PDF</Button><Button onClick={()=>exportFile({document:d,job,profileName:state.profile.name,format:'docx',notify})}>DOCX</Button></div>)}<p className="caption muted">Attach the downloaded files in your mail app. ObairGo attaches and sends nothing.</p></Card><Card title="You choose when to send"><p className="muted">Open your mail app with the recipient, subject and body. Attach your files and review before sending.</p>{mail?<a className="button button-primary" href={mail}>Open mail app</a>:<p className="form-error">Enter a valid recipient to open your mail app.</p>}<p className="caption muted">ObairGo never sends the email. Copy the draft if your mail app does not open.</p></Card></>:<><Card title="Writing preferences"><label>Template<select><option>Simple · single column</option></select></label>{kind==='resume'&&<label>Length<select value={length} onChange={e=>setLength(e.target.value)}><option>One page</option><option>Two pages</option><option>Short</option></select></label>}<label>Writing tone<select value={tone} onChange={e=>setTone(e.target.value)}><option>Clear and professional</option><option>Professional and warm</option><option>Concise</option></select></label>{inClaude?<ClaudeButton onClick={rewriteInClaude}>Rewrite in Claude</ClaudeButton>:<Button variant="ai" onClick={regenerate} disabled={writing||Boolean(problem)} title={problem||undefined}>{writing?'Writing…':`Regenerate with AI${about(preview)?` · ${about(preview)}`:''}`}</Button>}<p className="caption muted">{inClaude?`${claudeWhy(keyCannotRun(costs?.writingReason))} rewrites it as a new version. It appears here when Claude saves it; earlier versions stay in Version history.`:problem||'A rewrite becomes a new version. Earlier versions stay in Version history.'}</p>{claude.panel}</Card><Card title="Confirmed skills included"><div className="keyword-chips">{job.confirmed.map(s=><span className="keyword-chip confirmed" key={s}>{s}</span>)}</div><p className="muted">Only include skills your real experience supports.</p><LinkButton href={`/jobs?job=${job.id}`}>Return to match</LinkButton></Card></>}<Card title="Ready to export">{!isEmail&&<><Button variant="primary" onClick={()=>exportAs('pdf')}>Download PDF</Button><Button onClick={()=>exportAs('docx')}>Download DOCX</Button></>}<Button onClick={()=>downloadText(`${job.company}-${doc.type}.txt`,content)}>Download TXT</Button><Button onClick={()=>{flushSync(()=>setEditing(false));window.print();}}>Print</Button><p className="caption muted">{isEmail?'The email opens in your mail app; this saves a copy of its text.':`A4, one column, made on this computer from the text you see${dirty?' (including edits not saved yet)':''}.`}</p></Card></aside></div>{history&&<Dialog title="Version history" onClose={()=>setHistory(false)}><p className="muted">Restoring a body creates a new version and replaces unsaved edits. The previous version stays in history.</p><ol className="version-list">{[...saved.versions].reverse().map(v=><li key={v.version}><div><strong>v{v.version}{v.version===saved.version?' · Current':''}</strong><small>{formatWhen(v.at)}{writerLabels[v.by]?` · ${writerLabels[v.by]}`:''}</small></div><Button onClick={()=>{setContent(v.text);const nextRecipient=v.recipient??recipient;const nextSubject=v.subject??subject;setRecipient(nextRecipient);setSubject(nextSubject);update(s=>saveDocumentVersion(s,doc.id,{text:v.text,recipient:nextRecipient,subject:nextSubject},new Date().toISOString()));setHistory(false);notify('Earlier document restored as a new version.');}}>Restore as new version</Button></li>)}</ol></Dialog>}</main>;
}

export default function DocumentEditor({ id, initialHistory = false }) {
  const {state,ready}=useWorkspace();
  const doc=state.documents.find(d=>d.id===id);const job=doc&&state.jobs.find(j=>j.id===doc.jobId);
  if(!ready)return <main id="main-content" className="workspace-page"><p role="status">Opening your document…</p></main>;
  if(!doc||!job)return <main id="main-content" className="workspace-page"><EmptyState title="Document not found" description="It may have been removed with its job."><LinkButton href="/applications">Open Applications</LinkButton></EmptyState></main>;
  return <EditorBody key={id} doc={doc} job={job} initialHistory={initialHistory}/>;
}
