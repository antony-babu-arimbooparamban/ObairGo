'use client';

import { useId, useState } from 'react';
import { countries } from '@/lib/countries';
import { COUNTRY, addTag, addTagByName, isBuiltIn, removeTag, tagIndex, tagsInGroup } from '@/lib/tags';
import './tags.css';

export function TagChip({ name, color = 'slate', group, onRemove, count }) {
  return <span className={`tag-chip tag-${color}`}>
    {group && <span className="tag-chip-group">{group}</span>}
    <span>{name}</span>
    {Number.isFinite(count) && <small className="tag-chip-count">{count}</small>}
    {onRemove && <button type="button" className="tag-chip-remove" onClick={onRemove} aria-label={`Remove ${group ? `${group} ` : ''}${name}`}>×</button>}
  </span>;
}

// The tags of a job or organisation as chips, Country and Location first.
export function TagList({ groups, ids, limit = 0 }) {
  const index = tagIndex(groups);
  const found = (ids || []).map(id => index.get(id)).filter(Boolean)
    .sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group));
  if (!found.length) return null;
  const shown = limit ? found.slice(0, limit) : found;
  return <span className="tag-list">{shown.map(({ value, group }) => <TagChip key={value.id} name={value.name} color={group.color}/>)}{found.length > shown.length && <small className="muted">+{found.length - shown.length}</small>}</span>;
}

// One select for every tag, grouped by tag group. Only tags in use are listed when `used` is given.
export function TagFilter({ groups, value, onChange, used, label = 'Filter by tag', className = '' }) {
  const lists = groups.map(g => ({ group: g, values: used ? g.values.filter(v => used.has(v.id)) : g.values })).filter(l => l.values.length);
  return <select className={`tag-filter ${className}`} aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
    <option value="">All tags</option>
    {lists.map(({ group, values }) => <optgroup key={group.id} label={group.name}>{values.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</optgroup>)}
  </select>;
}

// Add and remove tags on one job or organisation (kind 'jobs' or 'organisations'). Typing a new name adds it to the group.
export function TagEditor({ state, update, notify, kind, id, groupFilter = () => true }) {
  const item = (kind === 'jobs' ? state.jobs : state.organisations || []).find(x => x.id === id);
  const groups = state.tagGroups.filter(groupFilter);
  if (!groups.length) return <p className="caption muted">No tag groups yet. Make one on the <a href="/tags">Tags</a> page.</p>;
  return <div className="tag-editor">{groups.map(group => <TagGroupRow key={group.id} group={group} ids={item?.tags || []} state={state} update={update} notify={notify} kind={kind} id={id}/>)}</div>;
}

function TagGroupRow({ group, ids, update, notify, kind, id }) {
  const [text, setText] = useState('');
  const listId = useId();
  const current = tagsInGroup(group, ids);
  const options = group.id === COUNTRY ? countries : group.values.map(v => v.name);
  function add(event) {
    event.preventDefault();
    const name = text.trim();
    if (!name) return;
    let problem = '';
    update(s => { const r = addTagByName(s, kind, id, group.id, name); if (r.error) { problem = r.error; return s; } return r.state; });
    if (problem) notify?.(problem); else setText('');
  }
  return <div className="tag-group-row">
    <span className={`tag-group-name tag-dot-${group.color}`}>{group.name}{isBuiltIn(group.id) && <small> · one</small>}</span>
    <div className="tag-group-values">
      {current.map(v => <TagChip key={v.id} name={v.name} color={group.color} onRemove={() => update(s => removeTag(s, kind, id, v.id))}/>)}
      <form className="tag-add" onSubmit={add}>
        <label className="sr-only" htmlFor={`${listId}-input`}>Add a {group.name} tag</label>
        <input id={`${listId}-input`} list={listId} value={text} onChange={e => setText(e.target.value)} placeholder={current.length && isBuiltIn(group.id) ? 'Change' : `Add ${group.name.toLowerCase()}`} maxLength={60}/>
        <datalist id={listId}>{options.filter(o => !current.some(v => v.name === o)).map(o => <option key={o} value={o}/>)}</datalist>
        <button type="submit" className="text-button" disabled={!text.trim()}>Add</button>
      </form>
    </div>
  </div>;
}

// Puts an existing value on an item (used by quick pickers).
export const tagItem = (update, kind, id, valueId) => update(s => addTag(s, kind, id, valueId));
