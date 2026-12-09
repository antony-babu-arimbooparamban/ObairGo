'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useWorkspace } from '../workspace-provider';
import { countries, countryFlag } from '@/lib/countries';
import { jobTagIds, listOrganisations, organisationIdFor } from '@/lib/organisations';
import { formatWhen } from '@/lib/workspace';
import { COUNTRY, LOCATION, addTagGroup, addTagValue, deleteTagGroup, deleteTagValue, isBuiltIn, recolorTagGroup, renameTagGroup, renameTagValue, tagColors, tagUsage } from '@/lib/tags';
import { Button, StageBadge } from '../ui/icon';
import { PageHeading } from '../ui/page-parts';
import { Dialog } from '../ui/dialog';
import './tags.css';

// The Tags page (D103, D107): the groups on the left, the chosen group on the right. ?group= keeps the choice.
export default function TagsPage({ initialGroup = '', initialTag = '' }) {
  const { state, update, notify, ready } = useWorkspace();
  const [selectedId, setSelectedId] = useState(initialGroup || COUNTRY);
  const [tagId, setTagId] = useState(initialTag); // D110: the clicked tag; its jobs and organisations show below the card.
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [editing, setEditing] = useState(null); // { kind: 'value'|'group', id }
  const [removing, setRemoving] = useState(null);
  const [newGroup, setNewGroup] = useState('');
  const usage = tagUsage(state);
  const groups = state.tagGroups;
  const selected = groups.find(g => g.id === selectedId) || groups.find(g => g.id === COUNTRY) || groups[0];

  function setUrl(group, tag) {
    const url = new URL(window.location.href);
    if (group === COUNTRY) url.searchParams.delete('group'); else url.searchParams.set('group', group);
    if (tag) url.searchParams.set('tag', tag); else url.searchParams.delete('tag');
    window.history.replaceState(null, '', url);
  }
  function select(id) { setSelectedId(id); setTagId(''); setUrl(id, ''); }
  function pickTag(id) { const next = tagId === id ? '' : id; setTagId(next); setUrl(selected.id, next); }
  const tag = selected?.values.find(v => v.id === tagId) || null;

  // Runs a change that may fail; the message is shown and nothing is saved.
  function run(change, done) {
    let problem = '';
    update(s => { const r = change(s); if (r.error) { problem = r.error; return s; } return r.state || r; });
    if (problem) { notify(problem); return false; }
    done?.(); return true;
  }

  // A new group opens on the right straight away.
  function createGroup(event) {
    event.preventDefault();
    let created = null;
    run(s => { const r = addTagGroup(s, newGroup, tagColors[(groups.length + 2) % tagColors.length]); if (r.group) created = r.group; return r; },
      () => { setNewGroup(''); if (created) select(created.id); notify('Tag group added.'); });
  }

  const editingGroup = editing?.kind === 'group' ? groups.find(g => g.id === editing.id) : null;
  const editingValue = editing?.kind === 'value' ? groups.flatMap(g => g.values.map(v => ({ value: v, group: g }))).find(x => x.value.id === editing.id) : null;

  return <main id="main-content" className="workspace-page">
    <PageHeading title="Tags" description="Sort jobs and organisations your way. Country and Location fill in from each job’s location; every other group is yours."/>
    <div className="tags-layout">
      <aside className="panel tags-sidebar" aria-label="Tag groups">
        <p className="overline tags-sidebar-label">{groups.length} groups · {groups.reduce((n, g) => n + g.values.length, 0)} tags</p>
        <nav className="tags-group-list">{groups.map(group => {
          const builtIn = isBuiltIn(group.id);
          return <button key={group.id} type="button" className={`tags-group-link ${selected?.id === group.id ? 'selected' : ''}`} aria-current={selected?.id === group.id ? 'true' : undefined} onClick={() => select(group.id)}>
            <span className={`tag-group-name tag-dot-${group.color}`}>{group.name}</span>
            {builtIn && <small className="muted">auto</small>}
            <span className="tags-group-count">{group.values.length}</span>
          </button>;
        })}</nav>
        <form className="tags-new-group" onSubmit={createGroup}>
          <label className="sr-only" htmlFor="new-tag-group">New group name</label>
          <input id="new-tag-group" value={newGroup} onChange={e => setNewGroup(e.target.value)} placeholder="New group…" maxLength={40}/>
          <Button type="submit" variant="primary" disabled={!ready || !newGroup.trim()}>Add</Button>
        </form>
        <p className="caption muted tags-sidebar-help">Filter by any tag on Jobs, Applications, Organisations and the Dashboard. Claude can read and set them too.</p>
      </aside>
      <div className="tags-detail">{selected && <GroupCard key={selected.id} group={selected} usage={usage} run={run} update={update} selectedTag={tag?.id || ''}
        onEditGroup={() => setEditing({ kind: 'group', id: selected.id })} onPickTag={pickTag} onRemoveTag={v => setConfirmDelete(v)} onDelete={() => setRemoving(selected)}/>}
        {tag && <TagResults key={tag.id} state={state} group={selected} tag={tag} onRename={() => setEditing({ kind: 'value', id: tag.id })} onClose={() => pickTag(tag.id)}/>}
        {selected && !tag && selected.values.length > 0 && <p className="caption muted tags-pick-hint">Click a tag to see its jobs and organisations.</p>}
      </div>
    </div>

    {editingGroup && <NameDialog title={`Rename ${editingGroup.name}`} label="Group name" initial={editingGroup.name} max={40} onClose={() => setEditing(null)}
      onSave={name => run(s => renameTagGroup(s, editingGroup.id, name), () => setEditing(null))}/>}
    {editingValue && <NameDialog title={`Edit ${editingValue.group.name} tag`} label="Tag name" initial={editingValue.value.name} max={60} options={editingValue.group.id === COUNTRY ? countries : null} onClose={() => setEditing(null)}
      usage={usage.get(editingValue.value.id)}
      onSave={name => run(s => renameTagValue(s, editingValue.value.id, name), () => { setEditing(null); notify('Tag renamed everywhere it is used.'); })}/>}
    {confirmDelete && <Dialog title={`Remove ${confirmDelete.name}?`} onClose={() => setConfirmDelete(null)} className="tag-name-dialog">
      <p>{(() => { const u = usage.get(confirmDelete.id); const jobs = u?.jobs || 0; const orgs = u?.organisations || 0; return jobs || orgs ? `It comes off ${jobs} job${jobs === 1 ? '' : 's'}${orgs ? ` and ${orgs} organisation${orgs === 1 ? '' : 's'}` : ''}. The jobs themselves stay.` : 'No job uses it yet.'; })()}</p>
      <div className="dialog-actions tag-dialog-actions"><span className="tag-dialog-main"><Button onClick={() => setConfirmDelete(null)}>Keep it</Button><Button variant="danger" onClick={() => { const v = confirmDelete; update(s => deleteTagValue(s, v.id)); setConfirmDelete(null); if (tagId === v.id) { setTagId(''); setUrl(selected.id, ''); } notify(`${v.name} removed from every job and organisation.`); }}>Remove tag</Button></span></div>
    </Dialog>}
    {removing && <Dialog title={`Delete the ${removing.name} group?`} onClose={() => setRemoving(null)} className="tag-name-dialog">
      <p>Its {removing.values.length} tags are removed from every job and organisation. Jobs themselves stay.</p>
      <div className="dialog-actions tag-dialog-actions"><span className="tag-dialog-main"><Button onClick={() => setRemoving(null)}>Keep it</Button><Button variant="danger" onClick={() => { update(s => deleteTagGroup(s, removing.id)); setRemoving(null); select(COUNTRY); notify('Tag group deleted.'); }}>Delete group</Button></span></div>
    </Dialog>}
  </main>;
}

// The small mark before a tag: the flag for a country, the group's colour dot otherwise.
const TagMark = ({ group, name }) => {
  const flag = group.id === COUNTRY ? countryFlag(name) : '';
  return flag ? <span className="tag-flag" aria-hidden="true">{flag}</span> : <span className="tag-mark-dot" aria-hidden="true"/>;
};

const GroupIcon = ({ id }) => id === COUNTRY || id === LOCATION
  ? <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.6"/></svg>
  : <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.4 1.4 0 0 1 0 2l-6.6 6.6a1.4 1.4 0 0 1-2 0L3.5 12.2Z"/><circle cx="8.2" cy="8.2" r="1.4"/></svg>;

// A faint dotted globe in the corner of the card.
const Globe = () => <svg className="tag-card-globe" viewBox="0 0 220 220" aria-hidden="true">
  <defs><pattern id="globe-dots" width="7" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.4"/></pattern>
    <clipPath id="globe-clip"><circle cx="110" cy="110" r="100"/></clipPath></defs>
  <circle cx="110" cy="110" r="100" className="globe-outline"/>
  <g clipPath="url(#globe-clip)"><path className="globe-land" d="M40 70c20-25 55-30 75-15s10 35-10 40-15 25 5 35 15 40-10 45-55-20-60-50 0-35 0-55Zm95-30c25 0 50 15 60 40s-5 30-25 25-30-20-40-30-15-35 5-35Zm20 90c20-5 40 5 40 25s-20 35-40 30-25-50 0-55Z"/></g>
  <ellipse cx="110" cy="110" rx="45" ry="100" className="globe-line"/><path d="M10 110h200M25 60h170M25 160h170" className="globe-line"/>
</svg>;

function GroupCard({ group, usage, run, update, selectedTag, onEditGroup, onPickTag, onRemoveTag, onDelete }) {
  const [text, setText] = useState('');
  const builtIn = isBuiltIn(group.id);
  const listId = `values-${group.id}`;
  const used = group.values.filter(v => usage.get(v.id)).length;
  return <section className={`panel tag-group-card tag-${group.color}`}>
    <Globe/>
    <header className="tag-card-head">
      <span className="tag-card-icon"><GroupIcon id={group.id}/></span>
      <div className="tag-card-copy">
        <div className="tag-group-title"><h2>{group.name}</h2>{builtIn && <span className="built-in-badge"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/></svg>Built in · from each job’s location</span>}</div>
        <p className="tag-card-sub">{group.values.length} tag{group.values.length === 1 ? '' : 's'} · {used} in use{group.id === COUNTRY ? ' · picked from the country list' : ''}</p>
      </div>
      <div className="tag-group-actions">
        <span className="color-swatches" role="group" aria-label={`${group.name} colour`}>{tagColors.map(c => <button key={c} type="button" className={`color-swatch tag-${c}`} aria-pressed={group.color === c} aria-label={c} title={c} onClick={() => update(s => recolorTagGroup(s, group.id, c))}/>)}</span>
        {!builtIn && <span className="tag-group-buttons"><Button onClick={onEditGroup}>Rename</Button><Button variant="danger" onClick={onDelete}>Delete</Button></span>}
      </div>
    </header>
    <div className="tag-card-values">{group.values.length ? group.values.map(v => {
      const u = usage.get(v.id); const count = (u?.jobs || 0) + (u?.organisations || 0);
      return <span key={v.id} className={`tag-pill ${selectedTag === v.id ? 'selected' : ''}`}>
        <button type="button" className="tag-pill-main" aria-pressed={selectedTag === v.id} onClick={() => onPickTag(v.id)} title={`Show the jobs tagged ${v.name}`}>
          <TagMark group={group} name={v.name}/><span className="tag-pill-name">{v.name}</span><span className="tag-pill-count">{count}</span>
        </button>
        <button type="button" className="tag-pill-remove" onClick={() => onRemoveTag(v)} aria-label={`Remove ${v.name}`} title={`Remove ${v.name}`}>×</button>
      </span>;
    }) : <p className="caption muted">No tags yet.{builtIn ? ' They appear as you save jobs with a location.' : ''}</p>}</div>
    <form className="tag-card-add" onSubmit={e => { e.preventDefault(); run(s => addTagValue(s, group.id, text), () => { setText(''); }); }}>
      <label className="sr-only" htmlFor={`${listId}-input`}>New {group.name} tag</label>
      <span className="tag-card-search">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>
        <input id={`${listId}-input`} list={group.id === COUNTRY ? listId : undefined} value={text} onChange={e => setText(e.target.value)} placeholder={group.id === COUNTRY ? 'Add a country' : `Add a ${group.name.toLowerCase()} tag`} maxLength={60}/>
      </span>
      {group.id === COUNTRY && <datalist id={listId}>{countries.map(c => <option key={c} value={c}/>)}</datalist>}
      <Button type="submit" variant="primary" disabled={!text.trim()}><span aria-hidden="true" className="tag-add-plus">+</span>Add</Button>
    </form>
  </section>;
}

// D110: the jobs and organisations carrying one tag, in two tabs. An organisation's own tags count for its jobs.
function TagResults({ state, group, tag, onRename, onClose }) {
  const [tab, setTab] = useState('jobs');
  const jobs = state.jobs.filter(j => jobTagIds(state, j).includes(tag.id));
  const orgs = listOrganisations(state).map(o => ({ ...o, tagged: o.jobs.filter(j => jobs.includes(j)) }))
    .filter(o => o.tagged.length || o.tags.includes(tag.id))
    .sort((a, b) => b.tagged.length - a.tagged.length || a.name.localeCompare(b.name));
  const tabs = [['jobs', 'Jobs', jobs.length], ['organisations', 'Organisations', orgs.length]];
  function keyDown(event) {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    const next = tab === 'jobs' ? 'organisations' : 'jobs';
    setTab(next); document.getElementById(`tag-tab-${next}`)?.focus();
  }
  return <section className={`panel tag-results tag-${group.color}`} aria-label={`Jobs tagged ${tag.name}`}>
    <header className="tag-results-head">
      <h2><TagMark group={group} name={tag.name}/>{tag.name}<small>{group.name} · {jobs.length} job{jobs.length === 1 ? '' : 's'} at {orgs.length} organisation{orgs.length === 1 ? '' : 's'}</small></h2>
      <span className="tag-results-actions"><Button onClick={onRename}>Rename</Button><Link className="button button-secondary" href={`/jobs?tag=${encodeURIComponent(tag.id)}`}>Open in Jobs</Link><button type="button" className="text-button" onClick={onClose}>Close</button></span>
    </header>
    <div className="tag-tabs" role="tablist" aria-label={`${tag.name} results`} onKeyDown={keyDown}>
      {tabs.map(([id, label, n]) => <button key={id} type="button" role="tab" id={`tag-tab-${id}`} aria-selected={tab === id} aria-controls={`tag-panel-${id}`} tabIndex={tab === id ? 0 : -1} className="tag-tab" onClick={() => setTab(id)}>{label}<span className="tag-tab-count">{n}</span></button>)}
    </div>
    <div role="tabpanel" id={`tag-panel-${tab}`} aria-labelledby={`tag-tab-${tab}`} className="tag-tab-panel">
      {tab === 'jobs' ? (jobs.length ? <div className="jobs-table-wrap"><table className="org-jobs tag-jobs-table"><thead><tr><th>Job</th><th>Organisation</th><th>Stage</th><th>Match</th><th>Updated</th></tr></thead><tbody>
        {jobs.map(j => <tr key={j.id}><td><Link href={`/jobs?job=${encodeURIComponent(j.id)}`}>{j.role}</Link>{j.location && <><br/><small className="muted">{j.location}</small></>}</td>
          <td><Link href={`/organisations/${encodeURIComponent(organisationIdFor(state, j.company))}`}>{j.company}</Link></td>
          <td><StageBadge stage={j.stage}/></td><td>{j.match === null ? '—' : `${j.match}%`}</td><td><small className="muted">{formatWhen(j.activity[0]?.at || '')}</small></td></tr>)}
      </tbody></table></div> : <p className="caption muted">No jobs carry this tag.</p>)
      : (orgs.length ? <div className="tag-org-grid">{orgs.map(o => <Link key={o.id} href={`/organisations/${encodeURIComponent(o.id)}`} className="tag-org-card">
          <span className="company-avatar">{o.name[0]?.toUpperCase()}</span>
          <span className="tag-org-copy"><strong>{o.name}</strong><small>{o.tagged.length} of {o.jobs.length} job{o.jobs.length === 1 ? '' : 's'} tagged {tag.name}</small>
            <span className="tag-org-stages">{[...new Set(o.tagged.map(j => j.stage))].map(st => <StageBadge key={st} stage={st}/>)}</span></span>
        </Link>)}</div> : <p className="caption muted">No organisations carry this tag.</p>)}
    </div>
  </section>;
}

function NameDialog({ title, label, initial, max, options, usage, onSave, onDelete, onClose }) {
  const [value, setValue] = useState(initial);
  return <Dialog title={title} onClose={onClose} className="tag-name-dialog">
    <form onSubmit={e => { e.preventDefault(); onSave(value); }}>
      <label className="tag-name-field">{label}<input value={value} onChange={e => setValue(e.target.value)} maxLength={max} list={options ? 'name-options' : undefined} required autoFocus/></label>
      {options && <datalist id="name-options">{options.map(o => <option key={o} value={o}/>)}</datalist>}
      {usage && <p className="caption muted tag-name-usage">Used on {usage.jobs} job{usage.jobs === 1 ? '' : 's'}{usage.organisations ? ` and ${usage.organisations} organisation${usage.organisations === 1 ? '' : 's'}` : ''}.</p>}
      <div className="dialog-actions tag-dialog-actions">{onDelete && <Button type="button" variant="danger" onClick={onDelete}>Delete tag</Button>}<span className="tag-dialog-main"><Button type="button" onClick={onClose}>Cancel</Button><Button type="submit" variant="primary">Save</Button></span></div>
    </form>
  </Dialog>;
}
