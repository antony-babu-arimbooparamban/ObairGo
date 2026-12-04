import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeJobUrl, validateDraft, readDrafts } from '../src/lib/job-drafts.js';

test('duplicate URLs normalize fragments, tracking and trailing slashes', () => {
  assert.equal(normalizeJobUrl('https://jobs.example/role/?utm_source=mail#apply'), 'https://jobs.example/role');
  const result = validateDraft({ role: 'Engineer', company: 'Example', description: 'A real job description.', url: 'https://jobs.example/role?utm_campaign=test' }, [{ url: 'https://jobs.example/role/' }]);
  assert.match(result.error, /already saved/);
});

test('manual drafts require real source fields and reject unsafe URLs', () => {
  assert.ok(validateDraft({ role: 'Engineer' }).error);
  assert.throws(() => normalizeJobUrl('javascript:alert(1)'));
  assert.throws(() => normalizeJobUrl('https://user:password@jobs.example/role'));
  assert.equal(validateDraft({ role: 'Engineer', company: 'Example', description: 'Description' }).data.role, 'Engineer');
});

test('invalid recruiter email is not accepted', () => {
  assert.ok(validateDraft({ role: 'Engineer', company: 'Example', description: 'Description', email: 'bad-address' }).error);
});

test('stored data is defensive and never pretends drafts were analyzed', () => {
  assert.deepEqual(readDrafts('broken JSON'), []);
  assert.deepEqual(readDrafts('{"id":"wrong shape"}'), []);
  const drafts = readDrafts(JSON.stringify([{ id: 'a', role: 'Engineer', company: 'Example', description: 'Description', match: 99, files: 5, stage: 'Offer' }, null]));
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].match, null);
  assert.equal(drafts[0].files, 0);
  assert.equal(drafts[0].stage, 'Saved');
});

test('stored drafts reject executable URLs and duplicate IDs', () => {
  const job = { id: 'a', role: 'Engineer', company: 'Example', description: 'Description', url: 'javascript:alert(1)' };
  const drafts = readDrafts(JSON.stringify([job, job]));
  assert.equal(drafts.length, 1);
  assert.equal(drafts[0].url, '');
  assert.equal(drafts[0].localDraft, true);
});
