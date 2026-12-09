import test from 'node:test';
import assert from 'node:assert/strict';
import { canonicalCountry, parseLocation } from '../src/lib/countries.js';
import { COUNTRY, LOCATION, addTag, addTagByName, addTagGroup, addTagValue, autoTagAll, deleteTagGroup, deleteTagValue, renameTagGroup, renameTagValue, sanitizeTagGroups, tagIndex, tagUsage } from '../src/lib/tags.js';
import { companyKey, getOrganisation, jobTagIds, jobsAtCompany, listOrganisations, mergeOrganisations, renameOrganisation, sanitizeOrganisations, separateCompany, setOrganisationNotes } from '../src/lib/organisations.js';
import { addWorkspaceJob, emptyWorkspace, hydrateWorkspace } from '../src/lib/workspace.js';

const description = 'Build and ship product features with React and TypeScript. '.repeat(3);
function workspaceWith(jobs) {
  let state = { ...emptyWorkspace(), onboarded: true };
  jobs.forEach(([company, location], i) => {
    const result = addWorkspaceJob(state, { role: `Role ${i + 1}`, company, location, description, workMode: 'Remote' }, `j${i + 1}`, '2026-12-09T10:00:00.000Z');
    assert.equal(result.error, undefined);
    state = result.state;
  });
  return state;
}
const names = (state, job) => { const index = tagIndex(state.tagGroups); return job.tags.map(id => index.get(id).value.name); };

test('a location becomes a city and a country (D101)', () => {
  assert.deepEqual(parseLocation('Kochi, Kerala, India'), { city: 'Kochi', country: 'India' });
  assert.deepEqual(parseLocation('Bengaluru'), { city: 'Bengaluru', country: 'India' });
  assert.deepEqual(parseLocation('Dubai - UAE'), { city: 'Dubai', country: 'United Arab Emirates' });
  assert.deepEqual(parseLocation('Remote (India)'), { city: '', country: 'India' });
  assert.deepEqual(parseLocation('Kochi, IN'), { city: 'Kochi', country: 'India' });
  assert.deepEqual(parseLocation('Indianapolis, IN'), { city: 'Indianapolis', country: '' }, 'IN is also Indiana');
  assert.deepEqual(parseLocation('Remote'), { city: '', country: '' });
  // D108: codes, regions and the person's own country.
  assert.deepEqual(parseLocation('IN', { home: 'India' }), { city: '', country: 'India' }, 'a lone IN is India for someone in India');
  assert.deepEqual(parseLocation('IN'), { city: '', country: '' }, 'and stays unclear for anyone else');
  assert.deepEqual(parseLocation('Indianapolis, IN', { home: 'United States' }), { city: 'Indianapolis', country: '' });
  assert.deepEqual(parseLocation('IND - Telangana - Hyderabad (Hitec City Raidurg), India'), { city: 'Hyderabad', country: 'India' });
  assert.deepEqual(parseLocation('Dublin, County Dublin, Ireland'), { city: 'Dublin', country: 'Ireland' });
  assert.deepEqual(parseLocation('Kerala'), { city: '', country: 'India' }, 'a state alone is not a city');
  assert.equal(canonicalCountry('usa'), 'United States');
  assert.equal(canonicalCountry('Atlantis'), '');
});

test('saved jobs get Country and Location once; a removed tag does not come back', () => {
  let state = workspaceWith([['Northwind', 'Kochi, India'], ['Contoso', 'Remote']]);
  assert.deepEqual(names(state, state.jobs[1]), ['India', 'Kochi']);
  assert.deepEqual(state.jobs[0].tags, []);
  assert.equal(state.jobs.every(j => j.placeTagged), true);
  const india = state.tagGroups.find(g => g.id === COUNTRY).values[0].id;
  state = { ...state, jobs: state.jobs.map(j => ({ ...j, tags: j.tags.filter(t => t !== india) })) };
  assert.equal(autoTagAll(state), state, 'nothing changes for jobs already tagged');
  // Jobs from before tags existed are tagged on load.
  const old = hydrateWorkspace({ version: 2, jobs: [{ id: 'x', role: 'Dev', company: 'Fabrikam', location: 'London, UK', description }], documents: [] });
  const tagged = autoTagAll(old);
  assert.deepEqual(names(tagged, tagged.jobs[0]), ['United Kingdom', 'London']);
});

test('broken tags are repaired: lost values and codes saved as a Location (D107)', () => {
  let state = workspaceWith([['Toast', 'Dublin, County Dublin, Ireland'], ['Synapserve', 'IN']]);
  state = { ...state, profile: { ...state.profile, location: 'Kochi, Kerala, India' } };
  // Two pages tagged at once: the jobs kept one page's ids, the tag list the other's.
  state = { ...state, jobs: state.jobs.map(j => (j.company === 'Toast' ? { ...j, tags: ['lost-1', 'lost-2'] } : j)) };
  // An older version saved the code IN as a Location.
  state = addTagValue(state, LOCATION, 'IN').state;
  const code = state.tagGroups.find(g => g.id === LOCATION).values.find(v => v.name === 'IN').id;
  state = { ...state, jobs: state.jobs.map(j => (j.company === 'Synapserve' ? { ...j, tags: [code] } : j)) };
  const fixed = autoTagAll(state);
  const job = company => fixed.jobs.find(j => j.company === company);
  assert.deepEqual(names(fixed, job('Toast')), ['Ireland', 'Dublin']);
  assert.deepEqual(names(fixed, job('Synapserve')), ['India']);
  assert.equal(fixed.tagGroups.find(g => g.id === LOCATION).values.some(v => v.name === 'IN'), false);
  assert.equal(autoTagAll(fixed), fixed, 'a repaired workspace stays as it is');
  // Country and Location ids come from the name, so two pages tagging at once agree.
  const a = addTagValue(emptyWorkspace(), COUNTRY, 'Ireland').value.id;
  const b = addTagValue(emptyWorkspace(), COUNTRY, 'ireland').value.id;
  assert.equal(a, b);
});

test('tag groups and tags: create, rename, recolour, delete (D102, D103)', () => {
  let state = workspaceWith([['Northwind', 'Kochi, India']]);
  const group = addTagGroup(state, 'Priority');
  assert.equal(addTagGroup(group.state, 'priority').error, 'There is already a group called priority.');
  state = group.state;
  const urgent = addTagByName(state, 'jobs', 'j1', group.group.id, 'Urgent');
  state = urgent.state;
  assert.equal(addTagValue(state, group.group.id, 'urgent').existed, true, 'typing an existing name reuses it');
  state = addTagByName(state, 'jobs', 'j1', group.group.id, 'Referral').state;
  assert.deepEqual(names(state, state.jobs[0]), ['India', 'Kochi', 'Urgent', 'Referral'], 'own groups hold several tags');
  state = renameTagValue(state, urgent.value.id, 'Apply this week').state;
  assert.deepEqual(names(state, state.jobs[0]).slice(2), ['Apply this week', 'Referral'], 'a rename shows everywhere');
  assert.match(renameTagValue(state, state.tagGroups[0].values[0].id, 'Atlantis').error, /country/);
  assert.equal(renameTagGroup(state, COUNTRY, 'Nation').error, 'Country and Location keep their names.');
  // Country and Location hold one tag per job.
  const uae = addTagValue(state, COUNTRY, 'UAE');
  state = addTag(uae.state, 'jobs', 'j1', uae.value.id);
  assert.deepEqual(names(state, state.jobs[0]).filter(n => ['India', 'United Arab Emirates'].includes(n)), ['United Arab Emirates']);
  assert.equal(tagUsage(state).get(uae.value.id).jobs, 1);
  state = deleteTagValue(state, uae.value.id);
  assert.equal(state.jobs[0].tags.includes(uae.value.id), false);
  assert.equal(deleteTagGroup(state, COUNTRY), state, 'built-in groups stay');
  state = deleteTagGroup(state, group.group.id);
  assert.deepEqual(names(state, state.jobs[0]), ['Kochi']);
  assert.deepEqual(state.tagGroups.map(g => g.id), [COUNTRY, LOCATION]);
});

test('tag groups are cleaned on load: built-ins first, duplicates and bad countries dropped', () => {
  const groups = sanitizeTagGroups([
    { id: 'p', name: 'Priority', color: 'pink', values: [{ id: 'a', name: 'High' }, { id: 'b', name: 'high' }, { id: 'a', name: 'Low' }] },
    { id: COUNTRY, name: 'Hacked', values: [{ id: 'c', name: 'india' }, { id: 'd', name: 'Mars' }] },
  ]);
  assert.deepEqual(groups.map(g => [g.id, g.name, g.color]), [[COUNTRY, 'Country', 'blue'], [LOCATION, 'Location', 'green'], ['p', 'Priority', 'slate']]);
  assert.deepEqual(groups[0].values, [{ id: 'c', name: 'India' }]);
  assert.deepEqual(groups[2].values, [{ id: 'a', name: 'High' }]);
});

test('jobs at one company form one organisation, however the name is written (D104–D106)', () => {
  assert.equal(companyKey('Northwind Pvt. Ltd.'), 'northwind');
  assert.equal(companyKey('The Northwind Inc'), 'northwind');
  let state = workspaceWith([['Northwind Inc', 'Kochi, India'], ['northwind', 'Pune'], ['TCS', 'Chennai'], ['Tata Consultancy Services Limited', 'Mumbai']]);
  assert.deepEqual(listOrganisations(state).map(o => [o.id, o.name, o.jobs.length]).sort(), [['northwind', 'Northwind Inc', 2], ['tata consultancy services', 'Tata Consultancy Services Limited', 1], ['tcs', 'TCS', 1]]);
  assert.equal(jobsAtCompany(state, 'NORTHWIND LLC').length, 2, 'the add-job warning finds both');
  state = mergeOrganisations(state, 'tata consultancy services', 'tcs').state;
  state = renameOrganisation(state, 'tata consultancy services', 'TCS').state;
  state = setOrganisationNotes(state, 'tata consultancy services', 'Referral from Anu');
  assert.deepEqual(getOrganisation(state, 'tcs').jobs.length, 2, 'the merged name leads to the same organisation');
  assert.equal(getOrganisation(state, 'tcs').name, 'TCS');
  // An organisation tag counts for all its jobs.
  const dream = addTagGroup(state, 'Wishlist');
  state = addTagByName(dream.state, 'organisations', 'tata consultancy services', dream.group.id, 'Dream company').state;
  const dreamId = state.tagGroups[2].values[0].id;
  assert.equal(state.jobs.filter(j => jobTagIds(state, j).includes(dreamId)).length, 2);
  // Saved and loaded again, then separated.
  const again = hydrateWorkspace(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(again.organisations, sanitizeOrganisations(state.organisations));
  state = separateCompany(again, 'tata consultancy services', 'tcs');
  assert.equal(getOrganisation(state, 'tcs').jobs.length, 1);
});
