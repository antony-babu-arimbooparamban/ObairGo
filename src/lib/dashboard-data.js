export const stages = ['Saved', 'Applied', 'Interview', 'Offer', 'Rejected'];

// Labels and icons for the Dashboard stat cards; values come from the workspace.
export const metrics = [
  { label: 'Applications sent', icon: 'imgIconSend' },
  { label: 'Responses', icon: 'imgIconMail' },
  { label: 'Interviews', icon: 'imgIconCalendar' },
  { label: 'Average match', icon: 'imgIconTarget' },
  { label: 'Files created', icon: 'imgIconLayers' },
];

// Stage colours for the Dashboard charts (Skote palette, ObairGo green for offers).
export const stageColors = { Saved: '#74788d', Applied: '#50a5f1', Interview: '#f1b44c', Offer: '#0e7c5a', Rejected: '#f46a6a' };

// Match scores grouped into bands, highest first.
export const matchBands = [
  { label: '85–100%', min: 85, max: 100, tone: 'good' },
  { label: '70–84%', min: 70, max: 84, tone: 'fair' },
  { label: '50–69%', min: 50, max: 69, tone: 'low' },
  { label: 'Below 50%', min: 0, max: 49, tone: 'poor' },
];
export function matchSpread(jobs) {
  const scores = jobs.map(j => j.match).filter(Number.isFinite);
  return matchBands.map(band => ({ ...band, count: scores.filter(s => s >= band.min && s <= band.max).length }));
}

// Keywords the analyzed jobs ask for and the profile lacks, most common first (D86).
// `results` is jobMatch(job, profile).results for each analyzed job.
export function skillGaps(resultsPerJob, limit = 6) {
  const gaps = new Map();
  for (const results of resultsPerJob) {
    const seen = new Set();
    for (const r of results || []) {
      if (r.found) continue;
      const key = r.term.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      const gap = gaps.get(key) || { term: r.term, jobs: 0, weight: 0, high: 0 };
      gap.jobs += 1; gap.weight += r.weight || 0; if (r.importance === 'high') gap.high += 1;
      gaps.set(key, gap);
    }
  }
  return [...gaps.values()].sort((a, b) => b.jobs - a.jobs || b.weight - a.weight || a.term.localeCompare(b.term)).slice(0, limit);
}

// Files by kind, and how many were written by Claude or the AI.
export const documentTypes = ['ATS resume', 'Cover letter', 'Email draft'];
export function fileBreakdown(documents) {
  return {
    types: documentTypes.map(type => ({ type, count: documents.filter(d => d.type === type).length })),
    claude: documents.filter(d => d.by === 'claude').length,
    ai: documents.filter(d => d.by === 'ai').length,
  };
}

// The latest events across all jobs, newest first.
export function recentActivity(jobs, limit = 6) {
  return jobs.flatMap(job => (job.activity || []).map(entry => ({ ...entry, jobId: job.id, role: job.role, company: job.company })))
    .filter(entry => !Number.isNaN(Date.parse(entry.at)))
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, limit);
}

// Applied → Interview → Offer. Interviews count jobs that reached Interview or Offer.
export function funnel(counts, applied) {
  const interviews = counts.Interview + counts.Offer;
  const rate = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);
  return [
    { label: 'Applied', count: applied, rate: null },
    { label: 'Interview', count: interviews, rate: rate(interviews, applied) },
    { label: 'Offer', count: counts.Offer, rate: rate(counts.Offer, interviews) },
  ];
}

// A whole-number axis for a bar chart: four steps that cover the peak.
export function chartAxis(peak) {
  const step = Math.max(1, Math.ceil(peak / 4));
  return { max: step * 4, ticks: [4, 3, 2, 1, 0].map(i => i * step) };
}
