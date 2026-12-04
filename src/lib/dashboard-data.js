export const stages = ['Saved', 'Applied', 'Interview', 'Offer', 'Rejected'];

export const pipeline = [
  { stage: 'Saved', count: 12 },
  { stage: 'Applied', count: 18 },
  { stage: 'Interview', count: 3 },
  { stage: 'Offer', count: 1 },
  { stage: 'Rejected', count: 4 },
];

export const metrics = [
  { value: '26', label: 'Applications sent', delta: '+6 this week', icon: 'imgIconSend' },
  { value: '8', label: 'Responses', delta: '+2 this week', icon: 'imgIconMail' },
  { value: '2', label: 'Interviews', delta: 'this week', icon: 'imgIconCalendar' },
  { value: '81%', label: 'Average match', delta: '+5 pts', icon: 'imgIconTarget' },
  { value: '41', label: 'Files created', delta: 'resumes, letters, emails', icon: 'imgIconLayers' },
];

export const recentJobs = [
  { id: 'northwind', role: 'Frontend Engineer', company: 'Northwind', location: 'Remote', stage: 'Applied', match: 78, files: 3, updated: '2h ago', url: 'https://careers.northwind.example/jobs/frontend-engineer' },
  { id: 'brightwave', role: 'Full-stack Developer', company: 'Brightwave', location: 'Kochi', stage: 'Interview', match: 88, files: 3, updated: 'Yesterday' },
  { id: 'lumen', role: 'Product Designer', company: 'Lumen Labs', location: 'Bengaluru', stage: 'Saved', match: 64, files: 0, updated: '2d ago' },
  { id: 'kestrel', role: 'React Native Developer', company: 'Kestrel Health', location: 'Hybrid', stage: 'Applied', match: 72, files: 2, updated: '3d ago' },
  { id: 'orbitly', role: 'UI Engineer', company: 'Orbitly', location: 'Chennai', stage: 'Rejected', match: 58, files: 2, updated: '5d ago' },
];

// Illustrative chart values from the design; these are not connected analytics.
export const activity = [
  { week: 'Oct 13', applied: 4, responses: 0 },
  { week: 'Oct 20', applied: 6, responses: 1 },
  { week: 'Oct 27', applied: 2, responses: 0 },
  { week: 'Nov 3', applied: 8, responses: 1 },
  { week: 'Nov 10', applied: 6, responses: 1 },
  { week: 'Nov 17', applied: 10, responses: 2 },
  { week: 'Nov 24', applied: 12, responses: 1 },
  { week: 'Dec 1', applied: 12, responses: 2 },
];

export const missingSkills = [
  { name: 'GraphQL', count: 6 },
  { name: 'Playwright', count: 4 },
  { name: 'Kubernetes', count: 3 },
  { name: 'AWS', count: 3 },
  { name: 'Storybook', count: 2 },
];
