import test from 'node:test';
import assert from 'node:assert/strict';
import { chartAxis, fileBreakdown, funnel, matchSpread, recentActivity, skillGaps } from '../src/lib/dashboard-data.js';

test('skill gaps count each missing keyword once per job, most common first (D86)', () => {
  const r = (term, found, importance = 'high') => ({ term, found, importance, weight: importance === 'high' ? 3 : 1 });
  const gaps = skillGaps([[r('Docker', false), r('React', true), r('Azure', false, 'low')], [r('docker', false), r('Docker', false), r('GraphQL', false)]]);
  assert.deepEqual(gaps.map(g => [g.term, g.jobs]), [['Docker', 2], ['GraphQL', 1], ['Azure', 1]]);
});

test('match bands, files, funnel, activity and the chart axis', () => {
  assert.deepEqual(matchSpread([{ match: 88 }, { match: 85 }, { match: 60 }, { match: null }]).map(b => b.count), [2, 0, 1, 0]);
  assert.deepEqual(fileBreakdown([{ type: 'ATS resume', by: 'claude' }, { type: 'Email draft', by: 'ai' }]), { types: [{ type: 'ATS resume', count: 1 }, { type: 'Cover letter', count: 0 }, { type: 'Email draft', count: 1 }], claude: 1, ai: 1 });
  assert.deepEqual(funnel({ Interview: 1, Offer: 1 }, 4).map(f => f.rate), [null, 50, 50]);
  const jobs = [{ id: 'a', role: 'Dev', company: 'X', activity: [{ text: 'old', at: '2026-01-01T00:00:00Z' }, { text: 'new', at: '2026-02-01T00:00:00Z' }] }];
  assert.deepEqual(recentActivity(jobs).map(e => e.text), ['new', 'old']);
  assert.deepEqual(chartAxis(0), { max: 4, ticks: [4, 3, 2, 1, 0] });
  assert.deepEqual(chartAxis(9).max, 12);
});
