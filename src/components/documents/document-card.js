'use client';

import Link from 'next/link';
import { Icon } from '../ui/icon';
import { downloadText } from '@/lib/client-files';

export function DocumentCard({ document, job, selectable = false, checked = false, onSelect }) {
  const kind = document.type === 'ATS resume' ? 'resume' : document.type === 'Cover letter' ? 'letter' : 'email';
  return <article className={`document-card document-${kind}`}>
    {selectable && <label className="document-select"><input type="checkbox" checked={checked} onChange={onSelect}/><span className="sr-only">Select {document.type} for {job?.company}</span></label>}
    <Link className="document-thumbnail" href={`/documents/${document.id}`} aria-label={`Open ${document.type} for ${job?.company}`}><span className="document-chip">{kind==='resume'?'Sample ATS':kind==='letter'?`${document.text.split(/\s+/).length} words`:'To recruiter'}</span><div className="mini-paper"><strong>{kind==='resume'?'ANJALI MENON':kind==='email'?'To: Hiring team':'Dear Hiring Team,'}</strong>{document.text.split(/\n/).filter(Boolean).slice(0,7).map((line,i)=><p key={i}>{line}</p>)}</div></Link>
    <Link href={`/documents/${document.id}`} className="document-name">{document.type}</Link><p className="document-job">{job?.role} · {job?.company}</p>
    <footer><small>v{document.version} · {document.sample?'Design example':'Saved locally'}</small><button className="text-button" title="Download text" aria-label={`Download ${document.type} for ${job?.company}`} onClick={()=>downloadText(`${job?.company}-${kind}.txt`,document.text)}><Icon name="applications-imgIconDownload" size={14} themed={false}/></button></footer>
  </article>;
}
