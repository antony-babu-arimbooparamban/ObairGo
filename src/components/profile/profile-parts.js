'use client';

import { useId, useState } from 'react';
import { dateRange, entryFields, toList } from '@/lib/profile';
import { Button } from '../ui/icon';
import { SourceBadge } from '../ui/page-parts';

// Chips with a remove button, and a box to add more (comma-separated values are split).
export function ChipField({ label, values, onChange, placeholder = 'Add one', badge, addLabel = 'Add' }) {
  const id = useId(); const [draft, setDraft] = useState('');
  const add = () => { const next = toList([...values, ...toList(draft)]); if (next.length !== values.length) onChange(next); setDraft(''); };
  return <div className="chip-field">
    <span className="field-label"><label htmlFor={id}>{label}</label>{badge}</span>
    {values.length > 0 && <ul className="keyword-chips" aria-label={label}>{values.map(value => <li key={value} className="keyword-chip matched">{value}<button type="button" className="chip-remove" onClick={() => onChange(values.filter(v => v !== value))} aria-label={`Remove ${value}`}>×</button></li>)}</ul>}
    <div className="chip-add"><input id={id} value={draft} onChange={e => setDraft(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} placeholder={placeholder} maxLength={300}/><Button type="button" onClick={add} disabled={!draft.trim()}>{addLabel}</Button></div>
  </div>;
}

const labels = {
  experience: { one: 'role', add: 'Add experience', title: 'title', fields: { title: 'Job title', company: 'Company', location: 'Location', start: 'Start', end: 'End' }, bullets: 'Achievements, one per line' },
  education: { one: 'qualification', add: 'Add education', title: 'degree', fields: { degree: 'Degree or course', school: 'School or college', location: 'Location', start: 'Start', end: 'End', grade: 'Grade or score' } },
  projects: { one: 'project', add: 'Add project', title: 'name', fields: { name: 'Project name', role: 'Your role or tools', link: 'Link', start: 'Start', end: 'End' }, bullets: 'Details, one per line' },
  certifications: { one: 'certification', add: 'Add certification', title: 'name', fields: { name: 'Certification', issuer: 'Issued by', date: 'Date', link: 'Credential link' } },
};
const placeholders = { start: 'MM/YYYY', end: 'MM/YYYY', date: 'MM/YYYY', link: 'https://', grade: 'Optional' };
const blank = kind => ({ ...Object.fromEntries(entryFields[kind].map(f => [f, ''])), ...(kind === 'experience' ? { current: false } : {}), ...(labels[kind].bullets ? { bullets: [] } : {}) });
const newId = kind => `${kind}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function meta(kind, e) {
  if (kind === 'experience') return [e.company, e.location, dateRange(e)].filter(Boolean).join(' · ');
  if (kind === 'education') return [e.school, e.location, dateRange(e)].filter(Boolean).join(' · ');
  if (kind === 'projects') return [e.role, dateRange(e)].filter(Boolean).join(' · ');
  return [e.issuer, e.date].filter(Boolean).join(' · ');
}

function EntryEditor({ kind, entry, onChange, onDone, onRemove }) {
  const l = labels[kind]; const id = useId();
  const set = (field, value) => onChange({ ...entry, [field]: value });
  const rows = kind === 'experience' ? [['title', 'company'], ['location', 'start', 'end']] : kind === 'education' ? [['degree', 'school'], ['location', 'start', 'end'], ['grade']] : kind === 'projects' ? [['name', 'role'], ['link', 'start', 'end']] : [['name', 'issuer'], ['date', 'link']];
  return <div className="entry-editor" role="group" aria-label={`Edit ${l.one}`}>
    <strong>Edit {l.one}</strong>
    {rows.map(row => <div key={row.join()} className={`entry-row cols-${row.length}`}>{row.map(field => <label key={field} className="profile-field">
      <span>{l.fields[field]}</span>
      <input value={field === 'end' && entry.current ? 'Present' : entry[field]} disabled={field === 'end' && entry.current} onChange={e => set(field, e.target.value)} placeholder={placeholders[field] || (field === l.title ? 'Required' : 'Optional')} maxLength={field === 'link' ? 300 : 200} type="text" inputMode={field === 'link' ? 'url' : undefined}/>
    </label>)}</div>)}
    {kind === 'experience' && <label className="checkbox-label"><input type="checkbox" checked={entry.current} onChange={e => onChange({ ...entry, current: e.target.checked, end: e.target.checked ? 'Present' : entry.end === 'Present' ? '' : entry.end })}/>I work here now</label>}
    {l.bullets && <label className="profile-field" htmlFor={`${id}-bullets`}><span>{l.bullets}</span><textarea id={`${id}-bullets`} rows={4} value={(entry.bullets || []).join('\n')} onChange={e => set('bullets', e.target.value.split('\n'))} maxLength={20000} placeholder="Only what you really did. Numbers help, if they are true."/></label>}
    <div className="inline-actions"><Button type="button" variant="primary" onClick={onDone}>Done</Button><Button type="button" variant="ghost" onClick={onRemove}>Remove {l.one}</Button></div>
  </div>;
}

// One card per entry, with an editor for the entry being changed (D44).
export function EntryList({ kind, entries, onChange, editing, setEditing, source }) {
  const l = labels[kind];
  const update = next => onChange(entries.map(e => (e.id === next.id ? next : e)));
  const clean = entry => ({ ...entry, bullets: entry.bullets ? entry.bullets.map(b => b.trim()).filter(Boolean) : undefined });
  const done = entry => { const c = clean(entry); const empty = entryFields[kind].every(f => !String(c[f] || '').trim()) && !(c.bullets || []).length; onChange(empty ? entries.filter(e => e.id !== entry.id) : entries.map(e => (e.id === entry.id ? Object.fromEntries(Object.entries(c).filter(([, v]) => v !== undefined)) : e))); setEditing(null); };
  const add = () => { const entry = { id: newId(kind), ...blank(kind) }; onChange([...entries, entry]); setEditing(entry.id); };
  return <div className="entry-list">
    {entries.map(entry => editing === entry.id
      ? <EntryEditor key={entry.id} kind={kind} entry={entry} onChange={update} onDone={() => done(entry)} onRemove={() => { onChange(entries.filter(e => e.id !== entry.id)); setEditing(null); }}/>
      : <article key={entry.id} className="profile-entry">
        <header><strong>{entry[l.title] || `Untitled ${l.one}`}</strong>{source && <SourceBadge source={source}/>}<button type="button" className="text-button" onClick={() => setEditing(entry.id)} aria-label={`Edit ${entry[l.title] || l.one}`}>Edit</button></header>
        {meta(kind, entry) && <p className="caption muted">{meta(kind, entry)}</p>}
        {entry.bullets?.length > 0 && <ul>{entry.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>}
        {kind === 'education' && entry.grade && <p>{entry.grade}</p>}
        {(kind === 'certifications' || kind === 'projects') && entry.link && <p className="caption muted">{entry.link}</p>}
      </article>)}
    <Button type="button" variant="ghost" onClick={add} disabled={editing !== null && entries.some(e => e.id === editing)}>+ {l.add}</Button>
  </div>;
}
