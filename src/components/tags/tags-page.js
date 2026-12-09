'use client';

import { useState } from 'react';
import { useWorkspace } from '../workspace-provider';
import { countries } from '@/lib/countries';
import { COUNTRY, addTagGroup, addTagValue, deleteTagGroup, deleteTagValue, isBuiltIn, recolorTagGroup, renameTagGroup, renameTagValue, tagColors, tagUsage } from '@/lib/tags';
import { Button } from '../ui/icon';
import { Card, Notice, PageHeading } from '../ui/page-parts';
import { Dialog } from '../ui/dialog';
import { TagChip } from './tag-parts';
import './tags.css';

// The Tags page (D103): every tag group and its values, with how many jobs and organisations use each.
export default function TagsPage() {
  const { state, update, notify, ready } = useWorkspace();
  const [editing, setEditing] = useState(null); // { kind: 'value'|'group', id }
  const [removing, setRemoving] = useState(null);
  const [newGroup, setNewGroup] = useState('');
  const usage = tagUsage(state);
  const groups = state.tagGroups;

  // Runs a change that may fail; the message is shown and nothing is saved.
  function run(change, done) {
    let problem = '';
    update(s => { const r = change(s); if (r.error) { problem = r.error; return s; } return r.state || r; });
    if (problem) { notify(problem); return false; }
    done?.(); return true;
  }

  const editingGroup = editing?.kind === 'group' ? groups.find(g => g.id === editing.id) : null;
  const editingValue = editing?.kind === 'value' ? groups.flatMap(g => g.values.map(v => ({ value: v, group: g }))).find(x => x.value.id === editing.id) : null;

  return <main id="main-content" className="workspace-page">
    <PageHeading title="Tags" description="Sort jobs and organisations your way. Country and Location fill in from each job’s location; every other group is yours."/>
    <Notice title={`${groups.length} groups · ${groups.reduce((n, g) => n + g.values.length, 0)} tags`}>Filter by any tag on Jobs, Applications, Organisations and the Dashboard. Claude can read and set them too.</Notice>
    <Card title="New tag group" subtitle="For example Priority, Source, Referral or Visa.">
      <form className="tag-new-group" onSubmit={e => { e.preventDefault(); run(s => addTagGroup(s, newGroup, tagColors[(groups.length + 2) % tagColors.length]), () => { setNewGroup(''); notify('Tag group added.'); }); }}>
        <label>Group name<input value={newGroup} onChange={e => setNewGroup(e.target.value)} placeholder="Priority" maxLength={40} required/></label>
        <Button type="submit" variant="primary" disabled={!ready || !newGroup.trim()}>Add group</Button>
      </form>
    </Card>
    <div className="tag-groups">{groups.map(group => <GroupCard key={group.id} group={group} usage={usage} run={run} update={update} notify={notify}
      onEditGroup={() => setEditing({ kind: 'group', id: group.id })} onEditValue={id => setEditing({ kind: 'value', id })} onDelete={() => setRemoving(group)}/>)}</div>

    {editingGroup && <NameDialog title={`Rename ${editingGroup.name}`} label="Group name" initial={editingGroup.name} max={40} onClose={() => setEditing(null)}
      onSave={name => run(s => renameTagGroup(s, editingGroup.id, name), () => setEditing(null))}/>}
    {editingValue && <NameDialog title={`Edit ${editingValue.group.name} tag`} label="Tag name" initial={editingValue.value.name} max={60} options={editingValue.group.id === COUNTRY ? countries : null} onClose={() => setEditing(null)}
      usage={usage.get(editingValue.value.id)}
      onSave={name => run(s => renameTagValue(s, editingValue.value.id, name), () => { setEditing(null); notify('Tag renamed everywhere it is used.'); })}
      onDelete={() => { update(s => deleteTagValue(s, editingValue.value.id)); setEditing(null); notify(`${editingValue.value.name} removed from every job and organisation.`); }}/>}
    {removing && <Dialog title={`Delete the ${removing.name} group?`} onClose={() => setRemoving(null)}>
      <p>Its {removing.values.length} tags are removed from every job and organisation. Jobs themselves stay.</p>
      <div className="dialog-actions"><Button variant="danger" onClick={() => { update(s => deleteTagGroup(s, removing.id)); setRemoving(null); notify('Tag group deleted.'); }}>Delete group</Button><Button onClick={() => setRemoving(null)}>Keep it</Button></div>
    </Dialog>}
  </main>;
}

function GroupCard({ group, usage, run, update, notify, onEditGroup, onEditValue, onDelete }) {
  const [text, setText] = useState('');
  const builtIn = isBuiltIn(group.id);
  const listId = `values-${group.id}`;
  const used = group.values.filter(v => usage.get(v.id)).length;
  const title = <div className="tag-group-title"><h2>{group.name}</h2>{builtIn && <span className="built-in-badge">Built in · from each job’s location</span>}</div>;
  const actions = <div className="tag-group-actions">
    <span className="color-swatches" role="group" aria-label={`${group.name} colour`}>{tagColors.map(c => <button key={c} type="button" className={`color-swatch tag-${c}`} aria-pressed={group.color === c} aria-label={c} title={c} onClick={() => update(s => recolorTagGroup(s, group.id, c))}/>)}</span>
    {!builtIn && <><Button onClick={onEditGroup}>Rename</Button><Button variant="danger" onClick={onDelete}>Delete</Button></>}
  </div>;
  return <section className="panel tag-group-card">
    <header className="panel-heading"><div>{title}<p>{group.values.length} tags · {used} in use{group.id === COUNTRY ? ' · picked from the country list' : ''}</p></div>{actions}</header>
    <div className="tag-values">{group.values.length ? group.values.map(v => { const u = usage.get(v.id); const count = (u?.jobs || 0) + (u?.organisations || 0); return <button key={v.id} type="button" className="tag-value-button" onClick={() => onEditValue(v.id)} title="Rename or delete"><TagChip name={v.name} color={group.color} count={count}/></button>; }) : <p className="caption muted">No tags yet.{builtIn ? ' They appear as you save jobs with a location.' : ''}</p>}</div>
    <form className="tag-add" onSubmit={e => { e.preventDefault(); run(s => addTagValue(s, group.id, text), () => { setText(''); }); }}>
      <label className="sr-only" htmlFor={`${listId}-input`}>New {group.name} tag</label>
      <input id={`${listId}-input`} list={group.id === COUNTRY ? listId : undefined} value={text} onChange={e => setText(e.target.value)} placeholder={group.id === COUNTRY ? 'Add a country' : `New ${group.name.toLowerCase()} tag`} maxLength={60}/>
      {group.id === COUNTRY && <datalist id={listId}>{countries.map(c => <option key={c} value={c}/>)}</datalist>}
      <Button type="submit" disabled={!text.trim()}>Add</Button>
    </form>
  </section>;
}

function NameDialog({ title, label, initial, max, options, usage, onSave, onDelete, onClose }) {
  const [value, setValue] = useState(initial);
  return <Dialog title={title} onClose={onClose}>
    <form onSubmit={e => { e.preventDefault(); onSave(value); }}>
      <div className="form-grid"><label className="full-width">{label}<input value={value} onChange={e => setValue(e.target.value)} maxLength={max} list={options ? 'name-options' : undefined} required autoFocus/></label></div>
      {options && <datalist id="name-options">{options.map(o => <option key={o} value={o}/>)}</datalist>}
      {usage && <p className="caption muted">Used on {usage.jobs} job{usage.jobs === 1 ? '' : 's'}{usage.organisations ? ` and ${usage.organisations} organisation${usage.organisations === 1 ? '' : 's'}` : ''}.</p>}
      <div className="dialog-actions"><Button type="submit" variant="primary">Save</Button>{onDelete && <Button type="button" variant="danger" onClick={onDelete}>Delete tag</Button>}<Button type="button" onClick={onClose}>Cancel</Button></div>
    </form>
  </Dialog>;
}
