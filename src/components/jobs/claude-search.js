'use client';

import { useState } from 'react';
import { countries, parseLocation } from '@/lib/countries';
import { Button } from '../ui/icon';
import { useDoInClaude } from '../claude/do-in-claude';
import '../tags/tags.css';

// D100: job search runs in Claude Desktop with Apify's own connector. ObairGo writes the request; Claude searches,
// the person picks, and Claude saves the picks with ObairGo's add_job (25 results, D32).
export const jobBoards = ['LinkedIn', 'Indeed', 'Naukri', 'Google Jobs', 'Apna'];
export const postedOptions = [['', 'Any time'], ['24 hours', 'Last 24 hours'], ['7 days', 'Last 7 days'], ['30 days', 'Last 30 days']];
export const RESULTS = 25;

export function searchMessage({ role, city, country, workMode, posted, boards }) {
  const where = [city, country].filter(Boolean).join(', ') || 'anywhere';
  return [
    'Search job boards for me with the Apify connector, then help me save the jobs I pick into ObairGo.',
    '',
    'What I am looking for:',
    `- Role: ${role}`,
    `- Where: ${where}`,
    `- Work mode: ${workMode || 'any'}`,
    `- Posted: ${posted ? `in the last ${posted}` : 'any time'}`,
    `- Job boards: ${boards.join(', ')}`,
    `- Up to ${RESULTS} results in all`,
    '',
    'Show the results as a numbered list with title, company, location, when it was posted and the link. Leave out duplicates, and mark jobs already in ObairGo (check with list_jobs). Then wait for me to pick.',
    'For each job I pick: read its link with read_job_link (or use the full description from the search result), then save it with add_job. Keep the location as the post writes it, so ObairGo sets the Country and Location tags.',
  ].join('\n');
}

export function ClaudeSearch({ profileLocation = '' }) {
  const place = parseLocation(profileLocation);
  const [form, setForm] = useState({ role: '', city: place.city, country: place.country, workMode: '', posted: '7 days', boards: jobBoards });
  const [error, setError] = useState('');
  const { start, panel } = useDoInClaude();
  const set = (key, value) => setForm(f => ({ ...f, [key]: value }));
  const toggle = board => set('boards', form.boards.includes(board) ? form.boards.filter(b => b !== board) : jobBoards.filter(b => b === board || form.boards.includes(b)));
  async function submit(event) {
    event.preventDefault();
    if (!form.role.trim()) { setError('Type the role or keywords to search for.'); return; }
    if (!form.boards.length) { setError('Pick at least one job board.'); return; }
    setError('');
    await start(searchMessage({ ...form, role: form.role.trim(), city: form.city.trim(), country: form.country.trim() }));
  }
  return <form className="claude-search entry-provider-state" onSubmit={submit}>
    <div><h3>Search job boards in Claude</h3><p className="muted">Claude searches with Apify’s connector and saves the jobs you pick into ObairGo. Fill this in and paste the message into Claude Desktop.</p></div>
    <div className="form-grid">
      <label className="full-width">Role or keywords *<input value={form.role} onChange={e => set('role', e.target.value)} placeholder="Frontend developer, React" maxLength={160} autoFocus/></label>
      <label>City<input value={form.city} onChange={e => set('city', e.target.value)} placeholder="Kochi" maxLength={80}/></label>
      <label>Country<input value={form.country} onChange={e => set('country', e.target.value)} list="search-countries" placeholder="India" maxLength={80}/></label>
      <datalist id="search-countries">{countries.map(c => <option key={c} value={c}/>)}</datalist>
      <label>Work mode<select value={form.workMode} onChange={e => set('workMode', e.target.value)}><option value="">Any</option><option>Remote</option><option>Hybrid</option><option>On-site</option></select></label>
      <label>Posted<select value={form.posted} onChange={e => set('posted', e.target.value)}>{postedOptions.map(([v, l]) => <option key={l} value={v}>{l}</option>)}</select></label>
    </div>
    <fieldset className="board-options"><legend>Job boards</legend>{jobBoards.map(b => <label key={b}><input type="checkbox" checked={form.boards.includes(b)} onChange={() => toggle(b)}/>{b}</label>)}</fieldset>
    <p className="caption muted">Up to {RESULTS} results. You need ObairGo and Apify’s connector in Claude Desktop; both are on the <a href="/connectors#claude">Connectors</a> page. Apify bills its own account.</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    {panel || <div className="dialog-actions"><Button type="submit" variant="ai" icon="imgIconSparkles">Copy message for Claude</Button></div>}
  </form>;
}
