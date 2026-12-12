'use client';

import Link from 'next/link';
import { useRef } from 'react';
import { Icon, NewBadge } from '../ui/icon';
import { useWorkspace } from '../workspace-provider';
import { downloadExport, downloadText } from '@/lib/client-files';
import { exportNames } from '@/lib/resume-format';
import { writerLabels } from '@/lib/claude-connector';

export const documentKind = type => (type === 'ATS resume' ? 'resume' : type === 'Cover letter' ? 'letter' : 'email');

// Downloads a resume or cover letter as DOCX or PDF (D72).
export async function exportFile({ document, job, profileName, format, notify }) {
  const { fileName, title } = exportNames({ type: document.type, text: document.text, profileName, role: job?.role, company: job?.company, format });
  try { await downloadExport({ text: document.text, format, fileName, title }); notify(`${fileName} downloaded.`); }
  catch (err) { notify(err.message); }
}

// `regenerate` (on the Jobs page) adds "Regenerate this one" with its cost (D68).
export function DocumentCard({ document, job, selectable = false, checked = false, onSelect, regenerate }) {
  const { state, notify } = useWorkspace();
  const menu = useRef(null);
  const kind = documentKind(document.type);
  const close = () => { if (menu.current) menu.current.open = false; };
  const exportAs = format => { close(); exportFile({ document, job, profileName: state.profile.name, format, notify }); };
  return <article className={`document-card document-${kind}`}>
    {selectable && <label className="document-select"><input type="checkbox" checked={checked} onChange={onSelect}/><span className="sr-only">Select {document.type} for {job?.company}</span></label>}
    <Link className="document-thumbnail" href={`/documents/${document.id}`} aria-label={`Open ${document.type} for ${job?.company}`}><span className="document-chip">{kind==='resume'?'ATS':kind==='letter'?`${document.text.split(/\s+/).length} words`:'To recruiter'}</span><div className="mini-paper"><strong>{kind==='resume'?'Resume':kind==='email'?`To: ${document.recipient||'recruiter'}`:'Cover letter'}</strong>{document.text.split(/\n/).filter(Boolean).slice(0,7).map((line,i)=><p key={i}>{line}</p>)}</div></Link>
    <Link href={`/documents/${document.id}`} className="document-name">{document.type}</Link><p className="document-job">{job?.role} · {job?.company}{job?.isNew && <> <NewBadge/></>}</p>{writerLabels[document.by] && <span className={`writer-chip writer-${document.by}`}>{writerLabels[document.by]}</span>}
    <footer><small>v{document.version}{regenerate?.busy ? ' · Writing…' : ' · Saved locally'}</small>
      <details className="document-menu" ref={menu}>
        <summary aria-label={`More actions for ${document.type}`}><Icon name="applications-imgIconDownload" size={14} themed={false}/></summary>
        <div className="document-menu-list">
          <Link href={`/documents/${document.id}`}>Open and edit</Link>
          {regenerate && <button type="button" disabled={regenerate.busy || !regenerate.available} title={regenerate.available ? undefined : regenerate.problem} onClick={() => { close(); regenerate.run(); }}><span>{regenerate.inClaude ? 'Rewrite in Claude' : 'Regenerate this one'}</span>{regenerate.cost && <small>{regenerate.cost}</small>}</button>}
          {kind !== 'email' ? <><button type="button" onClick={() => exportAs('docx')}>Download DOCX</button><button type="button" onClick={() => exportAs('pdf')}>Download PDF</button></>
            : <button type="button" onClick={() => { close(); downloadText(`${job?.company || 'Email'} – email draft.txt`, `Subject: ${document.subject}\n\n${document.text}`); }}>Download text</button>}
          <Link href={`/documents/${document.id}?history=1`}>Version history</Link>
        </div>
      </details>
    </footer>
  </article>;
}
